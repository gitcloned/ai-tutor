import test from 'node:test';
import assert from 'node:assert/strict';
import {planErrors} from './validation.js';

test('Garage validates prepared diagrams before a live lesson',()=>{
 const validate=(markdown:string)=>planErrors({id:'test',title:'Lines',markdown,questionResources:[]});
 const plan='# Diagram: example\nmodel: linear-equations-pair\n/line1: 2x = 1\n/line2: y = 0\n/snap: 0.5\n\n## 1 (Solve)\nmodel: @example\n/action: ask-intersection';
 assert.deepEqual(validate(plan),[]);
 assert.match(validate(plan.replace('0.5','1')).join(),/reachable/);
 assert.match(validate(plan.replace('@example','@wrong')).join(),/Unknown diagram/);
 assert.match(validate(plan.replace('/action: ask-intersection','/line2: y=3')).join(),/one .*action/);
 assert.match(validate(plan.replace('2x = 1','x*y = 1')).join(),/linear/);
});
