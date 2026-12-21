import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
const server=fileURLToPath(new URL('../src/server.mjs',import.meta.url));
async function connect(){const c=new Client({name:'content-mcp-test',version:'1.0.0'});await c.connect(new StdioClientTransport({command:process.execPath,args:[server],env:{...process.env},stderr:'pipe'}));return c;}
const parse=r=>{assert.ok(!r.isError,r.content?.[0]?.text);return JSON.parse(r.content[0].text);};
test('stdio handshake, module discovery and filesystem capture access',async()=>{const c=await connect();try{const {tools}=await c.listTools();
 for(const name of ['content_progression_dependencies_get','teachers_list','content_progression_teachers_get','content_progression_teachers_save'])assert.ok(tools.some(t=>t.name===name),name);
 assert.ok(tools.some(t=>t.name==='content_progression_lesson_plans_save'));assert.ok(tools.some(t=>t.name==='external_sources_khan_academy_start_scrape'));assert.ok(tools.some(t=>t.name==='diagrams_list'));assert.ok(tools.some(t=>t.name==='diagrams_get'));const diagrams=parse(await c.callTool({name:'diagrams_list',arguments:{query:'mirror'}}));assert.ok(diagrams.total>=1);assert.ok(diagrams.diagrams.some(d=>d.id==='spherical-mirror'));const mirror=parse(await c.callTool({name:'diagrams_get',arguments:{id:'spherical-mirror'}}));assert.ok(mirror.examples.some(example=>example.example.includes('/mode: ask')));assert.ok(mirror.parameters.includes('focal-length'));const unknown=await c.callTool({name:'diagrams_get',arguments:{id:'../escape'}});assert.equal(unknown.isError,true);const captures=parse(await c.callTool({name:'external_sources_khan_academy_list_captures',arguments:{}}));assert.ok(Array.isArray(captures));if(captures.length){const capture=parse(await c.callTool({name:'external_sources_khan_academy_get_capture',arguments:{captureId:captures[0].captureId}}));assert.ok(capture.inventory.resources.length>0);}
 const invalid=await c.callTool({name:'external_sources_khan_academy_get_capture',arguments:{captureId:'../escape'}});assert.equal(invalid.isError,true);
}finally{await c.close();}});
test('live Garage authoring workflow through MCP', {skip:process.env.MCP_LIVE!=='1'},async()=>{
 const c=await connect();const prefix='mcp-test-'+randomUUID();const ids={objective:prefix+'-o',progression:prefix+'-p',concept:prefix+'-c',node:prefix+'-n',resource:prefix+'-r',plan:prefix+'-l'};const created=[];
 const call=async(name,args)=>parse(await c.callTool({name,arguments:args}));
 const create=async(name,kind,document)=>{const r=await call(name,{document});created.push([kind,r.id]);return r;};
 try{
 await create('objectives_objectives_create','objectives',{id:ids.objective,title:'MCP test objective'});
 await create('content_progression_progressions_create','progressions',{id:ids.progression,title:'MCP test progression',objectiveId:ids.objective});
 await create('resources_library_create','resources',{id:ids.resource,title:'Example note',type:'note',data:{markdown:'A pair has two coordinates.'}});
 await create('content_progression_concepts_create','concepts',{id:ids.concept,title:'Ordered pairs',resources:[ids.resource]});
 let node=await create('content_progression_nodes_create','nodes',{id:ids.node,title:'Ordered pairs',kind:'concept',progressionId:ids.progression,conceptId:ids.concept,phases:['learn']});
 const stale=node.updatedAt;
 node=await call('content_progression_resource_links_link',{nodeId:ids.node,resourceId:ids.resource,expectedUpdatedAt:node.updatedAt});
 node=await call('content_progression_outlines_save',{nodeId:ids.node,value:'Teach x, then y.',expectedUpdatedAt:node.updatedAt});
 const conflict=await c.callTool({name:'content_progression_outlines_save',arguments:{nodeId:ids.node,value:'Stale edit',expectedUpdatedAt:stale}});assert.equal(conflict.isError,true);
 const plan={id:ids.plan,title:'Ordered pairs · Learn',nodeId:ids.node,phase:'learn',markdown:'## 1 (Introduction)\nExplain ordered pairs.',questionResources:[]};
 await create('content_progression_lesson_plans_save','plans',plan);
 const valid=await call('content_progression_lesson_plans_validate',{document:plan});assert.equal(valid.valid,true,JSON.stringify(valid));
 const invalid=await call('content_progression_lesson_plans_validate',{document:{...plan,markdown:'No steps'}});assert.equal(invalid.valid,false);
 const progression=await call('content_progression_get',{id:ids.progression});assert.equal(progression.nodes[0].outline,'Teach x, then y.');
 const bundle=await call('content_progression_export',{id:ids.progression});assert.ok(Object.values(bundle.files).includes(plan.markdown));
 }finally{
  await c.close();
  const base=process.env.GARAGE_API??'http://127.0.0.1:32001/garage';
  // Remove only this test's exact generated IDs, in dependency order.
  for(const kind of ['plans','nodes','concepts','resources','progressions','objectives'])for(const [k,id] of created.filter(([k])=>k===kind)){const r=await fetch(`${base}/${k}/${id}`,{method:'DELETE'});assert.ok(r.ok,`Fixture cleanup failed: ${k}/${id}`);}
 }
});

test('Claude can discover prepared linear diagrams with lesson examples and action sequences',async()=>{
 const c=await connect();
 try{
  const result=parse(await c.callTool({name:'diagrams_list',arguments:{query:'linear'}}));
  for(const id of ['linear-equation','linear-equations-pair','linear-equations-explorer']){
   assert.ok(result.diagrams.some(d=>d.id===id));
   const manifest=parse(await c.callTool({name:'diagrams_get',arguments:{id}}));
   assert.match(manifest.examples[0].example,/^# Diagram: /);
   assert.match(manifest.sequence[0],/^model: @/);
  }
 }finally{await c.close();}
});
