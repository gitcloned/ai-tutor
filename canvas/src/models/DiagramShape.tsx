import {linearEvent} from '../../../diagrams/linear/config.mjs';
import {BaseBoxShapeUtil,HTMLContainer,T,createShapeId,useEditor,type Editor,type TLShape,type TLShapeId} from 'tldraw';
import {useContext} from 'react';
import {diagrams} from '../../../diagrams/registry';
import type {Values} from '../../../diagrams/types';
import {GraphActivityContext} from './FunctionGraphShape';
import type {Block} from '../protocol';
import type {OpticsAttempt} from '../studentWork';

type Props={w:number;h:number;diagramId:string;activityId:string;values:string;state:string};
declare module 'tldraw'{interface TLGlobalShapePropsMap{'diagram':Props}}
export type DiagramShape=TLShape<'diagram'>;
export class DiagramShapeUtil extends BaseBoxShapeUtil<DiagramShape>{
 static override type='diagram' as const;
 static override props={w:T.number,h:T.number,diagramId:T.string,activityId:T.string,values:T.string,state:T.string};
 getDefaultProps():Props{return {w:700,h:650,diagramId:'plane-reflection',activityId:'optics',values:'{}',state:'{}'};}
 component(shape:DiagramShape){return <HTMLContainer style={{width:shape.props.w,height:shape.props.h}}><View shape={shape}/></HTMLContainer>;}
 override canResize(){return false;}
 getIndicatorPath(shape:DiagramShape){const p=new Path2D();p.rect(0,0,shape.props.w,shape.props.h);return p;}
}
function View({shape}:{shape:DiagramShape}){
 const editor=useEditor(),activity=useContext(GraphActivityContext),definition=diagrams.find(d=>d.id===shape.props.diagramId);
 if(!definition)return <p>Unknown diagram: {shape.props.diagramId}</p>;
 const config=definition.validate(JSON.parse(shape.props.values)),state=JSON.parse(shape.props.state);
 return <definition.Renderer config={config} state={state} instanceId={shape.props.activityId} enabled={activity.enabled} active={shape.meta.unpinned!==true}
 onState={next=>editor.updateShape<DiagramShape>({id:shape.id,type:shape.type,props:{state:JSON.stringify(next)}})}
 onEvent={event=>definition.id.startsWith('linear-')?activity.submit(linearEvent(event)):event.type==='optics-attempt'?activity.submit(event as OpticsAttempt):true}/>;
}
export async function renderDiagram(editor:Editor,block:Block,signal:AbortSignal,locate:(w:number,h:number)=>{x:number;y:number},focus:(id:TLShapeId)=>void){
 const definition=diagrams.find(d=>d.id===block.content);
 if(!definition)throw new Error('Unknown diagram: '+block.content);
 const current=editor.getCurrentPageShapes().filter((s):s is DiagramShape=>s.type==='diagram'&&s.meta.unpinned!==true);
 const shape=current.find(s=>s.props.diagramId===block.content&&(block.attrs.id===undefined||s.props.activityId===block.attrs.id));
 if(block.attrs.action==='remove'){if(shape)editor.updateShape({id:shape.id,type:shape.type,meta:{...shape.meta,unpinned:true}});return;}
 const {action,id:activityId,...attrs}=block.attrs;
 if(action&&!definition.actions.some(a=>a.id===action))throw new Error('Unknown diagram action: '+action);
 const values={...definition.defaults,...(shape?JSON.parse(shape.props.values):{}),...attrs};
 const config=definition.validate(values);
 const changed=!shape||Object.keys(attrs).some(key=>values[key]!==JSON.parse(shape.props.values)[key]);
 let state:Values=changed?definition.initial(config):JSON.parse(shape!.props.state);
 const id=shape?.id??createShapeId();
 for(const other of current)if(other.id!==id)editor.updateShape({id:other.id,type:other.type,meta:{...other.meta,unpinned:true}});
 if(shape)editor.updateShape<DiagramShape>({id,type:'diagram',props:{values:JSON.stringify(values),state:JSON.stringify(state)}});
 else editor.createShape<DiagramShape>({id,type:'diagram',...locate(definition.size.width,definition.size.height),meta:{author:'tutor',kind:'model'},props:{w:definition.size.width,h:definition.size.height,diagramId:definition.id,activityId:activityId??definition.id,values:JSON.stringify(values),state:JSON.stringify(state)}});
 focus(id);
 if(action){
  const result=await definition.act(action,config,state,{signal,setState:next=>{if(!signal.aborted)editor.updateShape<DiagramShape>({id,type:'diagram',props:{state:JSON.stringify(next)}});},emit:()=>{}});
  if(!signal.aborted)editor.updateShape<DiagramShape>({id,type:'diagram',props:{state:JSON.stringify(result.state)}});
 }
}
