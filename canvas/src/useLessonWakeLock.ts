import {useEffect} from 'react';

// A learner may be writing on paper for several minutes without touching the phone.
export function useLessonWakeLock(active:boolean){
  useEffect(()=>{
    if(!active||!navigator.wakeLock)return;
    let lock:WakeLockSentinel|undefined;
    let pending=false;
    let disposed=false;

    async function acquire(){
      if(disposed||document.visibilityState!=='visible'||pending||(lock&&!lock.released))return;
      pending=true;
      try{
        const next=await navigator.wakeLock.request('screen');
        if(disposed||document.visibilityState!=='visible'){
          await next.release();
          return;
        }
        lock=next;
        // If the OS revokes the lock, retry on interaction without a polling loop.
        next.addEventListener('release',()=>{
          if(!disposed&&lock===next)document.addEventListener('pointerdown',acquire,{once:true});
        },{once:true});
      }catch{
        // Power saving or browser policy can deny the request. Teaching can continue.
      }finally{
        pending=false;
      }
    }
    function release(){
      const current=lock;
      lock=undefined;
      if(current&&!current.released)void current.release().catch(()=>{});
    }
    function sync(){
      if(document.visibilityState==='visible')void acquire();
      else release();
    }
    sync();
    document.addEventListener('visibilitychange',sync);
    return ()=>{
      disposed=true;
      document.removeEventListener('visibilitychange',sync);
      document.removeEventListener('pointerdown',acquire);
      release();
    };
  },[active]);
}
