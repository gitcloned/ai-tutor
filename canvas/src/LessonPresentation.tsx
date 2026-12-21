import {useLayoutEffect,useRef} from 'react';
import lottie from 'lottie-web/build/player/lottie_light';
import loading from './lessonLoading.json';
import './lessonPresentation.css';

export function ConnectingTutor({connected}:{connected:boolean}){
 const ref=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  const animation=lottie.loadAnimation({container:ref.current!,renderer:'svg',loop:true,
   autoplay:!matchMedia('(prefers-reduced-motion: reduce)').matches,animationData:structuredClone(loading)});
  return ()=>animation.destroy();
 },[]);
 return <div className="connecting-tutor" role="status"><div ref={ref} aria-hidden="true"/>{connected?'Preparing your lesson…':'Connecting to your tutor…'}</div>;
}
