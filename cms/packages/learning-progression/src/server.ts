import type {Route} from './models/learning-journey-topic.js';
import {registerAssessments} from './assessment/routes.js';
import {Evaluations} from './assessment/store.js';
import express from 'express';
import { readFileSync } from 'fs';
import { resolve, dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { connectDb } from './db.js';
import { LearningJourney, LearningJourneyNode, LearningJourneyTopic, Session, Memory } from './models/index.js';
import {
  selectNextConcept, nextStateFor,
  sessionActivity, withSessionActivity, resumableSession,
  isTerminalForConcept,
  type ConceptSummary,
  type NodeSummary,
  type NextLearningResult,
} from '@prodigy/progression';

const __dirname = dirname(fileURLToPath(import.meta.url));

const app  = express();
const PORT = Number(process.env.PORT ?? 32002);

// Canvas sends authenticated requests from its own origin. Handle preflight
// before routes so errors and successful responses both remain readable.
app.use((_req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  next();
});
app.options('*', (_req, res) => { res.sendStatus(204); });

app.use(express.json({limit:'2mb'}));

type AsyncHandler = (req: express.Request, res: express.Response, next: express.NextFunction) => Promise<unknown>;
function wrap(fn: AsyncHandler): express.RequestHandler {
  return (req, res, next) => fn(req, res, next).catch(next);
}

// ── Student image uploads (stored by agent) ────────────────────────────────────

const IMAGE_DIR = join(__dirname, '../../../../agent/tmp/images');
const AUDIO_DIR = join(__dirname, '../../../../agent/tmp/audio');
app.use('/image-uploads', express.static(IMAGE_DIR));
app.use('/audio-uploads', express.static(AUDIO_DIR));

// ── Admin UI ───────────────────────────────────────────────────────────────────

function readAdminHtml(file='admin.html') {
  try {
    return readFileSync(resolve(__dirname, file), 'utf8');        // dev (src/)
  } catch {
    return readFileSync(resolve(__dirname, '../src',file), 'utf8'); // prod (dist/)
  }
}
// Read on every request so HTML changes take effect without a server restart.
app.get('/admin.css', (_req,res)=>res.type('css').send(readAdminHtml('admin.css')));
app.get('/admin', (_req, res) => res.type('html').send(readAdminHtml()));

// ── Health ─────────────────────────────────────────────────────────────────────

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// ── Learning journeys ──────────────────────────────────────────────────────────

app.get('/students/:studentId/journeys', wrap(async (req, res) => {
  const journeys = await LearningJourney.find({ studentId: req.params.studentId });
  res.json(journeys);
}));

app.post('/students/:studentId/journeys', wrap(async (req, res) => {
  const journey = await LearningJourney.create({ ...req.body, studentId: req.params.studentId });
  res.status(201).json(journey);
}));

app.get('/journeys/:id/nodes', wrap(async (req, res) => {
  const nodes = await LearningJourneyNode.find({ journeyId: req.params.id }).sort({ order: 1 });
  res.json(nodes);
}));

// ── Service constants ──────────────────────────────────────────────────────────

const CMS_URL_LP = process.env['CMS_URL'] ?? 'http://localhost:32001';
const LP_SERVICE_SECRET = process.env['LP_SERVICE_SECRET'] ?? '';

function checkServiceAuth(req: express.Request, res: express.Response): boolean {
  if (!LP_SERVICE_SECRET) return true; // not configured — dev mode, allow
  const provided = req.headers['x-service-secret'];
  if (provided !== LP_SERVICE_SECRET) {
    res.status(403).json({ error: 'Invalid service secret' });
    return false;
  }
  return true;
}

async function cmsGetRaw(path: string): Promise<any> {
  const r = await fetch(`${CMS_URL_LP}${path}`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`CMS ${path} → ${r.status}`);
  return r.json();
}

registerAssessments(app,IMAGE_DIR,checkServiceAuth,cmsGetRaw);

// ── Class assignment sync (called by ERP) ──────────────────────────────────────

/**
 * PUT /students/:studentId/class-assignments/:classId
 * Body: { assignments: Array<{ subjectId: string; topicId: string }>, revision: number }
 *
 * Idempotent: upserts subject journeys and journey topics using unique indexes.
 * Removes this classId as a source from topics that are no longer selected.
 * Topics with no remaining sources are hidden from selection but not deleted.
 *
 * `revision` prevents an older retry from overwriting a newer selection.
 * Each journey-topic document caches the last seen revision per classId.
 */
app.put('/students/:studentId/class-assignments/:classId', wrap(async (req, res) => {
  if (!checkServiceAuth(req, res)) return;

  const { studentId, classId } = req.params;
  const { assignments, revision } = req.body as {
    assignments?: Array<{ subjectId: string; topicId: string }>;
    revision?: number;
  };

  if (!Array.isArray(assignments)) {
    return res.status(400).json({ error: 'assignments must be an array' });
  }

  // Validate all topic→subject memberships via CMS
  const validatedAssignments: Array<{ subjectId: string; topicId: string } & Partial<Route>> = [];
  for (const a of assignments) {
    if (typeof a.subjectId !== 'string' || typeof a.topicId !== 'string') continue;
    try {
      const subjectInfo = await cmsGetRaw(`/garage/topics/${encodeURIComponent(a.topicId)}/subject`);
      if (subjectInfo.subjectId !== a.subjectId) {
        return res.status(400).json({
          error: `Topic '${a.topicId}' belongs to subject '${subjectInfo.subjectId}', not '${a.subjectId}'`,
        });
      }
      validatedAssignments.push(a);
    } catch (err: any) {
      return res.status(400).json({ error: `Invalid topicId '${a.topicId}': ${err.message}` });
    }
  }

  let created = 0;
  let updated = 0;

  // Group by subjectId
  const bySubject = new Map<string, string[]>();
  for (const a of validatedAssignments) {
    if (!bySubject.has(a.subjectId)) bySubject.set(a.subjectId, []);
    bySubject.get(a.subjectId)!.push(a.topicId);
  }

  for (const [subjectId, topicIds] of bySubject) {
    // Find or create the journey (unique on studentId + subjectId)
    let journey = await LearningJourney.findOne({ studentId, subjectId });
    if (!journey) {
      try {
        journey = await LearningJourney.create({ studentId, subjectId, objective: `Learn ${subjectId}` });
      } catch (err: any) {
        // Race: another request created it
        journey = await LearningJourney.findOne({ studentId, subjectId });
        if (!journey) throw err;
      }
    }

    for (const topicId of topicIds) {
      const existing = await LearningJourneyTopic.findOne({ journeyId: journey.id, topicId });
      if (!existing) {
        try {
          await LearningJourneyTopic.create({ journeyId: journey.id, topicId, sourceClassIds: [classId] });
          created++;
        } catch (err: any) {
          // Race: inserted by concurrent request — add classId as source
          await LearningJourneyTopic.updateOne(
            { journeyId: journey.id, topicId },
            { $addToSet: { sourceClassIds: classId } }
          );
          updated++;
        }
      } else if (!existing.sourceClassIds.includes(classId)) {
        await LearningJourneyTopic.updateOne(
          { journeyId: journey.id, topicId },
          { $addToSet: { sourceClassIds: classId } }
        );
        updated++;
      }
      const a=validatedAssignments.find(item=>item.topicId===topicId);
      if(a?.objectiveId && a.assessmentId && a.progressionId && a.grade && a.objective){
        const {objectiveId,objective,assessmentId,progressionId,grade,previousTopicId,nextTopicId}=a;
        const route:Route={classId,objectiveId,objective,assessmentId,progressionId,grade,previousTopicId,nextTopicId};
        await LearningJourneyTopic.updateOne({journeyId:journey.id,topicId},{$set:{route}});
        await LearningJourney.updateOne({id:journey.id},{$set:{objective}});
      }
    }
  }

  // Remove this class as a source from topics no longer selected
  const incomingTopicIds = validatedAssignments.map(a => a.topicId);
  const studentJourneys = await LearningJourney.find({ studentId }).lean();
  const journeyIds = studentJourneys.map((j: any) => j.id);

  if (journeyIds.length > 0) {
    await LearningJourneyTopic.updateMany(
      {
        journeyId:      { $in: journeyIds },
        topicId:        { $nin: incomingTopicIds },
        sourceClassIds: classId,
      },
      { $pull: { sourceClassIds: classId } }
    );
  }

  res.json({ created, updated });
}));

// ── Student identity check ─────────────────────────────────────────────────────

/**
 * Verify that the caller may access this student's LP data.
 * We call ERP /me with the caller's Authorization header and check that
 * the returned studentId matches. Adults (teachers/parents) who manage
 * the student are accepted if ERP confirms their identity.
 */
const ERP_URL_LP = process.env['ERP_URL'] ?? 'http://localhost:32005';

async function verifyStudentAccess(req: express.Request, studentId: string): Promise<boolean> {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return false;
  try {
    const r = await fetch(
      `${ERP_URL_LP}/me?studentId=${encodeURIComponent(studentId)}`,
      { headers: { authorization: authHeader }, signal: AbortSignal.timeout(8000) }
    );
    if (!r.ok) return false;
    const body: any = await r.json();
    // ERP returns { type:'student', studentId } or { type:'user', ... }
    // A student may only access their own data; an adult may access any student they manage
    if (body.type === 'student') return body.studentId === studentId;
    if (body.type === 'user') return true; // ERP already verified they manage this student via the ?studentId query
    return false;
  } catch {
    return false;
  }
}

// ── CMS helpers ────────────────────────────────────────────────────────────────

async function cmsGetConcepts(topicId: string): Promise<(ConceptSummary & {title:string})[]> {
  const r = await fetch(`${CMS_URL_LP}/garage/topics/${encodeURIComponent(topicId)}/concepts`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`CMS concepts for topic '${topicId}' → ${r.status}`);
  const docs: any[] = await r.json();
  return docs.map((d: any) => ({
    id:              d.id,
    title:           d.title ?? "",
    order:           d.order ?? 0,
    supportedPhases: Array.isArray(d.supportedPhases) ? d.supportedPhases : [],
    tieBreakId:      d.id,
  }));
}

async function cmsGetTopicTitle(topicId: string): Promise<string> {
  try {
    const r = await fetch(`${CMS_URL_LP}/garage/nodes/${encodeURIComponent(topicId)}`, { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return topicId;
    const d: any = await r.json();
    return d.title ?? topicId;
  } catch { return topicId; }
}

function chooseConcept(topicId:string,concepts:ConceptSummary[],nodes:NodeSummary[],assessmentId?:string):NextLearningResult{
  const byId=new Map(nodes.map(n=>[n.conceptId,n]));
  const result=selectNextConcept(topicId,concepts,byId,nodes);
  if(!assessmentId||result.status!=='continue'||result.state!=='not_assessed')return result;
  // Keep active lessons, diagnoses and detours. Only change the fresh concept fallback.
  const fresh=concepts.filter(c=>(byId.get(c.id)?.state??'not_assessed')==='not_assessed');
  const entry=fresh.find(c=>c.id===assessmentId&&c.supportedPhases.includes('assess'));
  if(fresh.length===concepts.length&&!entry)return {status:'unavailable',reason:'The first assessment is being prepared.'};
  const first=entry??fresh[0];
  return first&&!result.isPrereqHop?{...result,conceptId:first.id}:result;
}

async function resolveTopicContinuation(topicId:string, nodes:any[], sessions:any[],assessmentId?:string) {
  const concepts=await cmsGetConcepts(topicId);
  const enriched=withSessionActivity(nodes,sessions);
  const result=chooseConcept(topicId,concepts,enriched,assessmentId);
  if(result.status!=='continue')return result;
  if(assessmentId){
    const target=await cmsGetRaw('/garage/concepts/'+encodeURIComponent(result.conceptId));
    const state=['clarity','mastered'].includes(result.state)?nextStateFor(result.state,target.supportedPhases):result.state;
    const phase=state==='assessing'||(state==='not_assessed'&&target.supportedPhases.includes('assess'))?'assess':
      state==='not_assessed'||state==='needs_learning'||state==='learning'?'learn':
      state==='mastering'?'master':'getExamReady';
    if(!target.garagePlans?.some((p:{phase:string})=>p.phase===phase))
      return {status:'unavailable' as const,reason:'Your progress is saved. The next lesson on “'+target.title+'” is being prepared.'};
  }
  const node=enriched.find(n=>n.conceptId===result.conceptId);
  return {status:'continue' as const,topicId,conceptId:result.conceptId,state:result.state,resumeSessionId:node?resumableSession(sessions,node)?.id??null:null};
}

// ── LP Home ───────────────────────────────────────────────────────────────────

/**
 * GET /students/:studentId/home
 *
 * Returns:
 * - subjects: journeys with their assigned topics and per-topic status
 * - continueWith: the suggested next concept (from most recently active topic)
 */
app.get('/students/:studentId/home', wrap(async (req, res) => {
  const { studentId } = req.params;

  if (!await verifyStudentAccess(req, studentId)) {
    return res.status(403).json({ error: 'Access denied' });
  }

  const journeys = await LearningJourney.find({ studentId }).lean();
  if (journeys.length === 0) {
    return res.json({ subjects: [], continueWith: null });
  }

  const journeyIds = journeys.map((j: any) => j.id);

  // Load all nodes and journey topics in one pass
  const allNodes: any[] = await LearningJourneyNode.find({ journeyId: { $in: journeyIds } }).lean();
  // For each journey, load assigned topics and compute status
  const groups = await Promise.all(
    journeys.map(async (journey: any) => {
      const allNodesByConceptId=new Map(allNodes.filter(n=>n.journeyId===journey.id).map(n=>[n.conceptId,n]));
      const jTopics: any[] = await LearningJourneyTopic.find({ journeyId: journey.id }).sort({ assignedAt: 1 }).lean();
      // Only show topics with at least one source class
      const activeTopics = jTopics.filter((jt: any) => jt.sourceClassIds.length > 0);

      const topicsWithStatus = await Promise.all(
        activeTopics.map(async (jt: any) => {
          const route:Route|undefined=jt.sourceClassIds.includes(jt.route?.classId)?jt.route:undefined;
          let status: 'not_started' | 'in_progress' | 'completed' | 'unavailable' = 'not_started';
          let conceptCount = 0;
          let firstConceptId:string|undefined;
          let stops: {conceptId:string;title:string;complete:boolean}[] = [];
          try {
            const concepts = await cmsGetConcepts(jt.topicId);
            conceptCount = concepts.length;
            if (concepts.length === 0) {
              status = 'unavailable';
            } else {
              const nodeMap = new Map<string, NodeSummary>(
                concepts
                  .map(c => allNodesByConceptId.get(c.id))
                  .filter(Boolean)
                  .map(n => [n.conceptId, {
                    conceptId: n.conceptId, topicId: n.topicId, state: n.state,
                    lastActivity: n.lastActivity, cameFrom: n.cameFrom, preReqToLearn: n.preReqToLearn,
                  }])
              );
              stops = [...concepts].sort((a,b)=>a.order-b.order || a.id.localeCompare(b.id)).map(c=>({
                conceptId:c.id, title:c.title, complete:isTerminalForConcept(nodeMap.get(c.id)?.state,c.supportedPhases),
              }));
              const allDone = stops.every(stop=>stop.complete);
              const anyStarted = concepts.some(c => nodeMap.has(c.id) && nodeMap.get(c.id)!.state !== 'not_assessed');
              status = allDone ? 'completed' : anyStarted ? 'in_progress' : 'not_started';
              if(status==='not_started'){
                const first=chooseConcept(jt.topicId,concepts,[...nodeMap.values()],route?.assessmentId);
                if(first.status==='continue')firstConceptId=first.conceptId;
                else if(first.status==='unavailable')status='unavailable';
              }
            }
          } catch {
            status = 'unavailable';
          }
          return {
            topicId:        jt.topicId,
            sourceClassIds: jt.sourceClassIds,
            assignedAt:     jt.assignedAt,
            status,
            conceptCount,
            stops,
            firstConceptId,assessmentId:route?.assessmentId,previousTopicId:route?.previousTopicId,grade:route?.grade,
          };
        })
      );

      return {
        subjectId: journey.subjectId,
        journeyId: journey.id,
        topics:    topicsWithStatus,
      };
    })
  );

  const completed=new Set(groups.flatMap(g=>g.topics.filter(t=>t.status==='completed').map(t=>t.topicId)));
  const subjects=groups.map(g=>({...g,topics:g.topics.filter(t=>!t.previousTopicId||completed.has(t.previousTopicId)||t.sourceClassIds.length>1)}))
    .filter(g=>g.topics.length);
  const activeGrade=subjects.findIndex(g=>g.topics.some(t=>t.previousTopicId&&completed.has(t.previousTopicId)&&t.status!=='completed'));
  if(activeGrade>0)subjects.unshift(...subjects.splice(activeGrade,1));

  // Rank previously visited assigned topics by actual conversation activity.
  // Missing node timestamps must not hide unfinished sessions.
  const sessions:any[]=await Session.find({studentId}).lean();
  const ranked: {topicId:string;journeyId:string;activity:number;assessmentId?:string}[]=[];
  for(const subject of subjects){
    for(const topic of subject.topics.filter(t=>t.status==='in_progress')){
      const journeyNodes=allNodes.filter(n=>n.journeyId===subject.journeyId);
      const concepts=await cmsGetConcepts(topic.topicId).catch(()=>[]);
      const ids=new Set(concepts.map(c=>c.id));
      const enriched=withSessionActivity(journeyNodes,sessions);
      const activity=Math.max(0,...enriched.filter(n=>ids.has(n.conceptId)).map(n=>new Date(n.lastActivity??0).getTime()),...sessions.filter(s=>s.originTopicId===topic.topicId&&journeyNodes.some(n=>n.id===s.journeyNodeId)).map(sessionActivity));
      if(activity>0)ranked.push({topicId:topic.topicId,journeyId:subject.journeyId,activity,assessmentId:topic.assessmentId});
    }
  }
  ranked.sort((a,b)=>b.activity-a.activity||a.topicId.localeCompare(b.topicId));
  let continueWith:any=null;
  for(const topic of ranked){
    const result=await resolveTopicContinuation(topic.topicId,allNodes.filter(n=>n.journeyId===topic.journeyId),sessions,topic.assessmentId);
    if(result.status==='continue'){continueWith=result;break;}
  }

  res.json({ subjects, continueWith });
}));

// ── LP topic-next ─────────────────────────────────────────────────────────────

/**
 * GET /students/:studentId/topics/:topicId/next
 *
 * Returns NextLearning:
 *   { status: 'continue', topicId, conceptId, state, resumeSessionId }
 *   { status: 'completed' }
 *   { status: 'unavailable', reason }
 *
 * GET only — never creates nodes, sessions, or state transitions.
 */
app.get('/students/:studentId/topics/:topicId/next', wrap(async (req, res) => {
  const { studentId, topicId } = req.params;

  if (!await verifyStudentAccess(req, studentId)) {
    return res.status(403).json({ error: 'Access denied' });
  }

  // Verify topic is actively assigned to this student
  const journeys = await LearningJourney.find({ studentId }).lean();
  const journeyIds = journeys.map((j: any) => j.id);
  const jt = await LearningJourneyTopic.findOne({
    journeyId:      { $in: journeyIds },
    topicId,
    sourceClassIds: { $not: { $size: 0 } },
  }).lean();
  if (!jt) return res.status(403).json({ error: 'Topic not assigned to this student' });

  const [nodes,sessions]=await Promise.all([
    LearningJourneyNode.find({journeyId:jt.journeyId}).lean(),
    Session.find({studentId}).lean(),
  ]);
  const route=jt.route&&jt.sourceClassIds.includes(jt.route.classId)?jt.route:undefined;
  async function sibling(id:string){
    const other=await LearningJourneyTopic.findOne({journeyId:{$in:journeyIds},topicId:id,sourceClassIds:route!.classId}).lean();
    if(!other)return {status:'unavailable' as const,reason:'This topic is not assigned.'};
    return resolveTopicContinuation(id,await LearningJourneyNode.find({journeyId:other.journeyId}).lean(),sessions,other.route?.assessmentId);
  }
  if(route?.previousTopicId&&jt.sourceClassIds.length===1&&(await sibling(route.previousTopicId)).status!=='completed')
    return res.json({status:'unavailable',reason:'Finish the previous topic first.'});
  const current=await resolveTopicContinuation(topicId,nodes,sessions,route?.assessmentId);
  if(route&&current.status==='completed')return res.json(route.nextTopicId?await sibling(route.nextTopicId):current);
  if(current.status!=='completed')return res.json(current);
  // Leaf assignments still belong to the same subject journey. Continue only
  // through actively assigned topics, never arbitrary CMS siblings.
  const assigned=await LearningJourneyTopic.find({journeyId:jt.journeyId,sourceClassIds:{$not:{$size:0}}}).sort({assignedAt:1,topicId:1}).lean();
  for(const topic of assigned){
    if(topic.topicId===topicId||topic.route?.previousTopicId)continue;
    const next=await resolveTopicContinuation(topic.topicId,nodes,sessions,topic.route?.assessmentId);
    if(next.status==='continue')return res.json(next);
  }
  res.json(current);
}));

// ── Journey nodes ──────────────────────────────────────────────────────────────

app.get('/journey-nodes', wrap(async (req, res) => {
  const filter: Record<string, unknown> = {};
  if (req.query['journeyId']) filter['journeyId'] = req.query['journeyId'];
  if (req.query['conceptId']) filter['conceptId'] = req.query['conceptId'];
  const nodes = await LearningJourneyNode.find(filter).sort({ order: 1 });
  res.json(nodes);
}));

app.get('/journey-nodes/:id', wrap(async (req, res) => {
  const node = await LearningJourneyNode.findOne({ id: req.params.id });
  if (!node) return res.status(404).json({ error: 'Not found' });
  res.json(node);
}));

app.post('/journey-nodes', wrap(async (req, res) => {
  const node = await LearningJourneyNode.create(req.body);
  res.status(201).json(node);
}));

app.patch('/journey-nodes/:id', wrap(async (req, res) => {
  const node = await LearningJourneyNode.findOneAndUpdate(
    { id: req.params.id },
    { $set: req.body },
    { new: true },
  );
  if (!node) return res.status(404).json({ error: 'Not found' });
  res.json(node);
}));

// ── Sessions ───────────────────────────────────────────────────────────────────

app.get('/students/:studentId/sessions', wrap(async (req, res) => {
  const filter: Record<string, unknown> = { studentId: req.params.studentId };
  if (req.query['conceptId']) filter['conceptId'] = req.query['conceptId'];
  if (req.query['status'])    filter['status']    = req.query['status'];
  const sessions = await Session.find(filter).sort({ createdAt: -1 });
  res.json(sessions);
}));

app.post('/sessions', wrap(async (req, res) => {
  const session = await Session.create(req.body);
  res.status(201).json(session);
}));

app.get('/sessions/:id', wrap(async (req, res) => {
  const session = await Session.findOne({ id: req.params.id });
  if (!session) return res.status(404).json({ error: 'Not found' });
  res.json(session);
}));

app.patch('/sessions/:id', wrap(async (req, res) => {
  const session = await Session.findOneAndUpdate(
    { id: req.params.id },
    { $set: req.body },
    { new: true },
  );
  if (!session) return res.status(404).json({ error: 'Not found' });
  res.json(session);
}));

app.post('/sessions/:id/messages', wrap(async (req, res) => {
  const session = await Session.findOneAndUpdate(
    { id: req.params.id },
    { $push: { history: req.body } },
    { new: true },
  );
  if (!session) return res.status(404).json({ error: 'Not found' });
  res.json(session);
}));

// ── Memory ─────────────────────────────────────────────────────────────────────

app.get('/students/:studentId/memories', wrap(async (req, res) => {
  const filter: Record<string, unknown> = { studentId: req.params.studentId };
  if (req.query['conceptId']) filter['context.conceptId'] = req.query['conceptId'];
  const memories = await Memory.find(filter).sort({ lastAccessedAt: -1 });
  res.json(memories);
}));

app.post('/students/:studentId/memories', wrap(async (req, res) => {
  const memory = await Memory.create({ ...req.body, studentId: req.params.studentId });
  res.status(201).json(memory);
}));

// ── Student directory ──────────────────────────────────────────────────────────

app.get('/students', wrap(async (_req, res) => {
  const studentIds = await LearningJourney.distinct('studentId') as string[];
  const result = await Promise.all(studentIds.map(async (studentId) => {
    const [journeyCount, sessionCount, memoryCount, lastSession] = await Promise.all([
      LearningJourney.countDocuments({ studentId }),
      Session.countDocuments({ studentId }),
      Memory.countDocuments({ studentId }),
      Session.findOne({ studentId }).sort({ createdAt: -1 }).select('createdAt').lean(),
    ]);
    return { studentId, journeyCount, sessionCount, memoryCount, lastActivityAt: (lastSession as any)?.createdAt ?? null };
  }));
  res.json(result);
}));

app.delete('/students/:studentId/all', wrap(async (req, res) => {
  const { studentId } = req.params;
  const journeys   = await LearningJourney.find({ studentId }).lean();
  const journeyIds = journeys.map((j: any) => j.id);
  const [nodes, journeyTopics, sessions, memories, evaluations] = await Promise.all([
    LearningJourneyNode.deleteMany({ journeyId: { $in: journeyIds } }),
    LearningJourneyTopic.deleteMany({ journeyId: { $in: journeyIds } }),
    Session.deleteMany({ studentId }),
    Memory.deleteMany({ studentId }),
    Evaluations.deleteMany({ studentId }),
  ]);
  // Retain journey IDs until their children are removed so retries can find them.
  const deletedJourneys = await LearningJourney.deleteMany({studentId, id:{$in:journeyIds}});
  res.json({
    deleted: {
      evaluations: evaluations.deletedCount,
      journeys:      deletedJourneys.deletedCount,
      nodes:         nodes.deletedCount,
      journeyTopics: journeyTopics.deletedCount,
      sessions:      sessions.deletedCount,
      memories:      memories.deletedCount,
    },
  });
}));

// ── Error handler ──────────────────────────────────────────────────────────────

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err.message);
  res.status(500).json({ error: err.message });
});

// ── Start ──────────────────────────────────────────────────────────────────────

async function main() {
  await connectDb();
  app.listen(PORT, () => {
    console.log(`Prodigy Learning Progression running on http://localhost:${PORT}`);
  });
}

main().catch(console.error);
