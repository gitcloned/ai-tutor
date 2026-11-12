import { BaseBoxShapeUtil, HTMLContainer, T, type TLShape, useEditor, useValue } from 'tldraw';
import CubeRenderer,{CubeScene} from '../../../diagrams/library/unit-cubes/Renderer';
export {CubeScene} from '../../../diagrams/library/unit-cubes/Renderer';

type Props={w:number;h:number;modelId:string;title:string;manifest:string;from:string;dimensions:string;count:number;progress:number;yaw:number;pitch:number;busy:boolean;routine:string};
declare module 'tldraw' {interface TLGlobalShapePropsMap {model3d:Props}}
export type ModelShape=TLShape<'model3d'>;
export class ModelShapeUtil extends BaseBoxShapeUtil<ModelShape> {
  static override type='model3d' as const;
  static override props={w:T.number,h:T.number,modelId:T.string,title:T.string,manifest:T.string,from:T.string,dimensions:T.string,count:T.number,progress:T.number,yaw:T.number,pitch:T.number,busy:T.boolean,routine:T.string};
  getDefaultProps():Props {return {w:560,h:420,modelId:'',title:'Unit cubes',manifest:'',from:'[4,3,2]',dimensions:'[4,3,2]',count:0,progress:1,yaw:-.62,pitch:.48,busy:false,routine:''};}
  component(shape:ModelShape) {return <HTMLContainer style={{width:shape.props.w,height:shape.props.h}}><ModelView shape={shape}/></HTMLContainer>;}
  getIndicatorPath(shape:ModelShape) {const p=new Path2D();p.rect(0,0,shape.props.w,shape.props.h);return p;}
  override toSvg(shape:ModelShape) {return <g><rect width={shape.props.w} height={shape.props.h} fill="#fffef9" rx="16"/><CubeScene props={shape.props}/></g>;}
}

function ModelView({shape}:{shape:ModelShape}) {
 const editor=useEditor();
 const enabled=useValue('cube interaction tool',()=>editor.getCurrentToolId()==='select',[editor]);
 return <CubeRenderer config={{}} state={shape.props} enabled={enabled} onEvent={()=>true}
 onState={next=>editor.updateShape<ModelShape>({id:shape.id,type:shape.type,props:next})}/>;
}
