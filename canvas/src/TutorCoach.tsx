import {useEffect,useRef,useState} from 'react';
import type {Phase} from './useLesson';
import './tutorCoach.css';
import {deviceCoach} from './devicePreview';

export function TutorCoach({teacher,phase,sampleLevel,completed=false}:{teacher?:{title:string;avatar:string};phase:Phase;sampleLevel:()=>number;completed?:boolean}){
  const avatar = teacher?.avatar.startsWith('/garage/sprites/')
    ? (import.meta.env.VITE_CMS_API_URL || '/api/content').replace(/\/$/,'') + teacher.avatar
    : import.meta.env.MODE==='device'&&teacher?.avatar==='/images/coach/coach-sprites.png'
      ? deviceCoach : teacher?.avatar;
  const [frame,setFrame]=useState(0),[voicing,setVoicing]=useState(false);
  const read=useRef(sampleLevel);read.current=sampleLevel;
  const [reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{const query=matchMedia('(prefers-reduced-motion: reduce)');const change=()=>setReduced(query.matches);query.addEventListener('change',change);return()=>query.removeEventListener('change',change);},[]);
  useEffect(()=>{
    if(teacher?.avatar===''||reduced||phase==='paused'||phase==='offline'){setFrame(0);setVoicing(false);return;}
    let blinkAt=performance.now()+2800+Math.random()*2000;
    let smooth=0,peak=.12,currentFrame=0,changedAt=0,lastVoiceAt=0;
    const showFrame=(next:number,now:number)=>{
      // Hold a pose long enough to read, avoiding chatter at volume thresholds.
      if(next!==currentFrame&&(next===0||now-changedAt>=70)){
        currentFrame=next;changedAt=now;setFrame(next);
      }
    };
    const timer=setInterval(()=>{
      if(document.hidden)return;
      const now=performance.now(),level=read.current();
      // Fast attack, softer release, and a rolling peak adapt to quiet voices.
      smooth+=(level-smooth)*(level>smooth?.75:.5);
      peak=Math.max(.08,level,peak*.97);
      const audible=smooth>.025;
      if(audible)lastVoiceAt=now;
      setVoicing(now-lastVoiceAt<120);
      if(audible){
        const openness=smooth/peak;
        // Hysteresis keeps the two mouth shapes stable around the boundary.
        const wide=openness>(currentFrame===1?.5:.72);
        showFrame(wide?1:2,now);
      }
      else if(now>=blinkAt&&now<blinkAt+140)showFrame(3,now);
      else {showFrame(0,now);if(now>=blinkAt+140)blinkAt=now+3200+Math.random()*2600;}
    },33);
    return()=>clearInterval(timer);
  },[reduced,phase,teacher?.avatar]);
  const mood=completed?'complete':voicing?'speaking':phase==='thinking'?'thinking':phase==='waiting'?'listening':phase==='paused'?'paused':'ready';
  return <aside className="tutor-coach" data-mood={mood} aria-label={teacher ? "AI tutor "+teacher.title : "AI tutor coach"}>
    {teacher && !teacher.avatar ? <span className="coach-name">{teacher.title}</span> :
    <div className="coach-stage" aria-hidden="true"><div className="coach-portrait" data-frame={frame} style={{backgroundImage:teacher ? `url("${avatar}")` : undefined,backgroundPosition:`${frame%2*100}% ${Math.floor(frame/2)*100}%`}}/></div>}
  </aside>;
}
