import {TopicGraph} from './TopicGraph';
import {OutcomeEditor,type SaveNode} from './OutcomeEditor';
import { TeacherPanel } from './TeacherPanel';
import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Garage, { request, type Doc, type Dependency, type Kind, type Workspace } from './Garage';
import './pages.css';

const base = '/garage';
const phases: Record<string, string> = { assess: 'Assess', learn: 'Learn', master: 'Master', getExamReady: 'Get exam ready' };
const priorities: Record<string,string> = { A:'A · High', Adv:'Advanced', B:'B · Medium', C:'C · Low', D:'D · Lowest', '':'Unassigned' };
const resourceLabels: Record<string,string> = {video:'Teaching videos','practice-test':'Practice tests',question:'Questions',model:'Models',note:'Notes',activity:'Activities',simulation:'Simulations',quiz:'Quizzes',theorem:'Theorems','book-chapter':'Book chapters'};
const types = ['note', 'question', 'video', 'activity', 'theorem', 'practice-test', 'quiz', 'simulation', 'model', 'book-chapter'];
export default function GaragePages() {
  const location = useLocation(); const navigate = useNavigate();
  const segments = location.pathname.split('/').filter(Boolean);
  const directory = segments[1] === 'teachers';
  const objectiveId = segments[2], progressionId = segments[4], nodeId = segments[6];
  const params = new URLSearchParams(location.search);
  const tab = params.get('tab') || 'outline';
  const subject = params.get('subject') || '';
  const planFilter = params.get('plans') || '';
  const minPriority = params.get('priority') || '';
  const browseView = params.get('view') === 'priority' ? 'priority' : 'unit';
  function browse(key: string, value: string) { const next = new URLSearchParams(location.search); value ? next.set(key,value) : next.delete(key); navigate(`${location.pathname}?${next}`); }
  const graphMode=!!nodeId&&tab==='graph'&&!params.has('document');
  const cache=useQueryClient();
  const {data, error: workspaceError, refetch, dataUpdatedAt} = useQuery<Workspace>({
    queryKey:graphMode?['garage-graph','focus',nodeId]:['garage-workspace'],
    queryFn:()=>request(graphMode?'/nodes/'+encodeURIComponent(nodeId)+'/graph':'/workspace'),
    refetchOnMount:graphMode?'always':true,
    staleTime:30_000, refetchOnWindowFocus:false, retry:1,
  });
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [search, setSearch] = useState('');
  const [treeHidden, setTreeHidden] = useState(() => localStorage.getItem('garage.treeHidden') === 'true');
  const treeAction = treeHidden ? 'Expand sidebar' : 'Collapse sidebar';
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [modal, setModal] = useState<'objectives' | 'progressions' | 'nodes' | 'resources' | 'library' | 'import' | null>(null);
  const [name, setName] = useState(''), [audience, setAudience] = useState(''), [type, setType] = useState('concept'), [parentId, setParentId] = useState('');
  const [sources, setSources] = useState<string[]>([]); const [source, setSource] = useState('');
  const objective = data?.objectives.find(d => d.id === objectiveId);
  const progression = data?.progressions.find(d => d.id === progressionId && d.objectiveId === objectiveId);
  const node = data?.nodes.find(d => d.id === nodeId && d.progressionId === progressionId);
  const objectivePath = `${base}/objectives/${objectiveId}`;
  const progressionPath = `${objectivePath}/progressions/${progressionId}`;
  const leafConcept = node?.kind === 'concept' && !data?.nodes.some(n => n.parentId === node.id);
  const resourceType = params.get('resourceType') || '';
  const selectedResources = (node?.resources || []).map((id:string) => data?.resources.find(r=>r.id===id)).filter(Boolean) as Doc[];
  const nodePath = `${progressionPath}/nodes/${nodeId}`;
  const refresh = async () => {
    await cache.invalidateQueries({queryKey:graphMode?['garage-workspace']:['garage-graph']});
    if(graphMode)await cache.invalidateQueries({queryKey:['garage-graph','green']});
    return (await refetch({throwOnError:true})).data!;
  };
  useEffect(() => {
    setSearch(''); setError('');
    // Revalidate older data on navigation without clearing the current workspace.
    if(dataUpdatedAt && Date.now()-dataUpdatedAt>30_000)refresh().catch(e=>setError(e.message));
  }, [location.pathname]);
  function go(url: string) { if (!dirty || window.confirm('Leave your unsaved changes? A recovery copy is kept in this browser.')) { setDirty(false); navigate(url); } }
  async function action(fn: () => Promise<void>) { setError(''); setBusy(true); try { await fn(); } catch (e: any) { setError(e.message); } finally { setBusy(false); } }
  async function put(kind: Kind, doc: Doc) { return request(`/${kind}/${doc.id}`, 'PUT', doc); }
  async function saveNode(doc:Doc){
    await put('nodes',doc);
    await refresh();
  }
  function saveProfile(profile: Doc, done:()=>void) {
    return action(async()=>{
      await request('/teachers/'+profile.id,'PUT',profile);
      await refresh();
      done();
    });
  }
  function begin(kind: NonNullable<typeof modal>, nextType = 'concept') {
    if (dirty && !window.confirm('Leave unsaved changes? A recovery copy is kept in this browser.')) return;
    setModal(kind); setName(''); setType(nextType); setAudience(''); setSearch(''); setError(''); setSource('');
    setParentId(node?.kind === 'chapter' ? node.id : '');
    if (kind === 'import') action(async () => { setSources(await request('/sources')); });
  }
  function editorUrl(kind: Kind, doc: Doc, field?: string) {
    const root = node ? nodePath : progression ? progressionPath : objective ? objectivePath : base;
    return `${root}?${new URLSearchParams({ ...(node ? {tab: kind === 'resources' ? 'resources' : tab, ...(kind === 'resources' && resourceType ? {resourceType} : {})} : {}), document: `${kind}:${doc.id}`, ...(field ? {field} : {}) })}`;
  }
  async function attach(resource: Doc) {
    if (!node || !data) return;
    const concept = data.concepts.find(c => c.id === node.conceptId);
    if (concept && !concept.resources.includes(resource.id)) await put('concepts', { ...concept, resources: [...concept.resources, resource.id] });
    if (!node.resources.includes(resource.id)) await put('nodes', { ...node, resources: [...node.resources, resource.id] });
    await refresh(); setModal(null);
  }
  async function createRecord() {
    await action(async () => {
      const id = crypto.randomUUID(); let doc: Doc = { id, title: name.trim() };
      if (!doc.title) throw new Error('Give it a name first.');
      if (modal === 'objectives') { doc = await put('objectives', {...doc, description: ''}); await refresh(); go(`${base}/objectives/${id}`); }
      if (modal === 'progressions') { doc = await put('progressions', {...doc, objectiveId, audience, status: 'draft', description: ''}); await refresh(); go(`${objectivePath}/progressions/${id}`); }
      if (modal === 'nodes') {
        const conceptId = type === 'concept' ? crypto.randomUUID() : null;
        if (conceptId) await put('concepts', {id: conceptId, title: doc.title, description: '', resources: []});
        await put('nodes', {...doc, progressionId, kind: type === 'concept' ? 'concept' : 'chapter', ...(type !== 'concept' ? { groupType:type } : {}), priority:'', conceptId, parentId: parentId || null, order: data?.nodes.filter(n => n.progressionId === progressionId).length || 0, resources: [], prerequisites: [], phases: type === 'concept' ? ['assess', 'learn', 'master'] : [], outline: '', slug: id});
        await refresh(); go(`${progressionPath}/nodes/${id}`);
      }
      if (modal === 'resources') {
        const payload = type === 'question' ? {type:'open', difficulty:'easy', stem:'Write your question here.', score:1, idealAnswer:'', stepsToSolve:[], hints:[]} : ['quiz','practice-test'].includes(type) ? {items:[]} : ['note','theorem','book-chapter'].includes(type) ? {markdown: `# ${doc.title}\n\n`} : {url:'', description:''};
        doc = await put('resources', {...doc, type, data:payload, language:'en', tags:[]});
        await attach(doc); go(editorUrl('resources',doc));
      }
      setModal(null);
    });
  }
  async function openPlan(phase: string) {
    if (!node || !data || !leafConcept) return;
    await action(async () => {
      let plan = data.plans.find(p => p.nodeId === node.id && p.phase === phase);
      if (!plan) {
        const markdown = `# ${phases[phase]}: ${node.title}\n\n## ${phase === 'assess' ? '0 (Rubric)' : '1 (Introduction)'}\n\n`;
        plan = await put('plans', { id:crypto.randomUUID(), title:`${node.title} · ${phases[phase]}`, nodeId:node.id, phase, markdown, outline:'', scratchpad:'', questionResources:[] }); await refresh();
      }
      go(`${nodePath}?tab=plans&document=plans:${plan!.id}&field=markdown`);
    });
  }
  async function download() {
    await action(async () => {
      const bundle = await request(`/export/${progressionId}`);
      const url = URL.createObjectURL(new Blob([JSON.stringify(bundle,null,2)],{type:'application/json'}));
      const a=document.createElement('a'); a.href=url; a.download=`${progression?.title || 'progression'}.json`; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
  }
  const documentParam = params.get('document')?.split(':');
  let editor = documentParam && data && ['objectives','progressions','nodes','concepts','resources','plans'].includes(documentParam[0]) ? { kind:documentParam[0] as Kind, id:documentParam[1], field:params.get('field') || undefined } : undefined;
  if (!editor && node && tab === 'outline') editor = {kind:'nodes',id:node.id,field:'outline'};
  if (!editor && node && tab === 'details') editor = {kind:'nodes',id:node.id,field:'json'};
  const editorDoc = editor && data?.[editor.kind].find(d => d.id === editor!.id);
  // Build once per workspace/progression. Traversals use IDs, never full-array scans.
  const links = useMemo(() => {
    const counts = new Map<string,Set<string>>();
    const warnings = new Set<string>();
    for (const edge of data?.dependencies ?? []) {
      if (!counts.has(edge.from)) counts.set(edge.from,new Set());
      counts.get(edge.from)!.add(edge.to ?? edge.ref);
      if (edge.error) warnings.add(edge.from);
    }
    return {counts,warnings};
  },[data]);
  const index = useMemo(() => {
    const siblings = data?.nodes.filter(n => n.progressionId === progressionId) || [];
    const byId = new Map(siblings.map(n => [n.id,n]));
    const children = new Map<string|null,Doc[]>();
    const ancestry = new Map<string,Set<string>>();
    for (const n of siblings) {
      const parent=n.parentId || null;
      if(!children.has(parent))children.set(parent,[]);
      children.get(parent)!.push(n);
      const path=new Set<string>();let current:Doc|undefined=n;
      while(current&&!path.has(current.id)){path.add(current.id);current=byId.get(current.parentId);}
      ancestry.set(n.id,path);
    }
    for(const list of children.values())list.sort((a,b)=>a.order-b.order);
    return {siblings,byId,children,ancestry,planned:new Set(data?.plans.map(p=>p.nodeId))};
  },[data,progressionId]);
  const {siblings}=index;
  function groupType(n: Doc): string {
    if (n.kind === 'concept') return 'concept';
    if (n.groupType) return n.groupType;
    if (!n.parentId) return 'subject';
    const parent = index.byId.get(n.parentId);
    return parent && !parent.parentId ? 'unit' : 'chapter';
  }
  function under(n: Doc, id: string): boolean { return index.ancestry.get(n.id)?.has(id) ?? false; }
  const subjects = siblings.filter(n => groupType(n) === 'subject');
  const {visible,visibleChildren,visibleIds} = useMemo(() => {
    const ranked=['A','B','C','D'],query=search.toLowerCase();
    const visibleIds=new Set<string>();
    for(const n of siblings){
      if(subject&&!index.ancestry.get(n.id)?.has(subject))continue;
      const hasPlan=index.planned.has(n.id);
      const planMatch=!planFilter || n.kind==='concept' && (planFilter==='with'?hasPlan:!hasPlan);
      const rank=ranked.indexOf(n.priority || '');
      const priorityMatch=!minPriority || (minPriority==='Adv'?n.priority==='Adv':minPriority==='unset'?!n.priority:rank>=0&&rank<=ranked.indexOf(minPriority));
      if(!planMatch||!priorityMatch||(query&&!n.title.toLowerCase().includes(query)))continue;
      for(const id of index.ancestry.get(n.id) || []){
        if(!subject||index.ancestry.get(id)?.has(subject))visibleIds.add(id);
      }
    }
    const visible=siblings.filter(n=>visibleIds.has(n.id));
    const visibleChildren=new Map<string|null,Doc[]>();
    for(const [parent,list] of index.children)visibleChildren.set(parent,list.filter(n=>visibleIds.has(n.id)));
    return {visible,visibleChildren,visibleIds};
  },[index,search,subject,planFilter,minPriority]);

  function tree(parent: string | null = null, depth = 0): React.ReactNode {
    return (visibleChildren.get(parent) || []).map(n=>row(n,depth));
  }
  function row(n: Doc, depth: number): React.ReactNode {
    const children=visibleChildren.get(n.id) || []; const open=!collapsed.has(n.id);
    const level=groupType(n);
    const count=links.counts.get(n.id)?.size;
    const outcomes=data?.outcomes?.[n.id]?.length;
    const summary=[links.warnings.has(n.id)?'Check links':count && count+' prerequisite'+(count===1?'':'s'),
      outcomes && outcomes+' outcome'+(outcomes===1?'':'s')].filter(Boolean).join(' · ');
    return <div key={n.id}><div className="gp-tree-row" style={{paddingLeft:12+depth*22}}>
      <button aria-label={`${open?'Collapse':'Expand'} ${n.title}`} disabled={!children.length} className="gp-expand" onClick={()=>setCollapsed(old=>{const next=new Set(old);next.has(n.id)?next.delete(n.id):next.add(n.id);return next;})}>{children.length ? open ? '⌄' : '›' : '·'}</button>
      <Link to={`${progressionPath}/nodes/${n.id}`} className={n.kind==='chapter'?'gp-group':''}>{n.title}<small className="gp-level">{level !== 'concept' ? level : ''}</small></Link>
      {level==='chapter'&&<Link className="gp-summary" to={progressionPath+'/nodes/'+n.id+'?tab=graph'}>Graph ↗</Link>}
      {summary && <Link className="gp-summary" data-warning={links.warnings.has(n.id)} to={`${progressionPath}/nodes/${n.id}?tab=dependencies`}>{summary}</Link>}
      <span className="gp-row-meta">{n.kind==='chapter'?`${children.length} ${children.length===1?'item':'items'}`:n.phases.map((p:string)=>phases[p]).join(' · ')}</span>
      {['chapter','concept'].includes(level) && <select className={`gp-priority priority-${n.priority || 'unset'}`} aria-label={`Priority for ${n.title}`} value={n.priority || ''} disabled={busy} onChange={e=>{const priority=e.target.value;action(async()=>{await put('nodes',{...n,priority});await refresh();});}}>{Object.entries(priorities).map(([value,label])=><option value={value} key={value}>{label}</option>)}</select>}
    </div>{open&&tree(n.id,depth+1)}</div>;
  }
  const priorityItems = browseView!=='priority'?[]:visible.filter(n =>
    ['chapter','concept'].includes(groupType(n)) && !Array.from(index.ancestry.get(n.id) || []).some(id =>
      id!==n.id && visibleIds.has(id) && groupType(index.byId.get(id)!)==='chapter'));
  function workspaceTree(parent: string | null = null, depth = 0): React.ReactNode {
    return (index.children.get(parent) || []).map(n=>{
      const hasChildren=!!index.children.get(n.id)?.length;
      const expanded=!collapsed.has(n.id) || !!node && n.id!==node.id && under(node,n.id);
      return <div key={n.id}><div className={`gp-nav-row ${nodeId===n.id?'selected':''}`} style={{paddingLeft:8+depth*14}}>
        <button aria-label={`${expanded?'Collapse':'Expand'} ${n.title}`} disabled={!hasChildren} onClick={()=>setCollapsed(old=>{const next=new Set(old);next.has(n.id)?next.delete(n.id):next.add(n.id);return next;})}>{hasChildren?expanded?'⌄':'›':'·'}</button>
        <Link to={`${progressionPath}/nodes/${n.id}`} aria-current={nodeId===n.id?'page':undefined}>{n.title}</Link>
      </div>{hasChildren&&expanded&&workspaceTree(n.id,depth+1)}</div>;
    });
  }
  const ancestors: Doc[] = []; let ancestor=node?.parentId;
  while(ancestor && ancestors.length<30){const p=index.byId.get(ancestor);if(!p)break;ancestors.unshift(p);ancestor=p.parentId;}
  const invalid = data && ((objectiveId && !objective) || (progressionId && !progression) || (nodeId && !node) || (documentParam && !editorDoc));
  return <div className={`gp-app ${node ? 'gp-writing-page' : ''}`} onClickCapture={event=>{
    const link=(event.target as HTMLElement).closest('a');
    if (link && dirty && !event.defaultPrevented && !window.confirm('Leave unsaved changes? A recovery copy is kept in this browser.')) {event.preventDefault();event.stopPropagation();}
  }}>
    <header className="gp-header"><Link to={base} className="gp-brand">Prodigy<span>Content garage</span></Link>{objective && <nav aria-label="Breadcrumb"><Link to={base}>Objectives</Link>{objective&&<><span>/</span><Link to={objectivePath}>{objective.title}</Link></>}{progression&&<><span>/</span><Link to={progressionPath}>{progression.title}</Link></>}{ancestors.map(a=><span key={a.id}>/ <Link to={`${progressionPath}/nodes/${a.id}`}>{a.title}</Link></span>)}{node&&<><span>/</span><Link to={nodePath}>{node.title}</Link></>}</nav>}
      <div className="gp-switch" role="navigation" aria-label="Garage sections">
        <Link aria-current={!directory?'page':undefined} to="/garage/progressions">Progressions</Link>
        <Link aria-current={directory?'page':undefined} to="/garage/teachers">Teachers</Link>
      </div>
    </header>
    {error&&<div className="gp-error" role="alert">{error}<button onClick={()=>setError('')}>×</button></div>}
    {!data?<div className="gp-page"><p>{workspaceError ? `Could not load your workspace: ${workspaceError.message}` : 'Loading your workspace…'}</p><button onClick={()=>action(async()=>{await refresh();})}>Retry</button></div>:segments[1]==='progressions'?<>
      <section className="gp-page-heading"><div><h1>Progressions</h1><p className="gp-subtitle">Browse learning sequences across all objectives.</p></div>
        <Link className="gp-directory-link" to={base}>Manage objectives</Link>
      </section>
      <main className="gp-page"><div className="gp-list">
        {data.progressions.map(p=><Link key={p.id} className="gp-list-row" to={`${base}/objectives/${p.objectiveId}/progressions/${p.id}`}>
          <div><strong>{p.title}</strong><p>{data.objectives.find(o=>o.id===p.objectiveId)?.title}</p></div><span>Open →</span>
        </Link>)}
        {!data.progressions.length && <Link className="gp-list-row" to={base}>Choose an objective to create a progression →</Link>}
      </div></main>
    </>:directory?<TeacherPanel data={data} busy={busy} saveProfile={saveProfile}/>:invalid?<div className="gp-page"><h1>This content could not be found.</h1><Link to={base}>Return to objectives</Link></div>:<>
      <section className="gp-page-heading"><div><p className="gp-eyebrow">{node?'Content workspace':progression?'Progression':objective?'Objective':'Your workspace'}</p><h1>{node?.title || progression?.title || objective?.title || 'Objectives'}</h1><p className="gp-subtitle">{node?'Shape the outline, gather resources, then write the lesson plans.':progression?progression.audience || 'Organise the learning sequence. Open any item to start authoring.':objective?objective.description || 'Choose a progression to work on.':'Choose the purpose of the learning you’re building.'}</p></div>
        <div className="gp-actions">{!objective?<button className="gp-primary" onClick={()=>begin('objectives')}>＋ New objective</button>:!progression?<><button onClick={()=>go(editorUrl('objectives',objective,'json'))}>Edit objective</button><button className="gp-primary" onClick={()=>begin('progressions')}>＋ New progression</button></>:!node?<><button onClick={()=>go(editorUrl('progressions',progression,'json'))}>Settings</button><button onClick={()=>begin('import')}>Copy lesson</button><button onClick={download} disabled={busy}>Export</button><button className="gp-primary" onClick={()=>begin('nodes')}>＋ Add content</button></>:<><button onClick={()=>go(`${nodePath}?tab=details`)}>Details</button>{node.kind==='chapter'&&<button onClick={()=>begin('nodes')}>＋ Add child</button>}</>}</div>
      </section>
      <div className={node?'gp-node-layout':'gp-page-layout'}>
      {node&&<aside id="garage-tree" hidden={treeHidden} className="gp-node-tree"><Link className="gp-tree-home" to={progressionPath}>← {progression?.title}</Link><nav aria-label="Progression tree">{workspaceTree()}</nav></aside>}
      <div className="gp-node-content">
      {node&&<nav className="gp-tabs" aria-label="Content sections">
        <button type="button" className="gp-tree-toggle" title={treeAction} aria-label={treeAction}
          aria-controls="garage-tree" aria-expanded={!treeHidden} onClick={()=>{
            setTreeHidden(!treeHidden);
            localStorage.setItem('garage.treeHidden',String(!treeHidden));
          }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
            <rect x="2" y="4" width="20" height="16" rx="2"/><path d="M9 4v16"/>
            <path d={treeHidden?'M14 9l3 3-3 3':'M17 9l-3 3 3 3'}/>
          </svg>
        </button>
        {[['outline','Outline'],...(groupType(node)==='chapter'?[['graph','Graph']]:[]),['dependencies','Dependencies & outcomes'],['resources','Resources'],['teachers','Teachers'],...(leafConcept?[['plans','Lesson plans']]:[])].map(([key,label])=><Link className={tab===key?'active':''} key={key} to={`${nodePath}?tab=${key}`}>{label}{key==='resources'&&node.resources.length?<small>{node.resources.length}</small>:null}</Link>)}</nav>}
      {node&&tab==='resources'&&<nav className="gp-resource-tabs" aria-label="Resource types"><Link className={!resourceType?'active':''} to={`${nodePath}?tab=resources`}>All <small>{selectedResources.length}</small></Link>{Object.entries(resourceLabels).map(([type,label])=><Link key={type} className={resourceType===type?'active':''} to={`${nodePath}?tab=resources&resourceType=${type}`}>{label}<small>{selectedResources.filter(r=>r.type===type).length}</small></Link>)}</nav>}
      {node&&!leafConcept&&(tab==='plans'||editor?.kind==='plans')?<div className="gp-page"><p className="gp-empty">Lesson plans belong to leaf concepts. Choose a concept in the tree to write its plans.</p></div>:editor&&editorDoc?<div className="gp-editor"><div className={`gp-editor-context ${!documentParam ? 'gp-context-hidden' : ''}`}><span>{editor.kind==='plans'?`Lesson plans / ${phases[editorDoc.phase]}`:editor.kind==='resources'?`Resource / ${editorDoc.title}`:tab==='details'||!node?'Settings':'Outline'}</span>{documentParam&&<Link to={node?`${nodePath}?tab=${tab}${resourceType?'&resourceType='+resourceType:''}`:progression?progressionPath:objectivePath}>← Back</Link>}</div><Garage key={`${editor.kind}:${editor.id}:${editor.field || ''}`} embedded workspace={data} onRefresh={refresh} progression={progressionId} document={editor} onDirty={setDirty} onDeleted={kind=>{
        const destination=kind==='plans' && node ? nodePath+'?tab=details' :
          kind==='nodes' && progression ? progressionPath :
          kind==='progressions' && objective ? objectivePath : base;
        navigate(destination,{replace:true});
      }} onOpen={(kind,doc,field)=>navigate(editorUrl(kind,doc,field))}/></div>:
      node&&tab==='graph'&&groupType(node)==='chapter'?<TopicGraph key={node.id} data={data} topic={node} save={saveNode}/>:
      <main className="gp-page">
        {!objective?<div className="gp-list">{data.objectives.map(o=><Link className="gp-list-row" key={o.id} to={`${base}/objectives/${o.id}`}><div><strong>{o.title}</strong><p>{o.description}</p></div><span>{data.progressions.filter(p=>p.objectiveId===o.id).length} progressions <b>→</b></span></Link>)}{!data.objectives.length&&<p className="gp-empty">Start by creating an objective, such as Board or IITJEE.</p>}</div>:
        !progression?<div className="gp-list">{data.progressions.filter(p=>p.objectiveId===objectiveId).map(p=><Link className="gp-list-row" key={p.id} to={`${objectivePath}/progressions/${p.id}`}><div><strong>{p.title}</strong><p>{p.audience || 'Audience not specified'}</p></div><span>{data.nodes.filter(n=>n.progressionId===p.id&&n.kind==='concept').length} concepts <b>→</b></span></Link>)}{!data.progressions.some(p=>p.objectiveId===objectiveId)&&<p className="gp-empty">Create a progression for the audience you want to teach.</p>}</div>:
        !node?<>
          <nav className="gp-subjects" aria-label="Subjects"><button className={!subject?'active':''} onClick={()=>browse('subject','')}>All subjects</button>{subjects.map(s=><button key={s.id} className={subject===s.id?'active':''} onClick={()=>browse('subject',s.id)}>{s.title}</button>)}</nav>
          <div className="gp-browse-controls"><input className="gp-search" aria-label="Search content" placeholder="Search chapters or concepts…" value={search} onChange={e=>setSearch(e.target.value)}/><div role="group" aria-label="Group content"><span>Group by</span><button className={browseView==='unit'?'active':''} onClick={()=>browse('view','unit')}>Unit</button><button className={browseView==='priority'?'active':''} onClick={()=>browse('view','priority')}>Priority</button></div></div>
          <div className="gp-filter-controls">
            <label>Lesson plans<select aria-label="Lesson plans" value={planFilter} onChange={e=>browse('plans',e.target.value)}><option value="">All nodes</option><option value="with">With lesson plans</option><option value="without">Without lesson plans</option></select></label>
            <label>Minimum priority<select aria-label="Minimum priority" value={minPriority} onChange={e=>browse('priority',e.target.value)}><option value="">All priorities</option><option value="A">A · High only</option><option value="B">B · Medium and above</option><option value="C">C · Low and above</option><option value="D">D · Lowest and above</option><option value="Adv">Advanced only</option><option value="unset">Unassigned only</option></select></label>
            <button onClick={()=>setCollapsed(new Set(siblings.map(n=>n.id)))}>Collapse all</button>
            <button onClick={()=>setCollapsed(new Set())}>Expand all</button>
          </div>
          <div className="gp-tree">{browseView==='unit'?tree(subject || null):Object.entries(priorities).map(([priority,label])=>{const items=priorityItems.filter(n=>(n.priority || '')===priority);return items.length?<section key={priority} className="gp-priority-group"><h2>{label}<small>{items.length} {items.length===1?'chapter / concept':'chapters / concepts'}</small></h2>{items.sort((a,b)=>a.order-b.order).map(n=>row(n,0))}</section>:null;})}{!siblings.length?<p className="gp-empty">Add a subject, unit, chapter or concept to begin.</p>:!visible.length?<p className="gp-empty">No matching content.</p>:null}</div>
        </>:
        tab==='dependencies'?<NodeDependencies key={node.id} data={data} node={node} save={saveNode}/>:
        tab==='teachers'?<TeacherPanel key={node.id} node={node} ancestors={ancestors} data={data} busy={busy}
          assign={teacherIds=>action(async()=>{await put('nodes',{...node,teacherIds});await refresh();})}
          saveProfile={saveProfile}/>:
        tab==='resources'?<><div className="gp-section-title"><div><h2>Resources for this content</h2><p>Reusable material selected for this progression.</p></div><div><button onClick={()=>begin('library')}>Add from library</button><button className="gp-primary" onClick={()=>begin('resources',resourceType || 'note')}>＋ Create resource</button></div></div><div className="gp-list">{selectedResources.filter(r=>!resourceType||r.type===resourceType).map((r:Doc)=><div className="gp-list-row" key={r.id}><Link to={editorUrl('resources',r)}><strong>{r.title}</strong><p>{r.type}</p></Link><button aria-label={`Remove ${r.title}`} onClick={()=>action(async()=>{await put('nodes',{...node,resources:node.resources.filter((id:string)=>id!==r.id)});await refresh();})}>Remove</button></div>)}{!selectedResources.some(r=>!resourceType||r.type===resourceType)&&<p className="gp-empty">{resourceType?`No ${resourceLabels[resourceType]?.toLowerCase() || 'resources'} attached yet.`:'Add a reference, note, video or question. You can reuse material from the library.'}</p>}</div></>:
        tab==='plans'?<><div className="gp-section-title"><div><h2>Lesson plans</h2><p>One plan for each supported phase.</p></div><button onClick={()=>go(`${nodePath}?tab=details`)}>Manage phases</button></div><div className="gp-list">{node.phases.map((phase:string)=>{const plan=data.plans.find(p=>p.nodeId===node.id&&p.phase===phase);return <div key={phase}><button className="gp-list-row" onClick={()=>openPlan(phase)}><div><strong>{phases[phase]}</strong><p>{plan?'Draft lesson plan':'No lesson plan yet'}</p></div><span>{plan?'Open plan':'＋ Create plan'} <b>→</b></span></button></div>;})}{!node.phases.length&&<p className="gp-empty">Enable supported phases in Details when this content needs a lesson plan.</p>}</div></>:null}
      </main>}
      </div></div>
    </>}
    {modal&&<div className="gp-modal-backdrop"><section role="dialog" aria-modal="true" aria-label="Create content" className="gp-modal"><div className="gp-section-title"><h2>{modal==='library'?'Resource library':modal==='import'?'Copy existing lesson':`New ${modal==='nodes'?'content':modal.slice(0,-1)}`}</h2><button aria-label="Close" onClick={()=>setModal(null)}>×</button></div>{error&&<p className="gp-error">{error}</p>}
      {modal==='library'?<><input autoFocus placeholder="Search resources…" aria-label="Search library" value={search} onChange={e=>setSearch(e.target.value)}/><div className="gp-picker">{data?.resources.filter(r=>!node?.resources.includes(r.id)&&JSON.stringify(r).toLowerCase().includes(search.toLowerCase())).map(r=><button key={r.id} onClick={()=>action(()=>attach(r))}><strong>{r.title}</strong><small>{r.type}</small></button>)}</div></>:modal==='import'?<><select aria-label="Source lesson" value={source} onChange={e=>setSource(e.target.value)}><option value="">Choose a lesson</option>{sources.map(s=><option key={s}>{s}</option>)}</select><p>Creates an independent copy. Existing lessons stay unchanged.</p><button className="gp-primary" disabled={!source||busy} onClick={()=>action(async()=>{const n=await request('/import','POST',{slug:source,progressionId});await refresh();setModal(null);go(`${progressionPath}/nodes/${n.id}`);})}>Copy lesson</button></>:
      <form onSubmit={e=>{e.preventDefault();createRecord();}}><label>Name<input autoFocus required value={name} onChange={e=>setName(e.target.value)}/></label>{modal==='progressions'&&<label>Audience<input placeholder="e.g. Starting in Grade 9" value={audience} onChange={e=>setAudience(e.target.value)}/></label>}{modal==='nodes'&&<><label>Type<select aria-label="Content type" value={type} onChange={e=>setType(e.target.value)}><option value="subject">Subject</option><option value="unit">Unit</option><option value="chapter">Chapter</option><option value="concept">Concept</option></select></label><label>Inside<select aria-label="Parent content" value={parentId} onChange={e=>setParentId(e.target.value)}><option value="">Top level</option>{siblings.filter(n=>n.kind==='chapter').map(n=><option key={n.id} value={n.id}>{n.title}</option>)}</select></label></>}{modal==='resources'&&<label>Type<select aria-label="Resource type" value={type} onChange={e=>setType(e.target.value)}>{types.map(t=><option key={t}>{t}</option>)}</select></label>}<button disabled={busy} className="gp-primary">{busy?'Creating…':'Create'}</button></form>}
    </section></div>}
  </div>;
}

function NodeDependencies({data,node,save}:{data:Workspace;node:Doc;save:SaveNode}) {

  const nodes=new Map(data.nodes.map(n=>[n.id,n]));
  const progressions=new Map(data.progressions.map(p=>[p.id,p]));
  function path(n:Doc){
    const p=progressions.get(n.progressionId);
    return `${base}/objectives/${p?.objectiveId}/progressions/${n.progressionId}/nodes/${n.id}`;
  }
  function connections(incoming:boolean){
    const groups=new Map<string,Dependency[]>();
    for(const edge of data.dependencies??[]){
      if((incoming?edge.to:edge.from)!==node.id)continue;
      const key=incoming?edge.from:edge.to??edge.ref;
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key)!.push(edge);
    }
    return <section>
      <h2>{incoming?'Used by':'Prerequisites'} <small>{groups.size}</small></h2>
      {!groups.size&&<p>{incoming?'No other nodes depend on this node.':'No prerequisites or lesson redirects recorded.'}</p>}
      {[...groups].map(([id,edges])=>{
        const other=nodes.get(id);
        return <article key={id}>
          {other?<><small>{progressions.get(other.progressionId)?.title}</small>
            <Link className="gp-related" to={path(other)+'?tab=dependencies'}>{other.title} ↗</Link></>:<strong>{id||'Empty reference'}</strong>}
          {edges.map((edge,i)=>{
            const plan=data.plans.find(p=>p.id===edge.planId);
            const source=nodes.get(edge.from)!;
            return <div key={i}>
              {plan?<Link to={path(source)+'?tab=plans&document=plans:'+plan.id+'&field=markdown'}>
                {phases[plan.phase]}{edge.step?' · Step '+edge.step:''} → {phases[edge.phase!]} plan
              </Link>:<span>Declared prerequisite{edge.phase?' · '+phases[edge.phase]:''}</span>}
              {edge.error&&<p role="alert">{edge.error}</p>}
            </div>;
          })}
        </article>;
      })}
    </section>;
  }
  return <div className="gp-dependencies">
    <OutcomeEditor node={node} data={data} save={save} path={path}/>
    <div>{connections(false)}{connections(true)}</div>
  </div>;
}
