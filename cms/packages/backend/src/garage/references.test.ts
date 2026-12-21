import test from 'node:test';
import assert from 'node:assert/strict';
import {deletionReferences} from './references.js';

test('blockers link by record identity even after a rename or a duplicate title',()=>{
  const node={id:'renamed',title:'Duplicate',progressionId:'class-9',resources:[],prerequisites:[]};
  const plan={id:'assessment',title:'Original title · Assess',nodeId:node.id,questionResources:[]};
  const all={objectives:[],progressions:[{id:'class-9',title:'Class 9',objectiveId:'board'}],
    nodes:[node,{...node,id:'other',prerequisites:[{nodeId:node.id}]}],
    plans:[plan,{...plan,id:'unrelated',nodeId:'other'}],concepts:[],resources:[],teachers:[]};
  assert.deepEqual(deletionReferences(all,'nodes',node.id),[
    {kind:'nodes',id:'other',title:'Duplicate',nodeId:'other',progressionId:'class-9',objectiveId:'board'},
    {kind:'plans',id:plan.id,title:plan.title,nodeId:node.id,progressionId:'class-9',objectiveId:'board'},
  ]);
  assert.deepEqual(deletionReferences(all,'plans',plan.id),[]);
});
