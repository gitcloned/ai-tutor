import {dependencyOverview,redirects} from './dependencies.js';
import type {RecordData} from './validation.js';

type Read=(kind:'nodes'|'plans'|'objectives'|'progressions',filter:Record<string,unknown>,fields?:string[])=>Promise<RecordData[]>;
const label=['id','title','kind','groupType','parentId','progressionId','order'];
const ids=(rows:RecordData[])=>rows.map(n=>n.id);
const required=(rows:RecordData[])=>rows.flatMap(n=>n.prerequisites?.map((p:{nodeId:string})=>p.nodeId)??[]);

// Only the focused topic supplies Markdown. A green-only expansion never queries plans.
async function localRedirects(children:RecordData[],read:Read){
  const plans=await read('plans',{nodeId:{$in:ids(children)}},['id','nodeId','phase','markdown']);
  const refs=plans.flatMap(p=>Array.from(String(p.markdown??'').matchAll(/^[ \t]*redirect:[ \t]*([^\r\n]*)/gim),m=>m[1].trim()));
  if(!refs.length)return [];
  // Resolve against every matching slug, including ambiguous ones outside this neighbourhood.
  const matches=await read('nodes',{$or:[{id:{$in:refs}},{slug:{$in:refs}}]},[...label,'slug','phases']);
  const phases=await read('plans',{nodeId:{$in:ids(matches)}},['nodeId','phase']);
  const byId=new Map([...matches,...children].map(n=>[n.id,n]));
  const context={nodes:[...byId.values()],plans:phases};
  return plans.flatMap(p=>redirects(p,context)).filter(e=>e.to!==e.from||e.error);
}

export async function topicGraph(id:string,focus:boolean,read:Read){
  const [topic]=await read('nodes',{id,kind:'chapter'},label);
  if(!topic)throw Error('Topic not found.');
  const children=await read('nodes',{kind:'concept',parentId:id});
  const brown=focus?await localRedirects(children,read):[];
  async function adjacent(rows:RecordData[],extra:string[]=[]){
    return read('nodes',{kind:'concept',$or:[
      {id:{$in:[...required(rows),...extra]}},{'prerequisites.nodeId':{$in:ids(rows)}}
    ]},[...label,'prerequisites']);
  }
  const related=await adjacent(children,brown.flatMap(e=>e.to?[e.to]:[]));
  const topics=[...new Set([id,...related.map(n=>n.parentId).filter(Boolean)])];
  // Keep complete editable records only for the visible cards. The next ring
  // needs just enough identity and adjacency information for Expand counts.
  const visible=await read('nodes',{$or:[{id:{$in:topics}},{kind:'concept',parentId:{$in:topics}}]});
  const chips=visible.filter(n=>n.kind==='concept');
  const boundary=await adjacent(chips);
  const nodes=new Map<string,RecordData>();
  const result:Record<string,unknown>={};
  if(focus){
    const [tree,progressions,objectives]=await Promise.all([
      read('nodes',{$or:[{progressionId:topic.progressionId},{kind:'chapter'}]},label),
      read('progressions',{},['id','title','objectiveId']),read('objectives',{},['id','title'])
    ]);
    for(const n of tree)nodes.set(n.id,{...n,resources:[],phases:[]});
    Object.assign(result,{progressions,objectives,plans:[],resources:[],concepts:[]});
  }
  for(const n of [...boundary,...visible])nodes.set(n.id,n);
  const overview=dependencyOverview({nodes:[...nodes.values()],plans:[]});
  const chipIds=new Set(ids(chips));
  const green=overview.dependencies.filter(e=>chipIds.has(e.from)||e.to&&chipIds.has(e.to));
  return {...result,nodes:[...nodes.values()],dependencies:[...green,...brown],outcomes:overview.outcomes,editable:ids(chips)};
}
