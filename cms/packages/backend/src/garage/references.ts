import {redirects} from './dependencies.js';
import type {Kind, RecordData} from './validation.js';

// Return identities alongside titles. A plan can retain an earlier title when its node is renamed.
export function deletionReferences(all:Record<Kind,RecordData[]>, kind:Kind, id:string) {
  const refs:{kind:Kind;id:string;title:string;nodeId?:string;progressionId?:string;objectiveId?:string}[]=[];
  function add(type:Kind, doc:RecordData) {
    const node=type==='nodes'?doc:type==='plans'?all.nodes.find(n=>n.id===doc.nodeId):undefined;
    const progression=type==='progressions'?doc:node&&all.progressions.find(p=>p.id===node.progressionId);
    refs.push({kind:type,id:doc.id,title:doc.title,nodeId:node?.id,
      progressionId:progression?.id,objectiveId:progression?.objectiveId});
  }
  for(const p of all.progressions) if(p.objectiveId===id) add('progressions',p);
  for(const n of all.nodes) {
    if((kind==='teachers' && n.teacherIds?.includes(id)) ||
       (n.id!==id && (n.progressionId===id || n.conceptId===id || n.parentId===id ||
        n.resources.includes(id) || n.prerequisites.some((p:any)=>p.nodeId===id)))) add('nodes',n);
  }
  for(const c of all.concepts) if(c.resources.includes(id)) add('concepts',c);
  const targetPlan=kind==='plans'?all.plans.find(p=>p.id===id):undefined;
  for(const p of all.plans) {
    const referenced=(kind==='nodes'||targetPlan)&&p.id!==id&&redirects(p,all).some(edge=>
      targetPlan ? edge.to===targetPlan.nodeId&&edge.phase===targetPlan.phase : edge.to===id);
    if(p.nodeId===id || p.questionResources.includes(id) || referenced)add('plans',p);
  }
  for(const r of all.resources) if(r.data?.items?.some((i:any)=>i.questionId===id)) add('resources',r);
  return refs;
}
