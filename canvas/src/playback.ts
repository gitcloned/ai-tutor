import { pcmSamples, type PcmStream } from './audio-stream';
import type { Block } from './protocol';
/** Presentation waits for completion, without changing the backend's event order. */
export class Playback {
  private queue: Block[] = [];
  private running = false;
  private controller = new AbortController();
  private parallelDepth = 0;
  private parallelTasks: Promise<void>[] = [];
  private turnVideos:Block[]=[];
  private turnCamera:Block|null=null;
  private narrationTail: Promise<void> | null = null;
  private previousKind: Block['kind'] | null = null;
  paused = false;
  snapshot() {
    return {running:this.running,paused:this.paused,queued:this.queue.map(b=>b.kind),
      parallelDepth:this.parallelDepth,parallelTasks:this.parallelTasks.length,
      pendingVideos:this.turnVideos.length,narrationPending:!!this.narrationTail};
  }
  constructor(
    private present:(block:Block,signal:AbortSignal)=>Promise<void>,
    private failed:(error:unknown)=>void,
    private idle:()=>void=()=>{},
    private waitBefore:(ms:number,signal:AbortSignal)=>Promise<void> = (ms, signal) => delay(ms, signal, () => this.paused),
    private hasActiveQuestion:()=>boolean = ()=>false,
    private turnComplete:()=>void = ()=>{},
  ) {}
  add(blocks:Block[]) { this.queue.push(...blocks); void this.drain(); }
  setPaused(value:boolean) { this.paused=value; if(!value) void this.drain(); }
  cancel() {
    this.queue=[];
    this.controller.abort();
    this.controller=new AbortController();
    this.parallelDepth=0;
    this.parallelTasks=[];
    this.turnVideos=[];
    this.turnCamera=null;
    this.narrationTail=null;
    this.previousKind=null;
    this.paused=false;
  }
  private async drain() {
    if(this.running || this.paused) return;
    this.running=true;
    try {
      while(this.queue.length && !this.paused) {
        const block=this.queue.shift()!;
        // A video may arrive before its introduction. Only the explicit turn
        // boundary guarantees all speech and writing for that turn have arrived.
        if(block.kind==='play'){this.turnVideos.push(block);continue;}
        if(block.kind==='question'&&block.content.trim()==='end'){
          const signal=this.controller.signal;
          // Even inside parallel blocks, close is a boundary: finish the current
          // explanation before closing, then hold all subsequent presentation.
          await Promise.all(this.parallelTasks.splice(0));
          if(signal.aborted)continue;
          const wasActive=this.hasActiveQuestion();
          await this.run(block);
          if(signal.aborted)continue;
          if(wasActive){
            try{await this.waitBefore(2000,signal);}
            catch(error){if((error as Error).name!=='AbortError')this.failed(error);}
          }
          if(!signal.aborted)this.previousKind='question';
          continue;
        }
        const action = block.action;
        if (block.kind === 'action' && action && typeof action === 'object' && 'type' in action) {
          if(action.type==='open-camera'){this.turnCamera=block;continue;}
          if(action.type==='tutor-ended'){
            const videos=this.turnVideos.splice(0),camera=this.turnCamera,signal=this.controller.signal;
            this.turnCamera=null;
            await Promise.all(this.parallelTasks.splice(0));
            this.parallelDepth=0;
            for(const video of videos){if(signal.aborted)break;await this.run(video);}
            if(camera&&!signal.aborted)await this.run(camera);
            if(!signal.aborted)this.turnComplete();
            continue;
          }
          if (action.type === 'parallel-start') { this.parallelDepth++; continue; }
          if (action.type === 'parallel-end') {
            this.parallelDepth = Math.max(0, this.parallelDepth - 1);
            if (this.parallelDepth === 0) {
              await Promise.all(this.parallelTasks.splice(0));
            }
            continue;
          }
        }
        if (this.parallelDepth > 0) {
          this.parallelTasks.push(this.run(block));
        } else {
          const pause = transitionPause(this.previousKind, block.kind);
          if (pause) await this.waitBefore(pause, this.controller.signal);
          await this.run(block);
        }
        if (isPresentationBlock(block)) this.previousKind = block.kind;
      }
      if (this.parallelDepth === 0 && this.parallelTasks.length) await Promise.all(this.parallelTasks.splice(0));
    } finally { this.running=false; if(!this.queue.length&&!this.parallelTasks.length&&!this.turnVideos.length&&!this.turnCamera&&!this.narrationTail) this.idle(); }
  }
  private run(block: Block): Promise<void> {
    // Capture this connection's signal now: a queued sentence must never inherit
    // a new connection's signal after cancel().
    const signal=this.controller.signal;
    const present=async()=>{
      try {
        while(this.paused&&!signal.aborted)await new Promise(r=>setTimeout(r,16));
        if(!signal.aborted)await this.present(block,signal);
      } catch(error) { if((error as Error).name!=='AbortError') this.failed(error); }
    };
    if(block.kind!=='audio'&&block.kind!=='speech'&&block.kind!=='play')return present();
    // Parallel means narration can accompany visuals, never another narration.
    // Videos share this queue: preceding speech finishes before video opens,
    // and subsequent speech waits until the student dismisses the video.
    const task=this.narrationTail?this.narrationTail.then(present):present();
    const tail=task.finally(()=>{if(this.narrationTail===tail)this.narrationTail=null;});
    this.narrationTail=tail;
    return tail;
  }
}

function isPresentationBlock(block: Block) {
  return ['model','model3d','question','annotate','write','svg','ask','play','speech','audio'].includes(block.kind);
}

export function transitionPause(previous: Block['kind'] | null, next: Block['kind']) {
  if (next !== 'speech' && next !== 'audio') return 0;
  if (previous === 'write') return 1200;
  if (previous === 'annotate') return 1200;
  if (previous === 'svg') return 1600;
  if (previous === 'model3d' || previous === 'model') return 1200;
  return 0;
}

export async function delay(ms:number,signal:AbortSignal,paused:()=>boolean=()=>false) {
  let elapsed=0; let last=performance.now();
  while(elapsed<ms) {
    if(signal.aborted) throw new DOMException('Cancelled','AbortError');
    await new Promise(r=>setTimeout(r,16));
    const now=performance.now(); if(!paused()) elapsed+=now-last; last=now;
  }
}
const STARTUP_AUDIO_SECONDS = 0.3;
type StreamDiagnostic = {
  status: 'buffering'|'playing'|'completed'|'cancelled'|'error';
  startupWaitMs: number; initialBufferedMs: number;
  underruns: number; gapMs: number; maxGapMs: number;
};
export class AudioPlayer {
  onBlocked?:()=>void;
  private context:AudioContext|null=null;
  private analyser:AnalyserNode|null=null;
  private waveform=new Uint8Array(256);
  private output():AudioNode {
    const context=this.context!;
    if(!this.analyser&&typeof context.createAnalyser==='function'){
      this.analyser=context.createAnalyser();this.analyser.fftSize=256;
      this.analyser.connect(context.destination);
    }
    return this.analyser??context.destination;
  }
  /** Actual output waveform; silent while paused, disconnected or buffering. */
  sampleLevel():number {
    if(this.context?.state!=='running'||!this.analyser)return 0;
    this.analyser.getByteTimeDomainData(this.waveform);
    let energy=0;for(const value of this.waveform)energy+=((value-128)/128)**2;
    return Math.min(1,Math.sqrt(energy/this.waveform.length)*5);
  }
  private streams:StreamDiagnostic[]=[];
  snapshot() {
    return {state:this.state,startupTargetMs:STARTUP_AUDIO_SECONDS*1000,
      baseLatencyMs:(this.context?.baseLatency??0)*1000,
      outputLatencyMs:(this.context?.outputLatency??0)*1000,
      streams:this.streams.map(stream=>({...stream}))};
  }
  get state(){return this.context?.state??'not-created';}
  unlock() { this.context??=new AudioContext(); return this.context.resume(); }
  private async ready(signal:AbortSignal) {
    if(signal.aborted)throw new DOMException('Cancelled','AbortError');
    let reported=false;
    const blocked=()=>{if(!reported&&!signal.aborted){reported=true;this.onBlocked?.();}};
    // Safari can leave resume() pending until a gesture. Keep the narration
    // queued, but expose recovery and allow disconnect to cancel this wait.
    void this.unlock().catch(blocked);
    const context=this.context!;
    const start=Date.now();
    while(context.state!=='running'){
      if(signal.aborted||context.state==='closed')throw new DOMException('Cancelled','AbortError');
      if(Date.now()-start>=800)blocked();
      await new Promise(resolve=>setTimeout(resolve,25));
    }
  }
  pause(value:boolean) { if(this.context) void (value?this.context.suspend():this.context.resume()); }
  async play(base64:string,signal:AbortSignal,progress?:(elapsed:number,duration:number)=>void) {
    await this.ready(signal);
    const bytes=Uint8Array.from(atob(base64),ch=>ch.charCodeAt(0));
    const buffer=await this.context!.decodeAudioData(bytes.buffer);
    if(signal.aborted) return;
    await new Promise<void>((resolve,reject)=>{
      const source=this.context!.createBufferSource(); source.buffer=buffer; source.connect(this.output());
      const startTime=this.context!.currentTime;
      const timer=setInterval(()=>{if(!signal.aborted)progress?.(this.context!.currentTime-startTime,buffer.duration);},30);
      const stop=()=>{clearInterval(timer);source.onended=null;source.stop();source.disconnect();reject(new DOMException('Cancelled','AbortError'));};
      signal.addEventListener('abort',stop,{once:true});
      source.onended=()=>{clearInterval(timer);signal.removeEventListener('abort',stop);source.disconnect();if(!signal.aborted)progress?.(buffer.duration,buffer.duration);resolve();}; source.start();
    });
  }
  async playStream(stream:PcmStream, signal:AbortSignal, estimatedDuration:number, progress?:(elapsed:number,duration:number)=>void) {
    await this.ready(signal);
    if(signal.aborted)throw new DOMException('Cancelled','AbortError');
    const context=this.context!;
    const waitingSince=Date.now();
    const diagnostic:StreamDiagnostic={status:'buffering',startupWaitMs:0,initialBufferedMs:0,underruns:0,gapMs:0,maxGapMs:0};
    this.streams.push(diagnostic);if(this.streams.length>20)this.streams.shift();
    let started=false;
    const sources=new Set<AudioBufferSourceNode>();
    const spans:{start:number;duration:number}[]=[];
    let index=0, nextTime=0, total=0, carry=new Uint8Array(0);
    let lastArrival=Date.now(), lastLength=stream.byteLength;
    const stop=()=>{for(const source of sources){source.onended=null;source.stop();source.disconnect();}sources.clear();};
    signal.addEventListener('abort',stop,{once:true});
    try {
      while(true){
        if(signal.aborted)throw new DOMException('Cancelled','AbortError');
        // Accumulate actual samples, not merely a delay after the first packet.
        // A completed short sentence can start immediately. Never reapply this
        // threshold between chunks once a sentence is playing.
        const bufferedSeconds=Math.floor(stream.byteLength/2)/stream.sampleRate;
        if(!started&&(bufferedSeconds>=STARTUP_AUDIO_SECONDS||stream.done)){
          started=true;
          diagnostic.status='playing';
          diagnostic.startupWaitMs=Date.now()-waitingSince;
          diagnostic.initialBufferedMs=bufferedSeconds*1000;
        }
        // Keep a small scheduling lead; subsequent buffers join sample-exactly.
        while(started&&index<stream.chunks.length){
          const chunk=stream.chunks[index++];
          const bytes=new Uint8Array(carry.length+chunk.length);bytes.set(carry);bytes.set(chunk,carry.length);
          const length=bytes.length-(bytes.length%2);
          carry=bytes.slice(length);
          if(!length)continue;
          const samples=pcmSamples(bytes.subarray(0,length));
          const buffer=context.createBuffer(1,samples.length,stream.sampleRate);
          buffer.copyToChannel(samples,0);
          const source=context.createBufferSource();source.buffer=buffer;source.connect(this.output());
          const now=context.currentTime;
          const start=Math.max(nextTime,now+(nextTime>now?0:0.1));
          if(nextTime&&nextTime<=now){
            const gapMs=(start-nextTime)*1000;
            diagnostic.underruns++;
            diagnostic.gapMs+=gapMs;
            diagnostic.maxGapMs=Math.max(diagnostic.maxGapMs,gapMs);
          }
          sources.add(source);source.onended=()=>{sources.delete(source);source.disconnect();};
          source.start(start);spans.push({start,duration:buffer.duration});
          nextTime=start+buffer.duration;total+=buffer.duration;
        }
        const elapsed=spans.reduce((sum,span)=>sum+Math.max(0,Math.min(span.duration,context.currentTime-span.start)),0);
        progress?.(elapsed,stream.done?total:Math.max(total,estimatedDuration,elapsed/0.95));
        if(stream.done&&!sources.size){
          if(stream.error)throw new Error(stream.error);
          if(carry.length)throw new Error('Incomplete PCM audio sample.');
          diagnostic.status='completed';
          progress?.(total,total);return;
        }
        if(lastLength!==stream.byteLength||context.state==='suspended'){lastArrival=Date.now();lastLength=stream.byteLength;}
        if(!stream.done&&Date.now()-lastArrival>30000)throw new Error('Tutor audio stopped arriving. Please reconnect.');
        await new Promise(r=>setTimeout(r,20));
      }
    } catch(error) {
      diagnostic.status=signal.aborted?'cancelled':'error';
      throw error;
    } finally {signal.removeEventListener('abort',stop);stop();}
  }
  close() { this.analyser?.disconnect();this.analyser=null;void this.context?.close(); this.context=null; }
}
