import {useState} from 'react';
import type {DiagramProps} from '../types';
import {type Config} from './config.mjs';
import {type Point,inside,parseLine,relation,round,segment,snap} from './math.mjs';
import {attempt} from './activity.mjs';
import './graph.css';

const colors=['#185bc4','#b04712'];
const coord=({x,y}:Point)=>'('+round(x)+', '+round(y)+')';
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
function ratio(a:number,b:number){
  if(!b)return 'undefined';
  if(Number.isInteger(a)&&Number.isInteger(b)){
    let x=Math.abs(a),y=Math.abs(b);
    while(y)[x,y]=[y,x%y];
    return Math.abs(b)===x?String(a/b):(a*Math.sign(b)/x)+'/'+(Math.abs(b)/x);
  }
  return String(Number((a/b).toPrecision(5)));
}
function ticks([lo,hi]:number[]){
  const step=[1,2,5,10,20,50].find(n=>(hi-lo)/n<=22)??50;
  return Array.from({length:Math.floor(hi/step)-Math.ceil(lo/step)+1},(_,i)=>(i+Math.ceil(lo/step))*step);
}

export default function Renderer({config,state:s,onState,onEvent,instanceId,enabled=true,active=true}:DiagramProps) {
  const c=config as Config;
  const [cursor,setCursor]=useState<Point>();
  const [error,setError]=useState('');
  const lines=c.slider?c.equations.map(eq=>parseLine(eq,s.k)):c.lines;
  const r=lines.length===2?relation(lines[0],lines[1]):null;
  const showing=s.mode==='reveal-solution'||s.classification;
  const solution=showing && r?.kind==='intersecting'?r:null;
  const asking=s.mode.startsWith('ask')&&!s.complete;
  const intersection=s.mode==='ask-intersection';
  const enabledNow=enabled&&active;
  const [xmin,xmax]=c.xs,[ymin,ymax]=c.ys;
  const X=(x:number)=>48+510*(x-xmin)/(xmax-xmin);
  const Y=(y:number)=>397-370*(y-ymin)/(ymax-ymin);
  const x0=clamp(X(0),48,558),y0=clamp(Y(0),27,397);
  const send=(event:Record<string,unknown>)=>onEvent({...event,model:c.id,activityId:instanceId??c.id});
  function submit(answer:Point|'none'|'infinite'){
    if(!enabledNow||!asking)return;
    try {
      const result=attempt(c,s,answer);
      if(!send(result.event))throw Error('Wait for your teacher and try again.');
      setError('');onState(result.state);
    } catch(e){setError((e as Error).message);}
  }
  function aim(e:React.PointerEvent<SVGSVGElement>){
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
    const x=snap(xmin+(p.x-48)*(xmax-xmin)/510,c.step),y=snap(ymin+(397-p.y)*(ymax-ymin)/370,c.step);
    const hit=inside(x,c.xs)&&inside(y,c.ys)?{x,y}:undefined;
    setCursor(hit);return hit;
  }
  function mark(p:Point,color:string,key:string,label:boolean){
    if(!inside(p.x,c.xs)||!inside(p.y,c.ys))return null;
    const x=X(p.x),y=Y(p.y);
    return <g key={key} fill={color}><circle cx={x} cy={y} r={6} stroke="white" strokeWidth={2}/>
      {label&&<text x={x>462?x-9:x+9} y={y<52?y+20:y-9} textAnchor={x>462?'end':'start'} className="lg-halo">{coord(p)}</text>}</g>;
  }
  const instruction=intersection?'Mark the intersection or choose a case.':s.mode==='ask-intercepts'?'Mark both axis intercepts.':
    c.targets.length?'Plot points for '+c.axis+' = '+c.targets.join(', ')+'.':
    'Plot '+c.required+' distinct points on '+c.labels[s.index??0]+'.';
  const caseText=r?.kind==='parallel'?'Parallel · No solution':r?.kind==='coincident'?'Coincident · Infinitely many solutions':solution?'One solution · '+coord(solution):'';
  const slider=c.slider;
  function settle(value:number){
    if(!slider||!enabledNow||s.lastSent===value)return;
    const [a,b]=c.equations.map(eq=>parseLine(eq,value));
    if(send({type:'graph-parameter',name:'k',value,case:relation(a,b).kind}))onState({...s,k:value,lastSent:value});
  }
  const xt=ticks(c.xs),yt=ticks(c.ys);
  return <section className="linear-graph" onPointerDown={e=>e.stopPropagation()} onPointerUp={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()} onDoubleClick={e=>e.stopPropagation()}>
    <header>{lines.map((_,i)=><div key={i} style={{color:colors[i]}}><b>{c.labels[i]}</b> {c.equations[i]}</div>)}</header>
    <svg viewBox="0 0 600 438" role="img" aria-label={'Coordinate grid for '+c.equations.join(' and ')}
      onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);aim(e);}} onPointerMove={aim}
      onPointerLeave={()=>setCursor(undefined)} onPointerUp={e=>{const p=aim(e);if(p)submit(p);}}>
      <rect x="48" y="27" width="510" height="370" fill="#fafcfe" stroke="#dce6ef"/>
      {xt.map((x,i)=><g key={x}><path d={'M'+X(x)+' 27v370'} stroke="#dce6ef"/>
        {x!==0&&i%(xt.length>13?2:1)===0&&<text x={X(x)} y={y0>370?y0+19:y0+17} textAnchor="middle">{x}</text>}</g>)}
      {yt.map((y,i)=><g key={y}><path d={'M48 '+Y(y)+'h510'} stroke="#dce6ef"/>
        {y!==0&&i%(yt.length>13?2:1)===0&&<text x={x0-7} y={Y(y)+5} textAnchor="end">{y}</text>}</g>)}
      <path d={'M48 '+y0+'h510 M'+x0+' 27v370'} stroke="#526679" strokeWidth={1.7}/>
      <text x={558} y={434} textAnchor="end" fontWeight="bold">{c.axes[0]}</text>
      <text x={48} y={18} fontWeight="bold">{c.axes[1]}</text>
      {lines.map((line,i)=>{
        const [a,b]=segment(line,c.xs,c.ys);
        if(!a||!b||!s.visible[i])return null;
        const over=i===1&&r?.kind==='coincident'&&s.visible[0];
        return <line key={i} x1={X(a.x)} y1={Y(a.y)} x2={X(b.x)} y2={Y(b.y)} stroke={colors[i]} strokeWidth={over?4:3.5} strokeDasharray={over?'12 10':undefined}/>;
      })}
      {s.points.map((ps:Point[],i:number)=>ps.map((p,j)=>mark(p,colors[i],i+'-'+j,c.showPoints)))}
      {s.attempt&&mark(s.attempt,s.complete?'#087557':'#c42a38','attempt',true)}
      {solution&&mark(solution,'#087557','solution',true)}
      {cursor&&active&&<g pointerEvents="none"><path d={'M'+X(cursor.x)+' 27v370 M48 '+Y(cursor.y)+'h510'} stroke="#677b8d" strokeDasharray="4 5"/>
        {mark(cursor,'#233950','cursor',true)}</g>}
    </svg>
    <footer>
      {slider?<><label>k = {s.k}<input aria-label="Parameter k" type="range" min={slider.lo} max={slider.hi} step={slider.delta} value={s.k} disabled={!enabledNow}
        onChange={e=>onState({...s,k: +e.target.value})} onPointerUp={e=>settle(+e.currentTarget.value)} onKeyUp={e=>settle(+e.currentTarget.value)}/></label>
        {s.ratios&&<div className="lg-ratios">{['a','b','c'].map((v,i)=><span key={v}>{v}₁/{v}₂ = {ratio(lines[0][i],lines[1][i])}</span>)}</div>}</>:null}
      <div role="status">{!active?'Saved graph':showing?caseText:asking?instruction:s.complete?s.feedback:slider?'Move k to compare the lines.':s.mode==='setup'?'Ready to plot.':'Move over the grid to read coordinates.'}</div>
      {intersection&&asking&&<div className="lg-options"><button disabled={!enabledNow} onClick={()=>submit('none')}>No intersection</button><button disabled={!enabledNow} onClick={()=>submit('infinite')}>Infinitely many</button></div>}
      {asking&&<div className="lg-message">{error||s.feedback}</div>}
    </footer>
  </section>;
}
