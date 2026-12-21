import type {ChoiceAttempt} from './mcq';
import {McqOptions} from './McqShape';
import {BaseBoxShapeUtil,HTMLContainer,T,createShapeId,type Editor,type TLShape,useEditor,useValue} from 'tldraw';
import {useEffect,useState,useRef,useLayoutEffect} from 'react';
import './practiceQuestion.css';
type PublicQuestion={id:string;stem:string;type?:'mcq'|'open';choices?:string[];multiple?:boolean;illustration?:{assetId?:string;displayAfter?:number}};
export type PracticePresentation={sessionId:string;earnedFor?:string;question?:PublicQuestion;step:{id:string;type:string}|null;practice?:{index:number;total:number;earnedPoints:number;question:PublicQuestion & {points?:number;timeSeconds?:number}|null;results:{questionId:string;outcome:string;awardedPoints:number}[]}|null};
declare module 'tldraw'{interface TLGlobalShapePropsMap{'practice-question':{w:number;h:number;key:string;data:string;deadline:number;finishedAt:number;awarded:number}}}
export type PracticeShape=TLShape<'practice-question'>;
export class PracticeQuestionUtil extends BaseBoxShapeUtil<PracticeShape>{
 static override type='practice-question' as const;
 static override props={w:T.number,h:T.number,key:T.string,data:T.string,deadline:T.number,finishedAt:T.number,awarded:T.number};
 getDefaultProps(){return {w:560,h:320,key:'',data:'{}',deadline:0,finishedAt:0,awarded:-1};}
 override canResize(){return false;}
 component(shape:PracticeShape){return <HTMLContainer><PracticeCard shape={shape}/></HTMLContainer>;}
 override hideSelectionBoundsFg(){return true;}
 override hideSelectionBoundsBg(){return true;}
 override hideResizeHandles(){return true;}
 override hideRotateHandle(){return true;}
 getIndicatorPath(){return undefined;}
}
function PracticeCard({shape}:{shape:PracticeShape}){
 const editor=useEditor(),card=useRef<HTMLElement>(null);
 useLayoutEffect(()=>{
  const el=card.current;if(!el)return;
  const measure=()=>{
   const h=Math.ceil(el.offsetHeight),current=editor.getShape<PracticeShape>(shape.id);
   if(current&&h>0&&Math.abs(current.props.h-h)>1){
    editor.updateShape<PracticeShape>({id:shape.id,type:'practice-question',props:{h}});
   }
  };
  const observer=new ResizeObserver(measure);observer.observe(el);measure();return()=>observer.disconnect();
 },[editor,shape.id]);
 const data=JSON.parse(shape.props.data) as NonNullable<PracticePresentation['practice']>;
 const question=data.question!;
 const selecting=useValue('card selection tool',()=>editor.getCurrentToolId()==='select',[editor]);
 return <section ref={card} className="practice-card" style={{width:shape.props.w}} aria-label={data.index===undefined?'Lesson question':`Practice question ${data.index}`}>
  <QuestionStem revealedAt={Number(shape.meta.revealedAt)||0} question={question} lesson={data.index===undefined}/>
  {question.type==='mcq'&&question.choices&&question.choices.length>=2&&<McqOptions
    config={{stem:question.stem,answer:'',choices:question.choices.map((text,i)=>({key:String.fromCharCode(97+i),text}))}}
    questionId={question.id} selecting={selecting}
    draft={typeof shape.meta.choiceDraft==='string'?shape.meta.choiceDraft:undefined}
    onDraft={question.multiple?choiceDraft=>editor.updateShape({id:shape.id,type:shape.type,meta:{choiceDraft}}):undefined}
    active={shape.meta.unpinned!==true&&!shape.props.finishedAt} saved={String(shape.meta.selection??'')}
    onSent={selection=>{
      const current=editor.getShape(shape.id);
      if(current)editor.updateShape({id:shape.id,type:shape.type,meta:{...current.meta,selection}});
    }}/>}
  {shape.props.awarded>=0&&<span className="practice-score">+{shape.props.awarded} points awarded</span>}
 </section>;
}

function QuestionStem({question,lesson,revealedAt}:{question:PublicQuestion;lesson:boolean;revealedAt:number}){
 const taxi=(question.illustration?.assetId??(question.id==='taxi-fare-01'?'taxi-fare':null))==='taxi-fare';
 const seconds=question.illustration?.displayAfter??2;
 const deadline=revealedAt+(taxi?seconds*1000:0);
 const [visible,setVisible]=useState(()=>Date.now()>=deadline);
 useEffect(()=>{
  const remaining=deadline-Date.now();
  setVisible(remaining<=0);
  if(remaining<=0)return;
  const timer=setTimeout(()=>setVisible(true),remaining);
  return ()=>clearTimeout(timer);
 },[deadline]);
 return <div className={taxi?'taxi-layout':''}>
   <div className="practice-stem">{question.stem.split(/\n\s*\n/).map((paragraph,i)=>
     <p key={i} style={lesson&&i?{marginTop:14}:undefined}>{paragraph}</p>)}</div>
   {taxi&&<figure className="taxi-picture" style={{visibility:visible?'visible':'hidden'}}><figcaption>I charge a fixed fare plus a rate per kilometre.</figcaption>
     <img src="/images/taxi-fare.webp" alt="A smiling driver in a yellow taxi"/></figure>}
 </div>;
}

export function renderPractice(editor:Editor,event:PracticePresentation,locate:()=>{x:number;y:number}){
 if(!event.question)editor.deleteShapes(editor.getCurrentPageShapes().filter(s=>s.meta.kind==='practice-working'&&s.meta.author==='tutor').map(s=>s.id));
 const cards=editor.getCurrentPageShapes().filter((s):s is PracticeShape=>s.type==='practice-question');
 const practice=event.practice;
 for(const card of cards){
  const result=practice?.results.find(r=>card.props.key===`${event.sessionId}:${event.step?.id}:${r.questionId}`);
  if(result)editor.updateShape<PracticeShape>({id:card.id,type:card.type,props:{awarded:result.awardedPoints,finishedAt:card.props.finishedAt||Date.now()}});
 }
 const question=event.question??practice?.question;
 const data=event.question?{question:event.question}:practice;
 const key=question?`${event.sessionId}:${event.step?.id}:${question.id}`:null;
 for(const card of cards)if(card.props.key!==key&&card.meta.unpinned!==true)editor.updateShape({id:card.id,type:card.type,meta:{...card.meta,unpinned:true,choiceDraft:null},props:{finishedAt:card.props.finishedAt||Date.now()}});
 if(!question||(!event.question&&event.step?.type!=='practice'))return null;
 const existing=cards.find(s=>s.props.key===key);
 if(existing){editor.updateShape<PracticeShape>({id:existing.id,type:existing.type,...(!existing.meta.practiceFlow?locate():{}),meta:{...existing.meta,unpinned:false,practiceFlow:true},props:{data:JSON.stringify(data),w:Math.min(existing.props.w,900)}});return existing.id;}
 const id=createShapeId(),lines=question.stem.split('\n').reduce((n,line)=>n+Math.max(1,Math.ceil(line.length/60)),0);
 editor.createShape<PracticeShape>({id,type:'practice-question',...locate(),meta:{author:'tutor',kind:'practice',revealedAt:Date.now(),unpinned:false,practiceFlow:true},props:{key:key!,data:JSON.stringify(data),w:900,h:Math.max(60,lines*34)}});
 return id;
}
// Tutor-owned shapes are deliberately excluded from the drawing delta.
// Read the draft from the active card even if it has scrolled out of view.
export function pendingChoice(editor:Editor){
 const card=editor.getCurrentPageShapes().find((s):s is PracticeShape=>
   s.type==='practice-question'&&s.meta.unpinned!==true&&!s.props.finishedAt);
 if(!card)return;
 const keys=card.meta.choiceDraft;
 if(typeof keys!=='string'||!keys||keys===card.meta.selection)return;
 const question:PublicQuestion=JSON.parse(card.props.data).question;
 if(question.type!=='mcq'||!question.multiple||!question.choices)return;
 const options=question.choices.flatMap((text,i)=>{
   const key=String.fromCharCode(97+i);
   return keys.includes(key)?[{key,text}]:[];
 });
 if(!options.length||options.map(c=>c.key).join(',')!==keys)return;
 const text=options.length===1?options[0].text:options.map(c=>c.key.toUpperCase()+'. '+c.text).join('\n');
 const activity:ChoiceAttempt={type:'choice-selected',questionId:question.id,choice:keys,text};
 return {activity,commit(){
   editor.updateShape({id:card.id,type:card.type,meta:{selection:keys,choiceDraft:null}});
 }};
}

export function hasActiveChoiceCard(editor:Editor){
 return editor.getCurrentPageShapes().some(s=>s.type==='practice-question'&&s.meta.unpinned!==true&&
  !s.props.finishedAt&&JSON.parse(s.props.data).question?.type==='mcq');
}

export function startPracticeTimer(editor:Editor){
 const card=editor.getCurrentPageShapes().find((s):s is PracticeShape=>s.type==='practice-question'&&s.meta.unpinned!==true);
 if(!card||card.props.deadline||card.props.finishedAt)return;
 const seconds=JSON.parse(card.props.data).question?.timeSeconds;
 if(seconds)editor.updateShape<PracticeShape>({id:card.id,type:card.type,props:{deadline:Date.now()+seconds*1000}});
}

export function PracticeHeader({editor}:{editor:Editor}){
 const summary=useValue('practice summary',()=>editor.getCurrentPage().meta.practiceSummary as {earnedPoints:number;sessionId?:string;stepId?:string}|null,[editor]);
 const pageId=useValue('practice page',()=>editor.getCurrentPageId(),[editor]);
 const shape=useValue('current practice question',()=>editor.getCurrentPageShapes().find((s):s is PracticeShape=>s.type==='practice-question'&&s.meta.unpinned!==true),[editor]);
 const [now,setNow]=useState(Date.now());
 const [reward,setReward]=useState<{points:number;key:number}|null>(null);
 const previous=useRef<{scope:string;points:number}|null>(null);
 const scope=`${pageId}:${summary?.sessionId??''}:${summary?.stepId??''}`;
 const earned=summary?.earnedPoints;
 useEffect(()=>{
  const last=previous.current;
  previous.current=earned===undefined?null:{scope,points:earned};
  if(earned===undefined||!last||last.scope!==scope||earned<=last.points){setReward(null);return;}
  setReward({points:earned-last.points,key:Date.now()});
  const timer=setTimeout(()=>setReward(null),3000);
  return()=>clearTimeout(timer);
 },[scope,earned]);
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),250);return()=>clearInterval(timer);},[]);
 if(!summary)return null;
 const data=shape?JSON.parse(shape.props.data) as NonNullable<PracticePresentation['practice']>:null;
 const seconds=data?.question?.timeSeconds;
 const remaining=seconds!==undefined&&shape?(shape.props.deadline?Math.min(seconds,Math.max(0,Math.ceil((shape.props.deadline-(shape.props.finishedAt||now))/1000))):seconds):undefined;
 return <><div className="practice-summary" aria-label="Practice progress"><strong>Practice</strong>{data&&<span>Q{data.index}/{data.total}</span>}{data?.question?.points!==undefined&&<span>{data.question.points} {data.question.points===1?'point':'points'}</span>}
 {remaining!==undefined&&<span className={`practice-countdown${remaining>0&&remaining<=10?' urgent':''}`} role="timer" aria-label="Time remaining" title={!shape?.props.deadline?'Starts after your tutor finishes.':remaining===0?'You can keep working.':'Time remaining'}>{remaining===0?'Time’s up':`${Math.floor(remaining/60)}:${String(remaining%60).padStart(2,'0')}`}</span>}</div>
 <div className={`practice-total${reward?' is-awarded':''}`} key={reward?.key??'total'} aria-label="Practice points earned" title={`${summary.earnedPoints} points earned`}><span aria-hidden="true">⭐</span><strong>{summary.earnedPoints}</strong></div>
 <div className="practice-reward" role="status" aria-live="polite" aria-atomic="true">{reward&&<span key={reward.key}>+{reward.points} <span aria-hidden="true">⭐</span> Well done!</span>}</div></>;
}
