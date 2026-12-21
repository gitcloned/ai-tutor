import {structuredOutcomes} from './outcomes.js';
import type {RecordData} from './validation.js';

type Content = {nodes:RecordData[];plans:RecordData[]};
export type Dependency = {
  from:string; to?:string; ref:string; phase?:string; planId?:string; step?:string; error?:string; missingPlan?:boolean;
};

export function learningOutcomes(outline:string='') {
  const rows:string[]=[];
  let section=false;
  for(const line of outline.split(/\r?\n/)){
    if(/^#{1,6}\s/.test(line)){
      section=/^#{1,6}\s+learning (objectives|outcomes)\s*:?\s*$/i.test(line);
    }else if(section && line.trim()){
      const item=line.trim().replace(/^(?:[-*+]\s+|\d+[.)]\s+)/,'');
      if(item!==line.trim()||!rows.length)rows.push(item);
      else rows[rows.length-1]+=' '+item;
    }
  }
  return rows;
}

// A canonical ID wins. Otherwise prefer an explicitly linked prerequisite, then
// a local slug, then a globally unique slug. Never choose by collection order.
export function resolveTarget(source:RecordData,ref:string,nodes:RecordData[]){
  const exact=nodes.find(n=>n.id===ref);
  if(exact)return exact.kind==='concept'?exact:undefined;
  const matches=nodes.filter(n=>n.kind==='concept'&&n.slug===ref);
  const linked=matches.filter(n=>source.prerequisites?.some((p:{nodeId:string})=>p.nodeId===n.id));
  const local=matches.filter(n=>n.progressionId===source.progressionId);
  const candidates=linked.length?linked:local.length?local:matches;
  if(candidates.length>1)throw Error('Ambiguous redirect '+ref+'. Use a node ID.');
  return candidates[0];
}

export function redirects(plan:RecordData,all:Content):Dependency[]{
  const from=plan.nodeId;
  const source=all.nodes.find(n=>n.id===from);
  if(!source)return [];
  const result:Dependency[]=[];
  for(const block of String(plan.markdown??'').split(/(?=^## (?:Step )?[\w-]+)/gm)){
    const step=block.match(/^## (?:Step )?([\w-]+)/)?.[1];
    const mode=block.match(/^[ \t]*mode:[ \t]*(\S+)/im)?.[1];
    const state=block.match(/^[ \t]*state:[ \t]*(\S+)/im)?.[1];
    const phase=(state?state==='not_assessed':mode==='probe')?'assess':'learn';
    for(const match of block.matchAll(/^[ \t]*redirect:[ \t]*([^\r\n]*)/gim)){
      const ref=match[1].trim();
      const edge:Dependency={from,ref,phase,step,planId:plan.id};
      try{
        const target=resolveTarget(source,ref,all.nodes);
        if(!target)throw Error('Unknown redirect '+ref+'. Choose a concept node ID or unique slug.');
        edge.to=target.id;
        if(!target.phases?.includes(phase))throw Error(target.title+' does not support '+phase+'.');
        if(!all.plans.some(p=>p.nodeId===target.id&&p.phase===phase)){
          edge.missingPlan=true;
          edge.error=target.title+' needs a saved '+phase+' plan.';
        }
      }catch(e){edge.error=(e as Error).message;}
      result.push(edge);
    }
  }
  return result;
}

export function dependencyOverview(all:Content){
  const dependencies:Dependency[]=[];
  const outcomes:Record<string,string[]>={};
  const byId=new Map(all.nodes.map(n=>[n.id,n]));
  for(const n of all.nodes){
    const items=structuredOutcomes(n,byId.get(n.parentId))?.map(o=>o.text)??learningOutcomes(n.outline??'');
    if(items.length)outcomes[n.id]=items;
    for(const p of n.prerequisites??[]){
      const target=all.nodes.find(t=>t.id===p.nodeId);
      dependencies.push({from:n.id,to:target?.id,ref:p.nodeId,phase:p.requiredPhase,
        error:target?undefined:'Missing prerequisite '+p.nodeId});
    }
  }
  for(const plan of all.plans)dependencies.push(...redirects(plan,all).filter(d=>d.to!==d.from||d.error));
  return {dependencies,outcomes};
}

export function canonicalMarkdown(plan:RecordData,all:Content,portable=false,allowMissing=false){
  const edges=redirects(plan,all);
  let index=0;
  return String(plan.markdown).replace(/^[ \t]*redirect:[ \t]*[^\r\n]*/gim,()=>{
    const edge=edges[index++];
    if(edge.error&&!(allowMissing&&edge.missingPlan))throw Error(plan.title+': '+edge.error);
    if(edge.to===plan.nodeId&&!edge.missingPlan)return 'state: '+(edge.phase==='assess'?'not_assessed':'learning');
    const target=all.nodes.find(n=>n.id===edge.to)!;
    return 'redirect: '+(portable?target.slug||target.id:target.id);
  });
}

// Only traverse the phases actually requested by a redirect. A neighbouring
// draft must not prevent a valid lesson from opening.
export type PreviewWarning={source:string;from:string;step?:string;target:string;to:string;phase:string};
export function requiredPlans(root:RecordData,all:Content,warnings?:PreviewWarning[]){
  const visited=new Set<string>(),path=new Set<string>(),required:RecordData[]=[];
  function visit(p:RecordData){
    if(path.has(p.id))throw Error('Prerequisite cycle at '+p.title);
    if(visited.has(p.id))return;
    path.add(p.id);visited.add(p.id);required.push(p);
    for(const edge of redirects(p,all)){
      if(edge.missingPlan&&warnings){
        const target=all.nodes.find(n=>n.id===edge.to)!;
        warnings.push({source:p.title,from:p.nodeId,step:edge.step,target:target.title,to:target.id,phase:edge.phase!});
        continue;
      }
      if(edge.error)throw Error(p.title+': '+edge.error);
      visit(all.plans.find(q=>q.nodeId===edge.to&&q.phase===edge.phase)!);
    }
    path.delete(p.id);
  }
  visit(root);
  return required;
}
