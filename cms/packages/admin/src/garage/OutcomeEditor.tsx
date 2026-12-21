import {useState} from 'react';
import {Link} from 'react-router-dom';
import type {Doc,Workspace} from './Garage';

type Item={id:string;text:string};
type Mapping={outcomeId:string;indicators:Item[]};
export type SaveNode=(node:Doc)=>Promise<void>;
const item=(text=''):Item=>({id:crypto.randomUUID(),text});

function Items({items,onChange,label,used}:{items:Item[];onChange:(items:Item[])=>void;label:string;used?:Map<string,string[]>}){
  return <div className="go-items">
    {items.map((entry,i)=><div key={entry.id}>
      <input aria-label={label+' '+(i+1)} placeholder={label} required value={entry.text}
        onChange={e=>onChange(items.map(x=>x===entry?{...x,text:e.target.value}:x))}/>
      <button type="button" disabled={used?.has(entry.id)} aria-label={'Remove '+label+' '+(i+1)}
        onClick={()=>onChange(items.filter(x=>x!==entry))}>Remove</button>
      {used?.has(entry.id)&&<small>Mapped to {used.get(entry.id)?.join(', ')}. Unlink before removing.</small>}
    </div>)}
    <button type="button" onClick={()=>onChange([...items,item()])}>+ Add {label.toLowerCase()}</button>
  </div>;
}

export function OutcomeEditor({data,node,path,save}:{data:Workspace;node:Doc;path:(n:Doc)=>string;save:SaveNode}){
  const topic=node.kind==='chapter'?node:data.nodes.find(n=>n.id===node.parentId);
  const owner=topic===node;
  const catalog:Item[]=topic?.learningOutcomes??[];
  const mappings:Mapping[]=node.outcomeMappings??[];
  const displayed=data.outcomes?.[node.id]??[];
  const legacy=(owner?node.learningOutcomes:node.outcomeMappings)===undefined && displayed.length>0;
  const [draft,setDraft]=useState<Doc>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const used=new Map<string,string[]>();
  const children=data.nodes.filter(n=>n.parentId===node.id&&n.kind==='concept');
  for(const child of children)for(const m of child.outcomeMappings??[]){
    used.set(m.outcomeId,[...used.get(m.outcomeId)??[],child.title]);
  }
  function edit(){
    setError('');
    setDraft(owner?{...node,learningOutcomes:legacy?displayed.map(t=>item(t)):catalog}:{...node,outcomeMappings:mappings});
  }
  const links:Mapping[]=draft?.outcomeMappings??[];
  const available=topic&& !['subject','unit'].includes(topic.groupType);
  return <section className="go">
    {available&&(owner||catalog.length>0)&&<button className="gp-edit-outcomes" onClick={edit}>{owner?'Edit topic outcomes':'Map outcomes'}</button>}
    <h2>Learning outcomes <small>{displayed.length}</small></h2>
    {!owner&&available&&<Link to={path(topic)+'?tab=dependencies'}>{catalog.length?'Topic outcomes':'Define outcomes on the topic'} · {topic.title} ↗</Link>}
    {legacy&&<p>From the <Link to={path(node)+'?tab=outline'}>outline</Link>. Saving a structured list replaces this view and preserves the outline.</p>}
    {legacy?<ol>{displayed.map((t,i)=><li key={i}>{t}</li>)}</ol>:
      <ol>{catalog.map(o=>{
        const link=mappings.find(m=>m.outcomeId===o.id);
        if(!owner&&!link)return null;
        return <li key={o.id}>{o.text}
          {owner?<div>{children.filter(c=>c.outcomeMappings?.some((m:Mapping)=>m.outcomeId===o.id)).map(c=>
            <Link key={c.id} to={path(c)+'?tab=dependencies'}>{c.title} ↗ </Link>)}</div>:
            <ul>{link?.indicators.map(i=><li key={i.id}>{i.text}</li>)}</ul>}
        </li>;
      })}</ol>}
    {!displayed.length&&<p>{owner?'No outcomes recorded.':'No outcomes mapped yet.'}</p>}
    {draft&&<dialog className="gg-dialog" ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={e=>{e.preventDefault();if(!busy)setDraft(undefined)}}>
      <form onSubmit={async e=>{
        e.preventDefault();setBusy(true);setError('');
        try{await save(draft);setDraft(undefined)}catch(err){setError((err as Error).message)}finally{setBusy(false)}
      }}>
        <h2>{owner?'Topic outcomes':'Outcomes and indicators'}</h2><p>{node.title}</p>
        <fieldset disabled={busy}>
        {owner?<><Items label="Outcome" items={draft.learningOutcomes} used={used} onChange={learningOutcomes=>setDraft({...draft,learningOutcomes})}/>
          {children.some(c=>data.outcomes?.[c.id]?.length&&!c.outcomeMappings)&&<details><summary>Import from sub-topic outlines</summary>
            {children.filter(c=>!c.outcomeMappings).flatMap(c=>(data.outcomes?.[c.id]??[]).map((text,i)=>
              <button key={c.id+i} type="button" disabled={draft.learningOutcomes.some((o:Item)=>o.text===text)}
                onClick={()=>setDraft({...draft,learningOutcomes:[...draft.learningOutcomes,item(text)]})}>+ {text}</button>))}
          </details>}</>:catalog.map(o=>{
          const link=links.find(m=>m.outcomeId===o.id);
          return <div className="go-choice" key={o.id}><label>
            <input type="checkbox" checked={!!link} onChange={()=>setDraft({...draft,outcomeMappings:link?links.filter(m=>m!==link):[...links,{outcomeId:o.id,indicators:[]}]})}/>{o.text}</label>
            {link&&<Items label="Indicator" items={link.indicators} onChange={indicators=>setDraft({...draft,outcomeMappings:links.map(m=>m===link?{...m,indicators}:m)})}/>}
          </div>;
        })}
        </fieldset>
        {error&&<p role="alert">{error}</p>}
        <footer><button type="button" disabled={busy} onClick={()=>setDraft(undefined)}>Cancel</button><button className="gp-primary" disabled={busy}>Save outcomes</button></footer>
      </form>
    </dialog>}
  </section>;
}
