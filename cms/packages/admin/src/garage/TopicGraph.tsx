import {useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {useQueries} from '@tanstack/react-query';
import {request,type Doc,type Workspace,type Dependency} from './Garage';
import type {SaveNode} from './OutcomeEditor';
import {chip,head,inset,layout,reachable,row,topicIndex,width,type Edge} from './topicLayout';
import './topicGraph.css';

const phaseNames:Record<string,string>={assess:'Assess',learn:'Learn',master:'Master',getExamReady:'Get exam ready'};
type Edit={source:string;target:string;original?:string;phase:string;redirect?:Edge};

type Part=Pick<Workspace,'nodes'|'dependencies'|'outcomes'>&{editable:string[]};

function mergeGraph(base:Workspace,parts:Part[]){
  const nodes=new Map(base.nodes.map(n=>[n.id,n]));
  const dependencies=new Map<string,Dependency>();
  const outcomes={...base.outcomes};
  for(const part of [base,...parts]){
    for(const edge of part.dependencies??[]){
      dependencies.set(JSON.stringify([edge.from,edge.to,edge.ref,edge.planId,edge.step]),edge);
    }
  }
  for(const part of parts){
    Object.assign(outcomes,part.outcomes);
    for(const n of part.nodes){
      // Never replace a complete, versioned document with a boundary projection.
      if(n.updatedAt||!nodes.get(n.id)?.updatedAt)nodes.set(n.id,n);
    }
  }
  return {...base,nodes:[...nodes.values()],dependencies:[...dependencies.values()],outcomes};
}

export function TopicGraph({data:base,topic,save}:{data:Workspace;topic:Doc;save:SaveNode}){
  const [expanded,setExpanded]=useState(new Set<string>());
  const [pins,setPins]=useState<string[]>([]);
  const requested=[...new Set([...expanded,...pins])];
  const extra=useQueries({
    queries:requested.map(id=>({
      queryKey:['garage-graph','green',id],
      queryFn:async():Promise<Part>=>request('/nodes/'+encodeURIComponent(id)+'/graph?greenOnly=1'),
      staleTime:30000,refetchOnWindowFocus:false,retry:1
    })),
    combine:results=>({
      loaded:results.flatMap((r,i)=>r.data?[requested[i]]:[]),
      parts:results.flatMap(r=>r.data?[r.data]:[]),
      loading:results.some(r=>r.isPending),failed:results.some(r=>r.isError)
    })
  });
  const data=useMemo(()=>mergeGraph(base,extra.parts),[base,extra.parts]);
  const index=useMemo(()=>topicIndex(data),[data]);
  const {nodes,topics,edges}=index;
  const [redirects,setRedirects]=useState(true);
  const [query,setQuery]=useState('');
  const [selected,setSelected]=useState('');
  const [edit,setEdit]=useState<Edit>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [drag,setDrag]=useState('');
  const frame=useRef<HTMLDivElement>(null);
  const pan=useRef<{x:number;y:number}>();
  const [view,setView]=useState({x:0,y:0,z:1});
  const graph=useMemo(()=>layout(index,topic.id,
    new Set(extra.loaded.filter(id=>expanded.has(id))),pins.filter(id=>extra.loaded.includes(id)),redirects),
    [index,topic.id,expanded,pins,redirects,extra.loaded]);
  function fit(){
    const el=frame.current!;
    const z=Math.min(1.15,el.clientWidth/graph.width,el.clientHeight/graph.height);
    setView({x:(el.clientWidth-graph.width*z)/2,y:(el.clientHeight-graph.height*z)/2,z});
  }
  useLayoutEffect(()=>{
    fit();
    const observer=new ResizeObserver(fit);
    observer.observe(frame.current!);
    return ()=>observer.disconnect();
  },[graph.width,graph.height]);
  function zoom(factor:number){
    const el=frame.current!;
    const z=Math.max(.1,Math.min(2,view.z*factor));
    const shift=(offset:number,size:number)=>size/2+(offset-size/2)*z/view.z;
    setView({x:shift(view.x,el.clientWidth),y:shift(view.y,el.clientHeight),z});
  }
  function toggle(id:string){
    const next=new Set(expanded);
    if(next.has(id))next.delete(id);else next.add(id);
    setExpanded(next);
  }
  function progression(n:Doc){return data.progressions.find(p=>p.id===n.progressionId)}
  function path(n:Doc){return '/garage/objectives/'+progression(n)?.objectiveId+'/progressions/'+n.progressionId+'/nodes/'+n.id}
  function open(source:string,target:string,redirect?:Edge){
    const old=nodes.get(target)?.prerequisites?.find((p:any)=>p.nodeId===source);
    setError('');
    setEdit({source,target,phase:old?.requiredPhase??'',original:old?.nodeId,redirect});
  }
  const target=nodes.get(edit?.target??'');
  const source=nodes.get(edit?.source??'');
  const existing=target?.prerequisites?.some((p:any)=>p.nodeId===source?.id&&p.nodeId!==edit?.original);
  const cycle=target&&source&&reachable(edges.filter(e=>!e.planId),target.id).has(source.id);
  const warning=cycle?'This link would create a prerequisite cycle.':existing?'This prerequisite already exists.':'';
  async function commit(remove=false){
    if(!edit||!target||!source||(!remove&&warning))return;
    if(!target.updatedAt||!target.resources){setError('Reload this topic before editing.');return;}
    const prerequisites=target.prerequisites.filter((p:any)=>p.nodeId!==edit.original);
    if(!remove)prerequisites.push({nodeId:source.id,...(edit.phase?{requiredPhase:edit.phase}:{})});
    setBusy(true);
    try{
      await save({...target,prerequisites});
      setEdit(undefined);
    }catch(e){setError((e as Error).message)}finally{setBusy(false)}
  }
  const visible=graph.cards.flatMap(c=>c.items);
  useLayoutEffect(()=>{
    if(selected&&!graph.cards.some(c=>c.items.some(n=>n.id===selected)))setSelected('');
  },[graph,selected]);
  const shown=graph.paths.map(p=>p.edge);
  const upstream=reachable(shown,selected,true),downstream=reachable(shown,selected);
  const matches=topics.filter(t=>!graph.cards.some(c=>c.id===t.id)&&
    (t.title+' '+progression(t)?.title).toLowerCase().includes(query.trim().toLowerCase()));
  const plans=edges.filter(e=>e.planId&&e.from===target?.id&&e.to===(edit?.original??source?.id));
  const label=(n:Doc)=>n.title+' · '+progression(n)?.title;
  const focus=nodes.get(selected);
  const selectedErrors=data.dependencies?.filter(e=>e.error&&visible.some(n=>n.id===e.from))??[];
  return <div className="gg">
    <div className="gg-tools">
      <div className="gg-search"><input type="search" placeholder="Find another topic…" aria-label="Find another topic" value={query}
        onKeyDown={e=>{if(e.key==='Escape')setQuery('')}} onChange={e=>setQuery(e.target.value)}/>
        {query&&<div>{matches.slice(0,30).map(n=><button key={n.id} onClick={()=>{setPins([...pins,n.id]);setQuery('')}}>{label(n)}</button>)}
          {!matches.length&&<p>No other topics found</p>}</div>}
      </div>
      <button className="gp-primary" disabled={visible.length<2} onClick={()=>open(selected,'')}>+ Dependency</button>
      <label><input type="checkbox" checked={redirects} onChange={()=>setRedirects(!redirects)}/>Current topic redirects</label>
      <div className="gg-zoom">
        <button aria-label="Zoom out" onClick={()=>zoom(.82)}>−</button><span>{Math.round(view.z*100)}%</span>
        <button aria-label="Zoom in" onClick={()=>zoom(1.22)}>+</button>
        <button onClick={fit}>Fit</button>
        <button onClick={()=>{setExpanded(new Set());setPins([]);setSelected('');setQuery('');fit()}}>Reset</button>
      </div>
    </div>
    {extra.loading&&<p role="status">Loading topic…</p>}
    {extra.failed&&<p role="alert">Could not load a topic. Reset the graph and try again.</p>}
    <div className="gg-frame"  ref={frame} onPointerDown={e=>{
      if(e.button!==0||(e.target as Element).closest('button,a,path,article'))return;
      setQuery('');setSelected('');
      pan.current={x:e.clientX-view.x,y:e.clientY-view.y};
      e.currentTarget.setPointerCapture(e.pointerId);
    }} onPointerMove={e=>{if(pan.current)setView({...view,x:e.clientX-pan.current.x,y:e.clientY-pan.current.y})}}
      onLostPointerCapture={()=>pan.current=undefined}>
      <div className="gg-world" style={{width:graph.width,height:graph.height,transform:`translate(${view.x}px,${view.y}px) scale(${view.z})`}}>
        {graph.cards.map(c=>{
          const n=nodes.get(c.id)!;
          const root=n.id===topic.id;
          const canExpand=expanded.has(n.id)||c.more>0;
          return <article key={c.id} className={root?'gg-root':''} style={{left:c.x,top:c.y,width,height:c.h}}>
            <header style={{height:head}}>
              <div>{progression(n)?.title}
                {root?<span>Current topic</span>:canExpand?<button onClick={()=>toggle(n.id)}>{expanded.has(n.id)?'Collapse':'Expand +'+c.more}</button>:<span>All neighbours shown</span>}
              </div>
              <button title={n.title} disabled={!root&&!canExpand} onClick={()=>root?fit():toggle(n.id)}>{n.title}</button>
              <Link to={path(n)+'?tab=dependencies'}>{data.outcomes?.[n.id]?.length??0} outcomes ↗</Link>
              {!root&&<Link to={path(n)+'?tab=graph'}>Focus here</Link>}
            </header>
            {!c.items.length&&<p>No sub-topics yet</p>}
            {c.items.map((s,i)=><button key={s.id} className="gg-chip" title={s.title} draggable
              style={{left:inset,top:head+i*row,width:chip}}
              data-active={selected===s.id} data-faint={!!selected&&!upstream.has(s.id)&&!downstream.has(s.id)}
              onClick={()=>setSelected(selected===s.id?'':s.id)}
              onDragStart={e=>{e.dataTransfer.setData('text/plain',s.id);setDrag(s.id)}} onDragEnd={()=>setDrag('')}
              onDragOver={e=>{if(drag&&drag!==s.id)e.preventDefault()}}
              onDrop={e=>{e.preventDefault();if(drag&&drag!==s.id)open(drag,s.id);setDrag('')}}>
              <span>{s.title}</span>
            </button>)}
          </article>;
        })}
        <svg width={graph.width} height={graph.height}>
          <defs>{['required','redirect'].map(k=><marker key={k} id={k} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse">
            <path d="M0 0 L8 4 L0 8 Z" fill={k==='redirect'?'#a7611a':'#447a67'}/></marker>)}</defs>
          {graph.paths.map(({edge:e,d},i)=>{
            const kind=e.planId?'redirect':'required';
            const title=nodes.get(e.to)?.title+' → '+nodes.get(e.from)?.title;
            const active=!selected||upstream.has(e.from)||downstream.has(e.to);
            const show=()=>open(e.to,e.from,e.planId?e:undefined);
            return <g className={kind} key={i} opacity={active?1:.12} onClick={show} role="button" tabIndex={0}
              aria-label={(e.planId?'View redirect ':'Edit prerequisite ')+title}
              onKeyDown={ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();show()}}}>
              <title>{title}</title><path d={d} className="gg-hit"/><path d={d} markerEnd={'url(#'+kind+')'}/>
            </g>;
          })}
        </svg>
      </div>
    </div>
    <div className="gg-bottom">
       {!!selectedErrors.length&&<Link title={selectedErrors[0].error} to={path(nodes.get(selectedErrors[0].from)!)+'?tab=dependencies'}>Check links ({selectedErrors.length})</Link>}
      <span>→ Prerequisite</span>{redirects&&<span>⇢ Redirect from current topic</span>}
      {focus?<><Link to={path(focus)+'?tab=dependencies'}>{focus.title} · Outcomes ↗</Link>
        <button onClick={()=>open('',selected)}>Add prerequisite</button><button onClick={()=>setSelected('')}>Clear</button></>:
      <p>Drag a prerequisite onto a sub-topic to connect them. Select an arrow to inspect it.</p>}
    </div>
    {edit&&<dialog className="gg-dialog" ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={e=>{e.preventDefault();if(!busy)setEdit(undefined)}}>
      <h2>{edit.redirect?'Lesson redirect':edit.original?'Edit dependency':'Add dependency'}</h2>
      <fieldset disabled={busy}>
        <label>Prerequisite<select disabled={!!edit.redirect} value={edit.source} onChange={e=>setEdit({...edit,source:e.target.value,phase:''})}>
          <option value="">Choose sub-topic</option>{visible.map(n=><option key={n.id} value={n.id}>{label(n)}</option>)}</select></label>
        <label>Required by<select disabled={!!edit.original||!!edit.redirect} value={edit.target} onChange={e=>setEdit({...edit,target:e.target.value})}>
          <option value="">Choose sub-topic</option>{visible.map(n=><option key={n.id} value={n.id}>{label(n)}</option>)}</select></label>
        {!edit.redirect&&<label>Required phase<select value={edit.phase} onChange={e=>setEdit({...edit,phase:e.target.value})}>
          <option value="">Any phase</option>{source?.phases.map((p:string)=><option value={p} key={p}>{phaseNames[p]}</option>)}</select></label>}
      </fieldset>
      {target&&target.parentId!==topic.id&&<p>Focus on the dependent topic to check its lesson redirects.</p>}
      {plans.length>0&&target&&<p>{edit.original?'Changes here leave lesson redirects intact.':'This redirect has no declared prerequisite.'}
        {plans.map((p,i)=><Link key={i} to={path(target)+'?tab=plans&document=plans:'+p.planId+'&field=markdown'}>Open lesson · Step {p.step} ↗</Link>)}</p>}
      {(error||warning&&!edit.redirect)&&<p role="alert">{error||warning}</p>}
      <footer>
        {edit.original&&!edit.redirect&&<button disabled={busy} className="gg-remove" onClick={()=>commit(true)}>Remove dependency</button>}
        <button disabled={busy} onClick={()=>setEdit(undefined)}>{edit.redirect?'Close':'Cancel'}</button>
        {!edit.redirect&&<button disabled={busy||!target||!source||!!warning} className="gp-primary" onClick={()=>commit()}>Save dependency</button>}
      </footer>
    </dialog>}
  </div>;
}
