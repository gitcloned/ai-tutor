import {assessmentContext} from './assessment.js';
import {topicGraph} from './graph.js';
import { canonicalMarkdown,dependencyOverview,requiredPlans,type PreviewWarning } from './dependencies.js';
import { deletionReferences } from './references.js';
import { decodeSprite } from './sprites.js';
import { initialTeachers, resolveTeachers } from './teachers.js';
import { Router, type RequestHandler } from 'express';
import mongoose from 'mongoose';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { kinds, validateShape, validateLinks, planErrors, type Kind, type RecordData } from './validation.js';

export const garage: Router = Router();
const dbName = process.env.CONTENT_GARAGE_DB_NAME ?? 'prodigy_cms';
if (dbName === (process.env.DB_NAME ?? 'prodigy')) throw new Error('Content Garage must use a separate database.');
const db = () => mongoose.connection.useDb(dbName, { useCache: true });
const collection = (kind: Kind) => db().collection(`garage_${kind}`);
const contentRoot = fileURLToPath(new URL('../../../../content/', import.meta.url));
const handle = (fn: (req: any, res: any) => Promise<any>): RequestHandler => (req, res, next) => { fn(req, res).catch(next); };
async function allRecords() {
  return Object.fromEntries(await Promise.all(kinds.map(async k => [k, await collection(k).find({}, { projection: { _id: 0 } }).toArray()]))) as Record<Kind, RecordData[]>;
}
garage.get('/sprites/:file', handle(async (req, res) => {
  const file = req.params.file;
  if (!/^[a-z0-9_-]+\.(png|webp)$/i.test(file)) return res.sendStatus(404);
  res.set('X-Content-Type-Options','nosniff');
  if (!/^[a-f0-9]{64}\.png$/.test(file)) {
    return res.sendFile(file,{root:fileURLToPath(new URL('../../../../../canvas/public/images/coach/',import.meta.url))});
  }
  const sprite = await db().collection('garage_sprites').findOne({file});
  if (!sprite) return res.sendStatus(404);
  res.type('png').set('Cache-Control','public, max-age=31536000, immutable').send(Buffer.from(sprite.bytes.buffer));
}));
garage.get('/nodes/:id/graph',handle(async(req,res)=>{
  const graph=await topicGraph(req.params.id,req.query.greenOnly!=='1',async(kind,filter,fields)=>{
    const projection:Record<string,number>={_id:0};
    for(const key of fields??[])projection[key]=1;
    return await collection(kind).find<RecordData>(filter,{projection}).toArray();
  });
  res.json({database:dbName,...graph});
}));
garage.get('/workspace', handle(async (_req, res) => {
  const all=await allRecords();
  res.json({database:dbName,...all,...dependencyOverview(all)});
}));
garage.get('/sources', handle(async (_req, res) => {
  const dirs = await readdir(contentRoot, { withFileTypes: true });
  const sources = await Promise.all(dirs.filter(d => d.isDirectory()).map(async d => {
    const files = await readdir(join(contentRoot, d.name));
    return files.includes('teach.md') || files.includes('probe.md') ? d.name : null;
  }));
  res.json(sources.filter(Boolean).sort());
}));
garage.post('/import', handle(async (req, res) => {
  const { slug, progressionId } = req.body;
  if (typeof slug !== 'string' || !/^[\w-]+$/.test(slug)) return res.status(400).json({ error: 'Select a source concept.' });
  const all = await allRecords();
  if (!all.progressions.some(p => p.id === progressionId)) return res.status(400).json({ error: 'Choose a progression.' });
  const nodeId = randomUUID();
  const conceptId = randomUUID();
  let title = slug.replaceAll('-', ' ');
  const resources: RecordData[] = []; const plans: RecordData[] = [];
  const filenames: Record<string, [string, string]> = { assess: ['probe.md', 'assessing'], learn: ['teach.md', 'learning'], master: ['mastery.md', 'mastering'] };
  for (const [phase, [file, state]] of Object.entries(filenames)) {
    let markdown: string;
    try { markdown = await readFile(join(contentRoot, slug, file), 'utf8'); } catch (e: any) { if (e.code === 'ENOENT') continue; throw e; }
    let questions: any[] = [];
    try { questions = JSON.parse(await readFile(join(contentRoot, slug, 'questions', `${state}.json`), 'utf8')); } catch (e: any) { if (e.code !== 'ENOENT') throw e; }
    const ids: string[] = [];
    for (const q of questions) {
      const id = randomUUID(); ids.push(id);
      resources.push({ id, title: q.stem.slice(0, 100), type: 'question', language: 'en', tags: [slug], data: q });
    }
    plans.push({ id: randomUUID(), title: `${title} · ${phase}`, nodeId, phase, markdown, outline: '', scratchpad: '', questionResources: ids });
  }
  if (!plans.length) return res.status(400).json({ error: 'No supported plans found for this source.' });
  const firstTitle = plans.find(p => p.phase === 'learn')?.markdown.match(/^# (?:Teaching Plan|Teach|Teaching):\s*(.+)$/m)?.[1];
  if (firstTitle) { title = firstTitle; for (const p of plans) p.title = `${title} · ${p.phase}`; }
  const stamp = new Date().toISOString();
  const concept = { id: conceptId, title, resources: resources.map(r => r.id), description: '', updatedAt: stamp };
  const node = { id: nodeId, title, slug, kind: 'concept', progressionId, conceptId, parentId: null, order: all.nodes.filter(n => n.progressionId === progressionId).length, phases: plans.map(p => p.phase), prerequisites: [], resources: concept.resources, updatedAt: stamp };
  if (resources.length) await collection('resources').insertMany(resources.map(r => ({ ...r, updatedAt: stamp })));
  await collection('concepts').insertOne(concept);
  await collection('nodes').insertOne(node);
  await collection('plans').insertMany(plans.map(p => ({ ...p, updatedAt: stamp })));
  res.status(201).json(node);
}));
// A portable file bundle, never a write into the runtime content directory.
garage.get('/export/:id', handle(async (req, res) => {
  const all = await allRecords();
  const progression = all.progressions.find(p => p.id === req.params.id);
  if (!progression) return res.status(404).json({ error: 'Progression not found.' });
  const nodes = all.nodes.filter(n => n.progressionId === progression.id);
  const roots = all.plans.filter(p => nodes.some(n => n.id === p.nodeId));
  const plans = [...new Set(roots.flatMap(plan=>requiredPlans(plan,all)))];
  const included = new Set(nodes.map(n=>n.id));
  const external = all.nodes.filter(n=>!included.has(n.id)&&plans.some(p=>p.nodeId===n.id));
  nodes.push(...external);
  const errors: string[] = [];
  const files: Record<string, string> = {};
  const slugs = new Set<string>();
  for (const n of nodes) errors.push(...validateLinks('nodes', n, all));
  for (const p of plans) errors.push(...validateLinks('plans', p, all));
  if (errors.length) throw new Error(errors.join('\n'));
  for (const node of nodes) {
    if (node.kind !== 'concept') continue;
    const slug = node.slug || node.id;
    if (!/^[\w-]+$/.test(slug) || slugs.has(slug)) { errors.push(`${node.title}: choose a unique file-safe slug.`); continue; }
    slugs.add(slug);
    if (included.has(node.id)) for (const phase of node.phases) if (!plans.some(p => p.nodeId === node.id && p.phase === phase)) errors.push(`${node.title}: missing ${phase} plan.`);
    for (const plan of plans.filter(p => p.nodeId === node.id)) {
      errors.push(...planErrors(plan));
      if (plan.phase === 'getExamReady') { errors.push(`${node.title}: Get exam ready is authorable, but the current file-based runtime has no matching plan loader yet.`); continue; }
      const name = { assess: 'probe', learn: 'teach', master: 'mastery' }[plan.phase as string];
      files[`${slug}/${name}.md`] = canonicalMarkdown(plan,all,true);
      const qs: any[] = [];
      for (const id of plan.questionResources) {
        const resource = all.resources.find(r => r.id === id)!;
        if (resource.type === 'question') qs.push({ ...resource.data, id: resource.id });
        else for (const item of resource.data.items) {
          const question = all.resources.find(r => r.id === item.questionId)!;
          qs.push({ ...question.data, id: question.id, ...(item.points != null ? { score: item.points } : {}), ...(item.timeSeconds != null ? { timeSeconds: item.timeSeconds } : {}) });
        }
      }
      if (new Set(qs.map(q => q.id)).size !== qs.length) errors.push(`${plan.title}: a question is selected more than once.`);
      const state = { assess: 'assessing', learn: 'learning', master: 'mastering' }[plan.phase as string];
      files[`${slug}/questions/${state}.json`] = JSON.stringify(qs.map((q, i) => ({ ...q, order: i + 1 })), null, 2);
    }
  }
  if (!nodes.some(n => n.kind === 'concept')) errors.push('Add at least one concept node.');
  if (errors.length) throw new Error(errors.join('\n'));
  const conceptIds = new Set(nodes.map(n => n.conceptId));
  const resourceIds = new Set(nodes.flatMap(n => n.resources));
  for (const r of all.resources) if (resourceIds.has(r.id) && ['quiz', 'practice-test'].includes(r.type)) for (const item of r.data.items) resourceIds.add(item.questionId);
  res.json({ format: 'prodigy-content-garage/v1', progression, nodes, concepts: all.concepts.filter(c => conceptIds.has(c.id)), resources: all.resources.filter(r => resourceIds.has(r.id)), plans, files });
}));
// ── Assignable nodes for topic picker ────────────────────────────────────────
// Returns all Garage nodes grouped by objective, with pre-computed topicId and
// subjectId so the canvas picker can assign without extra lookups.
garage.get('/assignable', handle(async (_req, res) => {
  const [objectives, progressions, nodes] = await Promise.all([
    db().collection('garage_objectives').find({}).toArray(),
    db().collection('garage_progressions').find({}).toArray(),
    db().collection('garage_nodes').find({}).toArray(),
  ]) as [any[], any[], any[]];

  const nodeById = new Map(nodes.map(n => [n.id, n]));

  function rootOf(id: string): string {
    let cur = nodeById.get(id);
    while (cur?.parentId && cur.groupType !== 'subject') cur = nodeById.get(cur.parentId);
    return cur?.id ?? id;
  }

  function pathOf(id: string): string[] {
    const parts: string[] = [];
    let cur = nodeById.get(id)?.parentId ? nodeById.get(nodeById.get(id).parentId) : null;
    while (cur) { parts.unshift(cur.title || cur.id); cur = cur.parentId ? nodeById.get(cur.parentId) : null; }
    return parts;
  }

  const result = objectives.map(obj => {
    const curricula = progressions.filter(p => p.objectiveId === obj.id)
      .map(({id,title,audience}) => ({id,title,audience}));
    const progIds = new Set(curricula.map(p => p.id));
    const assignable = nodes
      .filter(n => progIds.has(n.progressionId))
      .map(n => ({
        id:        n.id,
        title:     n.title || n.id,
        kind:      n.kind,
        progressionId: n.progressionId,
        parentId:  n.parentId ?? null,
        order:     n.order ?? 0,
        phases:    n.phases ?? [],
        path:      pathOf(n.id),
        topicId:   n.id,
        subjectId: rootOf(n.id),
      }));
    return { id: obj.id, title: obj.title, progressions:curricula, nodes: assignable };
  });

  res.json(result);
}));

// ── Curriculum tree ───────────────────────────────────────────────────────────
// Returns the Garage node hierarchy in the same CurriculumSubject[] shape the
// Canvas label resolver expects. Include leaves and branches so both new leaf
// assignments and existing chapter assignments resolve their labels.
garage.get('/curriculum', handle(async (_req, res) => {
  const nodes = await db().collection('garage_nodes').find({}).toArray() as any[];
  const byId = new Map(nodes.map(n => [n.id, n]));

  // Every Garage node can identify an assignment.
  const topicIds = new Set(
    nodes.map(n => n.id)
  );

  // For each topic, walk up the tree to find its subject root
  const subjectMap = new Map<string, { subjectId: string; title: string; topics: { id: string; title: string }[] }>();
  for (const topicId of topicIds) {
    const topicNode = byId.get(topicId);
    if (!topicNode) continue;
    let cur: any = topicNode;
    let subject: any = cur;
    while (cur) {
      if (cur.groupType === 'subject' || !cur.parentId) { subject = cur; break; }
      cur = byId.get(cur.parentId);
    }
    if (!subjectMap.has(subject.id)) {
      subjectMap.set(subject.id, {
        subjectId: subject.id,
        title: subject.title || subject.id,
        topics: [],
      });
    }
    subjectMap.get(subject.id)!.topics.push({ id: topicNode.id, title: topicNode.title || topicNode.id });
  }

  // Wrap into CurriculumSubject[] shape (one flat strand per subject)
  const curriculum = [...subjectMap.values()].map(s => ({
    subjectId: s.subjectId,
    title: s.title,
    strands: [{ id: s.subjectId, title: s.title, units: [{ id: s.subjectId, title: s.title, topics: s.topics }] }],
  }));
  res.json(curriculum);
}));

// ── Agent adapter routes ──────────────────────────────────────────────────────
// These expose Garage data in the shape the AI tutor agent expects.
// Call sites: /garage/concepts/:id  /garage/topics/:id/concepts  /garage/topics/:id/subject

async function previewPlan(id: string, all = undefined as Awaited<ReturnType<typeof allRecords>> | undefined, allowMissing=false) {
  all ??= await allRecords();
  const plan = all.plans.find(p => p.id === id);
  if (!plan) throw new Error('Lesson plan not found.');
  const errors = [...planErrors(plan), ...validateLinks('plans', plan, all)];
  if (errors.length) throw new Error(errors.join('\n'));
  const questions: any[] = [];
  for (const id of plan.questionResources || []) {
    const resource = all.resources.find(r => r.id === id)!;
    if (resource.type === 'question') questions.push({ ...resource.data, id: resource.id });
    else for (const item of resource.data.items) {
      const question = all.resources.find(r => r.id === item.questionId)!;
      questions.push({ ...question.data, id: question.id, ...(item.points != null ? { score: item.points } : {}) });
    }
  }
  return { id: plan.id, nodeId: plan.nodeId, phase: plan.phase, markdown: canonicalMarkdown(plan,all,false,allowMissing), redirectsResolved:true, questions };
}
// Only offer the two chapters approved for the linear-equations demo.
const boardTopics=['b9-linear-equations-two-variables','b10-pair-of-linear-equations'];
function boardEntry(all:Awaited<ReturnType<typeof allRecords>>,topicId:string){
  if(!boardTopics.includes(topicId))return;
  return all.nodes.filter(n=>n.parentId===topicId&&n.kind==='concept'&&n.phases?.includes('assess'))
    .sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id))
    .find(n=>all.plans.some(p=>p.nodeId===n.id&&p.phase==='assess'));
}

garage.get('/learning-objectives',handle(async(_req,res)=>{
  const all=await allRecords();
  const goal=all.objectives.find(o=>o.id==='demo-board');
  const topics=[];
  for(const topicId of boardTopics){
    const topic=all.nodes.find(n=>n.id===topicId);
    const progression=all.progressions.find(p=>p.id===topic?.progressionId&&p.objectiveId===goal?.id);
    const grade=Number(progression?.audience?.match(/\d+/)?.[0]);
    if(!topic||!progression||!grade)continue;
    let subject=topic;
    while(subject.parentId&&subject.groupType!=='subject'){
      const parent=all.nodes.find(n=>n.id===subject.parentId);
      if(!parent)break;
      subject=parent;
    }
    const entry=boardEntry(all,topicId);
    if(!entry)continue;
    const plan=all.plans.find(p=>p.nodeId===entry.id&&p.phase==='assess')!;
    await previewPlan(plan.id,all,true);
    topics.push({grade,topicId,title:topic.title,subjectId:subject.id,progressionId:progression.id,assessmentId:entry.id});
  }
  res.json(goal&&topics.length?[{id:goal.id,title:goal.title,subject:'Mathematics',topics}]:[]);
}));

async function previewJourney(id: string) {
  const all = await allRecords();
  const selected = await previewPlan(id, all, true);
  const start = all.nodes.find(n => n.id === selected.nodeId)!;
  const siblings=all.nodes.filter(n=>n.progressionId===start.progressionId&&n.kind==='concept'&&(n.parentId===start.parentId||n.id===start.id));
  const included=new Set(siblings.map(n=>n.id));
  const warnings:PreviewWarning[]=[];
  const mandatory=new Set(requiredPlans(all.plans.find(p=>p.id===id)!,all,warnings).map(p=>p.id));
  const plans=[];
  for(const nodeId of included){
    const node=all.nodes.find(n=>n.id===nodeId);
    for(const link of node?.prerequisites??[]){
      if(all.nodes.some(n=>n.id===link.nodeId&&n.kind==='concept'))included.add(link.nodeId);
    }
    for(const p of all.plans.filter(p=>p.nodeId===nodeId)){
      try {
        const gaps:PreviewWarning[]=[];
        const chain=requiredPlans(p,all,gaps);
        const compiled=await previewPlan(p.id,all,true);
        for(const gap of gaps)included.add(gap.to);
        for(const target of chain)included.add(target.nodeId);
        plans.push(compiled);
      }catch(error){
        if(mandatory.has(p.id))throw error;
        // Unrelated drafts must not prevent previewing a valid lesson.
      }
    }
  }
  const nodes=all.nodes.filter(n=>included.has(n.id));
  return {...selected, warnings, assessmentContext:assessmentContext(start.parentId,all.nodes), scopeId:start.parentId || start.id,
    nodes:nodes.map(n=>({teacher:resolveTeachers(n,all.nodes,all.teachers).teacher,id:n.id,slug:n.slug,title:n.title,topic:n.parentId,order:n.order ?? 0,supportedPhases:n.phases ?? [],nextConcepts:[]})), plans};
}
garage.get('/plans/:id/preview', handle(async (req, res) => res.json(await previewJourney(req.params.id))));
// Desktop previews consume a snapshot once. A device grant can fetch only
// its saved plan, with a fresh warning check and a new test learner per scan.
for (const device of [false,true]) {
  const route=device?'/plans/:id/device-ticket':'/plans/:id/preview-ticket';
  garage.post(route, handle(async (req, res) => {
    res.set('Cache-Control','no-store');
    const snapshot = await previewJourney(req.params.id);
    if(snapshot.warnings.length && JSON.stringify(req.body?.acceptedWarnings)!==JSON.stringify(snapshot.warnings)){
      return res.json({warnings:snapshot.warnings});
    }
    const ticket = (device?'qr.':'') + randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + (device?15:2)*60_000);
    const tickets = db().collection('garage_preview_tickets');
    await tickets.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    const grant=device?{planId:req.params.id,warnings:snapshot.warnings}:{snapshot};
    await tickets.insertOne({ticket,expiresAt,...grant});
    res.json(device?{ticket,expiresAt}:{ticket});
  }));
}
garage.post('/preview-tickets/redeem', handle(async (req, res) => {
  res.set('Cache-Control','no-store');
  const ticket=req.body?.ticket;
  if(typeof ticket!=='string')return res.status(400).json({error:'Missing preview ticket.'});
  const tickets=db().collection('garage_preview_tickets');
  const active={ticket,expiresAt:{$gt:new Date()}};
  if(ticket.startsWith('qr.')){
    const grant=await tickets.findOne(active);
    if(!grant)return res.status(403).json({error:'QR code expired. Create a new QR code in Garage.'});
    const snapshot=await previewJourney(grant.planId);
    if(snapshot.warnings.length && JSON.stringify(snapshot.warnings)!==JSON.stringify(grant.warnings)){
      return res.status(409).json({error:'The lesson has new warnings. Review them in Garage using Try on device.'});
    }
    return res.json(snapshot);
  }
  const record=await tickets.findOneAndDelete(active);
  if(!record)return res.status(403).json({error:'Preview link expired or was already used. Save and try again from Garage.'});
  res.json(record.snapshot);
}));

garage.get('/nodes/:id/teachers', handle(async (req, res) => {
  const nodes = await collection('nodes').find<RecordData>({}).toArray();
  const node = nodes.find(n => n.id === req.params.id);
  if (!node) return res.status(404).json({error:'Node not found'});
  res.json(resolveTeachers(node, nodes, await collection('teachers').find<RecordData>({}).toArray()));
}));

garage.get('/nodes/:id', handle(async (req, res) => {
  const node = await db().collection('garage_nodes').findOne({ id: req.params.id });
  if (!node) return res.status(404).json({ error: 'Node not found' });
  res.json({ id: node.id, title: node.title });
}));

garage.get('/concepts/:id', handle(async (req, res) => {
  const nodes = db().collection('garage_nodes');
  const node = await nodes.findOne<RecordData>({ id: req.params.id });
  if (!node) return res.status(404).json({ error: 'Not found' });
  const records = await allRecords();
  const entryAssessment=boardEntry(records,node.parentId)?.id===node.id;
  const savedPlans = [];
  for (const p of records.plans.filter(p => p.nodeId === node.id)) { try { savedPlans.push(await previewPlan(p.id,records,entryAssessment&&p.phase==='assess')); } catch { /* unavailable when requested */ } }
  // Next sibling by order (used by session-manager for goTo link)
  const nextSibling = await nodes.findOne(
    { parentId: node.parentId, kind: 'concept', order: { $gt: node.order } },
    { sort: { order: 1 } },
  );
  res.json({
    id:               node.id,
    slug:             node.slug ?? node.id,
    title:            node.title,
    topic:            node.parentId,
    supportedPhases:  node.phases ?? [],
    teacher: resolveTeachers(node, records.nodes, records.teachers).teacher,
    garagePlans: savedPlans,
    entryAssessment,
    garageAliases:Object.fromEntries(records.nodes.filter(n=>n.progressionId===node.progressionId).map(n=>[n.slug||n.id,n.id])),
    nextConcepts:     nextSibling ? [nextSibling.id] : [],
    prerequisites:    node.prerequisites ?? [],
  });
}));

garage.get('/topics/:id/assessment-context', handle(async (req,res)=>{
  const nodes = collection('nodes');
  const fields = {projection:{_id:0,id:1,title:1,parentId:1,kind:1,groupType:1,order:1,
    prerequisites:1,learningOutcomes:1,outcomeMappings:1,outline:1}};
  const children = await nodes.find<RecordData>({parentId:req.params.id,kind:'concept'},fields).toArray();
  if (!children.length) return res.sendStatus(404);
  const ids = children.flatMap(n => (n.prerequisites ?? []).map((p:{nodeId:string})=>p.nodeId));
  const all = new Map(children.map(n=>[n.id,n]));
  let missing = [...new Set([...ids,req.params.id])];
  while (missing.length) {
    const rows = await nodes.find<RecordData>({id:{$in:missing}},fields).toArray();
    for (const row of rows) all.set(row.id,row);
    missing = [...new Set(rows.map(n=>n.parentId).filter(id=>id && !all.has(id)))];
  }
  res.json(assessmentContext(req.params.id,[...all.values()]));
}));

garage.get('/topics/:id/concepts', handle(async (req, res) => {
  // An assignment is a Garage node: a leaf teaches itself; a branch teaches
  // its descendants in hierarchy order. Keep existing chapter assignments valid.
  const all = await db().collection('garage_nodes').find({}).toArray();
  const nodes: any[] = [];
  const seen = new Set<string>();
  function visit(id: string) {
    if (seen.has(id)) return;
    seen.add(id);
    const node = all.find(n => n.id === id);
    if (!node) return;
    if (node.kind === 'concept') { nodes.push(node); return; }
    all.filter(n => n.parentId === id)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.id.localeCompare(b.id))
      .forEach(n => visit(n.id));
  }
  visit(req.params.id);
  res.json(nodes.map((n: any, order: number) => ({
    order,
    id:              n.id,
    slug:            n.slug ?? n.id,
    title:           n.title,
    topic:           n.parentId,
    supportedPhases: n.phases ?? [],
    nextConcepts:    [],
    prerequisites:   n.prerequisites ?? [],
  })));
}));

garage.get('/topics/:id/subject', handle(async (req, res) => {
  const nodes = db().collection('garage_nodes');
  let nodeId: string = req.params.id;
  for (let depth = 0; depth < 10; depth++) {
    const node = await nodes.findOne({ id: nodeId });
    if (!node) return res.status(404).json({ error: 'Node not found' });
    if (node.groupType === 'subject' || node.parentId == null) {
      return res.json({ subjectId: node.id });
    }
    nodeId = node.parentId;
  }
  res.status(404).json({ error: 'Subject ancestor not found within tree depth' });
}));

// Shared validation for authoring clients, including MCP; does not save content.
garage.post('/validate/:kind', handle(async (req, res) => {
  const kind = req.params.kind as Kind;
  if (!kinds.includes(kind)) return res.sendStatus(404);
  const doc = req.body as RecordData;
  const errors = validateShape(kind, doc);
  if (!errors.length) errors.push(...validateLinks(kind, doc, await allRecords()));
  if (kind === 'plans' && typeof doc.markdown === 'string') {
    errors.push(...planErrors(doc));
    if (!errors.length) {
      const all=await allRecords();
      all.plans=all.plans.filter(p=>p.id!==doc.id).concat(doc);
      try {
        for(const target of requiredPlans(doc,all))if(target!==doc)await previewPlan(target.id,all);
      }catch(err){errors.push((err as Error).message);}
    }
  }
  res.json({ valid: errors.length === 0, errors });
}));
garage.put('/:kind/:id', handle(async (req, res) => {
  const kind = req.params.kind as Kind;
  if (!kinds.includes(kind)) return res.sendStatus(404);
  const { _id, updatedAt, ...body } = req.body;
  const doc = { ...body, id: req.params.id } as RecordData;
  let sprite: ReturnType<typeof decodeSprite> = null;
  if (kind === 'teachers' && doc.spriteData != null) {
    sprite = decodeSprite(doc.spriteData);
    if (!sprite) return res.status(400).json({error:'Upload a square 2 × 2 PNG sheet up to 2.8 MB.'});
    delete doc.spriteData;
    doc.avatar = '/garage/sprites/' + sprite.file;
  }
  const errors = validateShape(kind, doc);
  if (!errors.length) errors.push(...validateLinks(kind, doc, await allRecords()));
  if (errors.length) throw new Error(errors.join('\n'));
  const current = await collection(kind).findOne({ id: doc.id });
  if (sprite) {
    await db().collection('garage_sprites').updateOne({file:sprite.file},{$setOnInsert:sprite},{upsert:true});
  }
  const saved = { ...doc, updatedAt: new Date().toISOString() };
  if (current) {
    const result = await collection(kind).replaceOne({ id: doc.id, updatedAt }, saved);
    if (!result.matchedCount) return res.status(409).json({ error: 'This document changed elsewhere. Reload it before saving.' });
  } else {
    try { await collection(kind).insertOne(saved); } catch (e: any) { if (e.code === 11000) return res.status(409).json({ error: 'This ID already exists. Reload and try again.' }); throw e; }
  }
  res.json(saved);
}));
garage.delete('/:kind/:id', handle(async (req, res) => {
  const kind = req.params.kind as Kind;
  if (!kinds.includes(kind)) return res.sendStatus(404);
  const all = await allRecords(); const id = req.params.id;
  if (kind === 'teachers' && initialTeachers.some(t => t.id === id)) return res.status(409).json({error:'Built-in teachers cannot be removed.'});
  const references = deletionReferences(all,kind,id);
  if (references.length) return res.status(409).json({
    error: `Still used by: ${references.map(r => r.title).join(', ')}. Remove those references first.`,
    references,
  });
  await collection(kind).deleteOne({ id }); res.json({ deleted: true });
}));
export async function initializeGarage() {
  for (const kind of kinds) await collection(kind).createIndex({ id: 1 }, { unique: true });
  await db().collection('garage_sprites').createIndex({file:1},{unique:true});
  for (const teacher of initialTeachers) {
    await collection('teachers').updateOne({id:teacher.id}, {$setOnInsert:{...teacher,updatedAt:new Date().toISOString()}}, {upsert:true});
  }
  await collection('plans').createIndex({ nodeId: 1, phase: 1 }, { unique: true });
}
