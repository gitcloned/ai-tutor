import {test} from 'node:test';
import assert from 'node:assert/strict';
import {register} from '../src/modules/content-progression/index.mjs';
test('Claude can discover teachers, read inheritance and write only versioned node mappings',async()=>{
 const tools=new Map(),writes=[];
 const api={workspace:async()=>({teachers:[{id:'sumeet-sir'}]}),get:async()=>({id:'n'}),
   request:async path=>({path}),update:async(...args)=>{writes.push(args);return {};}};
 register({registerTool:(name,_,fn)=>tools.set(name,fn)},api);
 const call=async(name,args)=>JSON.parse((await tools.get(name)(args)).content[0].text);
 assert.equal((await call('teachers_list',{})).teachers[0].id,'sumeet-sir');
 assert.equal((await call('content_progression_teachers_get',{nodeId:'n'})).path,'/nodes/n/teachers');
 const args={nodeId:'n',expectedUpdatedAt:'v1'};
 const save='content_progression_teachers_save';
 for(const teacherIds of [['unknown'],['sumeet-sir','sumeet-sir']])assert.equal((await tools.get(save)({...args,teacherIds})).isError,true);
 for(const teacherIds of [['sumeet-sir'],[]])await call(save,{...args,teacherIds});
 assert.deepEqual(writes,[['nodes','n',{teacherIds:['sumeet-sir']},'v1'],['nodes','n',{teacherIds:[]},'v1']]);
});
