// Copies existing lessons into the isolated CMS workspace; never changes source files.
const api = process.env.GARAGE_API ?? 'http://127.0.0.1:32001/garage';
async function request(path, method = 'GET', body) {
  const response = await fetch(api + path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const result = await response.json(); if (!response.ok) throw new Error(result.error); return result;
}
const all = await request('/workspace');
if (all.database !== 'prodigy_cms') throw new Error('Demo seed only runs against prodigy_cms.');
const objectiveId = 'demo-board'; const progressionId = 'demo-algebra-grade-9';
if (!all.objectives.some(o => o.id === objectiveId)) await request('/objectives/' + objectiveId, 'PUT', { id: objectiveId, title: 'Board', description: 'School curriculum objectives.' });
if (!all.progressions.some(p => p.id === progressionId)) await request('/progressions/' + progressionId, 'PUT', { id: progressionId, title: 'Algebra · Grade 9 (example)', objectiveId, audience: 'Grade 9', status: 'draft', description: 'A working copy of existing Prodigy lessons. Edit freely; live lessons stay unchanged.' });
const sources = await request('/sources');
let count = 0;
for (const slug of sources) {
  if (all.nodes.some(n => n.progressionId === progressionId && n.slug === slug)) continue;
  await request('/import', 'POST', { slug, progressionId }); count++;
}
console.log(`Copied ${count} lessons into Algebra · Grade 9 (example), database prodigy_cms.`);

// Give the example a visible subject → unit → chapter hierarchy.
const current = await request('/workspace');
let parentId = null;
for (const [id, title] of [['demo-mathematics', 'Mathematics'], ['demo-algebra', 'Algebra'], ['demo-linear-equations', 'Linear equations']]) {
  if (!current.nodes.some(n => n.id === id)) await request('/nodes/' + id, 'PUT', { id, title, kind: 'chapter', progressionId, conceptId: null, parentId, order: 0, phases: [], prerequisites: [], resources: [], outline: '' });
  parentId = id;
}
for (const n of current.nodes.filter(n => n.progressionId === progressionId && n.kind === 'concept' && !n.parentId)) {
  await request('/nodes/' + n.id, 'PUT', { ...n, parentId });
}
console.log('Example hierarchy: Mathematics → Algebra → Linear equations.');
