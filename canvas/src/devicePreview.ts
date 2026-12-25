// Orientation lock requires fullscreen and a user gesture on supporting phones.
export function prepareDevice(){
  const panel=document.createElement('aside');
  panel.style.cssText='position:fixed;inset:0;z-index:99999;background:#fbfaf6;color:#234334;display:grid;place-content:center;text-align:center;padding:24px;font:16px/1.5 system-ui';
  panel.innerHTML='<strong style="font-size:24px">Lesson preview</strong><p>Turn your device sideways for a wider canvas.</p><button style="background:#274d3a;color:white;border:0;border-radius:10px;padding:14px;font:inherit">Start lesson</button>';
  document.body.append(panel);
  return new Promise<void>(resolve=>{
    panel.querySelector('button')!.onclick=async()=>{
      try{
        await document.documentElement.requestFullscreen?.();
        const orientation=screen.orientation as ScreenOrientation & {lock?:(mode:string)=>Promise<void>};
        await orientation?.lock?.('landscape');
      }catch{/* On iOS and browsers without a lock, manual rotation still works. */}
      panel.remove();
      resolve();
    };
  });
}
