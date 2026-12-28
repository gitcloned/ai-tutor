import {useLayoutEffect,useState} from 'react';
import {ArrowLeft,ChartLine} from 'lucide-react';
import {track,useEditor,type TLShapeId} from 'tldraw';
import {reviewingGraph} from './questionCamera';

export const GraphNavigator=track(function GraphNavigator(){
 const editor=useEditor();
 if(editor.getViewportScreenBounds().w>600)return null;
 const graph=editor.getCurrentPageShapes().find(s=>s.type==='function-graph'&&s.meta.unpinned!==true);
 return graph?<GraphJump key={graph.id} id={graph.id}/>:null;
});

const GraphJump=track(function GraphJump({id}:{id:TLShapeId}){
 const editor=useEditor();
 const page=editor.getCurrentPageId();
 const {w,h}=editor.getViewportScreenBounds();
 const bounds=editor.getShapePageBounds(id);
 const [origin,setOrigin]=useState<{x:number;y:number;z:number}|null>(null);
 // Keep the live shape (and its touch handlers) in the notebook. Only the camera moves.
 useLayoutEffect(()=>{
  if(!origin)return;
  reviewingGraph.set(editor,id);
  return ()=>{
   if(reviewingGraph.get(editor)!==id)return;
   reviewingGraph.delete(editor);
   if(!editor.isDisposed&&editor.getCurrentPageId()===page&&editor.getViewportScreenBounds().w<=600)
    editor.setCamera(origin);
  };
 },[editor,page,id,origin]);
 const x=bounds?.x,y=bounds?.y,width=bounds?.w,height=bounds?.h;
 useLayoutEffect(()=>{
  if(!origin)return;
  if(x===undefined||y===undefined||!width||!height)return;
  const available=Math.max(1,h-60); // Reserve the bottom row for Working.
  const z=Math.min(1,(w-20)/width,Math.max(1,available-16)/height);
  editor.setCamera({x:(w/z-width)/2-x,y:(available/z-height)/2-y,z});
 },[editor,origin,id,x,y,width,height,w,h]);
 return <button className="graph-jump" aria-pressed={!!origin} onClick={()=>{
  const {x,y,z}=editor.getCamera();
  setOrigin(origin?null:{x,y,z});
 }}>
  {origin?<><ArrowLeft size={16}/>Working</>:<><ChartLine size={17}/>Graph</>}
 </button>;
});
