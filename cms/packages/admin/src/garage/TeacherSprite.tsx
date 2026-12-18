import {useRef, useState} from 'react';
import type {Doc} from './Garage';

export function TeacherSprite({profile, change, editing=false, busy}:{
  profile:Doc; change:(profile:Doc)=>void; editing?:boolean; busy:boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [error,setError] = useState('');
  const [reading,setReading] = useState(false);
  const src = profile.spriteData || profile.avatar?.replace(/^\/images\/coach\//,'/garage/sprites/').replace(/^\/garage\//,'/api/garage/');
  async function choose(file?:File) {
    if (!file) return;
    setError('');
    setReading(true);
    try {
      if (file.type!=='image/png' || file.size>2800000) throw new Error('Choose a PNG up to 2.8 MB.');
      const spriteData=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(String(reader.result));
        reader.onerror=()=>reject(new Error('Could not read this image.'));
        reader.readAsDataURL(file);
      });
      const image=new Image();
      image.src=spriteData;
      await image.decode().catch(()=>{throw new Error('This PNG could not be opened.');});
      if (image.width!==image.height || image.width%2 || image.width>4096) throw new Error('Use a square sheet with even dimensions up to 4096 × 4096.');
      change({...profile,spriteData});
    } catch (err) {setError((err as Error).message);}
    finally {setReading(false);}
  }
  const upload=<button type="button" disabled={busy||reading} onClick={()=>{dialog.current?.close();picker.current?.click();}}>
    {reading?'Reading…':src?'Replace sprite':'Upload sprite'}
  </button>;
  return <div className={'gp-sprite'+(editing?' editing':'')}>
    <input ref={picker} hidden type="file" accept="image/png" aria-label={'Sprite file for '+profile.title}
      onChange={e=>{void choose(e.target.files?.[0]);e.target.value='';}}/>
    {src ? <button type="button" className="gp-thumbnail" aria-label={'Enlarge sprite for '+profile.title} onClick={()=>dialog.current?.showModal()}>
      <img src={src} alt={profile.title+' sprite sheet'}/>
    </button> : <span className="gp-no-sprite">No sprite</span>}
    <div>{upload}
      {editing && src && <button type="button" disabled={busy||reading} onClick={()=>change({...profile,avatar:null,spriteData:undefined})}>Remove</button>}
      {editing && <p>Square PNG, up to 2.8 MB. Arrange neutral and open mouth above rounded mouth and blink.</p>}
      {error && <p role="alert">{error}</p>}
    </div>
    <dialog className="gp-sprite-dialog" ref={dialog} aria-label={'Sprite for '+profile.title}>
      <header><strong>{profile.title}</strong><button type="button" onClick={()=>dialog.current?.close()}>Close</button></header>
      {src && <img src={src} alt={profile.title+' enlarged sprite sheet'}/>}
      {upload}
    </dialog>
  </div>;
}
