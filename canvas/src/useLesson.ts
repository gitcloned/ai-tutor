import {LessonCue} from './lessonCue';
import {appreciate} from './appreciation';
import {hasActiveChoiceCard,startPracticeTimer,type PracticePresentation,type PracticeShape} from './PracticeQuestion';
import {normalizeTutorUrl,rememberTutor} from './tutorUrl';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Editor } from 'tldraw';
import { BlockAdapter, safeMedia, type WireEvent, type Block } from './protocol';
import type {LessonVideo} from './VideoLesson';
import { CanvasRenderer } from './renderer';
import { AudioPlayer, Playback, delay } from './playback';
import { spokenPrefix } from './captions';
import type {StudentInput} from './studentWork';
export type Phase='offline'|'connecting'|'ready'|'thinking'|'speaking'|'writing'|'waiting'|'paused';
export type Entry={kind:string;text:string};
declare global {interface Window {canvasPlaybackDiagnostics?:()=>unknown;}}
export function useLesson(editor:Editor|null) {
  const [connectionError,setConnectionError]=useState(''),[successfulUrl,setSuccessfulUrl]=useState('');
  const connectTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const clearConnectTimer=()=>{if(connectTimer.current)clearTimeout(connectTimer.current);connectTimer.current=null;};
  const [teacher,setTeacher]=useState<{title:string;avatar:string}|null>();
  const [phase,setPhase]=useState<Phase>('offline'); const [connected,setConnected]=useState(false);
  const [openCamera,setOpenCamera]=useState(false);
  const [caption,setCaption]=useState(''); const [question,setQuestion]=useState(''); const [title,setTitle]=useState('A little room to think');
  const [warnings,setWarnings]=useState<string[]>([]);
  const [issue,setIssue]=useState<{text:string;action:'connect'|'reply'|'retry'|'sound'|'tutor-retry'}|null>(null); const [entries,setEntries]=useState<Entry[]>([]);
  const turnActive=useRef(false),busyRef=useRef(false);
  const [tutorBusy,setTutorBusy]=useState(false);
  const [endedTurns,setEndedTurns]=useState(0);
  const [savedTurn,setSavedTurn]=useState(0);
  const cue=useRef(new LessonCue());
  const continuing=useRef(false);
  const [opening,setOpening]=useState(false);
  const openingTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  function finishConnecting(){
    if(openingTimer.current)clearTimeout(openingTimer.current);
    openingTimer.current=null;
    setOpening(false);
  }
  function revealCard(event:PracticePresentation|null|undefined){
    if(event?.question||event?.practice?.question)finishConnecting();
    if(event)renderer.current?.practiceStep(event);
  }
  function speechStarted(){
    record('speech:started');
    finishConnecting();
    showOpeningPractice();
    revealCard(cue.current.startSpeech());
  }
  const pendingPractice=useRef<PracticePresentation|null>(null);
  const openingPractice=useRef<PracticePresentation|null>(null);
  const openingPracticeTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  function clearOpeningPractice(){
    if(openingPracticeTimer.current)clearTimeout(openingPracticeTimer.current);
    openingPracticeTimer.current=null;openingPractice.current=null;
  }
  function showOpeningPractice(){
    const event=openingPractice.current;clearOpeningPractice();
    revealCard(event);
  }
  const [previewStopReason,setPreviewStopReason]=useState('');
  const [completed,setCompleted]=useState(false);
  const setBusy=(value:boolean)=>{busyRef.current=value;setTutorBusy(value);};
  const [follow,setFollow]=useState(true); const [simulated,setSimulated]=useState(false);
  const rewatching=useRef(false);
  const [video,setVideo]=useState<LessonVideo|null>(null),[submission,setSubmission]=useState<'idle'|'sent'|'waiting'>('idle');
  const preserveVideoOnAbort=useRef(false);
  const pendingReply=useRef(false),sentTimer=useRef<ReturnType<typeof setTimeout>|null>(null),finishVideo=useRef<(()=>void)|null>(null);
  const clearSubmission=()=>{turnActive.current=false;setBusy(false);pendingReply.current=false;if(sentTimer.current)clearTimeout(sentTimer.current);setSubmission('idle');};
  const receivedReply=()=>{pendingReply.current=false;setSubmission(current=>current==='sent'?'sent':'idle');};
  const socket=useRef<WebSocket|null>(null), player=useRef<Playback|null>(null), renderer=useRef<CanvasRenderer|null>(null);
  const audio=useRef(new AudioPlayer()), adapter=useRef(new BlockAdapter()), waiting=useRef(false), paused=useRef(false), phaseBeforePause=useRef<Phase>('ready');
  const notify=useCallback((text:string,action?:'connect'|'reply'|'retry'|'sound'|'tutor-retry')=>{
    if(!text)return;
    if(action)setIssue({text,action});
    else setWarnings(previous=>[...previous.filter(item=>item!==text),text].slice(-30));
  },[]);
  useEffect(()=>{
    const offline=()=>{if(socket.current)notify('Your internet connection was lost. Check your Wi-Fi, then reconnect to your tutor. Your notebook is saved.', 'connect');};
    window.addEventListener('offline',offline);
    return()=>window.removeEventListener('offline',offline);
  },[notify]);
  const narration=useRef<Block[]>([]),lastNarration=useRef<Block[]>([]),narrationBytes=useRef(0);
  const [canRepeat,setCanRepeat]=useState(false);
  const connectionVersion=useRef(0),recordingPause=useRef(false);
  const connectionPage=useRef<ReturnType<Editor['getCurrentPageId']>|null>(null);
  // Metadata only: never retain student input, audio bytes, or lesson text here.
  const trace=useRef<{at:string;event:string}[]>([]);
  const record=(event:string)=>{trace.current.push({at:new Date().toISOString(),event});if(trace.current.length>200)trace.current.shift();};
  const log=(kind:string,text:string)=>setEntries(old=>[...old.slice(-199),{kind,text}]);
  useEffect(()=>{
    let timer:ReturnType<typeof setTimeout>;
    const resize=()=>{clearTimeout(timer);timer=setTimeout(()=>renderer.current?.refocus(),200);};
    window.addEventListener('resize',resize);
    window.visualViewport?.addEventListener('resize',resize);
    window.visualViewport?.addEventListener('scroll',resize);
    return()=>{clearTimeout(timer);window.removeEventListener('resize',resize);window.visualViewport?.removeEventListener('resize',resize);window.visualViewport?.removeEventListener('scroll',resize);};
  },[]);
  useEffect(()=>{
    if(!editor) return;
    renderer.current=new CanvasRenderer(editor,()=>paused.current);
    audio.current.onBlocked=()=>{finishConnecting();notify('Tap Enable sound to hear your tutor and continue.','sound');};
    const nameLesson=(name:string,sessionId='',conceptId='',notebookId=sessionId)=>{
      // Titles are presentation, not session identity. In particular a legacy
      // title arriving first after reconnect must never create an empty page.
      if(!sessionId){setTitle(name);log('lesson',name);record('page:title-only');return;}
      if(!connectionPage.current){
        const candidates=editor.getPages().filter(page=>Array.isArray(page.meta.sessionIds)&&page.meta.sessionIds.includes(sessionId)||page.meta.notebookId===notebookId);
        const populated=(id:string)=>editor.store.allRecords().some(r=>r.typeName==='shape'&&r.parentId===id);
        // Older builds may have associated a blank duplicate with the same ID.
        // Prefer the page containing work, then the currently selected page.
        candidates.sort((a,b)=>Number(populated(b.id))-Number(populated(a.id))||Number(b.id===editor.getCurrentPageId())-Number(a.id===editor.getCurrentPageId()));
        const saved=candidates[0];
        if(saved)renderer.current!.resumeLesson(saved.id);
        else {
          const removed=renderer.current!.newLesson(name);
          if(removed)notify(`Notebook was full. Removed ${removed} oldest pages to make room for this lesson.`);
        }
        connectionPage.current=editor.getCurrentPageId();
        record(`page:${saved?'resume':'new'}:${sessionId}:${connectionPage.current}`);
      }
      const page=editor.getPage(connectionPage.current);
      if(page){
        const ids=Array.isArray(page.meta.sessionIds)?page.meta.sessionIds.filter((id):id is string=>typeof id==='string'):[];
        editor.updatePage({id:page.id,name,meta:{...page.meta,sessionIds:[...new Set([...ids,sessionId])],conceptId,notebookId}});
      }
      setTitle(name);setQuestion('');waiting.current=false;setFollow(true);log('lesson',name);
    };
    const playback=new Playback(async(block:Block,signal)=>{
      if(signal.aborted) return;
      record(`present:${block.kind}`);
      if(block.kind==='session') {
        setTeacher(block.attrs.teacherName ? {title:block.attrs.teacherName,avatar:block.attrs.avatar} : null);
        nameLesson(block.content,block.attrs.sessionId,block.attrs.conceptId,block.attrs.notebookId);return;
      }
      if(block.kind==='question'){
        if(block.attrs.stem)finishConnecting();
        if(block.content.trim()==='end')cue.current.close();
        else revealCard(cue.current.finish());
        waiting.current=false;setQuestion('');await renderer.current!.render(block,signal);return;
      }
      if(block.kind==='write' && block.content.startsWith('📖')) {
        nameLesson(block.content.replace(/^📖\s*/,''));return;
      }
      if(block.kind==='speech') {
        if(!block.attrs.localReplay)speechStarted();
        waiting.current=false;setQuestion('');setSimulated(true);setPhase('speaking');if(!block.attrs.localReplay)log('tutor',block.content);
        const duration=Math.min(4500,Math.max(1000,block.content.length*28));
        for(let elapsed=0;elapsed<duration;elapsed+=40) {
          if(signal.aborted)return;
          setCaption(spokenPrefix(block.content,elapsed,duration));
          await delay(Math.min(40,duration-elapsed),signal,()=>paused.current);
        }
        if(!signal.aborted)setCaption(block.content);return;
      }
      if(block.kind==='audio') {
        waiting.current=false;setQuestion('');setSimulated(false);setPhase('speaking');
        const sentence=block.attrs.sentence;
        if(sentence){setCaption('');if(!block.attrs.localReplay)log('tutor',sentence);}
        let visible='',started=false;
        const progress=(elapsed:number,duration:number)=>{
          if(elapsed>0&&!started&&!block.attrs.localReplay){started=true;speechStarted();}
          if(!sentence)return;
          const prefix=spokenPrefix(sentence,elapsed,duration);
          if(prefix.length>=visible.length){visible=prefix;setCaption(prefix);}
        };
        if(block.audioStream)await audio.current.playStream(block.audioStream,signal,(sentence?.length??0)/14,progress);
        else await audio.current.play(block.content,signal,progress);
        return;
      }
      if(block.kind==='error') {finishConnecting();turnActive.current=false;pendingReply.current=false;setSubmission('idle');notify(block.content);return;}
      if(block.kind==='play'){
        // Playback has already drained this turn's narration and visuals.
        await delay(2000,signal,()=>paused.current);
        if(signal.aborted)return;
        await renderer.current!.render(block,signal);
        const media=safeMedia(block.content);
        if(media&&media.kind!=='link'&&!signal.aborted){
          finishConnecting();setVideo(media);setPhase('waiting');log('play',media.url);
          await new Promise<void>(resolve=>{
            const done=()=>{signal.removeEventListener('abort',done);finishVideo.current=null;if(!preserveVideoOnAbort.current)setVideo(null);resolve();};
            finishVideo.current=done;signal.addEventListener('abort',done,{once:true});
            if(signal.aborted)done();
          });
        }
        return;
      }
      if(block.kind==='action') {
        if(block.action && typeof block.action==='object' && 'type' in block.action) {
          if(block.action.type==='step-changed'){
            const event=block.action as unknown as PracticePresentation;
            const current=editor.getCurrentPageShapes().find((s):s is PracticeShape=>s.type==='practice-question'&&s.meta.unpinned!==true);
            if(event.earnedFor)appreciate(editor,'assess:'+event.earnedFor);
            if(event.question){
              clearOpeningPractice();
              pendingPractice.current=null;
              const key=`${event.sessionId}:${event.step?.id}:${event.question.id}`;
              if(current?.props.key===key)revealCard(event);
              else cue.current.stage(event,!!current);
              return;
            }
            if(current && !event.practice && JSON.parse(current.props.data).index===undefined){
              cue.current.stage(event,true);
              return;
            }
            const key=event.practice?.question?`${event.sessionId}:${event.step?.id}:${event.practice.question.id}`:null;
            const existing=editor.getCurrentPageShapes().some(s=>s.type==='practice-question'&&(s as PracticeShape).props.key===key);
            if(event.practice?.index===1&&key&&!existing){
              openingPractice.current=event;
              if(!openingPracticeTimer.current)openingPracticeTimer.current=setTimeout(showOpeningPractice,3000);
            }
            else if(pendingPractice.current||(current&&current.props.key!==key))pendingPractice.current=event;
            else revealCard(event);
          }
          else if(block.action.type==='send-ok') {
            if(socket.current?.readyState===WebSocket.OPEN){continuing.current=true;pendingReply.current=true;setBusy(true);socket.current.send(JSON.stringify({type:'message',text:'Ok'}));}
          } else if(block.action.type==='open-camera') {
            setOpenCamera(true);
          }
        } return;
      }
      finishConnecting();showOpeningPractice();
      setPhase('writing');setCaption(block.kind==='svg'?'Let’s look at this together.':'Follow along, or try it yourself.');
      await renderer.current!.render(block,signal);
      if(signal.aborted) return;
      if(block.kind==='ask') {waiting.current=true;setQuestion(block.content);setCaption(block.content);setPhase('waiting');}
      log(block.kind,block.kind==='svg'?'Diagram added':block.content);
    },error=>{finishConnecting();record(`failed:${(error as Error).name}`);console.error('Canvas playback failed',error);notify((error as Error).message);},()=>{
      record('idle');
      const active=pendingReply.current||turnActive.current;
      setBusy(active);
      if(socket.current?.readyState===WebSocket.OPEN && !paused.current) setPhase(active?'thinking':waiting.current?'waiting':'ready');
    },undefined,()=>renderer.current?.hasActiveQuestion??false,()=>{
      // send-ok automatically opens another turn. Its narration introduces
      // the new lesson, so a silent redirect is not the no-audio fallback.
      if(!continuing.current){finishConnecting();revealCard(cue.current.finish());}
      continuing.current=false;
      showOpeningPractice();
      if(pendingPractice.current){renderer.current?.practiceStep(pendingPractice.current);pendingPractice.current=null;}
      startPracticeTimer(editor);
      // Choose the appropriate input tool after presentation, including when a
      // resumed tutor only speaks and does not re-create the saved question.
      const shapes=editor.getCurrentPageShapes();
      const active=shapes.find(s=>s.type==='frame'&&s.meta.questionActive===true);
      const mcq=active&&shapes.some(s=>s.type==='mcq'&&s.parentId===active.id);
      editor.setCurrentTool(mcq||hasActiveChoiceCard(editor)?'select':'draw');
      setSavedTurn(count=>count+1);
    });
    player.current=playback;
    const diagnostics=()=>({playback:playback.snapshot(),audio:audio.current.state,audioStreaming:audio.current.snapshot(),turnActive:turnActive.current,tutorBusy:busyRef.current,following:renderer.current?.follow,events:[...trace.current]});
    window.canvasPlaybackDiagnostics=diagnostics;
    return ()=>{if(openingTimer.current)clearTimeout(openingTimer.current);cue.current.finish();clearOpeningPractice();clearConnectTimer();if(window.canvasPlaybackDiagnostics===diagnostics)delete window.canvasPlaybackDiagnostics;if(sentTimer.current)clearTimeout(sentTimer.current);renderer.current?.dispose();socket.current?.close();socket.current=null;playback.cancel();audio.current.close();};
  },[editor,notify]);
  function connect(url:string) {
    finishConnecting();continuing.current=false;cue.current.finish();clearOpeningPractice();setConnectionError('');setCompleted(false);setPreviewStopReason('');pendingPractice.current=null;
    try{url=normalizeTutorUrl(url);}catch(error){setConnectionError((error as Error).message);return false;}
    if(!player.current) return false;
    clearConnectTimer();setConnected(false);setTeacher(undefined);
    connectionVersion.current++;connectionPage.current=null;
    setEndedTurns(0);setIssue(null);narration.current=[];lastNarration.current=[];narrationBytes.current=0;setCanRepeat(false);
    clearSubmission();rewatching.current=false;setVideo(null);
    socket.current?.close();player.current.cancel();adapter.current.reset();paused.current=false;audio.current.pause(false);
    void audio.current.unlock().catch(()=>notify('Your browser paused lesson audio. Enable sound to hear your tutor.','sound'));
    let ws:WebSocket;
    try{ws=new WebSocket(url);}catch{socket.current=null;setPhase('offline');setConnectionError('This address could not be opened. Check it and try again.');return false;}
    socket.current=ws;setOpening(true);setPhase('connecting');setQuestion('');waiting.current=false;
    let opened=false;const connectedAt=Date.now();let lastReceivedAt=connectedAt;
    const failed=(message:string)=>{if(socket.current!==ws)return;finishConnecting();clearConnectTimer();socket.current=null;ws.close();setConnected(false);setPhase('offline');setConnectionError(message);};
    connectTimer.current=setTimeout(()=>failed('Your tutor did not respond. Check that the server and tunnel are running, or choose another address.'),10000);
    ws.onopen=()=>{
      if(socket.current!==ws)return;
      // An open socket can precede the first playable response by several seconds.
      record('socket:open');
      openingTimer.current=setTimeout(()=>{
        finishConnecting();
        notify('Your tutor is taking longer than expected. You can wait or reconnect.','connect');
      },30000);
      opened=true;clearConnectTimer();rememberTutor(url);setSuccessfulUrl(url);
      setEntries([]);setFollow(true);
      setConnected(true);setPhase('ready');setCaption('Your tutor is getting ready.');
    };
    ws.onmessage=e=>{
      if(socket.current!==ws)return;
      try {
        lastReceivedAt=Date.now();
        const event=JSON.parse(e.data) as WireEvent;if(!event || typeof event.type!=='string') throw new Error();
        if(event.type==='error'){continuing.current=false;finishConnecting();revealCard(cue.current.finish());showOpeningPractice();player.current?.cancel();adapter.current.reset();clearSubmission();setPhase('ready');notify(event.message||'Your tutor could not respond. Please try again.','tutor-retry');return;}
        if(event.type==='event'&&event.event?.type==='session-completed'){finishConnecting();setPreviewStopReason(typeof event.event.previewStopReason==='string'?event.event.previewStopReason:'');setCompleted(true);clearSubmission();setSavedTurn(count=>count+1);return;}
        record(`received:${event.type}${event.event?.type?`:${event.event.type}`:''}`);
        if(event.type==='event'&&event.event?.type==='tutor-started'){turnActive.current=true;receivedReply();setBusy(true);setPhase('thinking');}
        if(event.type==='event'&&event.event?.type==='tutor-ended'){turnActive.current=false;setEndedTurns(count=>count+1);}
        if(['text_chunk','audio_chunk','question','model','model3d','ask','annotate','svg','play'].includes(event.type))setBusy(true);
        if(['text_chunk','audio_chunk','model','model3d','ask','annotate','svg','play','error'].includes(event.type)||(event.type==='event'&&(event as WireEvent&{event?:{type:string}}).event?.type==='tutor-ended'))receivedReply();
        const blocks=adapter.current.accept(event);
        if(event.type==='event'&&event.event?.type==='tutor-started'){narration.current=[];narrationBytes.current=0;setCanRepeat(false);}
        if(event.type==='audio_chunk'&&event.attrs?.streamId)narrationBytes.current+=(event.content?.length??0);
        if(narrationBytes.current>16_000_000)narration.current=[];
        for(const block of blocks)if(block.kind==='audio'||block.kind==='speech'){
          narrationBytes.current+=block.content.length;
          if(narrationBytes.current<=16_000_000)narration.current.push(block);
          else narration.current=[];
        }
        if(event.type==='event'&&event.event?.type==='tutor-ended'){
          lastNarration.current=narration.current;narration.current=[];narrationBytes.current=0;
          setCanRepeat(lastNarration.current.length>0);
        }
        player.current!.add(blocks);
      }
      catch {notify('One tutor event could not be read. You can reconnect if the lesson stops.');}
    };
    ws.onerror=()=>{if(socket.current!==ws)return;if(!opened)failed('We could not reach this tutor. Check your Wi-Fi and that the tunnel is running, or choose another address.');else notify('We could not reach your tutor. Check your connection and try again.','connect');};
    ws.onclose=event=>{if(socket.current!==ws)return;
      finishConnecting();cue.current.finish();clearOpeningPractice();
      const details={time:new Date().toISOString(),code:event.code,reason:event.reason,wasClean:event.wasClean,connectedMs:Date.now()-connectedAt,lastMessageAgoMs:Date.now()-lastReceivedAt,online:navigator.onLine};
      console.warn('Tutor WebSocket closed',details);record(`socket-close:${JSON.stringify(details)}`);if(!opened){failed('The tutor connection closed before it was ready. Try another address or check that the server is running.');return;}clearConnectTimer();rewatching.current=false;clearSubmission();preserveVideoOnAbort.current=true;player.current?.cancel();preserveVideoOnAbort.current=false;adapter.current.reset();setConnected(false);setPhase('offline');setCaption('Your notebook is saved on this device.');paused.current=false;notify(navigator.onLine?'Your tutor connection was lost. Your notebook is saved. Reconnect when you are ready.':'Your internet connection was lost. Check your Wi-Fi, then reconnect. Your notebook is saved.','connect');};
    return true;
  }
  function disconnect(){finishConnecting();cue.current.finish();clearOpeningPractice();clearConnectTimer();setConnectionError('');rewatching.current=false;setVideo(null);paused.current=false;connectionVersion.current++;clearSubmission();const ws=socket.current;socket.current=null;ws?.close();setIssue(null);player.current?.cancel();adapter.current.reset();setConnected(false);setPhase('offline');}
  function beforeDeletePage(id:ReturnType<Editor['getCurrentPageId']>){
    if(socket.current&&(connectionPage.current===id||(!connectionPage.current&&editor?.getCurrentPageId()===id))){
      disconnect();connectionPage.current=null;
      notify('Tutor disconnected because you deleted the active lesson page. Undo can restore the page.');
    }
  }
  function send(value:string|StudentInput,videoDone=false) {
    if(socket.current?.readyState!==WebSocket.OPEN){notify('Connect to your tutor before sending a reply.','connect');return false;}
    if(pendingReply.current||(busyRef.current&&!videoDone)){notify('Your work was sent. Wait for your tutor to respond.');return false;}
    const input=typeof value==='string'?{text:value.trim()}:value;
    if(!input.text?.trim()&&!input.audio&&!input.images?.length&&!input.activity)return false;
    try{socket.current.send(JSON.stringify({type:'message',...input}));}catch{notify('Could not send. Your work is still pending. Try sending it again.','retry');return false;}
    if(editor){const page=editor.getCurrentPage();editor.updatePage({id:page.id,meta:{...page.meta,responseAppreciated:false}});}
    pendingReply.current=true;setBusy(true);setSubmission('sent');
    if(renderer.current)renderer.current.follow=true;setFollow(true);
    if(sentTimer.current)clearTimeout(sentTimer.current);
    sentTimer.current=setTimeout(()=>setSubmission(pendingReply.current?'waiting':'idle'),900);
    log('you',[input.text,input.audio?'Voice message':null,input.images?.length?'Canvas work shared':null,input.activity?(input.activity.type==='choice-selected'?`Selected ${input.activity.choice.toUpperCase()}: ${input.activity.text}`:input.activity.type==='graph-parameter'?`k = ${input.activity.value}`:input.activity.type==='graph-intersection'?`Intersection: ${input.activity.answer==='point'?'('+input.activity.x+', '+input.activity.y+')':input.activity.answer}`:input.activity.type==='optics-attempt'?`Optics prediction: ${input.activity.answer} — ${input.activity.correct?'correct':'try again'}`:`Plotted (${input.activity.x}, ${input.activity.y}) — ${input.activity.correct?'correct':'try again'}`):null].filter(Boolean).join('\n'));setQuestion('');waiting.current=false;setPhase('thinking');return true;
  }
  function doneWatching(){
    if(!connected&&video){setVideo(null);rewatching.current=false;notify('Reconnect to tell your tutor you have finished watching.','connect');return true;}
    if(rewatching.current){rewatching.current=false;setVideo(null);paused.current=false;player.current?.setPaused(false);audio.current.pause(false);setBusy(turnActive.current||pendingReply.current);setPhase(connected?'ready':'offline');return true;}
    if(!finishVideo.current)return false;
    if(!send('I am done watching',true))return false;
    finishVideo.current();return true;
  }
  function recording(active:boolean){
    if(active){recordingPause.current=!paused.current;if(recordingPause.current)togglePause();}
    else if(recordingPause.current){recordingPause.current=false;if(paused.current)togglePause();}
  }
  function togglePause() {
    paused.current=!paused.current;
    if(paused.current){phaseBeforePause.current=phase;setPhase('paused');}else setPhase(phaseBeforePause.current);
    player.current?.setPaused(paused.current);audio.current.pause(paused.current);
  }
  function stopFollowing(){if(renderer.current)renderer.current.follow=false;setFollow(false);}
  function resumeFollowing(){if(renderer.current){renderer.current.follow=true;renderer.current.refocus();}setFollow(true);}
  function repeatNarration(){
    if(!connected||busyRef.current||pendingReply.current||video||!lastNarration.current.length)return;
    setBusy(true);setPhase('speaking');
    player.current?.add(lastNarration.current.map(block=>({...block,attrs:{...block.attrs,localReplay:'true'}})));
  }
  function rewatch(url:string){
    if(busyRef.current||pendingReply.current||video)return;
    const media=safeMedia(url);if(!media||media.kind==='link')return;
    rewatching.current=true;paused.current=true;player.current?.setPaused(true);setVideo(media);setBusy(true);
  }
  return {opening,teacher,sampleVoiceLevel:()=>audio.current.sampleLevel(),completed,previewStopReason,savedTurn,beforeDeletePage,connectionError,successfulUrl,rewatch,rewatching:rewatching.current,canRepeat,repeatNarration,enableSound:()=>audio.current.unlock().catch(()=>notify("Sound is still blocked. Check this site’s sound permission in your browser, then try again.",'sound')),warnings,clearWarnings:()=>setWarnings([]),issue,dismissIssue:()=>setIssue(null),endedTurns,tutorBusy,phase,connected,caption,question,title,notify,entries,follow,simulated,video,doneWatching,submission,connect,disconnect,send,togglePause,recording,connectionVersion,stopFollowing,resumeFollowing,fit:()=>{if(renderer.current){renderer.current.follow=true;renderer.current.fit();}setFollow(true);},openCamera,resetOpenCamera:()=>setOpenCamera(false)};
}
