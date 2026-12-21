import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseLine,relation,segment} from '../linear/math.mjs';
import {initial,act,attempt} from '../linear/activity.mjs';
import {single,pair,explorer,configure,presets,linearEvent,defaults,actions} from '../linear/config.mjs';

test('linear grammar accepts textbook input without evaluation',()=>{
  assert.deepEqual(parseLine('2x + 3y = 12'),[2,3,-12]);
  assert.deepEqual(parseLine('x = 3'),[1,0,-3]);
  assert.equal(segment(parseLine('x = 3'),[0,10],[0,10]).length,2);
  assert.equal(segment(parseLine('y = 0'),[0,10],[0,10]).length,2);
  assert.equal(relation(parseLine('y = 4 - (2/3)*x'),parseLine('2x + 3y = 12')).kind,'coincident');
  for(const eq of ['globalThis.alert(1)','x*y = 3','0 = 1','1/x = 2','x^2 = 0','x=3foo','x=1/0','x=x','y=2=3'])assert.throws(()=>parseLine(eq),eq);
});
test('plot points and reveal each line without losing the first',()=>{
 const c=configure(pair,{});
 let s=act(c,initial(c),'setup');
 for(const [i,point] of [[1,{x:0,y:6}],[2,{x:0,y:-2}]]){
  s=act(c,s,'ask-line'+i);
  s=attempt(c,s,point).state;
  assert.equal(attempt(c,s,point).event.correct,false);
  s=attempt(c,s,{x:2,y:2}).state;
  assert.ok(s.complete);
  s=act(c,s,'show-line'+i);
 }
 assert.deepEqual(s.visible,[true,true]);
 assert.deepEqual(s.points.map(v=>v.length),[2,2]);
 s=act(c,s,'ask-intersection');
 assert.equal(attempt(c,s,{x:2,y:1}).event.correct,false);
 assert.equal(attempt(c,s,{x:2,y:2}).event.correct,true);
 assert.equal(attempt(c,s,'infinite').event.correct,false);
});
test('parallel and coincident answers, vertical intersections',()=>{
 for(const [line1,line2,answer] of [['x-y=8','3x-3y=16','none'],['x+y=5','2x+2y=10','infinite'],['x=3','y=0',{x:3,y:0}]]){
  const c=configure(pair,{line1,line2});
  assert.equal(attempt(c,act(c,initial(c),'ask-intersection'),answer).event.correct,true);
 }
});
test('snap, targets, intercepts and first quadrant boundaries',()=>{
 const c=configure(single,{equation:'x=3','y-targets':'0,2',quadrant:'first'});
 assert.equal(attempt(c,act(c,initial(c),'ask'),{x:3,y:1}).event.correct,false);
 assert.equal(attempt(c,act(c,initial(c),'ask'),{x:3,y:0}).event.correct,true);
 const a=configure(single,{quadrant:'first'});
 const s=attempt(a,act(a,initial(a),'ask-intercepts'),{x:6,y:0}).state;
 assert.ok(attempt(a,s,{x:0,y:4}).event.complete);
 assert.throws(()=>configure(single,{equation:'2y=x','x-targets':'1'}));
 const b=configure(pair,{line1:'2x=1',line2:'y=0'});
 assert.throws(()=>act(b,initial(b),'ask-intersection'));
});
test('slider changes case at k=7 and validates all positions',()=>{
 const c=configure(explorer,{});
 for(const k of [-5,0,6,7,8,10])assert.equal(relation(...c.equations.map(e=>parseLine(e,k))).kind,k===7?'parallel':'intersecting');
 assert.throws(()=>configure(explorer,{line2:'k*x=4'}));
 assert.throws(()=>linearEvent({type:'graph-parameter',model:explorer,activityId:'p',value:Infinity,case:'parallel',name:'k'}));
});
test('MCP and Studio examples match the actual plan grammar and capabilities',()=>{
 for(const id of [single,pair,explorer]){
  const m=JSON.parse(readFileSync(new URL('../library/'+id+'/manifest.json',import.meta.url)));
  assert.deepEqual(m.defaults,defaults[id]);assert.deepEqual(m.capabilities,actions[id]);
  for(const ex of m.examples)assert.equal(presets(ex.example+'\n## 1\n'+m.sequence.join('\n'))[0].id,id);
 }
});
