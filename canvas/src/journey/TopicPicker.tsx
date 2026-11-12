import {useEffect,useState} from 'react';
import {request} from './api';
import type {Assignment} from './learning';

type GarageNode={id:string;title:string;parentId:string|null;order:number;kind:string;phases:string[];path:string[];topicId:string;subjectId:string};
type GarageObjective={id:string;title:string;nodes:GarageNode[]};

export default function TopicPicker({value,onChange,onReady}:{grade:string;initialValue?:Assignment[];value:Assignment[];onChange:(value:Assignment[])=>void;onReady:(ready:boolean)=>void}){
  const [objectives,setObjectives]=useState<GarageObjective[]>([]);
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(true);
  const [activeObj,setActiveObj]=useState('');
  const [search,setSearch]=useState('');
  const [revision,setRevision]=useState(0);

  useEffect(()=>{
    let active=true;onReady(false);setLoading(true);setError('');
    request<GarageObjective[]>('/garage/assignable',undefined,'cms').then(items=>{
      if(!active)return;
      setObjectives(items);
      setActiveObj(items[0]?.id??'');
      setLoading(false);onReady(true);
    }).catch(e=>{if(active){setError(e.message);setLoading(false);}});
    return()=>{active=false;};
  },[revision]);

  const current=objectives.find(o=>o.id===activeObj);
  const q=search.trim().toLowerCase();
  const filtered=current?.nodes.filter(n=>
    !q||n.title.toLowerCase().includes(q)||n.path.some(p=>p.toLowerCase().includes(q))
  )??[];

  // Store leaves so branch and leaf selections never create overlapping assignments.
  const descendants=(n:GarageNode):GarageNode[]=>n.kind==='concept'?[n]:
    (current?.nodes.filter(c=>c.parentId===n.id)??[]).flatMap(descendants);
  const selected=(n:GarageNode)=>value.some(v=>v.subjectId===n.subjectId&&
    (v.topicId===n.id||current?.nodes.some(p=>p.id===v.topicId&&descendants(p).some(c=>c.id===n.id))));
  const isSelected=(n:GarageNode)=>{const leaves=descendants(n);return leaves.length>0&&leaves.every(selected);};
  const setNodes=(nodes:GarageNode[],checked:boolean)=>{
    const leaves=nodes.flatMap(descendants);
    const existing=value.flatMap(v=>{
      const node=current?.nodes.find(n=>n.id===v.topicId);
      return node?descendants(node).map(n=>({topicId:n.id,subjectId:n.subjectId})):[v];
    });
    const next=checked?[...existing,...leaves.map(n=>({topicId:n.id,subjectId:n.subjectId}))]:
      existing.filter(v=>!leaves.some(n=>n.id===v.topicId&&n.subjectId===v.subjectId));
    onChange([...new Map(next.map(v=>[v.subjectId+':'+v.topicId,v])).values()]);
  };
  const renderNode=(n:GarageNode):React.ReactNode=>{
    const children=(current?.nodes.filter(c=>c.parentId===n.id)??[]).sort((a,b)=>a.order-b.order);
    if(q&&!filtered.includes(n)&&!descendants(n).some(c=>filtered.includes(c)))return null;
    const leaves=descendants(n), checked=isSelected(n);
    const checkbox=<label className={`j-check j-topic-choice ${checked?'is-selected':''}`}>
      <input type="checkbox" checked={checked} disabled={!leaves.length}
        ref={el=>{if(el)el.indeterminate=!checked&&leaves.some(selected);}}
        onChange={e=>setNodes([n],e.target.checked)}/><span>{n.title}</span></label>;
    return children.length?<details key={n.id} open><summary>{checkbox}</summary>
      <div style={{paddingLeft:20}}>{children.map(renderNode)}</div></details>:<div key={n.id}>{checkbox}</div>;
  };

  return <section className="j-topic-picker">
    <h3>Choose topics</h3>
    <p>Search and select learning nodes from your content library.</p>
    {error?<div role="alert">{error} <button type="button" className="j-link" onClick={()=>setRevision(v=>v+1)}>Try again</button></div>
    :loading?<p role="status">Loading topics…</p>
    :!objectives.length?<p>No content in garage yet.</p>
    :<>
      <div className="j-subject-tabs" role="tablist" aria-label="Objectives">
        {objectives.map(o=><button type="button" role="tab" key={o.id} aria-selected={activeObj===o.id}
          onClick={()=>{setActiveObj(o.id);setSearch('');}}>{o.title}</button>)}
      </div>
      <label className="j-topic-search">Search topics
        <input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search a topic or concept…"/>
      </label>
      <div className="j-topic-tools">
        <span>{filtered.length} nodes shown</span>
        <button type="button" disabled={!filtered.length}
          onClick={()=>setNodes(filtered,true)}>
          Select shown
        </button>
        <button type="button" disabled={!filtered.some(isSelected)}
          onClick={()=>setNodes(filtered,false)}>
          Clear shown
        </button>
      </div>
      <div className="j-picker-results" role="tabpanel" aria-label={current?.title??'Nodes'}>
        {filtered.length?current?.nodes.filter(n=>!n.parentId||!current.nodes.some(p=>p.id===n.parentId)).sort((a,b)=>a.order-b.order).map(renderNode):<p>{q?'No nodes match your search.':'No content in this objective.'}</p>}
      </div>
    </>}
    <div className="j-picker-summary">
      <strong>{value.length} topics selected</strong>
      <span>across {new Set(value.map(v=>v.subjectId)).size} subjects</span>
    </div>
  </section>;
}
