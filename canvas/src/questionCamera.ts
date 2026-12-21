import type {Editor,TLShapeId} from 'tldraw';

// Keep the tutor from moving the viewport during a temporary jump.
export const reviewingQuestion=new WeakMap<Editor,()=>void>();

export function endReview(editor:Editor){
 reviewingQuestion.get(editor)?.();
 reviewingQuestion.delete(editor);
}

export function focusStem(editor:Editor,id:TLShapeId){
 const bounds=editor.getShapePageBounds(id);
 if(!bounds)return;
 const screen=editor.getViewportScreenBounds();
 const toolbar=editor.getContainer().closest('.app')?.querySelector('.toolbar')?.getBoundingClientRect();
 const left=Math.max(screen.w<650?68:120,toolbar?toolbar.right-screen.x+16:0);
 const z=Math.min(1,Math.max(.1,(screen.w-left-40)/bounds.w));
 editor.setCamera({x:left/z-bounds.x,y:110/z-bounds.y,z},{animation:{duration:350}});
}
