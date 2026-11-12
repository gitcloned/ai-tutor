// Import a trusted syllabus tracker data file into the isolated Content Garage.
// Usage: node cms/scripts/import-syllabus.mjs /path/to/perfect-data.js [--apply]
// Existing records are never overwritten; reruns safely fill missing records.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
const sourcePath = process.argv[2];
if (!sourcePath || sourcePath.startsWith('--')) throw new Error('Provide the path to perfect-data.js.');
const sourceText = await readFile(sourcePath, 'utf8');
const { syllabus, topicDatabase } = vm.runInNewContext(sourceText + '\n;({syllabus, topicDatabase})', Object.create(null), { timeout: 1000, contextCodeGeneration: { strings: false, wasm: false } });
const api = process.env.GARAGE_API ?? 'http://127.0.0.1:32001/garage';
const objectiveId = 'iitjee';
const progressionId = 'iitjee-classes-11-12';
const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const records = [];
const add = (kind, doc) => records.push({ kind, doc });
const source = { file: 'perfect-data.js', sha256: createHash('sha256').update(sourceText).digest('hex') };
add('objectives', { id: objectiveId, title: 'IITJEE', description: 'Preparation for JEE Main and Advanced.' });
add('progressions', { id: progressionId, title: 'JEE · Classes 11–12', objectiveId, audience: 'Classes 11–12', status: 'draft', description: 'Imported syllabus progression. Resources and lesson plans are ready to author.', source });
const unplaced = [];
function node(id, title, parentId, order, extra) {
  add('nodes', { id, title, progressionId, parentId, order, kind: 'chapter', conceptId: null, resources: [], prerequisites: [], phases: [], outline: '', slug: id, ...extra });
}
for (const [si, subject] of syllabus.entries()) {
  const subjectId = 'jee-' + slug(subject.subject);
  node(subjectId, subject.subject, null, si, { groupType: 'subject' });
  const topics = topicDatabase[subject.subject.toLowerCase()];
  if (!topics) throw new Error('Missing topic database for ' + subject.subject);
  const used = new Set();
  for (const [ui, unit] of subject.units.entries()) {
    const unitId = subjectId + '-' + slug(unit.unitName);
    node(unitId, unit.unitName, subjectId, ui, { groupType: 'unit' });
    for (const [ci, chapter] of unit.chapters.entries()) {
      const chapterId = 'jee-' + chapter.id.toLowerCase();
      const rawTitles = topics[chapter.name];
      const titles = Array.isArray(rawTitles) ? [...new Set(rawTitles)] : rawTitles;
      if (!Array.isArray(titles) || !titles.length) throw new Error('Missing topics for ' + chapter.name);
      used.add(chapter.name);
      const metadata = { priority: chapter.priority, grades: [Number(chapter.cls)], advancedOnly: chapter.isAdv === true, sourceChapterId: chapter.id };
      node(chapterId, chapter.name, unitId, ci, { ...metadata, groupType: 'chapter', outline: titles.map(t => '- ' + t).join('\n') });
      for (const [ti, title] of titles.entries()) {
        if (typeof title !== 'string' || !title.trim() || /^No topics found or Error$/i.test(title)) throw new Error('Invalid topic in ' + chapter.name);
        const id = chapterId + '-' + createHash('sha256').update(title).digest('hex').slice(0, 12);
        add('concepts', { id, title, resources: [], description: '', source: { file: source.file, chapterId: chapter.id, topic: title } });
        node(id, title, chapterId, ti, { ...metadata, kind: 'concept', conceptId: id, phases: ['assess', 'learn', 'master', 'getExamReady'] });
      }
    }
  }
  for (const title of Object.keys(topics)) if (!used.has(title)) unplaced.push({ subject: subject.subject, title, topics: topics[title] });
}
// Keep unmatched source lists available for later placement, without inventing hierarchy.
records.find(r => r.kind === 'progressions').doc.unplacedSourceTopics = unplaced;
const seen = new Set();
for (const {kind, doc} of records) {
  const key = kind + '/' + doc.id;
  if (seen.has(key)) throw new Error('Duplicate source record: ' + key);
  seen.add(key);
}
const summary = { subjects: syllabus.length, units: records.filter(r => r.doc.groupType === 'unit').length, chapters: records.filter(r => r.doc.groupType === 'chapter').length, concepts: records.filter(r => r.kind === 'concepts').length, unplaced: unplaced.map(({subject,title}) => ({subject,title})) };
console.log(JSON.stringify(summary, null, 2));
if (!process.argv.includes('--apply')) { console.log('Dry run. Add --apply to import.'); process.exit(0); }
async function request(path, body) {
  const response = await fetch(api + path, body ? { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const result = await response.json();
  if (!response.ok) throw new Error(path + ': ' + (result.error ?? response.status));
  return result;
}
const before = await request('/workspace');
if (before.database !== 'prodigy_cms') throw new Error('Import is restricted to prodigy_cms.');
let created = 0, skipped = 0;
for (const {kind, doc} of records) {
  if (before[kind].some(r => r.id === doc.id)) { skipped++; continue; }
  await request('/' + kind + '/' + doc.id, doc); created++;
  if (created % 200 === 0) console.log(`Created ${created} records…`);
}
const after = await request('/workspace');
for (const {kind, doc} of records) if (!after[kind].some(r => r.id === doc.id)) throw new Error('Import incomplete: ' + doc.id);
console.log(`Verified ${records.length} records: ${created} created, ${skipped} preserved.`);
console.log(`http://127.0.0.1:32004/admin/garage/objectives/${objectiveId}/progressions/${progressionId}`);
