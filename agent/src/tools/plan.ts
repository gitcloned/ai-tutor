import {transitionObservation} from '../learning/lessonTransition.js';
import {tutorContent} from '../learning/stepPresentation.js';
import {evaluateOnExit} from '../learning/assessmentExit.js';
import {loadPractice} from '../context.js';
import type { Tool } from './index.js';
import type { ConceptState, JourneyNode } from '../types.js';
import { CS }                from '../types.js';
import { redirectToPrereq }  from './redirect.js';
import { transitionState }   from './state.js';
import { stateAction }       from '../learning/types.js';
import { isTransitionState } from '../learning/what-is-next.js';
import { buildConceptPlan }  from '../learning/stateManagement.js';
import { buildModelPrompt }  from '../learning/modelPrompt.js';
import { lp }                from '../api.js';
import type { AgentContext } from '../context.js';

/** Mark session completed in-memory and in LP. Idempotent. */
async function completeSession(ctx: AgentContext): Promise<void> {
  if (ctx.session.status === 'completed') return;
  ctx.session.status = 'completed';
  // Best-effort — end() will also persist on disconnect.
  await Promise.resolve(lp.patch(`/sessions/${ctx.session.id}`, {
    status: 'completed',
    endedAt: new Date().toISOString(),
  })).catch(() => {});
}

// ── read_plan ──────────────────────────────────────────────────────────────────

export const read_plan: Tool = {
  name:        'read_plan',
  description: 'Read the full teaching plan for this session.',
  schema:      { type: 'object', properties: {} },
  run: async (_args, ctx) => {
    const lines = ctx.plan.map(s =>
      `[${s.status}] ${s.id}. (${s.type}) ${JSON.stringify(s.content)}` +
      (s.ifCorrect ? ` → pass:${s.ifCorrect}` : '') +
      (s.ifWrong   ? ` → fail:${s.ifWrong}`   : '')
    );
    return { plan: lines.join('\n') || '(no plan yet)' };
  },
};

// ── get_next_step ──────────────────────────────────────────────────────────────

export const get_next_step: Tool = {
  name:        'get_next_step',
  description: 'Get the current in_progress step. Use at session start or when unsure which plan step is current. Follow the active skill for when to call it; update_step already returns the next instruction.',
  schema:      { type: 'object', properties: {} },
  run: async (_args, ctx) => {
    const step = ctx.plan.find(s => s.status === 'in_progress')
               ?? ctx.plan.find(s => s.status === 'pending');
    if (!step) return { done: true, message: 'All steps completed.' };
    return { step: formatStep(ctx,step) };
  },
};

// ── update_step ───────────────────────────────────────────────────────────────

export const update_step: Tool = {
  name:        'update_step',
  description: 'Mark the current step done and get the next instruction. Handles state transitions, prereq redirects, and returns automatically — you never need to call advance_state or redirect_to_prereq separately.',
  schema: {
    type: 'object',
    properties: {
      id: {
        type:        'string',
        description: 'The id of the step you just completed',
      },
      outcome: {
        type:        'string',
        enum:        ['pass', 'fail', 'done', 'not_sure'],
        description: '"pass" if correct/understood, "fail" if wrong/confused, "done" for non-interactive steps (store_memory, advance_state), "not_sure" if unclear',
      },
      observation: {
        type: 'string',
        description: 'When changing phase or concept, include one specific observation from the student’s work relevant to the next activity if available. Omit it when uncertain.',
      },
      nextStep: {
        type:        'string',
        description: 'Optional: explicitly set the next step id, overriding the plan\'s pass/fail routing. Use when the student\'s response warrants a specific path not captured by pass/fail alone.',
      },
    },
    required: ['id', 'outcome'],
  },
  run: evaluateOnExit(async ({ id, outcome, nextStep, observation }, ctx) => {
    const step = ctx.plan.find(s => s.id === id);
    if (!step) return { error: `Step ${id} not found` };

    ctx.log({ level: 'debug', message: `update_step | [${id}] ${stepLabel(step)} | outcome=${outcome}` });

    // ── guard: practice step must not be advanced until all questions are done ─
    if (step.type === 'practice' && ctx.practice && !ctx.practice.isDone) {
      return {
        error: `Cannot advance past practice step '${id}': practice questions are not finished. Keep calling get_next_question (passing the outcome for each answered question) until it returns { done: true }, then call update_step.`,
      };
    }


    // ── navigate to next step ─────────────────────────────────────────────────
    const nextId = nextStep ?? (outcome === 'fail' ? step.ifWrong : step.ifCorrect);
    let next     = nextId != null ? ctx.plan.find(s => s.id === nextId) ?? null : null;

    // If the completed step is a prereq redirect (has conceptId), skip the sequential
    // fallback — fire the redirect immediately without looking for the next plan step.
    // State-only redirects (no conceptId) still go through the fallback so that
    // terminal steps can fall through to transitionState (which handles go-to-origin).
    if (step.type === 'redirect' && (step.content as any).conceptId) {
      next = step;
    } else if (!next) {
      // Fallback: next pending step in sequence.
      // Prevents premature allDone in v2 plans where the LLM occasionally omits nextStep.
      const currentIdx = ctx.plan.findIndex(s => s.id === id);
      next = ctx.plan.slice(currentIdx + 1).find(s => s.status === 'pending') ?? null;
    }

    ctx.log({ level: 'debug', message: `update_step | next → ${next ? `[${next.id}] ${stepLabel(next)}` : 'null (terminal)'}` });

    const finishStep = () => {
      step.outcome=outcome as import('../types.js').PlanStep['outcome'];
      step.status='done';
    };
    const prerequisite=next?.type==='redirect'&&next.content.conceptId;
    if(!prerequisite)finishStep();

    // ── redirect step OR plan exhausted — unified navigation path ─────────────
    if (next === null || next.type === 'redirect') {
      const evidence = transitionObservation(observation,ctx.session.rawHistory);
      const opening = evidence ?? `Previous activity: ${ctx.journeyNode.state} on ${ctx.concept.title}.`;
      const conceptId   = next?.content?.conceptId as string | undefined;
      const targetState = next?.content?.state     as ConceptState | undefined;

      if (!conceptId && next && next !== step) {
        next.status  = 'done';
        next.outcome = 'done' as any;
      }

      // ── prereq redirect: switch to another concept ──────────────────────────
      if (conceptId) {
        const conceptTitle = next!.content.conceptTitle as string;
        // Resolve the destination before validating the preview. A pending
        // diagnosis already tells us to teach, even on a probe route.
        const existing = await lp.get<JourneyNode[]>(
          `/journey-nodes?journeyId=${ctx.journeyNode.journeyId}&conceptId=${encodeURIComponent(conceptId)}`,
        );
        const prereqNode = existing[0];
        const prereqMode = targetState === CS.NOT_ASSESSED && prereqNode?.state !== CS.NEEDS_LEARNING
          ? 'probe' : 'teach';
        const preview=ctx.session.garagePreview;
        const phase=prereqMode==='probe'?'assess':'learn';
        const destination=preview?.nodes?.find(n=>n.id===conceptId);
        if(preview?.plans && destination && !preview.plans.some(p=>p.nodeId===conceptId&&p.phase===phase)){
          const stopReason=`Step ${next!.id} needs a ${phase==='learn'?'Learn':'Assess'} plan for “${destination.title}”. Save that plan in Garage and start a new preview.`;
          const stopped={...preview,stopReason};
          await lp.patch(`/sessions/${ctx.session.id}`,{
            status:'completed',endedAt:new Date().toISOString(),garagePreview:stopped
          });
          ctx.session.garagePreview=stopped;
          ctx.session.status='completed';
          return {previewStopped:true,message:stopReason};
        }
        const resumeStep   = next!.content.resumeStep as string | undefined;
        const reason       = next!.content.reason     as string | null ?? null;

        const redirect=await redirectToPrereq(conceptId, conceptTitle, ctx, prereqNode, prereqMode, resumeStep, prereqMode === 'teach' ? opening : evidence, () => {
          finishStep();
          if (next && next !== step) {
            next.status = 'done';
            next.outcome = 'done';
          }
        });
        if(redirect==='pending'){
          await completeSession(ctx);
          return {ok:true,allDone:true,message:'Assessment saved. The recommended lesson is being prepared.'};
        }
        const firstStep = ctx.plan.find(s => s.status === 'in_progress')
                       ?? ctx.plan.find(s => s.status === 'pending');
        if (firstStep) firstStep.status = 'in_progress';

        const msg = reason
          ? `${reason}. Now switching to teach "${conceptTitle}" — the next automatically triggered turn will deliver the first step of the prereq plan.`
          : `Switching to teach "${conceptTitle}" as a prerequisite — the next automatically triggered turn will deliver the first step of the prereq plan.`;
        return {
          ok:       true,
          message:  msg,
          nextStep: firstStep ? formatStep(ctx,firstStep,true) : null,
          action:   { type: 'send-ok' },
          reminder: 'The next automatically triggered turn will introduce the new topic and follow nextStep.',
        };
      }

      // ── state transition: redirect current node to a specific state ─────────
      if (targetState) {
        await Promise.all([
          lp.patch(`/journey-nodes/${ctx.journeyNode.id}`, { state: targetState }),
          lp.patch(`/sessions/${ctx.session.id}`, { conceptStateAtEnd: targetState }),
        ]);
        ctx.journeyNode.state = targetState;

        // Explicit deferred teaching ends this assessment. Only opening the
        // node again should start a Learn session.
        if (targetState === CS.NEEDS_LEARNING) {
          ctx.session.conceptStateAtEnd = targetState;
          await completeSession(ctx);
          return { ok: true, allDone: true, state: targetState, message: 'Assessment complete. Teaching is pending.' };
        }

        if (isTransitionState(targetState)) {
          // Transition state — rebuild plan and continue within this session.
          const { plan, models, diagrams } = buildConceptPlan(ctx.concept, targetState);
          ctx.session.questionProgress=[];
          ctx.practice=await loadPractice(targetState,ctx.concept.id,ctx.session,plan);
          await lp.patch(`/sessions/${ctx.session.id}`,{questionProgress:[]});
          ctx.plan        = plan;
          ctx.diagrams = diagrams;
          ctx.modelPrompt = buildModelPrompt(models);
          ctx.session.planHistory.push({ conceptId: ctx.concept.id, conceptTitle: ctx.concept.title, plan, diagrams, startedAt: new Date().toISOString() });
          ctx.session.observationToStartWith = opening;
          await lp.patch(`/sessions/${ctx.session.id}`, {
            planHistory: ctx.session.planHistory, observationToStartWith: opening,
          });
          const firstStep = ctx.plan.find(s => s.status === 'in_progress')
                         ?? ctx.plan.find(s => s.status === 'pending');
          if (firstStep) firstStep.status = 'in_progress';
          return {
            ok:       true,
            state:    targetState,
            concept:  ctx.concept.title,
            action:   { type: 'send-ok' },
            nextStep: firstStep ? formatStep(ctx,firstStep,true) : null,
            message:  `State updated to "${targetState}". Now moving to ${stateAction(targetState)} phase for "${ctx.concept.title}". Follow nextStep.`,
            reminder: 'Follow the plan. Do exactly what the next step says.',
          };
        }
        // Checkpoint state — check if the next state is a transition (e.g. clarity → mastering).
        // If so, advance immediately and continue in the same session.
        const hasPlan = await transitionState(ctx,opening);
        if (hasPlan) {
          const redirected = await resolvePendingRedirect(ctx);
          if (redirected) return redirected;
          const firstStep = ctx.plan.find(s => s.status === 'in_progress')
                         ?? ctx.plan.find(s => s.status === 'pending');
          if (firstStep) firstStep.status = 'in_progress';
          return {
            ok:       true,
            state:    ctx.journeyNode.state,
            concept:  ctx.concept.title,
            action:   { type: 'send-ok' },
            nextStep: firstStep ? formatStep(ctx,firstStep,true) : null,
            message:  `State updated to "${targetState}". Now moving to ${stateAction(ctx.journeyNode.state)} phase for "${ctx.concept.title}". Follow nextStep.`,
            reminder: 'Follow the plan. Do exactly what the next step says.',
          };
        }
        await completeSession(ctx);
        return { ok: true, allDone: true, message: 'Session complete.' };
      }

      // ── plan exhausted naturally — let whatIsNext decide ───────────────────
      const hasPlan = await transitionState(ctx,opening);
      if (hasPlan) {
        const redirected = await resolvePendingRedirect(ctx);
        if (redirected) return redirected;
        const firstStep = ctx.plan.find(s => s.status === 'in_progress')
                       ?? ctx.plan.find(s => s.status === 'pending');
        if (firstStep) firstStep.status = 'in_progress';
        return {
          ok:       true,
          state:    ctx.journeyNode.state,
          concept:  ctx.concept.title,
          action:   { type: 'send-ok' },
          nextStep: firstStep ? formatStep(ctx,firstStep,true) : null,
          message:  `Plan complete. Now moving to ${stateAction(ctx.journeyNode.state)} phase for "${ctx.concept.title}". Follow nextStep.`,
          reminder: 'Follow the plan. Do exactly what the next step says.',
        };
      }
      await completeSession(ctx);
      return { ok: true, allDone: true, message: 'All steps complete. Session is done.' };
    }

    // ── normal step ───────────────────────────────────────────────────────────
    next.status = 'in_progress';
    return {
      ok:       true,
      nextStep: formatStep(ctx,next,true),
      reminder: 'Follow the plan. Do exactly what the next step says before responding to the student.',
    };
  }),
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatStep(ctx:AgentContext,step: import('../types.js').PlanStep,entering=false) {
  return { id: step.id, type: step.type, content: tutorContent(ctx,step,entering) };
}

function stepLabel(step: import('../types.js').PlanStep): string {
  const c = step.content as Record<string, any>;
  switch (step.type) {
    case 'probe':         return `probe: "${String(c.question ?? '').slice(0, 60)}"`;
    case 'teach':         return `teach: ${c.conceptTitle ?? c.instruction ?? '?'}`;
    case 'redirect':     return c.conceptId
                           ? `redirect → ${c.conceptTitle ?? c.conceptId}`
                           : `redirect → state:${c.state ?? '?'}`;
    case 'inline':       return `inline: "${String(c.explanation ?? '').slice(0, 60)}"`;
    case 'practice':     return `practice: "${String(c.question ?? '').slice(0, 60)}"`;
    case 'resource':     return `resource: ${(c.resources as any[])?.[0]?.title ?? c.instruction ?? '?'}`;
    case 'store_memory': return 'store_memory';
    default:              return step.type;
  }
}

/** Execute an authored continuation rather than asking the tutor to narrate it. */
export async function resolvePendingRedirect(ctx: AgentContext): Promise<unknown> {
  const step = ctx.plan.find(s => s.status === 'in_progress') ?? ctx.plan.find(s => s.status === 'pending');
  if (step?.type !== 'redirect') return undefined;
  return update_step.run({ id: step.id, outcome: 'done', nextStep: step.id }, ctx);
}
