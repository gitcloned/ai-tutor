/**
 * Internal redirect helpers — not exposed as agent tools.
 * Called by update_step when it encounters teach-type steps or advance_state on prereq nodes.
 *
 * All routing state lives on journey nodes (cameFrom / goTo / preReqToLearn).
 * Sessions carry only plan state (resumeFromStep). whatIsNext() is the single
 * decision function for computing node patches.
 */

import type { AgentContext } from '../context.js';
import type { Concept, JourneyNode, PlanHistoryEntry, Session } from '../types.js';
import { CS } from '../types.js';
import { lp, cms } from '../api.js';
import { buildConceptPlan, withPreview } from '../learning/stateManagement.js';
import { buildModelPrompt } from '../learning/modelPrompt.js';
import { whatIsNext } from '../learning/what-is-next.js';
import { createSession, loadPractice } from '../context.js';

// ── redirectToPrereq ──────────────────────────────────────────────────────────

export async function redirectToPrereq(
  prereqConceptId:    string,
  prereqConceptTitle: string,
  ctx:                AgentContext,
  existingNode:       JourneyNode | undefined,
  mode:               'teach' | 'probe' = 'teach',
  resumeStep?:        string,
  observation?:       string,
  onValidated?:       () => void,
): Promise<'pending' | void> {
  const originConceptId = ctx.journeyNode.conceptId;
  const prereqNodeState = mode === 'probe' ? CS.NOT_ASSESSED : CS.LEARNING;
  const snapshot=ctx.session.garagePreview;
  const saved=snapshot?.nodes?.find(n=>n.id===prereqConceptId);
  if(snapshot?.nodes&&!saved)throw Error('Prerequisite is missing from this preview. Open a new Garage preview.');
  const prereqConcept=withPreview(saved??await cms.get<Concept>(`/garage/concepts/${encodeURIComponent(prereqConceptId)}`),snapshot);
  // The first diagnostic may identify a lesson still being authored. Save
  // its routing links without opening an empty teaching session.
  const pending=!snapshot && ctx.concept.entryAssessment && mode==='teach' &&
    ctx.journeyNode.state===CS.ASSESSING && prereqConcept.garagePlans &&
    !prereqConcept.garagePlans.some(plan=>plan.phase==='learn') &&
    (!existingNode||existingNode.state===CS.NOT_ASSESSED||existingNode.state===CS.NEEDS_LEARNING);
  const {plan:prereqPlan,models:prereqModels,diagrams}=pending
    ? {plan:[],models:[],diagrams:undefined}
    : buildConceptPlan(prereqConcept,prereqNodeState);
  if(!pending&&!prereqPlan.length)throw Error('The prerequisite lesson has no steps.');
  prereqConceptTitle=prereqConcept.title;
  onValidated?.();


  // Use whatIsNext as the single source of truth for node patches.
  const move = whatIsNext({
    currentNode:           { conceptId: originConceptId, state: ctx.journeyNode.state, goTo: ctx.journeyNode.goTo ?? null, cameFrom: ctx.journeyNode.cameFrom ?? null },
    supportedPhases:       ctx.concept.supportedPhases ?? [],
    resuming:              false,
    moveToPreReqConceptId: prereqConceptId,
  });

  // Patch current node → learn-pre-req-before
  if (move.updateToCurrentNode) {
    await lp.patch(`/journey-nodes/${ctx.journeyNode.id}`, move.updateToCurrentNode);
    Object.assign(ctx.journeyNode, move.updateToCurrentNode);
  }

  // mode overrides the prereq start state: probe starts at not_assessed, teach at learning
  const prereqNodePatch = { ...(move.updateToNextNode ?? {}), state: pending?CS.NEEDS_LEARNING:prereqNodeState };

  let prereqNode = existingNode;
  if (!prereqNode) {
    prereqNode = await lp.post<JourneyNode>('/journey-nodes', {
      journeyId:     ctx.journeyNode.journeyId,
      conceptId:     prereqConceptId,
      order:         0,
      masteryLevel:  null,
      preReqToLearn: null,
      ...prereqNodePatch,
    });
  } else {
    await lp.patch(`/journey-nodes/${prereqNode.id}`, prereqNodePatch);
    Object.assign(prereqNode, prereqNodePatch);
  }

  // Patch origin session with resumeFromStep so returnToOrigin can fast-forward the plan
  if (resumeStep) ctx.session.resumeFromStep = resumeStep;
  await lp.patch(`/sessions/${ctx.session.id}`, {
    resumeFromStep: resumeStep, planHistory: ctx.session.planHistory,
    // Once ctx swaps, the normal end-of-turn save only sees the destination.
    history: ctx.session.history, rawHistory: ctx.session.rawHistory,
  });

  if(pending)return 'pending';

  // Create a new session for the prereq, preserving originTopicId across hops.
  const prereqSession = await createSession(
    ctx.session.studentId, prereqConceptId, prereqNode.id, prereqNodeState, observation,
    ctx.session.originTopicId,
    ctx.session.garagePreview,
    prereqConcept.teacher,
  );

  // Seed planHistory and teachingPlan on the prereq session
  const entry: PlanHistoryEntry = {
    conceptId:    prereqConceptId,
    conceptTitle: prereqConceptTitle,
    plan:         prereqPlan,
    diagrams,
    startedAt:    new Date().toISOString(),
  };
  prereqSession.planHistory.push(entry);

  const content = `Redirected to prereq: ${prereqConceptTitle}\nOrigin: ${ctx.concept.title} (will resume after)`;
  prereqSession.teachingPlan = { content, updatedAt: new Date().toISOString() };

  await lp.patch(`/sessions/${prereqSession.id}`, {
    notebookId: ctx.session.notebookId ?? ctx.session.id,
    planHistory:  prereqSession.planHistory,
    teachingPlan: prereqSession.teachingPlan,
  });

  // Swap ctx to prereq
  prereqSession.notebookId = ctx.session.notebookId ?? ctx.session.id;
  ctx.practice=await loadPractice(prereqNodeState,prereqConceptId,prereqSession,prereqPlan);
  ctx.session     = prereqSession;
  ctx.concept     = prereqConcept;
  ctx.journeyNode = prereqNode;
  ctx.plan        = prereqPlan;
  ctx.diagrams = diagrams;
  ctx.modelPrompt = buildModelPrompt(prereqModels);

  ctx.log({ level: 'info', message: `redirect → ${prereqConceptId} (origin: ${originConceptId})` });
}

// ── returnToOrigin ────────────────────────────────────────────────────────────

export async function returnToOrigin(ctx: AgentContext, knownOriginId?: string, observation?: string): Promise<boolean> {
  const originConceptId = knownOriginId ?? ctx.journeyNode.goTo;
  if (!originConceptId) return false;

  const prereqConceptTitle = ctx.concept.title;

  // Find origin journey node
  const originNodes = await lp.get<JourneyNode[]>(
    `/journey-nodes?journeyId=${ctx.journeyNode.journeyId}&conceptId=${originConceptId}`,
  );
  const originNode = originNodes[0];
  if (!originNode) return false;

  // Fetch origin concept and find origin session first — they determine which plan to restore.
  const originConcept = withPreview(await cms.get<Concept>(`/garage/concepts/${originConceptId}`),ctx.session.garagePreview);

  // Find the origin session by studentId + conceptId + status=started.
  const originSessions = await lp.get<Session[]>(
    `/students/${ctx.session.studentId}/sessions?conceptId=${originConceptId}&status=started`,
  );
  const originSession = originSessions[0];
  if (!originSession) return false;

  const resumeStep = originSession.resumeFromStep;
  let originPlan: import('../types.js').PlanStep[];
  let originModels: string[] = [];
  let originDiagrams: AgentContext['diagrams'];

  if (resumeStep) {
    // Find the planHistory entry whose plan contains resumeStep — that is the
    // probe plan that was in progress when the redirect happened.
    // The plan's own redirect steps (e.g. 7b-ok, 7b-learn) will set the node state.
    const historyEntry = originSession.planHistory.find(
      e => e.plan.some(s => s.id === resumeStep),
    );
    if (historyEntry) {
      originPlan = historyEntry.plan;
      originDiagrams = historyEntry.diagrams;
    } else {
      // Step not found in any recorded plan — fall back to fresh teaching plan.
      ({ plan: originPlan, models: originModels, diagrams: originDiagrams } = buildConceptPlan(originConcept, CS.LEARNING));
    }
  } else {
    // No saved resume point — start fresh teaching.
    ({ plan: originPlan, models: originModels, diagrams: originDiagrams } = buildConceptPlan(originConcept, CS.LEARNING));
  }

  // Patch origin node: clear the prereq routing fields and restore a valid state.
  // When resuming a probe (resumeStep found in planHistory): set to assessing — the
  // probe plan is still in progress and its own redirect steps (7b-ok / 7b-learn)
  // will set the final state. We must leave learn-pre-req-before behind or the next
  // buildContext call will crash.
  // When building a fresh teaching plan: advance to learning.
  const resumeStepInHistory = resumeStep && originSession.planHistory.some(e => e.plan.some(s => s.id === resumeStep));
  const restoredState = resumeStepInHistory ? CS.ASSESSING : CS.LEARNING;
  const nodePatch: Record<string, unknown> = { preReqToLearn: null, state: restoredState };
  await lp.patch(`/journey-nodes/${originNode.id}`, nodePatch);
  originNode.preReqToLearn = null;
  originNode.state = restoredState;

  // Fast-forward the plan to resumeFromStep.
  if (resumeStep) {
    let found = false;
    for (const s of originPlan) {
      if (s.id === resumeStep) { s.status = 'in_progress'; found = true; break; }
      s.status = 'done';
    }
    if (!found && originPlan.length > 0) originPlan[0].status = 'in_progress';
  }

  // Append to origin session planHistory
  const entry: PlanHistoryEntry = {
    conceptId:    originConceptId,
    conceptTitle: originConcept.title,
    plan:         originPlan,
    diagrams:     originDiagrams,
    startedAt:    new Date().toISOString(),
  };
  originSession.planHistory.push(entry);

  const resumedContent = `Returned to: ${originConcept.title}\nPrereq covered: ${prereqConceptTitle}`;
  originSession.teachingPlan = { content: resumedContent, updatedAt: new Date().toISOString() };

  originSession.observationToStartWith = restoredState === CS.LEARNING ? observation : undefined;
  await lp.patch(`/sessions/${originSession.id}`, {
    observationToStartWith: originSession.observationToStartWith ?? '',
    planHistory:    originSession.planHistory,
    teachingPlan:   originSession.teachingPlan,
    resumeFromStep: null,
    notebookId: ctx.session.notebookId ?? ctx.session.id,
  });

  // Mark the prereq session completed
  await lp.patch(`/sessions/${ctx.session.id}`, { status: 'completed', endedAt: new Date().toISOString() });

  originSession.resumeFromStep = null;

  // Swap ctx to origin
  originSession.notebookId = ctx.session.notebookId ?? ctx.session.id;
  ctx.practice=await loadPractice(restoredState,originConceptId,originSession,originPlan);
  ctx.session     = originSession;
  ctx.concept     = originConcept;
  ctx.journeyNode = originNode;
  ctx.plan        = originPlan;
  ctx.diagrams = originDiagrams;
  ctx.modelPrompt = buildModelPrompt(originModels);

  ctx.log({ level: 'info', message: `return_to_origin ← ${originConceptId} (from: ${prereqConceptTitle})` });
  return true;
}
