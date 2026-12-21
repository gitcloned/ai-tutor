import test from 'node:test';
import assert from 'node:assert/strict';
import {canonicalMarkdown,dependencyOverview,learningOutcomes,requiredPlans,resolveTarget} from './dependencies.js';

function node(id:string,slug=id,progressionId=id){
  return {id,title:id,slug,progressionId,kind:'concept',phases:['assess','learn']};
}
function plan(nodeId:string,ref='',phase='learn'){
  return {id:nodeId+'-'+phase,title:nodeId,nodeId,phase,markdown:'## 2 (Check)\n'+(ref?'redirect: '+ref+'\nmode: teach':'Explain the idea.')};
}

test('resolve exact IDs and linked prerequisites before local or ambiguous slugs',()=>{
  const local=node('local','shared','10'),external=node('external','shared','9');
  const source=node('start','start','10');
  const nodes=[local,external,source];
  assert.equal(resolveTarget(source,'external',nodes),external);
  assert.equal(resolveTarget(source,'shared',nodes),local);
  assert.equal(resolveTarget({...source,prerequisites:[{nodeId:'external'}]},'shared',nodes),external);
  assert.throws(()=>resolveTarget(node('other'),'shared',nodes),/Ambiguous/);
});

test('cross-progression previews resolve nested redirects and reject broken chains',()=>{
  const a=plan('a','slug-b','assess'),b=plan('b','c'),c=plan('c');
  const all={nodes:[node('a'),node('b','slug-b'),node('c')],plans:[a,b,c]};
  assert.deepEqual(requiredPlans(a,all),[a,b,c]);
  assert.match(canonicalMarkdown(a,all),/redirect: b\n/);
  assert.match(canonicalMarkdown(a,all,true),/redirect: slug-b/);
  assert.equal(dependencyOverview(all).dependencies[0].step,'2');
  c.markdown='## 1\nredirect: b';
  assert.throws(()=>requiredPlans(a,all),/cycle/);
  all.plans.pop();
  assert.throws(()=>requiredPlans(a,all),/needs a saved learn/);
  all.nodes.pop();
  assert.throws(()=>requiredPlans(a,all),/Unknown redirect/);
});

test('same-node phase changes do not create a prerequisite',()=>{
  const a=plan('a','a','assess');
  const all={nodes:[node('a')],plans:[a,plan('a')]};
  assert.match(canonicalMarkdown(a,all),/state: learning/);
  assert.deepEqual(dependencyOverview(all).dependencies,[]);
});

test('read only explicit outcome sections and preserve wrapped bullets',()=>{
  assert.deepEqual(learningOutcomes('Intro\n## Learning objectives\n- One\n  continued\n- Two\n## Notes\n- Other'),['One continued','Two']);
  assert.deepEqual(learningOutcomes('### Learning outcomes\r\n1. Three'),['Three']);
  assert.deepEqual(learningOutcomes('## Description\n- Other'),[]);
});

test('preview lists missing direct and nested lessons, while strict validation rejects them',()=>{
  const a=plan('a','slug-b','assess'),b=plan('b','c');
  a.markdown+='\n## 3\nredirect: d\nmode: probe';
  const all={nodes:[node('a'),node('b','slug-b'),node('c'),node('d')],plans:[a,b]};
  const warnings:import('./dependencies.js').PreviewWarning[]=[];
  assert.deepEqual(requiredPlans(a,all,warnings),[a,b]);
  assert.deepEqual(warnings.map(w=>[w.from,w.step,w.to,w.phase]),[['b','2','c','learn'],['a','3','d','assess']]);
  assert.match(canonicalMarkdown(a,all,false,true),/redirect: b/);
  assert.throws(()=>requiredPlans(a,all),/needs a saved learn/);
  assert.throws(()=>canonicalMarkdown(a,all),/needs a saved assess/);
  all.nodes.pop();
  assert.throws(()=>requiredPlans(a,all,[]),/Unknown redirect/);
});
