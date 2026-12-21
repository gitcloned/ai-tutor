import test from 'node:test';
import assert from 'node:assert/strict';
import { validateShape, validateLinks, planErrors, type Kind, type RecordData } from './validation.js';
const all = (): Record<Kind, RecordData[]> => ({ teachers: [], objectives: [{ id: 'o', title: 'Board' }], progressions: [{ id: 'p', title: 'Grade 9', objectiveId: 'o' }], concepts: [{ id: 'c', title: 'Linear equations', resources: ['q'] }], resources: [{ id: 'q', title: 'Question', type: 'question', data: { type: 'open', stem: 'Find y', score: 1, stepsToSolve: [], hints: [] } }], nodes: [], plans: [] });
const node = (id: string, extras = {}) => ({ id, title: id, kind: 'concept', conceptId: 'c', progressionId: 'p', parentId: null, resources: ['q'], phases: ['learn'], prerequisites: [], order: 0, ...extras });
test('node resource selection must be a subset of shared concept', () => {
  const records = all(); records.resources.push({ id: 'q2', title: 'Other question' });
  assert.match(validateLinks('nodes', node('n', { resources: ['q2'] }), records).join(), /subset|selected from/);
});
test('prerequisites cannot cycle or cross progressions', () => {
  const records = all(); records.nodes.push(node('a', { prerequisites: [{ nodeId: 'b' }] }));
  assert.match(validateLinks('nodes', node('b', { prerequisites: [{ nodeId: 'a' }] }), records).join(), /cycle/);
  records.nodes = [node('a', { progressionId: 'elsewhere' })];
  assert.match(validateLinks('nodes', node('b', { parentId: 'a' }), records).join(), /this progression/);
});
test('prerequisites may cross progressions; parents may not', () => {
  const records = all();
  records.nodes = [node('a', { progressionId: 'elsewhere' })];
  assert.equal(validateLinks('nodes', node('b', { prerequisites: [{ nodeId: 'a' }] }), records).join(), '');
  assert.match(validateLinks('nodes', node('b', { parentId: 'a' }), records).join(), /this progression/);
});
test('removing shared resources cannot break node selections', () => {
  const records = all(); records.nodes.push(node('n'));
  assert.match(validateLinks('concepts', { ...records.concepts[0], resources: [] }, records).join(), /still selected/);
});
test('question validation rejects invalid timer and score', () => {
  const q = all().resources[0];
  assert.deepEqual(validateShape('resources', q), []);
  assert.equal(validateShape('resources', { ...q, data: { ...q.data, timeSeconds: -1, score: 'three' } }).length, 2);
});
test('draft plans may be incomplete, export requires numbered valid steps and questions', () => {
  const plan = { id: 'p1', title: 'Plan', nodeId: 'n', phase: 'learn', markdown: '', questionResources: [] };
  assert.deepEqual(validateShape('plans', plan), []);
  assert.equal(planErrors(plan).length, 1);
  assert.equal(planErrors({ ...plan, markdown: '## 1 (Practice)\npractice:true\nthen: 9' }).length, 2);
  assert.deepEqual(planErrors({ ...plan, markdown: '## 1 (Explain)\nwrite: Hello' }), []);
});
test('plan requires selected resources and enabled phases', () => {
  const records = all(); records.nodes.push(node('n', { resources: [] }));
  const result = validateLinks('plans', { id: 'plan', title: 'Plan', nodeId: 'n', phase: 'master', questionResources: ['q'] }, records);
  assert.equal(result.length, 2);
});
test('node priority and subject/unit metadata are validated', () => {
  assert.deepEqual(validateShape('nodes', node('n', { priority: 'A' })), []);
  assert.equal(validateShape('nodes', node('n', { priority: 'urgent' })).length, 1);
  assert.equal(validateShape('nodes', node('n', { groupType: 'unknown' })).length, 1);
});
test('lesson plans belong only to leaf concepts', () => {
  const records = all();
  records.nodes.push(node('group', { kind: 'chapter', conceptId: null, phases: ['learn'] }));
  assert.match(validateLinks('plans', {id:'plan',title:'Plan',nodeId:'group',phase:'learn',questionResources:[]}, records).join(), /leaf concepts/);
  records.nodes = [node('parent')];
  assert.match(validateLinks('nodes', node('child', {parentId:'parent'}), records).join(), /cannot contain child/);
  records.nodes = [node('child', {parentId:'parent'})];
  assert.match(validateLinks('nodes', node('parent'), records).join(), /must be a leaf/);
  assert.match(validateShape('nodes', node('group', {kind:'chapter',phases:['learn']})).join(), /Only leaf concepts/);
});

test('question illustration delay is in non-negative seconds',()=>{
 const q=all().resources[0];
 const validate=(displayAfter:unknown)=>validateShape('resources',{...q,data:{...q.data,illustration:{assetId:'taxi-fare',displayAfter}}});
 for(const value of [0,1.5])assert.deepEqual(validate(value),[]);
 for(const value of [-1,'1',Infinity])assert.match(validate(value).join(' '),/displayAfter/);
});

test('multi-select needs two to eight text choices, preserving legacy inline stems',()=>{
 const q=all().resources[0];
 const check=(fields:object)=>validateShape('resources',{...q,data:{...q.data,type:'mcq',...fields}});
 assert.deepEqual(check({}),[]);
 assert.deepEqual(check({multiple:true,choices:['one','two']}),[]);
 for(const fields of [{multiple:true},{choices:['x']},{choices:['x',{}]},{choices:['','y']},{multiple:'yes',choices:['one','two']},{choices:Array(9).fill('a')}])assert.ok(check(fields).length);
});
