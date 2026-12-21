import test from 'node:test';
import assert from 'node:assert/strict';
import {validateLinks} from './validation.js';
import {questionRefs} from '../../../../lesson-questions.mjs';

test('step questions require a selected individual question',()=>{
 const resources=[{id:'taxi',title:'Taxi',type:'question',data:{stem:'Fare?'}}];
 const nodes=[{id:'n',title:'N',kind:'concept',resources:['taxi'],phases:['assess','learn','master']}];
 const all={nodes,resources,plans:[],teachers:[],objectives:[],progressions:[],concepts:[]};
 const doc={id:'p',title:'P',phase:'assess',nodeId:'n',questionResources:['taxi'],markdown:'## 1 (Taxi)\n\nquestion: taxi\nEvaluate.'};
 assert.deepEqual(validateLinks('plans',doc,all),[]);
 assert.deepEqual(validateLinks('plans',{...doc,phase:'learn'},all),[]);
 for(const patch of [{phase:'master'},{questionResources:[]},{markdown:doc.markdown+'\npractice:true'},{markdown:'## 1\nquestion: unknown'}]){
   assert.ok(validateLinks('plans',{...doc,...patch},all).length);
 }
 assert.equal(questionRefs('## 1\nGreet first\n```text\nquestion: worksheet-preference\n```').size,0);
});

test('assessment banks require an available question and cannot double as practice or authored steps',()=>{
 const resources=[{id:'a',title:'A',type:'question',data:{stem:'First?'}},{id:'b',title:'B',type:'question',data:{stem:'Next?'}}];
 const nodes=[{id:'n',title:'N',kind:'concept',resources:['a','b'],phases:['assess','learn']}];
 const all={nodes,resources,plans:[],teachers:[],objectives:[],progressions:[],concepts:[]};
 const doc={id:'p',title:'P',phase:'assess',nodeId:'n',questionResources:['a','b'],markdown:'## 1\nquestion: a\n## 2\nquestions: assessing\nApply the rubric.'};
 assert.deepEqual(validateLinks('plans',doc,all),[]);
 for(const patch of [{phase:'learn'},{questionResources:['a']},{markdown:doc.markdown+'\npractice: true'},{markdown:doc.markdown+'\nquestion: b'}]){
   assert.ok(validateLinks('plans',{...doc,...patch},all).length);
 }
});
