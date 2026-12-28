import type {Editor,TLShapeId} from 'tldraw';

// Keep the tutor from moving the viewport during a temporary jump.
export const reviewingGraph=new WeakMap<Editor,TLShapeId>();
export const reviewingQuestion=new WeakMap<Editor,()=>void>();

export function endReview(editor:Editor){
 reviewingQuestion.get(editor)?.();
 reviewingQuestion.delete(editor);
}

// A handwriting row is often much narrower than the question above it.
// Keep both in the same horizontal view, following long solutions vertically.
export function focusPhoneWork(editor:Editor,work:{x:number;y:number;w:number;h:number}){
 const card=editor.getCurrentPageShapes().find(s=>s.type==='practice-question'&&s.meta.unpinned!==true);
 const bounds=card&&editor.getShapePageBounds(card.id);
 if(!card||!bounds)return false;
 // A late highlight can still point at the previous question's work.
 if(work.y+work.h<=bounds.y){
  focusStem(editor,card.id);
  return true;
 }
 const screen=editor.getViewportScreenBounds();
 const left=Math.min(bounds.x,work.x);
 const right=Math.max(bounds.maxX,work.x+work.w);
 const z=Math.min(1,(screen.w-32)/(right-left));
 const top=phoneInset(editor);
 const bottom=screen.h-56;
 const start=Math.min(bounds.y,work.y);
 // Keep the stem in place until the pen needs space below the last line.
 const offset=Math.max(top/z-work.y,Math.min(top/z-start,bottom/z-work.y-work.h));
 editor.setCamera({x:16/z-left,y:offset,z});
 return true;
}

function phoneInset(editor:Editor){
 return editor.getCurrentPage().meta.practiceSummary?78:22;
}

export function focusStem(editor:Editor,id:TLShapeId){
 const bounds=editor.getShapePageBounds(id);
 if(!bounds)return;
 const screen=editor.getViewportScreenBounds();
 if(screen.w<=600){
  const z=Math.min(1,(screen.w-32)/bounds.w);
  editor.setCamera({x:16/z-bounds.x,y:phoneInset(editor)/z-bounds.y,z});
  return;
 }
 const toolbar=editor.getContainer().closest('.app')?.querySelector('.toolbar')?.getBoundingClientRect();
 const left=Math.max(screen.w<650?68:120,toolbar?toolbar.right-screen.x+16:0);
 const z=Math.min(1,Math.max(.1,(screen.w-left-40)/bounds.w));
 editor.setCamera({x:left/z-bounds.x,y:110/z-bounds.y,z},{animation:{duration:350}});
}
