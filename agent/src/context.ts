import {resumableSession,followPrerequisite,sessionActivity} from '../../cms/packages/progression/dist/index.js';
import type { Concept, Session, JourneyNode, Memory, ConceptState, PlanStep, PlanHistoryEntry, LogEntry, Question } from './types.js';
import type { ImageBlob }   from './medium/modalities/input/types.js';
import { CS }               from './types.js';
import { whatIsNext, isTransitionState } from './learning/what-is-next.js';
import { buildConceptPlan, withPreview, phaseForState } from './learning/stateManagement.js';
import { buildModelPrompt } from './learning/modelPrompt.js';
import { PracticeExercise } from './learning/practiceExercise.js';
import { hasStateQuestionsJson, loadStateQuestionsFromJson } from './learning/plan-builder-v2.js';
import { cms, lp }          from './api.js';

export interface AgentContext {
  session:        Session;
  concept:        Concept;
  journeyNode:    JourneyNode;
  memories:       Memory[];
  plan:           PlanStep[];   // compiled fresh each session, lives in memory only
  diagrams?: import('./learning/diagramPresets.js').Preset[];
  modelPrompt:    string;       // prompt fragment for interactive models declared in the plan
  log:            (entry: LogEntry) => void;
  outputPrompt?:  string;       // injected by session manager from medium.promptTemplate()
  currentImages?: ImageBlob[];  // set by agent.send() for the current turn; consumed by engine
  /** Present when the concept has mastery questions and state is mastering/getting_exam_ready. */
  practice?:      PracticeExercise;
}

/**
 * Build the agent context for a student + journey node.
 *
 * On entry this function acts as the single gating point for "what does this
 * student do next?":
 *
 *   • Transition states (assessing / learning / mastering / getting_exam_ready)
 *     → the student is mid-flow; resume the existing plan for that state.
 *
 *   • Checkpoint states (not_assessed / needs_learning / clarity / mastered / exam_ready)
 *     → a phase boundary; call whatIsNext to advance the node and start a
 *       fresh session for the new state.
 *
 *   • learn_pre_req_before
 *     → the node is paused waiting for a prereq; redirect to that prereq's node.
 */
export async function buildContext(
  studentId:      string,
  conceptId:      string,
  journeyNodeId:  string,
  originTopicId?: string | null,
  garagePreview?: import('./types.js').GaragePreview,
): Promise<AgentContext> {
  const [concept, journeyNode, memories] = await Promise.all([
    cms.get<Concept>(`/garage/concepts/${conceptId}`),
    lp.get<JourneyNode>(`/journey-nodes/${journeyNodeId}`),
    lp.get<Memory[]>(`/students/${studentId}/memories?conceptId=${conceptId}`),
  ]);

  if (garagePreview) Object.assign(concept,withPreview(concept,garagePreview));

  // ── Paused waiting for a prereq ──────────────────────────────────────────────
  if (journeyNode.state === CS.LEARN_PRE_REQ_BEFORE && journeyNode.preReqToLearn) {
    const prereqNodes = await lp.get<JourneyNode[]>(
      `/journey-nodes?journeyId=${journeyNode.journeyId}`,
    );
    const prereqNode = followPrerequisite(journeyNode,prereqNodes);
    if (prereqNode) {
      return buildContext(studentId, journeyNode.preReqToLearn, prereqNode.id, originTopicId, garagePreview);
    }
    // prereq node missing — fall through and start fresh for current concept
  }

  // ── Transition state — resume existing session ────────────────────────────────
  if (isTransitionState(journeyNode.state)) {
    const sessions = await lp.get<Session[]>(
      `/students/${studentId}/sessions?conceptId=${conceptId}&status=started`,
    );
    const { plan: freshPlan, models, diagrams: freshDiagrams } = buildConceptPlan(concept, journeyNode.state);
    const modelPrompt = buildModelPrompt(models);
    const session = resumableSession(sessions,{id:journeyNodeId,state:journeyNode.state}) ?? await createSession(studentId, conceptId, journeyNodeId, journeyNode.state, undefined, originTopicId, garagePreview, concept.teacher);
    if (!session.teacher && concept.teacher) {
      session.teacher = concept.teacher;
      await lp.patch(`/sessions/${session.id}`, {teacher:session.teacher});
    }
    if (garagePreview) { session.garagePreview=garagePreview; await lp.patch(`/sessions/${session.id}`,{garagePreview}); }
    const saved=[...session.planHistory].reverse().find(entry=>entry.conceptId===concept.id);
    const plan=saved?.plan.length?saved.plan:freshPlan;
    const diagrams=saved?.plan.length?saved.diagrams:freshDiagrams;
    if (session.planHistory.length === 0) {
      session.planHistory.push({ conceptId: concept.id, conceptTitle: concept.title, plan, diagrams, startedAt: new Date().toISOString() });
    }
    const practice = await loadPractice(journeyNode.state, concept.id, session, plan);
    return { session, concept, journeyNode, memories, plan, modelPrompt, diagrams, log: () => {}, practice };
  }

  // ── Checkpoint state — advance via whatIsNext ─────────────────────────────────
  const move = whatIsNext({
    currentNode:     { conceptId: concept.id, state: journeyNode.state, goTo: journeyNode.goTo, cameFrom: journeyNode.cameFrom },
    supportedPhases: concept.supportedPhases ?? [],
    resuming:        false,
  });

  // Validate the Learn plan before consuming a pending diagnosis.
  const pendingLesson = journeyNode.state === CS.NEEDS_LEARNING
    ? buildConceptPlan(concept, CS.LEARNING) : undefined;
  if (pendingLesson && !pendingLesson.plan.length) throw new Error('The Learn plan has no steps.');

  if (move.updateToCurrentNode) {
    await lp.patch(`/journey-nodes/${journeyNode.id}`, move.updateToCurrentNode);
    Object.assign(journeyNode, move.updateToCurrentNode);
  }

  // Redirect to next concept (go-to-next-concept or go-to-origin)
  if (move.nextConceptId) {
    const nextNodes = await lp.get<JourneyNode[]>(
      `/journey-nodes?journeyId=${journeyNode.journeyId}&conceptId=${move.nextConceptId}`,
    );
    const nextNode = nextNodes[0];
    if (nextNode) {
      const wouldResetPending = nextNode.state === CS.NEEDS_LEARNING
        && move.updateToNextNode?.state === CS.NOT_ASSESSED;
      if (move.updateToNextNode && !wouldResetPending) {
        await lp.patch(`/journey-nodes/${nextNode.id}`, move.updateToNextNode);
        Object.assign(nextNode, move.updateToNextNode);
      }
      return buildContext(studentId, move.nextConceptId, nextNode.id, originTopicId, garagePreview);
    }
  }

  // advance-state: node state already updated above; create fresh session for new phase
  const { plan, models, diagrams } = pendingLesson ?? buildConceptPlan(concept, journeyNode.state);
  const modelPrompt = buildModelPrompt(models);
  const session = await createSession(studentId, conceptId, journeyNodeId, journeyNode.state, undefined, originTopicId, garagePreview, concept.teacher);
  const previous=(await lp.get<Session[]>(`/students/${studentId}/sessions?conceptId=${conceptId}&status=completed`))
    .filter(s=>s.journeyNodeId===journeyNodeId&&s.status==='completed')
    .sort((a,b)=>sessionActivity(b)-sessionActivity(a))[0];
  if(previous){
    session.notebookId=previous.notebookId??previous.id;
    await lp.patch(`/sessions/${session.id}`,{notebookId:session.notebookId});
  }
  session.planHistory.push({ conceptId: concept.id, conceptTitle: concept.title, plan, diagrams, startedAt: new Date().toISOString() });
  const practice = await loadPractice(journeyNode.state, concept.id, session, plan);

  return { session, concept, journeyNode, memories, plan, modelPrompt, diagrams, log: () => {}, practice };
}

/**
 * Load the unassigned bank from the preview or saved plan for this phase.
 * Only concepts without Garage sources fall back to questions/<state>.json.
 */
export async function loadPractice(state: ConceptState, conceptId: string, session: Session, plan: PlanStep[]=[]): Promise<PracticeExercise | undefined> {
  const linked=new Set(plan.flatMap(s=>s.card?[s.card.id]:[]));
  function exercise(questions:Question[]){
    const bank=questions.filter(q=>!linked.has(q.id));
    return bank.length?new PracticeExercise(bank,session.questionProgress??[],session.id):undefined;
  }
  const phase=phaseForState(state);
  const snapshot=session.garagePreview;
  const concept=snapshot?null:await cms.get<Concept>(`/garage/concepts/${conceptId}`);
  const sources=snapshot?(snapshot.plans??[snapshot]):concept?.garagePlans;
  if(sources){
    const saved=sources.find(p=>p.nodeId===conceptId&&p.phase===phase);
    return exercise(saved?.questions??[]);
  }
  if (!hasStateQuestionsJson(conceptId, state)) return undefined;
  const questions = loadStateQuestionsFromJson(conceptId, state);
  return exercise(questions);
}

export async function createSession(
  studentId:              string,
  conceptId:              string,
  journeyNodeId:          string,
  state:                  ConceptState,
  observationToStartWith?: string,
  originTopicId?:          string | null,
  garagePreview?: import('./types.js').GaragePreview,
  teacher?: Concept['teacher'],
): Promise<Session> {
  const now = new Date().toISOString();
  return lp.post<Session>('/sessions', {
    ...(teacher ? {teacher} : {}),
    ...(garagePreview ? {garagePreview} : {}),
    ...(observationToStartWith ? { observationToStartWith } : {}),
    ...(originTopicId         ? { originTopicId }          : {}),
    studentId, conceptId, journeyNodeId,
    // A live handoff is already in progress. Resume it even if the connection
    // drops before the destination teacher produces the first response.
    status: observationToStartWith ? 'started' : 'initialised',
    conceptStateAtStart: state, conceptStateAtEnd: null,
    teachingPlan: { content: '', createdAt: now, updatedAt: now },
    planHistory: [],
    history: [], memory: [], createdAt: now, endedAt: null,
  });
}
