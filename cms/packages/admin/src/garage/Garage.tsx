import {questionRefs} from '../../../../lesson-questions.mjs';
import { Link } from 'react-router-dom';
import {tutorPreviewUrl,localGarage,canPreviewDevice} from './tutorPreview';
import { useEffect, useState } from 'react';
import './garage.css';
import {DevicePreview,deviceOrigin,type DeviceLink} from './DevicePreview';

export type Kind = 'objectives' | 'progressions' | 'concepts' | 'nodes' | 'resources' | 'plans';
export type Doc = { id: string; title: string; updatedAt?: string; [key: string]: any };
export type Dependency = {from:string; to?:string; ref:string; phase?:string; planId?:string; step?:string; error?:string};
export type Workspace = Record<Kind, Doc[]> & { database: string; teachers?: Doc[]; dependencies?: Dependency[]; outcomes?: Record<string,string[]> };
const phaseNames: Record<string, string> = { assess: 'Assess', learn: 'Learn', master: 'Master', getExamReady: 'Get exam ready' };
const resourceTypes = ['video', 'activity', 'note', 'theorem', 'question', 'practice-test', 'quiz', 'simulation', 'model', 'book-chapter'];
const questionTemplate = { type: 'open', difficulty: 'easy', score: 1, stem: 'Write your question here.', idealAnswer: '', stepsToSolve: [], hints: [] };
type PreviewWarning={source:string;from:string;step?:string;target:string;to:string;phase:string};
type Blocker = {kind:Kind;id:string;title:string;nodeId?:string;progressionId?:string;objectiveId?:string};
const recordNames:Record<Kind,string>={plans:'Lesson plan',nodes:'Node',concepts:'Shared concept',progressions:'Progression',resources:'Resource',objectives:'Objective'};

function blockerUrl(ref:Blocker) {
  const {kind,id,objectiveId,progressionId,nodeId}=ref;
  const params=new URLSearchParams();
  let path='/garage';
  if(objectiveId && progressionId){
    path+='/objectives/'+encodeURIComponent(objectiveId)+'/progressions/'+encodeURIComponent(progressionId);
    if(nodeId)path+='/nodes/'+encodeURIComponent(nodeId);
    if(kind==='nodes' && nodeId)return path+'?tab=details';
    if(kind==='plans')params.set('tab','plans');
  }
  params.set('document',kind+':'+id);
  params.set('field',kind==='plans'?'markdown':'json');
  return path+'?'+params;
}

class DeleteConflict extends Error {
  constructor(message:string,readonly references:Blocker[]){super(message);}
}

function ReferenceErrorMessage({references}:{references:Blocker[]}){
  return <div className="cg-blockers">
    <strong>Cannot delete this item yet</strong>
    <p>Open the linked records and remove their references first.</p>
    <ul>{references.map(ref=><li key={ref.kind+':'+ref.id}>
      <span>{recordNames[ref.kind]}</span> <Link to={blockerUrl(ref)}>{ref.title}</Link>
    </li>)}</ul>
  </div>;
}

export async function request(path: string, method = 'GET', body?: unknown) {
  const response = await fetch(`/api/garage${path}`, { method, headers: { 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const result = await response.json();
  if (method==='DELETE' && response.status===409 && Array.isArray(result.references) && result.references.length)
    throw new DeleteConflict(result.error,result.references);
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status})`);
  return result;
}
function fieldValue(doc: Doc, field: string): string { return field === 'json' ? readable(doc) : field === 'content' ? doc.data?.markdown || '' : doc[field] || ''; }
function withField(doc: Doc, field: string, value: string): Doc { return field === 'content' ? { ...doc, data: { ...doc.data, markdown: value } } : { ...doc, [field]: value }; }
function readable(doc: Doc) { const { id, updatedAt, ...body } = doc; return JSON.stringify(body, null, 2); }
function Inline({ text }: { text: string }) {
  return <>{text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\))/g).map((part, i) => {
    if (part.startsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>;
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    return link ? <a key={i} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a> : part;
  })}</>;
}
function tableCells(line: string) {
  return line.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, '|'));
}

function MarkdownLines({ text, cards }: { text: string; cards?:Map<string,string> }) {
  const lines = text.split(/\r?\n/);
  const elements = [];
  for (let j = 0; j < lines.length; j++) {
    const line = lines[j];
    const directive=cards&&line.trim().match(/^question:\s*([\w-]+)$/i);
    if(directive&&cards?.has(directive[1])){
      const stem=cards.get(directive[1]);
      elements.push(<section key={j} className="cg-question-card">
        <small>Question · {directive[1]}</small>
        {stem?<div>{stem}</div>:<p role="alert">Select this question in the lesson plan.</p>}
      </section>);
      continue;
    }
    const divider = lines[j + 1];
    if (line.includes('|') && divider?.includes('|')) {
      const headers = tableCells(line);
      const rules = tableCells(divider);
      if (rules.length === headers.length && rules.every(rule => /^:?-+:?$/.test(rule))) {
        const align = rules.map(rule => rule.endsWith(':') ? rule.startsWith(':') ? 'center' : 'right' : 'left');
        const rows = [];
        const start = j++;
        while (lines[j + 1]?.includes('|') && !/^#|^[-*] /.test(lines[j + 1])) {
          const cells = tableCells(lines[++j]);
          rows.push(<tr key={j}>{headers.map((_, col) =>
            <td key={col} style={{textAlign:align[col]}}><Inline text={cells[col] ?? ''} /></td>)}</tr>);
        }
        elements.push(<div className="cg-table" key={start}>
          <table><thead><tr>{headers.map((header, col) =>
            <th key={col} scope="col" style={{textAlign:align[col]}}><Inline text={header} /></th>)}</tr></thead>
            <tbody>{rows}</tbody></table>
        </div>);
        continue;
      }
    }
    const heading = line.match(/^(#{1,4})\s+(.*)/);
    if (heading) elements.push(<div key={j} className={`cg-h${heading[1].length}`}><Inline text={heading[2]} /></div>);
    else if (/^[-*] /.test(line)) elements.push(<div key={j} className="cg-list">• <Inline text={line.slice(2)} /></div>);
    else elements.push(line ? <p key={j}><Inline text={line} /></p> : <div className="cg-blank" key={j} />);
  }
  return <div>{elements}</div>;
}

function Markdown({ text,cards }: { text: string; cards?:Map<string,string> }) {
  return <div className="cg-markdown">{String(text ?? '').split(/(```[\s\S]*?```)/g).map((block, i) =>
    block.startsWith('```') ? <pre key={i}>{block.replace(/^```[^\n]*\n?/, '').replace(/```$/, '')}</pre>
      : <MarkdownLines key={i} text={block} cards={cards}/>)}</div>;
}
type EditorProps = { workspace?: Workspace; onRefresh?: () => Promise<Workspace>; embedded?: boolean; progression?: string; document?: { kind: Kind; id: string; field?: string }; onOpen?: (kind: Kind, doc: Doc, field: string) => void; onDirty?: (dirty: boolean) => void; onSaved?: () => void; onDeleted?: (kind:Kind) => void };
export default function Garage(props: EditorProps = {}) {
  const [localWorkspace, setWorkspace] = useState<Workspace>();
  const workspace=props.workspace ?? localWorkspace;
  const [progressionId, setProgressionId] = useState(props.progression || localStorage.getItem('garage.progression') || '');
  const [selection, setSelection] = useState<{ kind: Kind; doc: Doc }>();
  const [draft, setDraft] = useState('');
  const [field, setField] = useState('json');
  const [view, setView] = useState('edit');
  useEffect(() => {
    setView(selection?.kind === 'plans' && field === 'markdown' ? 'split' : 'edit');
  }, [selection?.kind, selection?.doc.id, field]);
  const [library, setLibrary] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [error, setError] = useState<React.ReactNode>('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [create, setCreate] = useState<Kind>();
  const [name, setName] = useState('');
  const [type, setType] = useState('note');
  const [sources, setSources] = useState<string[]>();
  const [source, setSource] = useState('');
  const [picker, setPicker] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const initial = selection ? fieldValue(selection.doc, field) : '';
  const dirty = draft !== initial;
  const progression = workspace?.progressions.find(p => p.id === progressionId);
  const refresh = async () => { if(props.onRefresh)return props.onRefresh(); const result = await request('/workspace'); setWorkspace(result); return result as Workspace; };
  useEffect(() => { if(!props.workspace)refresh().catch(e => setError(e.message)); }, []);
  useEffect(() => {
    if (!workspace || !props.document) return;
    const { kind, id, field: routeField } = props.document;
    const doc = workspace[kind].find(d => d.id === id);
    if (!doc) return;
    const nextField = routeField || (kind === 'plans' ? 'markdown' : kind === 'resources' && doc.data?.markdown != null ? 'content' : 'json');
    setSelection({kind, doc}); setField(nextField); setDraft(fieldValue(doc, nextField));
  }, [!!workspace, props.document?.id, props.document?.kind, props.document?.field]);
  useEffect(() => { props.onDirty?.(dirty); return () => props.onDirty?.(false); }, [dirty]);
  useEffect(() => { localStorage.setItem('garage.progression', progressionId); }, [progressionId]);
  useEffect(() => {
    const guard = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', guard); return () => window.removeEventListener('beforeunload', guard);
  }, [dirty]);
  useEffect(() => { if (selection && dirty) { try { localStorage.setItem(`garage.draft.${selection.kind}.${selection.doc.id}.${field}`, draft); } catch { /* A full browser cache must not interrupt authoring. */ } } }, [draft, selection, field]);
  function canLeave() { return !dirty || window.confirm('Discard unsaved editor changes? A recovery copy is kept in this browser.'); }
  function open(kind: Kind, doc: Doc, nextField = kind === 'plans' ? 'markdown' : kind === 'resources' && doc.data?.markdown != null ? 'content' : 'json', force = false) {
    if (!force && !canLeave()) return;
    props.onOpen?.(kind, doc, nextField);
    const saved = fieldValue(doc, nextField);
    setSelection({ kind, doc }); setField(nextField); setDraft(saved); setError(''); setNotice(''); setPicker(false);
  }
  function restoreDraft() {
    if (!selection) return;
    const recovered = localStorage.getItem(`garage.draft.${selection.kind}.${selection.doc.id}.${field}`);
    if (recovered != null) { setDraft(recovered); setNotice('Recovered browser draft. Save to store it in the CMS.'); }
  }
  async function perform(fn: () => Promise<void>) {
    setError(''); setNotice(''); setBusy(true);
    try { await fn(); }
    catch (e: any) { setError(e instanceof DeleteConflict ? <ReferenceErrorMessage references={e.references}/> : e.message); }
    finally { setBusy(false); }
  }
  const [gaps,setGaps]=useState<PreviewWarning[]>([]);
  const [device,setDevice]=useState<DeviceLink|null>(null);
  const [deviceWarning,setDeviceWarning]=useState(false);
  async function launch(tab:Window|null,id:string,acceptedWarnings?:PreviewWarning[]){
    const path='/plans/'+encodeURIComponent(id);
    const response=!tab && localGarage
      ? await request(path+'/preview')
      : await request(path+(tab?'/preview-ticket':'/device-ticket'),'POST',{acceptedWarnings});
    if(response.warnings?.length&&JSON.stringify(response.warnings)!==JSON.stringify(acceptedWarnings)){
      tab?.close();
      setDeviceWarning(!tab);
      setGaps(response.warnings);
      return;
    }
    if(tab || !localGarage){
      if(!response.ticket)throw Error('Garage could not prepare this preview.');
      const url=tutorPreviewUrl(response.ticket);
      if(tab)tab.location.href=url;
      else setDevice({url,expiresAt:response.expiresAt});
    }else{
      const origin=await deviceOrigin(id,acceptedWarnings);
      setDevice({url:origin?tutorPreviewUrl(id,origin):''});
    }
    setGaps([]);
  }
  function proceed(){
    if(!selection)return;
    if(deviceWarning){
      void perform(()=>launch(null,selection.doc.id,gaps));
      return;
    }
    const tab=window.open('about:blank','_blank');
    if(!tab){setGaps([]);setError('Allow pop-ups to open the tutor.');return;}
    tab.opener=null;
    void perform(async()=>{
      try{await launch(tab,selection.doc.id,gaps)}
      catch(e){tab.close();setGaps([]);throw e}
    });
  }
  async function save(preview: boolean|'device' = false) {
    if (!selection) return;
    let previewTab:Window|null=null;
    if(preview===true){try{const url=tutorPreviewUrl(selection.doc.id);previewTab=window.open('about:blank','_blank');if(!previewTab)throw new Error('Allow pop-ups to open the tutor.');previewTab.opener=null;}catch(e:any){setError(e.message);return;}}
    await perform(async () => {
      try {
      const doc = field === 'json' ? { ...JSON.parse(draft), id: selection.doc.id, updatedAt: selection.doc.updatedAt } : withField(selection.doc, field, draft);
      const result = await request(`/${selection.kind}/${doc.id}`, 'PUT', doc);
      setSelection({ kind: selection.kind, doc: result });
      setDraft(fieldValue(result, field));
      await refresh(); props.onSaved?.(); setNotice('Saved');
      if(previewTab||preview==='device')await launch(previewTab,result.id);
      } catch(e){previewTab?.close();throw e;}
    });
  }
  async function addRecord() {
    if (!create || !name.trim()) return;
    await perform(async () => {
      const id = crypto.randomUUID(); const title = name.trim(); let doc: Doc = { id, title };
      if (create === 'objectives') doc.description = '';
      if (create === 'progressions') {
        if (!source) throw new Error('Choose an objective.');
        Object.assign(doc, { objectiveId: source, audience: '', description: '', status: 'draft' });
      }
      if (create === 'resources') Object.assign(doc, { type, language: 'en', tags: [], description: '', data: type === 'question' ? questionTemplate : ['quiz', 'practice-test'].includes(type) ? { items: [] } : ['note', 'theorem', 'book-chapter'].includes(type) ? { markdown: '# ' + title + '\n\n' } : { url: '', description: '' } });
      if (create === 'nodes') {
        if (!progression) throw new Error('Choose a progression first.');
        const parentId = selection?.kind === 'nodes' && selection.doc.kind === 'chapter' ? selection.doc.id : null;
        let conceptId: string | null = null;
        if (type === 'concept') {
          conceptId = source || crypto.randomUUID();
          if (!source) await request(`/concepts/${conceptId}`, 'PUT', { id: conceptId, title, resources: [], description: '' });
        }
        Object.assign(doc, { progressionId, kind: type, conceptId, parentId, slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || id, order: workspace?.nodes.filter(n => n.progressionId === progressionId).length || 0, resources: [], prerequisites: [], phases: type === 'concept' ? ['assess', 'learn', 'master'] : [], outcomes: '', scratchpad: '' });
      }
      const result = await request(`/${create}/${id}`, 'PUT', doc);
      await refresh(); if (create === 'progressions') setProgressionId(id);
      open(create, result, create === 'resources' && result.data?.markdown != null ? 'content' : 'json', true); setCreate(undefined); setName('');
    });
  }
  async function openPlan(node: Doc, phase: string) {
    if (!canLeave()) return;
    const existing = workspace?.plans.find(p => p.nodeId === node.id && p.phase === phase);
    if (existing) return open('plans', existing, 'markdown', true);
    await perform(async () => {
      const id = crypto.randomUUID();
      const plan = { id, title: `${node.title} · ${phaseNames[phase]}`, nodeId: node.id, phase, markdown: `# ${phaseNames[phase]}: ${node.title}\n\n## ${phase === 'assess' ? '0 (Rubric)' : '1 (Introduction)'}\n\n${phase === 'assess' ? 'Define the evidence and where to go next.\n' : 'Write the tutor instructions here.\n'}`, outline: '', scratchpad: '', questionResources: [] };
      const result = await request(`/plans/${id}`, 'PUT', plan); await refresh(); open('plans', result, 'markdown', true);
    });
  }
  function beginCreate(kind: Kind, nextType = 'note') {
    if (!canLeave()) return;
    setCreate(kind); setName(''); setType(nextType); setSource(kind === 'progressions' ? workspace?.objectives[0]?.id || '' : ''); setError('');
  }
  function currentDoc(): Doc | undefined {
    if (!selection) return;
    try { return field === 'json' ? { ...JSON.parse(draft), id: selection.doc.id } : withField(selection.doc, field, draft); } catch { return undefined; }
  }
  const doc = currentDoc();
  const node = selection?.kind === 'nodes' ? selection.doc : selection?.kind === 'plans' ? workspace?.nodes.find(n => n.id === selection.doc.nodeId) : undefined;
  const concept = node ? workspace?.concepts.find(c => c.id === node.conceptId) : undefined;
  function linkResource(resource: Doc) {
    if (!doc || !selection) return;
    if (field === 'json' && !Array.isArray(doc[selection.kind === 'plans' ? 'questionResources' : 'resources'])) { setError('Fix the resource array before linking.'); return; }
    const key = selection.kind === 'plans' ? 'questionResources' : 'resources';
    const next = { ...doc, [key]: [...new Set([...(doc[key] || []), resource.id])] };
    if (field !== 'json') {
      // Keep the current Markdown edit while switching to its complete document.
      setField('json');
    }
    setDraft(readable(next)); setPicker(false); setNotice('Resource linked in draft. Save to apply.');
  }
  function renderNodes(parentId: string | null = null, depth = 0): React.ReactNode {
    return workspace?.nodes.filter(n => n.progressionId === progressionId && (n.parentId || null) === parentId).sort((a, b) => a.order - b.order).map(n => <div key={n.id}>
      <div className={`cg-tree-row ${node?.id === n.id ? 'selected' : ''}`} style={{ paddingLeft: 10 + depth * 14 }}>
        <button aria-label={`Toggle ${n.title}`} className="cg-chevron" onClick={() => setCollapsed(old => { const next = new Set(old); next.has(n.id) ? next.delete(n.id) : next.add(n.id); return next; })}>{collapsed.has(n.id) ? '▸' : '▾'}</button>
        <button className="cg-node-label" onClick={() => open('nodes', n)}>{n.title}<small>{n.kind === 'chapter' ? 'Chapter' : n.phases.map((p: string) => phaseNames[p]).join(' · ')}</small></button>
      </div>
      {!collapsed.has(n.id) && renderNodes(n.id, depth + 1)}
    </div>);
  }
  const filteredResources = workspace?.resources.filter(r => (!filter || r.type === filter) && JSON.stringify(r).toLowerCase().includes(query.toLowerCase())) || [];
  const pickable = filteredResources.filter(r => selection?.kind === 'nodes' && concept ? concept.resources.includes(r.id) : selection?.kind === 'plans' ? node?.resources.includes(r.id) && ['question', 'quiz', 'practice-test'].includes(r.type) : true);
  function preview() {
    if (!doc || !doc.title || (selection?.kind === 'resources' && !doc.data) || (selection?.kind === 'plans' && (!Array.isArray(doc.questionResources) || typeof doc.markdown !== 'string'))) return <p className="cg-muted">Fix the JSON syntax to preview.</p>;
    if (field === 'outline' || field === 'scratchpad') return <Markdown text={draft} />;
    if (selection?.kind === 'plans') {
      const cards=new Map<string,string>();
      try{
        for(const id of questionRefs(doc.markdown).values()){
          const resource=workspace?.resources.find(r=>r.id===id&&r.type==='question');
          const data=resource?.data;
          const options=data?.type==='mcq'&&Array.isArray(data.choices)
            ? data.choices.map((choice:string,i:number)=>String.fromCharCode(65+i)+'. '+choice) : [];
          cards.set(id,doc.questionResources.includes(id)&&data?.stem?[data.stem,...options].join('\n'):'');
        }
      }catch(e){return <p role="alert">{(e as Error).message}</p>}
      return <><Markdown text={doc.markdown} cards={cards}/><h3>Selected questions</h3>{doc.questionResources.map((id: string) => <p key={String(id)}><button onClick={() => { const resource = workspace?.resources.find(r => r.id === id); if (resource) open('resources', resource); }}>{workspace?.resources.find(r => r.id === id)?.title || id}</button></p>)}</>;
    }
    if (selection?.kind === 'resources') {
      const data = doc.data;
      if (doc.type === 'question') return <><small>{data.score} points {data.timeSeconds ? `· ${data.timeSeconds}s` : ''}</small><Markdown text={data.stem || ''} />{data.type==='mcq'&&Array.isArray(data.choices)&&<><small>{data.multiple?'Select all that apply':'Choose one'}</small><ol type="A">{data.choices.map((text:unknown,i:number)=><li key={i}>{String(text)}</li>)}</ol></>}<details><summary>Answer & tutor guidance</summary><Markdown text={data.idealAnswer || ''} /><ol>{(Array.isArray(data.stepsToSolve) ? data.stepsToSolve : []).map((s: string, i: number) => <li key={i}>{typeof s === 'string' ? s : JSON.stringify(s)}</li>)}</ol><p>{(Array.isArray(data.hints) ? data.hints : []).join('\n')}</p></details></>;
      if (data?.markdown != null) return <Markdown text={data.markdown} />;
      if (Array.isArray(data?.items)) return <ol>{data.items.map((item: any, i: number) => <li key={i}>{workspace?.resources.find(r => r.id === item.questionId)?.data?.stem || `Missing question: ${item.questionId}`}</li>)}</ol>;
      return <><Markdown text={data?.description || doc.description || ''} />{typeof data?.url === 'string' && /^https?:\/\//.test(data.url) && <a href={data.url} target="_blank" rel="noreferrer">Open resource ↗</a>}<pre>{JSON.stringify(data, null, 2)}</pre></>;
    }
    return <><Markdown text={doc.description || doc.outcomes || ''} /><dl>{Object.entries(doc).filter(([k]) => !['id', 'updatedAt', 'title'].includes(k)).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{Array.isArray(value) ? value.map((v: any) => typeof v === 'string' ? workspace?.resources.find(r => r.id === v)?.title || phaseNames[v] || v : JSON.stringify(v)).join(', ') || 'None' : typeof value === 'object' ? JSON.stringify(value) : String(value ?? '—')}</dd></div>)}</dl></>;
  }
  return <div className={`cg-app ${props.embedded ? 'cg-embedded' : ''}`}>
    {device&&selection&&<DevicePreview link={device} busy={busy} close={()=>setDevice(null)}
      retry={()=>{setDevice(null);void perform(()=>launch(null,selection.doc.id))}}/>}
    {!!gaps.length&&<dialog className="gg-dialog cg-preview-gaps" aria-labelledby="preview-warning-title"
      ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={e=>{e.preventDefault();if(!busy)setGaps([])}}>
      <h2 id="preview-warning-title">Some lessons are missing</h2>
      <p>Your plan is saved. You can try it now. The preview will stop only if the tutor follows one of these redirects.</p>
      <ul>{gaps.map((gap,i)=>{
        const node=workspace?.nodes.find(n=>n.id===gap.to);
        const progression=workspace?.progressions.find(p=>p.id===node?.progressionId);
        return <li key={i}>
          <small>{gap.source} · Step {gap.step}</small>
          {progression?<Link target="_blank" rel="noopener" to={`/garage/objectives/${progression.objectiveId}/progressions/${progression.id}/nodes/${gap.to}?tab=plans`}>{gap.target} ↗</Link>:gap.target}
          <span>Missing {phaseNames[gap.phase]} plan</span>
        </li>;
      })}</ul>
      <footer><button disabled={busy} onClick={()=>setGaps([])}>Cancel</button>
        <button className="cg-primary" disabled={busy} onClick={proceed}>Start preview anyway</button></footer>
    </dialog>}
    <header className="cg-top"><a href="/admin/garage" className="cg-brand">Prodigy <span>Content garage</span></a><nav><button className={!library ? 'active' : ''} onClick={() => setLibrary(false)}>Progressions</button><button className={library ? 'active' : ''} onClick={() => setLibrary(true)}>Resources <small>{workspace?.resources.length || 0}</small></button></nav><span className="cg-db">{workspace?.database || 'Connecting…'}</span></header>
    <div className="cg-body"><aside className="cg-sidebar">
      {library ? <><div className="cg-side-heading"><strong>Resource library</strong><button onClick={() => beginCreate('resources')}>＋ New</button></div><input aria-label="Search resources" placeholder="Search all resource content…" value={query} onChange={e => setQuery(e.target.value)} /><select aria-label="Resource type" value={filter} onChange={e => setFilter(e.target.value)}><option value="">All types</option>{resourceTypes.map(t => <option key={t}>{t}</option>)}</select><div className="cg-tree">{filteredResources.map(r => <button className={`cg-resource-row ${selection?.doc.id === r.id ? 'selected' : ''}`} key={r.id} onClick={() => open('resources', r)}>{r.title}<small>{r.type}</small></button>)}{!filteredResources.length && <p className="cg-hint">No resources yet. Create one, or copy an existing lesson into a progression.</p>}</div></> : <>
        <div className="cg-side-heading"><strong>Your progressions</strong><button onClick={() => beginCreate('progressions')}>＋</button></div>
        <select aria-label="Progression" value={progressionId} onChange={e => { if (canLeave()) { setProgressionId(e.target.value); setSelection(undefined); } }}><option value="">Choose a progression</option>{workspace?.objectives.map(o => <optgroup label={o.title} key={o.id}>{workspace.progressions.filter(p => p.objectiveId === o.id).map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</optgroup>)}</select>
        <div className="cg-small-actions"><button onClick={() => beginCreate('objectives')}>＋ Objective</button>{progression && <><button onClick={() => open('progressions', progression)}>Settings</button><button onClick={() => open('objectives', workspace!.objectives.find(o => o.id === progression.objectiveId)!)}>Objective</button></>}</div>
        {progression && <><div className="cg-side-heading cg-outline-heading"><span>Outline</span><div><button onClick={() => beginCreate('nodes', 'chapter')}>＋ Chapter</button><button onClick={() => beginCreate('nodes', 'concept')}>＋ Concept</button></div></div><div className="cg-tree">{renderNodes()}{!workspace?.nodes.some(n => n.progressionId === progressionId) && <p className="cg-hint">Start with a chapter or concept. You can also copy an existing Prodigy lesson below.</p>}</div><button className="cg-import" onClick={() => perform(async () => { if (!canLeave()) return; setSources(await request('/sources')); setSource(''); })}>Copy existing lesson…</button><button className="cg-import" onClick={() => perform(async () => {
          if (dirty) throw new Error('Save your changes before exporting.');
          const bundle = await request(`/export/${progressionId}`); const url = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' }));
          const a = document.createElement('a'); a.href = url; a.download = `${progression.title.replace(/[^a-z0-9]/gi, '-')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); setNotice('Validated and exported. Live content was not changed.');
        })}>Validate & export</button></>}
      </>}
    </aside><main className="cg-main">
      {error && <div className="cg-error" role="alert"><button onClick={() => setError('')} aria-label="Dismiss error">×</button>{error}</div>}
      {notice && <div className="cg-notice" role="status">{notice}</div>}
      {!workspace ? <div className="cg-empty"><h1>Connecting to your workspace</h1><button onClick={() => perform(async () => { await refresh(); })}>Retry</button></div> : !selection ? <div className="cg-empty"><span className="cg-eyebrow">A place to build learning</span><h1>Start with an idea.<br />Shape it into a lesson.</h1><p>Organise a progression, collect reusable resources, and write in Markdown or JSON. Preview as you go.</p><div><button className="cg-primary" onClick={() => beginCreate(workspace.objectives.length ? 'progressions' : 'objectives')}>{workspace.objectives.length ? 'Create a progression' : 'Create your first objective'}</button><button onClick={() => { setLibrary(true); beginCreate('resources'); }}>Create a resource</button></div></div> : <>
        {!props.embedded && <div className="cg-document-heading"><div><span className="cg-eyebrow">{selection.kind === 'resources' ? selection.doc.type : progression?.title || selection.kind}</span><h1>{selection.doc.title}</h1><small className="cg-muted">{dirty ? 'Unsaved changes' : selection.doc.updatedAt ? `Saved ${new Date(selection.doc.updatedAt).toLocaleString()}` : 'New document'}</small></div><div className="cg-toolbar"><button onClick={restoreDraft}>Recover draft</button><button disabled={busy || !dirty} className="cg-primary" onClick={()=>save()}>{busy ? 'Saving…' : 'Save'}</button></div></div>}
        {node && <div className="cg-tabs"><button className={selection.kind === 'nodes' ? 'active' : ''} onClick={() => open('nodes', node)}>Node</button>{concept && <button onClick={() => open('concepts', concept)}>Shared concept</button>}{node.phases.map((p: string) => <button key={p} className={selection.kind === 'plans' && selection.doc.phase === p ? 'active' : ''} onClick={() => openPlan(node, p)}>{phaseNames[p]}{workspace.plans.some(plan => plan.nodeId === node.id && plan.phase === p) ? '' : ' ＋'}</button>)}</div>}
        <div className="cg-editor-bar"><div>{selection.kind === 'plans' ? ['markdown', 'outline', 'scratchpad', 'json'].map(f => <button className={field === f ? 'active' : ''} key={f} onClick={() => open(selection.kind, selection.doc, f)}>{({ markdown: 'Lesson', outline: 'Outline', scratchpad: 'Scratchpad', json: 'Settings / questions' } as any)[f]}</button>) : selection.kind === 'resources' && selection.doc.data?.markdown != null ? ['content', 'json'].map(f => <button key={f} className={field === f ? 'active' : ''} onClick={() => open(selection.kind, selection.doc, f)}>{f === 'content' ? 'Content' : 'Settings'}</button>) : <span>{field === 'json' ? 'JSON' : 'Markdown'}</span>}</div><div className="cg-editor-actions">{selection.kind==='plans'&&<button disabled={busy||selection.doc.phase==='getExamReady'} onClick={()=>save(true)}>Save &amp; try with tutor</button>}{canPreviewDevice&&selection.kind==='plans'&&<button disabled={busy||selection.doc.phase==='getExamReady'} onClick={()=>save('device')} title="Save and show a QR code for another device">Try on device</button>}{props.embedded && <><small className="cg-save-state" title={selection.doc.updatedAt}>{dirty ? 'Unsaved' : 'Saved'}</small><button onClick={restoreDraft} title="Restore unsaved browser draft">Recover draft</button><button disabled={busy || !dirty} className="cg-primary" onClick={()=>save()}>{busy ? 'Saving…' : 'Save'}</button></>}{['edit', 'split', 'preview'].map(v => <button key={v} className={view === v ? 'active' : ''} onClick={() => setView(v)}>{v[0].toUpperCase() + v.slice(1)}</button>)}</div></div>
        <div className={`cg-editor-area ${view}`}>{view !== 'preview' && <textarea aria-label="Document editor" spellCheck={field !== 'json'} value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); save(); } if (e.key === 'Tab') { e.preventDefault(); const el = e.currentTarget; const start = el.selectionStart, end = el.selectionEnd; setDraft(draft.slice(0, start) + '  ' + draft.slice(end)); requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = start + 2; }); } }} />}{view !== 'edit' && <article className="cg-preview">{preview()}</article>}</div>
        {(!props.embedded || field === 'json' || selection.kind === 'plans') && <footer className="cg-editor-footer"><div>{['nodes', 'concepts', 'plans'].includes(selection.kind) && <button disabled={!doc} onClick={() => { setPicker(true); setQuery(''); setFilter(''); }}>{selection.kind === 'plans' ? '＋ Select questions' : '＋ Link resource'}</button>}<button onClick={() => navigator.clipboard.writeText(selection.doc.id).then(() => setNotice('ID copied')).catch(() => setError('Clipboard unavailable. ID: ' + selection.doc.id))}>Copy ID</button><span className="cg-muted">{field === 'json' ? 'Edit fields directly · references use IDs' : 'Markdown · numbered steps match Prodigy plans'}</span></div><button className="cg-danger" disabled={busy} onClick={() => { if (window.confirm(`Delete “${selection.doc.title}”? This cannot be undone.`)) perform(async () => { await request(`/${selection.kind}/${selection.doc.id}`, 'DELETE'); setSelection(undefined); await refresh(); props.onDeleted?.(selection.kind); }); }}>Delete</button></footer>}
      </>}
    </main></div>
    {(create || sources || picker) && <div className="cg-modal-backdrop"><section className="cg-modal" role="dialog" aria-modal="true" aria-label={create ? `Create ${create}` : picker ? 'Select resource' : 'Copy existing lesson'}>
      <div className="cg-side-heading"><h2>{create ? `New ${create === 'nodes' ? type : create === 'resources' ? 'resource' : create.slice(0, -1)}` : picker ? 'Select a resource' : 'Copy an existing lesson'}</h2><button aria-label="Close dialog" onClick={() => { setCreate(undefined); setSources(undefined); setPicker(false); }}>×</button></div>
      {error && <div className="cg-error">{error}</div>}
      {create ? <form onSubmit={e => { e.preventDefault(); addRecord(); }}><label>Title<input autoFocus required value={name} onChange={e => setName(e.target.value)} placeholder={create === 'objectives' ? 'e.g. IITJEE' : create === 'progressions' ? 'e.g. IITJEE · Starting in Grade 9' : 'Give it a useful name'} /></label>{create === 'progressions' && <label>Objective<select required value={source} onChange={e => setSource(e.target.value)}><option value="">Choose objective</option>{workspace?.objectives.map(o => <option key={o.id} value={o.id}>{o.title}</option>)}</select></label>}{create === 'nodes' && type === 'concept' && <label>Shared concept<select value={source} onChange={e => setSource(e.target.value)}><option value="">Create a new concept</option>{workspace?.concepts.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>}{create === 'resources' && <label>Type<select aria-label="Type" value={type} onChange={e => setType(e.target.value)}>{resourceTypes.map(t => <option key={t}>{t}</option>)}</select></label>}<p className="cg-hint">You can edit the remaining details in the document.</p><button className="cg-primary" disabled={busy}>Create</button></form> : sources ? <><p className="cg-hint">Copies Markdown plans and question resources into this progression. Original files and live lessons stay unchanged.</p><select aria-label="Source lesson" value={source} onChange={e => setSource(e.target.value)}><option value="">Choose a lesson</option>{sources.map(s => <option key={s}>{s}</option>)}</select><button className="cg-primary" disabled={!source || busy} onClick={() => perform(async () => { const n = await request('/import', 'POST', { slug: source, progressionId }); await refresh(); open('nodes', n, 'json', true); setSources(undefined); })}>Copy into progression</button></> : <><p className="cg-hint">{selection?.kind === 'nodes' ? 'Choose from resources linked to the shared concept. Add to the shared concept first if missing.' : selection?.kind === 'plans' ? 'Choose questions or sets selected for this node.' : 'Resources stay reusable across concepts.'}</p><input autoFocus aria-label="Find resource" placeholder="Search resources…" value={query} onChange={e => setQuery(e.target.value)} /><div className="cg-picker-list">{pickable.map(r => <button key={r.id} onClick={() => linkResource(r)}>{r.title}<small>{r.type}</small></button>)}{!pickable.length && <p>No matching resources. Create or link resources first.</p>}</div></>}
    </section></div>}
  </div>;
}
