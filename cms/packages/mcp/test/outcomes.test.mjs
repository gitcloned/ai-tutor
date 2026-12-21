import {test} from 'node:test';
import assert from 'node:assert/strict';
import {register} from '../src/modules/content-progression/index.mjs';
test('Claude reads the parent catalog and updates the selected subset with a version',async()=>{
 const tools=new Map(),writes=[];
 const learningOutcomes=[{id:'lo1',text:'Model a situation'}];
 const outcomeMappings=[{outcomeId:'lo1',indicators:[{id:'i1',text:'Names the variable'}]}];
 const nodes=[{id:'topic',kind:'chapter',learningOutcomes},{id:'concept',kind:'concept',parentId:'topic',updatedAt:'v1'}];
 register({registerTool:(name,_,fn)=>tools.set(name,fn)},{
   workspace:async()=>({nodes}),update:async(...args)=>{writes.push(args);return {};}
 });
 const read=tools.get('content_progression_outcomes_get'),save=tools.get('content_progression_outcomes_save');
 const result=JSON.parse((await read({nodeId:'concept'})).content[0].text);
 assert.deepEqual(result.learningOutcomes,learningOutcomes);
 const args={nodeId:'concept',expectedUpdatedAt:result.updatedAt,outcomeMappings};
 assert.ok((await save({...args,learningOutcomes})).isError);
 await save(args);
 assert.deepEqual(writes,[['nodes','concept',{outcomeMappings},'v1']]);
});
