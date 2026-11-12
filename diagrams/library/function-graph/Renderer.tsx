import {useEffect,useMemo,useRef,useState} from 'react';
import type {Board} from 'jsxgraph';
import type {DiagramProps} from '../../types';
import {assessPoint,compileEquation,graphBounds,snapped,type GraphAttempt,type GraphPoint,type GraphConfig} from './logic';
import './styles.css';
export default function Renderer({config:rawConfig, state, onState, onEvent, enabled=true, active=true, instanceId="function-graph"}:DiagramProps){
  const host=useRef<HTMLDivElement>(null),board=useRef<Board|null>(null);
  const config=rawConfig as GraphConfig;
  const points=state.points as GraphPoint[];
  const fn=useMemo(()=>compileEquation(config.equation),[config.equation]);
  const [cursor,setCursor]=useState<{x:number;y:number}|null>(null),[feedback,setFeedback]=useState(''),[error,setError]=useState('');
  const [bounds,setBounds]=useState([config.xRange[0],config.yRange[1],config.xRange[1],config.yRange[0]]);
  const [ready,setReady]=useState(false);
  const remaining=config.targets.filter(x=>!points.some(p=>p.correct&&Math.abs(p.x-x)<1e-7));
  const complete=config.targets.length>0&&!remaining.length;
  useEffect(()=>{
    let cancelled=false;let dispose:(()=>void)|undefined;
    setReady(false);setCursor(null);setFeedback('');setError('');
    import('jsxgraph').then(({default:JXG})=>{
      if(cancelled||!host.current)return;
      const element=host.current;
      let current:Board|null=null;
      const syncSize=()=>{
        // Canvas culling hides offscreen shapes. Never measure a hidden board
        // or use screen bounds, which include the canvas zoom transform.
        const width=element.clientWidth,height=element.clientHeight;
        if(!width||!height)return;
        const fitted=graphBounds(config,width,height);
        if(current){
          current.resizeContainer(width,height,true);
          current.setBoundingBox(fitted,false);
          setBounds(current.getBoundingBox());
          return;
        }
      const b=JXG.JSXGraph.initBoard(element,{boundingbox:fitted,
        axis:true,grid:true,keepaspectratio:true,showCopyright:false,showNavigation:false,registerEvents:false,resize:{enabled:false,throttle:10},
        pan:{enabled:false},defaultAxes:{x:{name:'x',withLabel:true,ticks:{label:{fontSize:16,offset:[0,-16]}},label:{fontSize:16,position:'rt',offset:[-16,20]}},y:{name:'y',withLabel:true,ticks:{label:{fontSize:16,offset:[-12,0]}},label:{fontSize:16,position:'rt',offset:[16,-16]}}}});
      current=b;board.current=b;
      b.resizeContainer(width,height,true);
      b.setBoundingBox(fitted,false);
      if(config.mode!=='ask'){
        const curve=b.create('functiongraph',[fn],{strokeColor:'#356aca',strokeWidth:3.5,fixed:true,highlight:false});
        curve.rendNode.classList.add('graph-line');
      }
      setBounds(b.getBoundingBox());setReady(true);
      };
      const observer=new ResizeObserver(syncSize);
      observer.observe(element);
      dispose=()=>{observer.disconnect();board.current=null;if(current)JXG.JSXGraph.freeBoard(current);};
      syncSize();
    }).catch(e=>{if(!cancelled)setError(`Could not load the graph: ${e.message}`);});
    return()=>{cancelled=true;dispose?.();};
  },[config,fn]);
  const [left,top,right,bottom]=bounds;
  const sx=(x:number)=>(x-left)/(right-left)*1000,sy=(y:number)=>(top-y)/(top-bottom)*1000;
  function choose(clientX:number,clientY:number,el:SVGSVGElement){
    const rect=el.getBoundingClientRect();
    const x=snapped(left+(clientX-rect.left)/rect.width*(right-left),config.snap);
    const y=config.mode==='ask'?snapped(top-(clientY-rect.top)/rect.height*(top-bottom),config.snap):fn(x);
    const point=Number.isFinite(y)&&x>=left&&x<=right&&y>=bottom&&y<=top?{x,y:Number(y.toPrecision(12))}:null;
    setCursor(point);return point;
  }
  function commit(point:{x:number;y:number}|null){
    if(!point||!active||config.mode!=='ask'||!enabled||complete)return;
    if(points.some(p=>p.correct&&Math.abs(p.x-point.x)<1e-7)){setFeedback('You have already plotted that x-value. Try another.');return;}
    const result=assessPoint(config,points,point.x,point.y);
    const attempt:GraphAttempt={type:'graph-point',model:'function-graph',activityId:instanceId,equation:config.equation,...point,...result};
    if(!onEvent(attempt)){setFeedback('Wait for your tutor, then try this point again.');return;}
    onState({...state,points:[...points.slice(-99),{...point,correct:result.correct}]});
    setCursor(null);
    setFeedback(result.correct?(result.complete?'All points plotted. Well done!':'That point fits. Well done!'):
      config.targets.length&&!config.targets.some(x=>Math.abs(x-point.x)<1e-7)?'Use one of the requested x-values shown below.':
      'Not quite. Substitute your x-value into the equation and try again.');
  }
  return <div className="function-graph" data-model="function-graph" data-active={active} data-mode={config.mode} data-ready={ready} data-points={points.length} data-complete={complete}
    onPointerDown={e=>e.stopPropagation()} onPointerMove={e=>e.stopPropagation()} onPointerUp={e=>e.stopPropagation()} onWheel={e=>e.stopPropagation()}>
    <header><span>{config.mode==='ask'?'Your turn to plot':'Explore the function'}</span><strong>{config.equation.replace(/\b(\d+(?:\.\d+)?)\s*\*\s*x\b/g,'$1x').replaceAll('*',' × ')}</strong></header>
    <div className="graph-readout" aria-live="polite">{cursor?`(${cursor.x}, ${cursor.y})`:'Move across the grid to explore'}</div>
    <div className="graph-square"><div ref={host} className="graph-board"/>
      {ready&&<svg className="graph-interaction" data-bounds={JSON.stringify(bounds)} viewBox="0 0 1000 1000" preserveAspectRatio="none" role="application" aria-label="Function graph. Arrow keys move the crosshair; Enter plots a point." tabIndex={0}
        onPointerDown={e=>{e.currentTarget.focus();e.currentTarget.setPointerCapture(e.pointerId);choose(e.clientX,e.clientY,e.currentTarget);}}
        onPointerMove={e=>choose(e.clientX,e.clientY,e.currentTarget)}
        onPointerUp={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)){e.currentTarget.releasePointerCapture(e.pointerId);commit(choose(e.clientX,e.clientY,e.currentTarget));}}}
        onPointerCancel={()=>setCursor(null)}
        onKeyDown={e=>{
          e.stopPropagation();if(e.key==='Enter'||e.key===' '){e.preventDefault();commit(cursor);return;}
          if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();
          const old=cursor??{x:0,y:0},x=snapped(Math.min(right,Math.max(left,old.x+(e.key==='ArrowRight'?config.snap:e.key==='ArrowLeft'?-config.snap:0))),config.snap);
          const y=config.mode==='ask'?snapped(Math.min(top,Math.max(bottom,old.y+(e.key==='ArrowUp'?config.snap:e.key==='ArrowDown'?-config.snap:0))),config.snap):fn(x);
          if(Number.isFinite(y))setCursor({x,y});
        }}>
        {points.map((p,i)=><g key={i} data-result={p.correct?'correct':'incorrect'}><circle cx={sx(p.x)} cy={sy(p.y)} r={14} fill={p.correct?'#356aca':'#b26b51'} stroke="#fffef9" strokeWidth={3}/><text x={sx(p.x)+18} y={sy(p.y)-18} fontSize={32} fill={p.correct?'#356aca':'#96573f'}>{`(${p.x}, ${p.y})`}</text></g>)}
        {cursor&&<g className="graph-crosshair"><path d={`M${sx(cursor.x)},0V1000 M0,${sy(cursor.y)}H1000`} stroke="#2d7851" strokeWidth={2} strokeDasharray="7 7"/>
          <circle cx={sx(cursor.x)} cy={sy(cursor.y)} r={14} fill="#2d7851" stroke="#fffef9" strokeWidth={3}/>
          <text x={Math.min(920,Math.max(20,sx(cursor.x)+12))} y={Math.min(970,Math.max(30,sy(0)+30))} className="graph-coordinate-label" fontSize={46} fontWeight={700} fill="#2d7851">{cursor.x}</text>
          <text x={Math.min(900,Math.max(10,sx(0)+12))} y={Math.min(980,Math.max(30,sy(cursor.y)-12))} className="graph-coordinate-label" fontSize={46} fontWeight={700} fill="#2d7851">{cursor.y}</text>
        </g>}
      </svg>}
    </div>
    <footer>{config.mode==='ask'&&config.targets.length>0&&<div className="graph-targets">{config.targets.map(x=><span key={x} className={remaining.includes(x)?'':'solved'}>{remaining.includes(x)?'':'✓ '}x = {x}</span>)}</div>}
      <p role="status">{error||(!active?'Saved graph · You can explore the grid.':feedback||(config.mode==='ask'?(enabled?'Tap to plot · Drag to aim · Points snap to the grid':'Your tutor is explaining. You can explore the grid.'): 'Move or touch to trace the curve and read its coordinates.'))}</p>
    </footer>
  </div>;
}
