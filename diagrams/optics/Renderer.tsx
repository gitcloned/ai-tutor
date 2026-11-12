import {useId} from 'react';
import type {DiagramProps,Values} from '../types';
import {degrees,radians,reflection,refraction,mirrorImage,round} from './physics';
import './styles.css';

const teal='#197f75',blue='#356aca',orange='#b36b30';
function Line({x1,y1,x2,y2,color=blue,dashed=false,arrow=false,marker}:{x1:number;y1:number;x2:number;y2:number;color?:string;dashed?:boolean;arrow?:boolean;marker:string}){
 return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={2.5} strokeDasharray={dashed?'6 5':undefined} markerEnd={arrow?'url(#'+marker+')':undefined}/>;
}
function direction(x:number,y:number,angle:number,length:number){return [x+Math.cos(radians(angle))*length,y+Math.sin(radians(angle))*length];}
export default function Renderer({config:base,state,onState,onEvent,enabled=true,active=true,instanceId='optics'}:DiagramProps){
 const marker='optics-'+useId().replaceAll(':','');
 const config={...base,...state.explore},kind=config.kind;
 const revealed=config.mode==='ask'?(state.revealed??0):3;
 const interactive=enabled&&active;
 const refl=kind==='plane-reflection'?reflection(config.incidence,config.rotation):null;
 const refr=kind==='plane-refraction'?refraction(config.incidence,config.n1,config.n2):null;
 const mir=kind==='spherical-mirror'?mirrorImage(config['object-distance'],(config.mirror==='concave'?-1:1)*config['focal-length']):null;
 const expected=refl?(config.rotation===0?refl.incidence:refl.turn):refr?(refr.tir?'tir':refr.angle!):mir!.v===null?'infinity':mir!.v;
 const question=refl?(config.rotation===0?'Predict the angle of reflection from the normal (°).':'Predict the signed turn of the reflected ray (°; clockwise positive).'):refr?'Predict the refracted angle from the normal (°).':'Predict the signed image distance v (cm).';
 const guess=state.answer?.trim()!==''?Number(state.answer):null;
 function submit(){
  if(!interactive||state.submitted)return;
  const answer=state.special?(refr?'tir':'infinity'):guess;
  if(answer===null||typeof answer==='number'&&!Number.isFinite(answer)){onState({...state,feedback:'Enter a finite number or choose the special case.'});return;}
  const correct=typeof answer==='number'&&typeof expected==='number'?Math.abs(answer-expected)<=(mir?Math.max(.5,Math.abs(expected)*.02):1):answer===expected;
  const event={type:'optics-attempt',model:kind,activityId:instanceId,answer,correct,assisted:revealed>0,config};
  if(!onEvent(event)){onState({...state,feedback:'Wait until your tutor is ready, then submit again.'});return;}
  onState({...state,submitted:correct,feedback:correct?'Prediction recorded — correct.':'Prediction recorded. Try again or ask your tutor for help.'});
 }
 function explore(key:string,value:number){onState({...state,explore:{...state.explore,[key]:value},answer:'',special:false,submitted:false,feedback:''});}
 function aim(event:React.PointerEvent<SVGSVGElement>){
  if(config.mode!=='ask'||!interactive||state.submitted||state.special)return;
  const rect=event.currentTarget.getBoundingClientRect();
  const scale=Math.min(rect.width/700,rect.height/450);
  const x=(event.clientX-rect.left-(rect.width-700*scale)/2)/scale;
  const y=(event.clientY-rect.top-(rect.height-450*scale)/2)/scale;
  let value:number;
  if(refl){
   const theta=degrees(Math.atan2(y-225,x-350));
   const outgoing=(theta+360)%360;
   value=config.rotation===0?Math.max(0,Math.min(90,180-outgoing)):((outgoing-(180-config.incidence)+540)%360)-180;
  }else if(refr){
   if(y<210)return;
   value=Math.max(0,Math.min(90,degrees(Math.atan2(Math.abs(x-350),y-210))));
  }else{
   const f=config['focal-length'],d=config['object-distance'];
   const extent=Math.max(2*f,d,Math.min(250,revealed>=3&&mir!.v!==null?Math.abs(mir!.v):0));
   value=(x-350)/(270/extent);
  }
  onState({...state,answer:String(round(value)),feedback:''});
 }
 const title=refl?'Reflection at a plane mirror':refr?'Refraction at a boundary':config.mirror==='concave'?'Concave mirror':'Convex mirror';
 let scene;
 if(refl){
  const x=350,y=225,L=170;
  const source=direction(x,y,180+config.incidence,L),out=direction(x,y,refl.outgoing,L);
  const a=direction(x,y,90+config.rotation,155),b=direction(x,y,270+config.rotation,155);
  const normal=direction(x,y,180+config.rotation,200);
  const oldOut=direction(x,y,180-config.incidence,L);
  const proposal=guess===null?null:direction(x,y,config.rotation===0?180-guess:180-config.incidence+guess,L);
  scene=<>
   {config.rotation!==0&&<><line x1={x} y1="65" x2={x} y2="385" stroke="#acb8c0" strokeDasharray="4 5"/><Line x1={x} y1={y} x2={oldOut[0]} y2={oldOut[1]} marker={marker} dashed color="#acb8c0"/><text x="30" y="390">Grey: original mirror and reflected ray</text></>}
   <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#405362" strokeWidth="7"/>
   {config.normal==='show'&&<><Line x1={x} y1={y} x2={normal[0]} y2={normal[1]} marker={marker} dashed color="#84978e"/><text x={normal[0]} y={normal[1]-12}>Normal</text></>}
   <Line x1={source[0]} y1={source[1]} x2={x} y2={y} marker={marker} arrow/><text x={source[0]-20} y={source[1]-15}>Incident ray</text>
   {proposal&&config.mode==='ask'&&<Line x1={x} y1={y} x2={proposal[0]} y2={proposal[1]} marker={marker} color={orange} dashed/>}
   {revealed>=1&&<Line x1={x} y1={y} x2={out[0]} y2={out[1]} marker={marker} color={teal} arrow/>}
   <text x="30" y="30">{config['angle-label']==='surface'?'Angle to original mirror = '+round(90-config.incidence)+'°':'Initial i = '+config.incidence+'°'} · mirror rotation = {config.rotation}°</text>
   {revealed>=2&&<text x="30" y="425">i = r = {round(refl.incidence)}° · reflected ray turns {round(refl.turn)}°</text>}
  </>;
 }else if(refr){
  const x=350,y=210,L=170;
  const source=[x-L*Math.sin(radians(config.incidence)),y-L*Math.cos(radians(config.incidence))];
  const end=refr.tir?[x+L*Math.sin(radians(config.incidence)),y-L*Math.cos(radians(config.incidence))]:[x+L*Math.sin(radians(refr.angle!)),y+L*Math.cos(radians(refr.angle!))];
  scene=<>
   <rect x="0" y={y} width="700" height="240" fill="#e8f3f4"/><line x1="20" y1={y} x2="680" y2={y} stroke="#617f88" strokeWidth="3"/>
   <text x="25" y="35">n₁ = {config.n1}</text><text x="25" y="260">n₂ = {config.n2}</text><text x="480" y="35">i = {config.incidence}°</text>
   {config.normal==='show'&&<><Line x1={x} y1={25} x2={x} y2={400} marker={marker} dashed color="#84978e"/><text x={x+8} y="42">Normal</text></>}
   <Line x1={source[0]} y1={source[1]} x2={x} y2={y} marker={marker} arrow/>
   {guess!==null&&!state.special&&config.mode==='ask'&&<Line x1={x} y1={y} x2={x+L*Math.sin(radians(guess))} y2={y+L*Math.cos(radians(guess))} marker={marker} dashed color={orange}/>}
   {revealed>=1&&<Line x1={x} y1={y} x2={end[0]} y2={end[1]} marker={marker} arrow color={teal}/>}
   {revealed>=2&&<text x="25" y="430">{refr.tir?'Total internal reflection — no transmitted ray.':'r = '+round(refr.angle!)+'° · '+(config.n1===config.n2||config.incidence===0?'no bending':config.n2>config.n1?'towards the normal':'away from the normal')}</text>}
  </>;
 }else{
  const f=(config.mirror==='concave'?-1:1)*config['focal-length'],h=config['object-height'],d=config['object-distance'];
  const visibleV=revealed>=3&&mir!.v!==null?mir!.v:0;
  const extent=Math.max(2*Math.abs(f),d,Math.min(250,Math.abs(visibleV))),scale=270/extent;
  const px=350,py=225,X=(v:number)=>px+v*scale,Y=(v:number)=>py-v*scale;
  const left=-330/scale,right=330/scale,rayEnd=config.mirror==='concave'?left:left;
  const yParallel=h-h/f*rayEnd, yPole=-h/mir!.u*rayEnd;
  const outside=mir!.v!==null&&Math.abs(mir!.v)>330/scale;
  scene=<>
   {config.normal==='show'&&<line x1="15" y1={py} x2="685" y2={py} stroke="#9caeb4"/>}
   <path d={config.mirror==='concave'?'M338 65 Q374 225 338 385':'M362 65 Q326 225 362 385'} stroke="#405362" strokeWidth="5" fill="none"/>
   {[{x:0,label:'P'},{x:f,label:'F'},{x:2*f,label:'C'}].map(p=><g key={p.label}><circle cx={X(p.x)} cy={py} r="3" fill="#405362"/><text x={X(p.x)-5} y={py+23}>{p.label}</text></g>)}
   <Line x1={X(-d)} y1={py} x2={X(-d)} y2={Y(h)} marker={marker} color="#405362" arrow/><text x={X(-d)-20} y={Y(h)-12}>Object</text>
   <text x="25" y="30">Object distance = {d} cm · |f| = {Math.abs(f)} cm · height = {h} cm</text>
   {revealed>=1&&<><Line x1={X(-d)} y1={Y(h)} x2={px} y2={Y(h)} marker={marker} arrow/><Line x1={px} y1={Y(h)} x2={X(rayEnd)} y2={Y(yParallel)} marker={marker} color={blue} arrow/>{mir!.v!==null&&mir!.v>0&&<Line x1={px} y1={Y(h)} x2={X(Math.min(mir!.v,right))} y2={Y(h-h/f*Math.min(mir!.v,right))} marker={marker} color={blue} dashed/>}</>}
   {revealed>=2&&<><Line x1={X(-d)} y1={Y(h)} x2={px} y2={py} marker={marker} color={teal} arrow/><Line x1={px} y1={py} x2={X(rayEnd)} y2={Y(yPole)} marker={marker} color={teal} arrow/>{mir!.v!==null&&mir!.v>0&&<Line x1={px} y1={py} x2={X(Math.min(mir!.v,right))} y2={Y(-h/mir!.u*Math.min(mir!.v,right))} marker={marker} color={teal} dashed/>}</>}
   {guess!==null&&!state.special&&config.mode==='ask'&&Math.abs(guess)<=330/scale&&<><line x1={X(guess)} y1={py-45} x2={X(guess)} y2={py+45} stroke={orange} strokeWidth="2" strokeDasharray="4 4"/><text x={X(guess)-20} y={py+65}>Your v</text></>}
   {revealed>=3&&mir!.v!==null&&!outside&&<Line x1={X(mir!.v)} y1={py} x2={X(mir!.v)} y2={Y(mir!.m!*h)} color={orange} marker={marker} arrow/>}
   {revealed>=3&&<text x="25" y="425">{mir!.v===null?'Image at infinity — outgoing rays are parallel.':'v = '+round(mir!.v)+' cm · m = '+round(mir!.m!)+' · '+mir!.nature+(outside?' (outside view)':'')}</text>}
  </>;
 }
 const inputLabel=mir?'Image distance (cm)':refl&&config.rotation!==0?'Reflected ray turn (°)':refl?'Reflection angle (°)':'Refraction angle (°)';
 return <div className="optics-card" data-model={kind} data-revealed={revealed} onPointerDown={e=>e.stopPropagation()} onPointerMove={e=>e.stopPropagation()} onPointerUp={e=>e.stopPropagation()} onWheel={e=>e.stopPropagation()}>
  <div className="optics-heading"><strong>{title}</strong><span>{config.mode}</span></div>
  <svg viewBox="0 0 700 450" onPointerDown={e=>{e.stopPropagation();aim(e);}} role="img" aria-label={title+' ray diagram'}>
   <defs><marker id={marker} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="context-stroke"/></marker><clipPath id={marker+'-clip'}><rect x="0" y="0" width="700" height="450"/></clipPath></defs>
   <g clipPath={'url(#'+marker+'-clip)'}>{scene}</g>
  </svg>
  {config.mode==='ask'?<div className="optics-task"><p>{question}</p><div className="optics-input"><label>{inputLabel}<input type="number" step="any" value={state.answer??''} disabled={!interactive||state.special||state.submitted} onChange={e=>onState({...state,answer:e.target.value,feedback:''})}/></label>{!refl&&<label className="optics-check"><input type="checkbox" checked={!!state.special} disabled={!interactive||state.submitted} onChange={e=>onState({...state,special:e.target.checked,feedback:''})}/>{refr?'Total internal reflection':'Image at infinity'}</label>}<button disabled={!interactive||state.submitted} onClick={submit}>Submit prediction</button></div><p className="optics-feedback" role="status">{state.feedback||'Tap the diagram or enter a number to predict. Orange marks are your answer.'}</p></div>:config.mode==='explore'?<div className="optics-explore">
   {refl?<label>Mirror rotation: {config.rotation}°<input type="range" min={Math.max(-40,config.incidence-85)} max={Math.min(40,config.incidence)} value={config.rotation} disabled={!interactive} onChange={e=>explore('rotation',Number(e.target.value))}/></label>:refr?<label>Incident angle: {config.incidence}°<input type="range" min="0" max="85" value={config.incidence} disabled={!interactive} onChange={e=>explore('incidence',Number(e.target.value))}/></label>:<label>Object distance: {config['object-distance']} cm<input type="range" min="1" max="200" value={config['object-distance']} disabled={!interactive} onChange={e=>explore('object-distance',Number(e.target.value))}/></label>}
  </div>:<p className="optics-caption">Blue and green: ray paths · dashed: construction or previous position</p>}
 </div>;
}
