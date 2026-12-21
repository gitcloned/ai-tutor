import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {renderPlaintextFromRichText,track,useEditor,useValue,type TLShapeId} from 'tldraw';
import {focusStem,reviewingQuestion} from './questionCamera';

type Entry={id:TLShapeId;stem:string;active:boolean};

export const QuestionNavigator=track(function QuestionNavigator(){
 const editor=useEditor();
 const entries:Entry[]=[];
 const shapes=editor.getCurrentPageShapesSorted();
 for(const shape of shapes){
  if(shape.type==='practice-question'){
   const question=JSON.parse(shape.props.data).question;
   if(question?.stem)entries.push({id:shape.id,stem:question.stem,active:shape.meta.unpinned!==true});
  }else if(shape.type==='text'&&shape.meta.questionStep===0){
   const frame=editor.getShape(shape.parentId as TLShapeId);
   if(frame?.meta.kind==='question'&&!frame.meta.cardWork&&frame.meta.questionId!=='work')entries.push({id:shape.id,stem:renderPlaintextFromRichText(editor,shape.props.richText),active:frame.meta.questionActive===true});
  }
 }
 if(!entries.length)return null;
 const active=entries.reduce((n,entry,i)=>entry.active?i:n,entries.length-1);
 return <QuestionControl key={entries[active].id} entries={entries} active={active}/>;
});

function QuestionControl({entries,active}:{entries:Entry[];active:number}){
 const editor=useEditor();
 const currentId=entries[active].id;
 const offscreen=useValue('question outside viewport',()=>{
  const bounds=editor.getShapePageBounds(currentId);
  return !!bounds&&!editor.getViewportPageBounds().collides(bounds);
 },[editor,currentId]);
 const button=useRef<HTMLButtonElement>(null);
 const panel=useRef<HTMLDivElement>(null);
 const timer=useRef<number|undefined>(undefined);
 const held=useRef(false);
 const [origin,setOrigin]=useState<{x:number;y:number;z:number}|null>(null);
 const [menu,setMenu]=useState<{left:number;top:number}|null>(null);
 const cancel=()=>window.clearTimeout(timer.current);
 useEffect(()=>()=>{cancel();reviewingQuestion.delete(editor);},[editor]);
 useEffect(()=>{
  if(!menu)return;
  const outside=(event:PointerEvent)=>{
   if(!panel.current?.contains(event.target as Node)&&!button.current?.contains(event.target as Node))setMenu(null);
  };
  const escape=(event:KeyboardEvent)=>{
   if(event.key==='Escape'){setMenu(null);button.current?.focus();}
  };
  document.addEventListener('pointerdown',outside,true);
  document.addEventListener('keydown',escape,true);
  panel.current?.querySelector<HTMLButtonElement>('[aria-current=true]')?.focus();
  return ()=>{
   document.removeEventListener('pointerdown',outside,true);
   document.removeEventListener('keydown',escape,true);
  };
 },[menu]);
 function open(){
  const rect=button.current!.getBoundingClientRect();
  setMenu({left:rect.right+16,top:Math.max(10,Math.min(rect.top,innerHeight*.38))});
 }
 function jump(id:TLShapeId){
  if(!origin){
   const {x,y,z}=editor.getCamera();
   setOrigin({x,y,z});
  }
  reviewingQuestion.set(editor,()=>setOrigin(null));
  focusStem(editor,id);
  setMenu(null);
  button.current?.focus({preventScroll:true});
 }
 const label='Q'+(active+1);
 const hint=(origin?'Return to previous view':'Go to '+label)+' · Hold for all questions';
 return <>
  <button ref={button} className="question-jump" data-offscreen={offscreen} title={hint} aria-label={label+' · '+hint}
   aria-expanded={!!menu} aria-pressed={!!origin} aria-haspopup="dialog"
   onPointerDown={e=>{
    if(e.button!==0)return;
    held.current=false;
    cancel();
    timer.current=window.setTimeout(()=>{held.current=true;open();},480);
   }}
   onPointerCancel={cancel} onPointerLeave={cancel} onPointerUp={cancel}
   onContextMenu={e=>{e.preventDefault();cancel();held.current=true;open();}}
   onKeyDown={e=>{if(e.key==='ArrowDown'){e.preventDefault();open();}}}
   onClick={e=>{
    if(held.current&&e.detail){held.current=false;return;}
    if(menu){setMenu(null);return;}
    if(!origin){jump(entries[active].id);return;}
    reviewingQuestion.delete(editor);
    editor.setCamera(origin,{animation:{duration:300}});
    setOrigin(null);
   }}>{label}</button>
  <span className="tool-divider"/>
  {menu&&createPortal(<div ref={panel} style={menu} className="question-history" role="dialog" aria-label="Questions">
   <strong>Questions</strong>
   {entries.map(({id,stem},i)=><button key={id} aria-current={active===i} onClick={()=>jump(id)}>
    <b>Q{i+1}</b><span>{stem}</span>
   </button>)}
  </div>,document.body)}
 </>;
}
