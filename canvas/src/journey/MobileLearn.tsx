import {useEffect,useRef,useState} from 'react';
import {BookOpen,Check,ChevronDown,ChevronRight,MessageCircle,Play,Shapes,X} from 'lucide-react';
import type {Classroom} from './api';
import type {LearningHome} from './learning';
import './mobileLearn.css';

type Props={
  home:LearningHome; studentId:string; busy:boolean; start:(topicId:string)=>void;
  classes:Classroom[]; classId:string; setClassId:(id:string)=>void;
  allowed:string[]|null; classError:string; refresh:()=>void;
};

export function MobileLearn({home,studentId,busy,start,classes,classId,setClassId,allowed,classError,refresh}:Props){
  const key='prodigy-selected-topic-'+studentId;
  const [selected,select]=useState(()=>{
    const saved=sessionStorage.getItem(key);
    const topics=home.subjects.flatMap(s=>s.topics);
    const previous=topics.find(t=>t.topicId===saved);
    return previous?.assessmentId&&previous.status==='completed'&&topics.some(t=>t.assessmentId&&t.status!=='completed')?null:saved;
  });
  const picker=useRef<HTMLDialogElement>(null);
  const current=useRef<HTMLLIElement>(null);
  const groups=home.subjects.map(s=>({...s,topics:s.topics.filter(t=>!classId||allowed?.includes(t.topicId))}));
  const all=groups.flatMap(s=>s.topics);
  const topic=all.find(t=>t.topicId===selected)??all.find(t=>t.topicId===home.continueWith?.topicId)
    ??all.find(t=>t.status==='in_progress')??all.find(t=>t.status==='not_started')??all[0];
  const subject=groups.find(s=>s.topics.includes(topic));
  const pending=!!classId&&!allowed;
  const ready=topic?.status==='not_started'||(topic?.status==='in_progress'&&!!topic.next);
  const stops=[...(topic?.stops??[])];
  const next=topic?.next;
  // A prerequisite can belong to another topic. Keep it on this route.
  if(next&&!stops.some(s=>s.conceptId===next.conceptId)){
    const index=stops.findIndex(s=>!s.complete);
    stops.splice(index<0?stops.length:index,0,{conceptId:next.conceptId,title:next.conceptTitle??'Your next lesson',complete:false});
  }
  if(ready&&!stops.length)stops.push({conceptId:topic.topicId,title:topic.title,complete:false});
  const active=ready?(next?.conceptId??topic.firstConceptId??stops.find(s=>!s.complete)?.conceptId):undefined;
  // Keep the entry assessment in place when the child resumes.
  const first=stops.findIndex(s=>s.conceptId===(topic?.assessmentId??active));
  if((topic?.assessmentId||topic?.status==='not_started')&&first>0)stops.unshift(...stops.splice(first,1));
  useEffect(()=>{
    const el=current.current;
    if(el){
      const overflow=el.getBoundingClientRect().bottom-(window.innerHeight-92);
      if(overflow>0)el.closest('.j-dashboard')?.scrollBy(0,overflow);
    }
  },[topic?.topicId,active]);
  function launch(){
    sessionStorage.setItem(key,topic.topicId);
    start(topic.topicId);
  }
  return <section className="ml">
    <button className="ml-switch" onClick={()=>picker.current?.showModal()} aria-haspopup="dialog">
      {subject?.title??'My journeys'} <ChevronDown size={16}/>
    </button>
    <dialog ref={picker} aria-label="My journeys">
      <button className="ml-close" aria-label="Close" onClick={()=>picker.current?.close()}><X/></button>
      <h2>My journeys</h2>
      {classes.length>1&&<label>Topics from <select value={classId} onChange={e=>setClassId(e.target.value)}>
        <option value="">All my classes</option>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
      </select></label>}
      {pending&&<p>{classError||'Loading topics…'}</p>}
      {groups.filter(g=>g.topics.length).map(g=><div key={g.subjectId}><h3>{g.title}</h3>
        {g.topics.map(t=><button className="ml-topic" aria-current={topic===t?'true':undefined} key={t.topicId}
          onClick={()=>{select(t.topicId);sessionStorage.setItem(key,t.topicId);picker.current?.close()}}>
          <span>{t.title}<small>{t.next?.conceptTitle??t.status.replaceAll('_',' ')}</small></span>
          {topic===t?<Check/>:<ChevronRight/>}
        </button>)}
      </div>)}
    </dialog>
    {!topic?<p>{pending?(classError||'Loading topics…'):'No topics assigned yet.'} <button className="j-link" onClick={refresh}>Refresh</button></p>:<>
      <h2>{topic.title}</h2>
      {stops.length>0&&<small>{stops.filter(s=>s.complete).length} of {stops.length} stops complete</small>}
      <ol>
        {stops.map((s,i)=>{
          const now=s.conceptId===active;
          const assessment=topic.assessmentId===active&&(!next||next.state==='assessing'||next.state==='not_assessed');
          const label=now&&assessment?(next?.resumeSessionId?'Resume assessment':'First assessment'):now?(next?.resumeSessionId?'Pick up here':'Up next'):s.complete?'Complete':'Coming up';
          return <li ref={now?current:null} key={s.conceptId} aria-current={now?'step':undefined} className={s.complete?'ml-done':''}>
            <span className="ml-pin">{now?<Play size={17} fill="currentColor"/>:s.complete?<Check/>:i+1}</span>
            <div><small>{label}</small>{now?<button disabled={busy} onClick={launch}>{busy?'Opening…':s.title}</button>:s.title}</div>
            {(now||(!active&&i===0))?<i className="ml-art"/>:i===stops.findIndex(s=>s.conceptId===active)+2&&<i className="ml-art hills"/>}
          </li>;
        })}
      </ol>
      {!stops.length&&<div className="ml-art standalone"/>}
      {!ready&&<p>{topic.status==='completed'?'Topic complete! Choose another journey.':topic.reason??'Your lesson is being prepared.'}</p>}
    </>}
    <div className="ml-footer">
      <nav aria-label="Student navigation">
        <button aria-current="page" onClick={()=>picker.current?.showModal()}><BookOpen/>Learn</button>
        <button disabled><Shapes/>Play</button><button disabled><MessageCircle/>Ask</button>
      </nav>
    </div>
  </section>;
}
