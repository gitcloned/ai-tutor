import test from 'node:test';
import assert from 'node:assert/strict';
import {topicGraph} from './graph.js';

const nodes=['a','b','c'].flatMap(id=>[
  {id,title:id,kind:'chapter',groupType:'chapter',progressionId:id},
  ...[1,2].map(i=>({id:id+i,title:id+i,slug:id+'-slug-'+i,kind:'concept',parentId:id,progressionId:id,
    phases:['learn'],prerequisites:i===1&&id!=='c'?[{nodeId:'c1'}]:[]}))]);
const plans=[
  {id:'p1',title:'first',phase:'learn',nodeId:'a1',markdown:'## 1\nredirect: a-slug-2\n## 2\nredirect: b-slug-1'},
  {id:'p2',title:'second',phase:'learn',nodeId:'a2',markdown:'## 1\nContent'},
  {id:'p3',title:'other',phase:'learn',nodeId:'b1',markdown:'## 1\nredirect: a1'}
];

async function run(id:string,focus:boolean){
  const reads:string[]=[];
  const graph=await topicGraph(id,focus,async(kind,filter:any,fields)=>{
    if(kind==='plans'){
      assert.ok(filter.nodeId.$in);
      const rows=plans.filter(p=>filter.nodeId.$in.includes(p.nodeId));
      if(fields?.includes('markdown'))reads.push(...rows.map(p=>p.nodeId));
      else assert.deepEqual(fields,['nodeId','phase']);
      return rows;
    }
    if(kind!=='nodes')return [];
    if(filter.id)return nodes.filter(n=>n.id===filter.id);
    if(filter.parentId)return nodes.filter(n=>'parentId' in n&&n.parentId===filter.parentId);
    return nodes;
  });
  return {reads,graph};
}
test('resolve local and external targets once without parsing incoming redirects',async()=>{
  const {reads,graph}=await run('a',true);
  assert.deepEqual(reads,['a1','a2']);
  assert.deepEqual(graph.dependencies.filter(e=>e.planId).map(e=>e.to),['a2','b1']);
  assert.ok(!JSON.stringify(graph).includes('markdown'));
});
test('green expansion skips plans and preserves reverse prerequisites',async()=>{
  const {reads,graph}=await run('c',false);
  assert.deepEqual(reads,[]);
  assert.deepEqual(graph.dependencies.map(e=>e.from),['a1','b1']);
});
