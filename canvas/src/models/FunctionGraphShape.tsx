import type {OpticsAttempt} from '../studentWork';
import {appreciate} from '../appreciation';
import {BaseBoxShapeUtil,DefaultFontFaces,HTMLContainer,T,createShapeId,useEditor,type Editor,type TLShape,type TLShapeId} from 'tldraw';
import {createContext,useContext,useMemo} from 'react';
import GraphRenderer from '../../../diagrams/library/function-graph/Renderer';
import type {Block} from '../protocol';
import {compileEquation,graphConfig,type GraphAttempt,type GraphConfig,type GraphPoint} from './functionGraph';

type Props={w:number;h:number;activityId:string;config:string;points:string};
declare module 'tldraw'{interface TLGlobalShapePropsMap{'function-graph':Props}}
export type FunctionGraphShape=TLShape<'function-graph'>;
export const GraphActivityContext=createContext<{enabled:boolean;submit:(attempt:GraphAttempt|OpticsAttempt|import('../../../diagrams/linear/config.mjs').LinearEvent)=>boolean}>({enabled:false,submit:()=>false});
export class FunctionGraphShapeUtil extends BaseBoxShapeUtil<FunctionGraphShape>{
  static override type='function-graph' as const;
  static override props={w:T.number,h:T.number,activityId:T.string,config:T.string,points:T.string};
  override getFontFaces(){return [DefaultFontFaces.tldraw_draw.normal.normal];}
  getDefaultProps():Props{return {w:560,h:660,activityId:'function-graph',config:JSON.stringify(graphConfig({})),points:'[]'};}
  component(shape:FunctionGraphShape){return <HTMLContainer style={{width:shape.props.w,height:shape.props.h}}><FunctionGraphView shape={shape}/></HTMLContainer>;}
  getIndicatorPath(shape:FunctionGraphShape){const p=new Path2D();p.rect(0,0,shape.props.w,shape.props.h);return p;}
  override canResize(){return false;}
  override toSvg(shape:FunctionGraphShape){
    const c:GraphConfig=JSON.parse(shape.props.config),points:GraphPoint[]=JSON.parse(shape.props.points),f=compileEquation(c.equation);
    const sx=(x:number)=>30+(x-c.xRange[0])/(c.xRange[1]-c.xRange[0])*(shape.props.w-60);
    const sy=(y:number)=>75+(c.yRange[1]-y)/(c.yRange[1]-c.yRange[0])*(shape.props.h-140);
    let path='',connected=false;
    for(let i=0;i<=400;i++){const x=c.xRange[0]+i/400*(c.xRange[1]-c.xRange[0]),y=f(x);if(!Number.isFinite(y)||y<c.yRange[0]||y>c.yRange[1]){connected=false;continue;}path+=`${connected?'L':'M'}${sx(x)},${sy(y)} `;connected=true;}
    return <g><rect width={shape.props.w} height={shape.props.h} rx={18} fill="#fffef9"/><text x={30} y={40} fill="#416653" fontSize={28}>{c.equation}</text>
      <path d={`M30,${sy(0)}H${shape.props.w-30} M${sx(0)},75V${shape.props.h-65}`} stroke="#849181"/>
      {c.mode!=='ask'&&<path d={path} stroke="#356aca" strokeWidth={3.5} fill="none"/>}
      {points.map((p,i)=><g key={i}><circle cx={sx(p.x)} cy={sy(p.y)} r={7} fill={p.correct?'#356aca':'#b26b51'}/><text x={sx(p.x)+9} y={sy(p.y)-9} fontSize={16}>{`(${p.x}, ${p.y})`}</text></g>)}
    </g>;
  }
}

export function renderFunctionGraph(editor:Editor,block:Block,locate:(w:number,h:number)=>{x:number;y:number},focus:(id:TLShapeId)=>void){
  if(block.content!=='function-graph')throw new Error(`Unknown activity: ${block.content}`);
  const activityId=block.attrs.id??'function-graph';
  // Unpinned graphs are notebook history. Never reuse them for a new activity.
  const graphs=editor.getCurrentPageShapes().filter((s):s is FunctionGraphShape=>s.type==='function-graph'&&s.meta.unpinned!==true);
  const shape=graphs.find(s=>block.attrs.id===undefined||s.props.activityId===activityId);
  if(block.attrs.action==='remove'){if(shape)editor.updateShape({id:shape.id,type:shape.type,meta:{...shape.meta,unpinned:true}});return;}
  const previous=shape?JSON.parse(shape.props.config) as GraphConfig:undefined;
  const changedEquation=block.attrs.equation!==undefined&&block.attrs.equation!==previous?.equation;
  const config=graphConfig(block.attrs,changedEquation?undefined:previous);
  const reset=changedEquation||block.attrs.action==='reset'||(block.attrs.targets!==undefined&&JSON.stringify(config.targets)!==JSON.stringify(previous?.targets));
  const id=shape?.id??createShapeId();
  // Only the current graph follows the discussion and accepts student answers.
  for(const other of graphs)if(other.id!==id)editor.updateShape({id:other.id,type:other.type,meta:{...other.meta,unpinned:true}});
  if(shape)editor.updateShape<FunctionGraphShape>({id,type:'function-graph',props:{config:JSON.stringify(config),...(reset?{points:'[]'}:{})}});
  else editor.createShape<FunctionGraphShape>({id,type:'function-graph',...locate(560,660),meta:{author:'tutor',kind:'model'},props:{activityId,config:JSON.stringify(config)}});
  focus(id);
}

function FunctionGraphView({shape}:{shape:FunctionGraphShape}){
 const editor=useEditor(),activity=useContext(GraphActivityContext);
 const config=useMemo(()=>JSON.parse(shape.props.config),[shape.props.config]);
 const state=useMemo(()=>({points:JSON.parse(shape.props.points)}),[shape.props.points]);
 return <GraphRenderer config={config} state={state} instanceId={shape.props.activityId} active={shape.meta.unpinned!==true} enabled={activity.enabled}
  onState={next=>editor.updateShape<FunctionGraphShape>({id:shape.id,type:shape.type,props:{points:JSON.stringify(next.points)}})}
  onEvent={event=>{const attempt=event as GraphAttempt;if(!activity.submit(attempt))return false;if(attempt.correct)appreciate(editor,`graph:${shape.id}:${config.equation}:${attempt.x}`,shape.id);return true;}}/>;
}
