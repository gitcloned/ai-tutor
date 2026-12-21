import { CS, type AssessmentContext } from '@prodigy/types';
import { Session } from '../models/index.js';
import { attempts, sessionSnapshot, type Snapshot } from './evidence.js';
import { TopicEvaluator } from './evaluator.js';
import { AssessmentStore, Evaluations } from './store.js';

interface Request {
  sessionId: string;
  topicId: string;
  assessmentNodeId: string;
  snapshot?: Snapshot;
  force?: boolean;
}

export class AssessmentService {
  private readonly running = new Map<string, Promise<unknown>>();
  private readonly store = new AssessmentStore();

  constructor(private evaluator: TopicEvaluator, private getContext: (topic: string) => Promise<AssessmentContext>) { }

  async evaluate(input: Request) {
    if (![input?.sessionId, input?.assessmentNodeId, input?.topicId].every(v => typeof v === 'string' && /^[\w-]+$/.test(v)))
      throw new Error('Expected sessionId, assessmentNodeId and topicId');
    const key = JSON.stringify([input.sessionId, input.topicId, input.assessmentNodeId]);
    const active = this.running.get(key);
    if (active) return active;
    const task = this.run(input).finally(() => this.running.delete(key));
    this.running.set(key, task);
    return task;
  }

  private async run({ sessionId, topicId, assessmentNodeId, snapshot, force }: Request) {
    const session = await Session.findOne({ id: sessionId, conceptId: assessmentNodeId }).lean();
    if (!session || (session.conceptStateAtStart !== CS.ASSESSING && session.conceptStateAtStart !== CS.NOT_ASSESSED))
      throw Error('Assessment session not found');
    const existing = await Evaluations.findOne({ sessionId }).lean();
    if (existing && existing.topicId !== topicId) throw Error('Topic mismatch');
    if (existing && force !== true) return existing;
    const preview = session.garagePreview as { assessmentContext?: AssessmentContext } | undefined;
    const saved = preview?.assessmentContext;
    const context = saved?.topicId === topicId ? saved : await this.getContext(topicId);
    if (!context.concepts.some(n => n.nodeId === assessmentNodeId && n.topicId === topicId))
      throw Error('Assessment node is outside topic');
    const source = existing ? undefined : snapshot ?? sessionSnapshot(session);
    const answers = existing?.attempts ?? attempts(source!);
    if (!answers.length) throw Error('No completed assessment attempts');
    const assessedAt = existing?.assessedAt ?? new Date(answers.flatMap(a => a.conversation).filter(t => t.role === 'student').at(-1)?.timestamp ?? session.createdAt);
    if (!Number.isFinite(+assessedAt) || +assessedAt > Date.now() + 60000) throw Error('Invalid assessment timestamp');
    const findings = context.concepts.some(n => n.outcomes.length)
      ? await this.evaluator.evaluate(sessionId, context, answers) : [];
    // A student may have been deleted while the model was running.
    if (!await Session.exists({ id: sessionId, studentId: session.studentId })) throw Error('Session no longer exists');
    return this.store.apply({
      studentId: session.studentId, sessionId, topicId, assessmentNodeId,
      assessedAt, evaluatedAt: new Date(), attempts: answers, model: this.evaluator.model
    }, context, findings);
  }
}
