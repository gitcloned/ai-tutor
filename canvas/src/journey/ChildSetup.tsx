import {useEffect,useState,type FormEvent} from 'react';
import {ArrowLeft,ArrowRight} from 'lucide-react';
import TopicPicker from './TopicPicker';
import {request} from './api';
import type {Assignment} from './learning';

type Objective={id:string;title:string;subject:string;topics:{title:string;grade:number}[]};

export default function ChildSetup({busy,save}:{busy:boolean;save:(form:FormData,topics:Assignment[])=>void}){
  const [manual,setManual]=useState(false),[name,setName]=useState(''),[grade,setGrade]=useState('Grade 9'),[age,setAge]=useState('');
  const [topics,setTopics]=useState<Assignment[]>([]),[ready,setReady]=useState(false);
  const [goals,setGoals]=useState<Objective[]>(),[objective,setObjective]=useState('');
  useEffect(()=>{
    let active=true;
    request<Objective[]>('/garage/learning-objectives',undefined,'cms').then(items=>{
      if(active){setGoals(items);setObjective(items[0]?.id??'');}
    }).catch(()=>{if(active)setGoals([]);});
    return ()=>{active=false;};
  },[]);
  const year=Number(grade.split(' ')[1]);
  const goal=goals?.find(g=>g.id===objective);
  const start=year&&goal?[...goal.topics].sort((a,b)=>Math.abs(a.grade-year)-Math.abs(b.grade-year)||a.grade-b.grade)[0]:undefined;
  function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(!manual&&(!start||(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='manual')){setManual(true);return;}
    const form=new FormData();
    form.set('name',name.trim());form.set('grade',grade);form.set('age',age);
    if(!manual)form.set('objectiveId',objective);
    save(form,manual?topics:[]);
  }
  return <form className="j-form j-child-setup" onSubmit={submit}>
    {manual?<><button type="button" className="j-link" disabled={busy} onClick={()=>setManual(false)}><ArrowLeft size={16}/> {name} · {grade} · Edit details</button>
      <TopicPicker grade={grade} value={topics} initialValue={ready?topics:undefined} onChange={setTopics} onReady={setReady}/></>:<>
      <label>What should we call your child?<input required maxLength={80} value={name} onChange={e=>setName(e.target.value)} autoComplete="off"/></label>
      <div className="j-form-pair">
        <label>Grade<select value={grade} onChange={e=>{setGrade(e.target.value);setTopics([]);setReady(false);}}>{['Not in school yet',...Array.from({length:12},(_,i)=>`Grade ${i+1}`),'Other'].map(g=><option key={g}>{g}</option>)}</select></label>
        <label>Age (optional)<input type="number" min={3} max={25} value={age} onChange={e=>setAge(e.target.value)}/></label>
      </div>
      {!!goals?.length&&<label>Learning objective<select value={objective} onChange={e=>setObjective(e.target.value)}>{goals.map(g=><option key={g.id} value={g.id}>{g.title} · {g.subject}</option>)}</select></label>}
      <p className="j-muted" aria-live="polite">{start?<>First assessment · Grade {start.grade}<br/><strong>{start.title}</strong></>:!goals?'Loading objectives…':!year?'Choose topics for this learner.':'Objectives are unavailable. You can still choose topics.'}</p>
    </>}
    {(manual||start)&&<button className="j-primary" disabled={busy||(manual&&!ready)}>{busy?'Creating…':'Create child profile'}<ArrowRight size={18}/></button>}
    {!manual&&<button className="j-secondary" value="manual" disabled={busy}>Choose topics</button>}
  </form>;
}
