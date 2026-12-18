import { TeacherSprite } from './TeacherSprite';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Doc, Workspace } from './Garage';

type Props = {
  data: Workspace;
  busy: boolean;
  saveProfile: (profile:Doc, done:()=>void) => void;
} & ({node:Doc; ancestors:Doc[]; assign:(ids:string[])=>void} |
     {node?:undefined; ancestors?:undefined; assign?:undefined});

type Mapping = {node:Doc; path:string; url:string; role:string; source:string};

function indexMappings(data:Workspace) {
  const nodes = new Map(data.nodes.map(n=>[n.id,n]));
  const progressions = new Map(data.progressions.map(p=>[p.id,p]));
  const objectives = new Map(data.objectives.map(o=>[o.id,o.title]));
  const mappings = new Map<string,Mapping[]>();
  for (const node of data.nodes) {
    const progression = progressions.get(node.progressionId);
    if (!progression) continue;
    const path:string[] = [];
    const seen = new Set<string>();
    let source:Doc|undefined;
    let current:Doc|undefined = node;
    while (current && current.progressionId === progression.id && !seen.has(current.id)) {
      seen.add(current.id);
      path.unshift(current.title);
      if (!source && current.teacherIds?.length) source=current;
      current=nodes.get(current.parentId);
    }
    const ids:string[] = source?.teacherIds ?? ['khan-sir'];
    const url = '/garage/objectives/'+progression.objectiveId+'/progressions/'+progression.id+'/nodes/'+node.id+'?tab=teachers';
    const label = [objectives.get(progression.objectiveId),progression.title,...path].filter(Boolean).join(' / ');
    ids.forEach((id,i)=>{
      const rows = mappings.get(id) ?? [];
      rows.push({node,path:label,url,role:i?'Alternative':'Default',
        source:source===node?'Direct':source?'Inherited from '+source.title:'Platform default'});
      mappings.set(id,rows);
    });
  }
  return mappings;
}

function Assignments({rows}:{rows:Mapping[]}) {
  const [open,setOpen]=useState(false);
  const [query,setQuery]=useState('');
  const [limit,setLimit]=useState(30);
  if (!rows.length) return <small>No assigned nodes</small>;
  const matches=open ? rows.filter(r=>r.path.toLowerCase().includes(query.trim().toLowerCase())) : [];
  return <details className="gp-mappings" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>{rows.length} {rows.length===1?'node':'nodes'} · {rows.filter(r=>r.source==='Direct').length} direct</summary>
    {open && <>
      <input type="search" aria-label="Find assigned nodes" placeholder="Find a chapter or concept" value={query}
        onChange={e=>{setQuery(e.target.value);setLimit(30);}}/>
      {matches.slice(0,limit).map(row=><Link key={row.node.id} to={row.url}>{row.path}<small>{row.role} · {row.source}</small></Link>)}
      {!matches.length && <p>No matching nodes.</p>}
      {matches.length>limit && <button onClick={()=>setLimit(limit+30)}>Show more nodes</button>}
    </>}
  </details>;
}

function profileDraft(t:Doc):Doc {
  const voice=typeof t.voice==='string'
    ? {provider:'inworld',model:'inworld-tts-2',voiceId:'',alias:t.voice}
    : t.voice;
  return {...t,voice};
}

export function TeacherPanel({node,ancestors,data,busy,assign,saveProfile}:Props) {
  const [draft,setDraft] = useState<Doc>();
  const [query,setQuery] = useState('');
  const mappings=useMemo(()=>node?null:indexMappings(data),[node,data]);
  if (!data.teachers) return <p>Update the Garage backend to manage teachers.</p>;
  const source = node && [node,...ancestors.slice().reverse()].find(n=>n.teacherIds?.length);
  const ids:string[] = source?.teacherIds ?? ['khan-sir'];
  const current = data.teachers.find(t=>t.id===ids[0]);
  const origin = source ? source!==node ? 'Inherited from '+source.title : 'Assigned here' : 'Platform default';
  const teachers=data.teachers.filter(t=>t.title.toLowerCase().includes(query.trim().toLowerCase()));
  const add=<button className="gp-primary" disabled={busy} onClick={()=>setDraft({id:crypto.randomUUID(),title:'',persona:'',voice:{provider:'inworld',model:'inworld-tts-2',voiceId:''},avatar:null})}>＋ New teacher</button>;
  const content=draft ? (
      <form className="gp-profile" onSubmit={event=>{event.preventDefault();saveProfile(draft,()=>{setDraft(undefined);setQuery('');});}}>
        <h2>{draft.updatedAt?'Edit shared teacher':'New teacher'}</h2>
        <p>Profile changes apply to new sessions across all mapped nodes.</p>
        <label>Display name<input autoFocus required value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
        <label>Teaching persona<textarea required rows={4} maxLength={1500} value={draft.persona} onChange={e=>setDraft({...draft,persona:e.target.value})}/></label>
        <fieldset className="gp-voice"><legend>Voice</legend>
          <label>Provider<select value={draft.voice.provider} onChange={e=>setDraft({...draft,voice:{...draft.voice,provider:e.target.value}})}>
            <option value="inworld">Inworld</option>
          </select></label>
          <label>Model<input required maxLength={100} value={draft.voice.model} onChange={e=>setDraft({...draft,voice:{...draft.voice,model:e.target.value}})}/></label>
          <label>Voice ID<input required={!draft.voice.alias} maxLength={256} autoComplete="off" placeholder={draft.voice.alias?'Use configured voice':'Enter the Inworld voice ID'}
            value={draft.voice.voiceId} onChange={e=>setDraft({...draft,voice:{...draft.voice,voiceId:e.target.value.trim()}})}/></label>
          {draft.voice.alias && <small>Leave the ID blank to use the server setting for {draft.voice.alias==='khan'?'Khan Sir':'Sumeet Sir'}.</small>}
        </fieldset>
        <fieldset className="gp-avatar-field"><legend>Avatar sprite</legend><TeacherSprite profile={draft} change={setDraft} editing busy={busy}/></fieldset>
        <div className="gp-actions"><button className="gp-primary" disabled={busy}>Save profile</button><button type="button" disabled={busy} onClick={()=>setDraft(undefined)}>Cancel</button></div>
      </form>
  ) : <>
    {node && <div className="gp-section-title">
      <div><h2>{current?.title} teaches {node.title}</h2>
        <p>{origin}. Child nodes inherit this selection until you assign another teacher.</p></div>
      <button disabled={busy||source!==node} onClick={()=>assign([])}>Use inherited teachers</button>
    </div>}
    <div className="gp-teacher-tools">
      <input type="search" aria-label="Find a teacher" placeholder="Find a teacher" value={query} onChange={e=>setQuery(e.target.value)}/>
      {node && add}
    </div>
    {!teachers.length && <p className="gp-empty">{query?'No matching teachers.':'Add your first teacher.'}</p>}
    {teachers.map(t=>{
      const {voice}=profileDraft(t);
      const active = t.id===ids[0];
      const included = ids.includes(t.id);
      const others = ids.filter(id=>id!==t.id);
      return <section key={t.id} className="gp-teacher" aria-label={t.title}>
        <TeacherSprite profile={t} change={next=>setDraft(profileDraft(next))} busy={busy}/>
        <div className="gp-teacher-info"><strong>{t.title}{node ? active?' · Default':included?' · Alternative':'' : t.id==='khan-sir'?' · Platform default':''}</strong>
          <p>{t.persona}</p><small>Inworld · {voice.model} · {voice.voiceId || (voice.alias==='khan'?'Khan Sir':'Sumeet Sir')+' (server setting)'}</small>
          {mappings && <Assignments rows={mappings.get(t.id)??[]}/>}
        </div>
        <div className="gp-actions">
          {node && !active && <>
            <button disabled={busy} onClick={()=>assign([t.id,...others])}>Make default</button>
            <button disabled={busy} onClick={()=>assign(included?others:[...ids,t.id])}>{included?'Remove':'Add alternative'}</button>
          </>}
          <button disabled={busy} onClick={()=>setDraft(profileDraft(t))}>Edit profile</button>
        </div>
      </section>;
    })}
  </>;
  return node ? content : <>
    <section className="gp-page-heading">
      <div><h1>Teachers</h1><p className="gp-subtitle">Manage shared profiles and open a mapped node to change its teachers.</p></div>
      {!draft && add}
    </section>
    <main className="gp-page">{content}</main>
  </>;
}
