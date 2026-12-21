import {z} from 'zod';
import {crud,tool,id,version,object} from '../../shared/tools.mjs';
const phase=z.enum(['assess','learn','master','getExamReady']);
export function register(server,api){
 tool(server,'teachers_list','List Garage teacher profiles, teaching styles, avatar paths and voice aliases. Use IDs from this list when assigning teachers.',{},async()=>{
  const {teachers}=await api.workspace();
  if(!teachers)throw new Error('Upgrade the Garage backend for teacher support.');
  return {teachers};
 },true);
 tool(server,'content_progression_teachers_get','Read direct and inherited teachers, the default teacher and node updatedAt.',{nodeId:id},async({nodeId})=>{
  await api.get('nodes',nodeId);
  return api.request('/nodes/'+encodeURIComponent(nodeId)+'/teachers');
 },true);
 tool(server,'content_progression_teachers_save','Replace this node’s teacher IDs. First is default. Send [] to inherit. Read teachers_list before assigning.',{
  nodeId:id,teacherIds:z.array(id),expectedUpdatedAt:version
 },async({nodeId,teacherIds,expectedUpdatedAt})=>{
  const {teachers}=await api.workspace();
  if(!teachers || new Set(teacherIds).size!==teacherIds.length || teacherIds.some(id=>!teachers.some(t=>t.id===id)))throw new Error('Use unique IDs from teachers_list.');
  return api.update('nodes',nodeId,{teacherIds},expectedUpdatedAt);
 });
 crud(server,api,'content_progression_progressions','progressions',()=>true,{status:'draft'});
 crud(server,api,'content_progression_nodes','nodes',()=>true,{kind:'chapter',conceptId:null,parentId:null,resources:[],prerequisites:[],phases:[],outline:'',order:0});
 crud(server,api,'content_progression_concepts','concepts',()=>true,{resources:[],description:''});
 const item=z.object({id,text:z.string().trim().min(1)});
 tool(server,'content_progression_outcomes_get','Read a topic’s outcomes or a sub-topic’s available outcomes, selections and indicators.',{nodeId:id},async({nodeId})=>{
  const w=await api.workspace();
  const node=w.nodes.find(n=>n.id===nodeId);
  if(!node)throw new Error('Node not found.');
  const topic=node.kind==='chapter'?node:w.nodes.find(n=>n.id===node.parentId);
  return {nodeId,updatedAt:node.updatedAt,topicId:topic?.id,learningOutcomes:topic?.learningOutcomes??[],
    outcomeMappings:node.outcomeMappings??[],displayedOutcomes:w.outcomes?.[nodeId]??[]};
 },true);
 tool(server,'content_progression_outcomes_save','Replace learningOutcomes on a topic OR outcomeMappings on a sub-topic. Preserve stable IDs when editing. Read outcomes_get first.',{
  nodeId:id,expectedUpdatedAt:version,learningOutcomes:z.array(item).optional(),
  outcomeMappings:z.array(z.object({outcomeId:id,indicators:z.array(item)})).optional()
 },async({nodeId,expectedUpdatedAt,learningOutcomes,outcomeMappings})=>{
  if(!!learningOutcomes===!!outcomeMappings)throw new Error('Supply exactly one outcome list.');
  return api.update('nodes',nodeId,learningOutcomes?{learningOutcomes}:{outcomeMappings},expectedUpdatedAt);
 });
 tool(server,'content_progression_dependencies_get','Read learning outcomes, prerequisites and incoming dependencies across progressions. Use node IDs for lesson redirects and validate before preview.',{nodeId:id},async({nodeId})=>{
  const w=await api.workspace();
  const nodes=new Map(w.nodes.map(n=>[n.id,n]));
  if(!nodes.has(nodeId))throw new Error('Node not found.');
  const describe=edge=>{
   const n=nodes.get(edge.from===nodeId?edge.to:edge.from);
   return {...edge,title:n?.title,progressionId:n?.progressionId,sourcePhase:w.plans.find(p=>p.id===edge.planId)?.phase};
  };
  return {nodeId,outcomes:w.outcomes?.[nodeId]??[],prerequisites:w.dependencies.filter(d=>d.from===nodeId).map(describe),usedBy:w.dependencies.filter(d=>d.to===nodeId).map(describe)};
 },true);
 tool(server,'content_progression_get','Read a progression with its complete node hierarchy, concepts and plans.',{id},async({id})=>{const w=await api.workspace();const progression=w.progressions.find(p=>p.id===id);if(!progression)throw new Error('Progression not found.');const nodes=w.nodes.filter(n=>n.progressionId===id);return {progression,nodes,concepts:w.concepts.filter(c=>nodes.some(n=>n.conceptId===c.id)),plans:w.plans.filter(p=>nodes.some(n=>n.id===p.nodeId))};},true);
 for(const [sub,field,schema] of [['outlines','outline',z.string()],['phases','phases',z.array(phase)],['prerequisites','prerequisites',z.array(z.object({nodeId:id,requiredPhase:phase.optional()}))]]){
  tool(server,`content_progression_${sub}_get`,'Read node '+field,{nodeId:id},async({nodeId})=>{const n=await api.get('nodes',nodeId);return {nodeId,value:n[field],updatedAt:n.updatedAt};},true);
  tool(server,`content_progression_${sub}_save`,'Update node '+field+' with backend validation.',{nodeId:id,expectedUpdatedAt:version,value:schema},({nodeId,expectedUpdatedAt,value})=>api.update('nodes',nodeId,{[field]:value},expectedUpdatedAt));
 }
 tool(server,'content_progression_nodes_move','Move a node within its progression; backend rejects cycles and concept parents.',{nodeId:id,parentId:id.nullable(),order:z.number().int().min(0),expectedUpdatedAt:version},({nodeId,parentId,order,expectedUpdatedAt})=>api.update('nodes',nodeId,{parentId,order},expectedUpdatedAt));
 tool(server,'content_progression_resource_links_list','Read selected resources and the shared concept pool.',{nodeId:id},async({nodeId})=>{const n=await api.get('nodes',nodeId);const w=await api.workspace();return {node:n,resources:w.resources.filter(r=>n.resources.includes(r.id)),concept:w.concepts.find(c=>c.id===n.conceptId)??null};},true);
 tool(server,'content_progression_resource_links_link','Link an existing resource. For concept nodes, add it to the shared concept pool first using concepts_update.',{nodeId:id,resourceId:id,expectedUpdatedAt:version},async({nodeId,resourceId,expectedUpdatedAt})=>{const n=await api.get('nodes',nodeId);return api.update('nodes',nodeId,{resources:[...new Set([...n.resources,resourceId])]},expectedUpdatedAt);});
 tool(server,'content_progression_resource_links_unlink','Unlink a node resource. Backend rejects removal while used in a lesson plan.',{nodeId:id,resourceId:id,expectedUpdatedAt:version},async({nodeId,resourceId,expectedUpdatedAt})=>{const n=await api.get('nodes',nodeId);return api.update('nodes',nodeId,{resources:n.resources.filter(x=>x!==resourceId)},expectedUpdatedAt);});
 tool(server,'content_progression_lesson_plans_get','Read the plan for a leaf concept and phase; returns null if no plan exists.',{nodeId:id,phase},async({nodeId,phase})=>{await api.get('nodes',nodeId);const w=await api.workspace();return {plan:w.plans.find(p=>p.nodeId===nodeId&&p.phase===phase)??null};},true);
 tool(server,'content_progression_lesson_plans_save','Create or update a complete plan document. Existing plans require expectedUpdatedAt. Fields: id,title,nodeId,phase,markdown,questionResources. For Assess or Learn put question: <resource-id> first after a regular step heading. Include that standalone question in questionResources. Canvas displays it automatically.',{document:object,expectedUpdatedAt:version.optional()},async({document,expectedUpdatedAt})=>{id.parse(document.id);const w=await api.workspace();const current=w.plans.find(p=>p.id===document.id);if(!current)return api.create('plans',{questionResources:[],outline:'',scratchpad:'',...document});if(!expectedUpdatedAt)throw new Error('expectedUpdatedAt required for an existing plan.');const {id:planId,updatedAt,_id,...patch}=document;return api.update('plans',planId,patch,expectedUpdatedAt);});
 tool(server,'content_progression_lesson_plans_validate','Validate plan structure and references without saving, including question: <resource-id> on regular Assess and Learn steps.',{document:object},async({document})=>{await api.workspace();return api.request('/validate/plans','POST',document);},true);
 tool(server,'content_progression_export','Validate and return a portable file bundle. Does not publish or write runtime files.',{id},async({id})=>{await api.workspace();return api.request('/export/'+encodeURIComponent(id));},true);
}
