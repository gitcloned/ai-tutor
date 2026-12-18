import type { PcmStream } from './audio-stream';
export type Attrs = Record<string, string>;
export type WireEvent = { teacher?: {id:string;title:string;avatar:string|null}; type: string; content?: string; attrs?: Attrs; message?: string; action?: unknown; event?:{type:string;[key:string]:unknown}; notebookId?: string; sessionId?: string; conceptId?: string; title?: string };
export type LessonMetadata = { sessionId: string; conceptId: string; title: string };
export type Block = { kind: 'session' | 'model' | 'model3d' | 'question' | 'annotate' | 'write' | 'svg' | 'ask' | 'play' | 'speech' | 'audio' | 'error' | 'action'; content: string; attrs: Attrs; action?: unknown; audioStream?: PcmStream };
export class BlockAdapter {
  private pending = '';
  private streams = new Map<string, PcmStream>();
  reset() {
    this.pending = '';
    this.finishStreams('Speech connection closed.');
  }
  private finishStreams(message: string) {
    for (const stream of this.streams.values()) { stream.error = message; stream.done = true; }
    this.streams.clear();
  }
  accept(event: WireEvent): Block[] {
    const result: Block[] = [];
    const flush = (attrs: Attrs = {}) => {
      if (this.pending.trim()) result.push({ kind: 'write', content: this.pending.trim(), attrs });
      this.pending = '';
    };
    if (event.type === 'text_chunk') {
      this.pending += event.content ?? '';
      if (event.attrs !== undefined) flush(event.attrs);
      return result;
    }
    if (event.type === 'text') { flush(); return result; }
    if (event.type === 'error') this.finishStreams(event.message ?? 'Speech was interrupted.');
    if(event.type==='event'&&event.event?.type==='step-changed'){flush();return [...result,{kind:'action',content:'',attrs:{},action:event.event}];}
    if(event.type==='event'&&event.event?.type==='tutor-ended'){
      this.finishStreams('Tutor audio ended before all chunks arrived.');
      flush();result.push({kind:'action',content:'',attrs:{},action:{type:'tutor-ended'}});return result;
    }
    if (event.type === 'session') {
      flush();
      const metadata=lessonMetadata(event);
      if(metadata) result.push({kind:'session',content:metadata.title,attrs:{...(event.teacher?{teacherName:event.teacher.title,avatar:event.teacher.avatar??""}:{}),sessionId:metadata.sessionId,conceptId:metadata.conceptId,notebookId:event.notebookId??metadata.sessionId}});
      return result;
    }
    if (['model','model3d','question','annotate','svg','ask','play','audio_chunk','error','action'].includes(event.type)) flush();
    const attrs = event.attrs ?? {};
    if (['model','model3d','question','annotate','svg','ask','play'].includes(event.type)) result.push({kind:event.type as Block['kind'],content:event.content ?? '',attrs});
    if (event.type === 'audio_chunk' && attrs.streamId && attrs.mimeType === 'audio/pcm') {
      let stream = this.streams.get(attrs.streamId);
      if (!stream) {
        if (attrs.streamEnd) return result;
        const sampleRate = Number(attrs.sampleRate);
        if (!Number.isFinite(sampleRate) || sampleRate < 8000 || sampleRate > 96000) throw new Error('Invalid audio sample rate.');
        stream = {chunks: [], sampleRate, byteLength: 0, done: false, updatedAt: Date.now()};
        this.streams.set(attrs.streamId, stream);
        result.push({kind: 'audio', content: '', attrs, audioStream: stream});
      }
      if (event.content) {
        const bytes = Uint8Array.from(atob(event.content), c => c.charCodeAt(0));
        stream.chunks.push(bytes);
        stream.byteLength += bytes.length;
      }
      stream.updatedAt = Date.now();
      if (attrs.streamEnd) {
        stream.done = true;
        stream.error = attrs.streamError;
        this.streams.delete(attrs.streamId);
      }
      return result;
    }
    if (event.type === 'audio_chunk') result.push({kind:attrs.mimeType === 'text/plain' ? 'speech' : 'audio',content:attrs.mimeType === 'text/plain' ? decodeNarration(event.content ?? '') : event.content ?? '',attrs});
    if (event.type === 'error') result.push({kind:'error',content:event.message ?? 'The tutor encountered an error.',attrs});
    if (event.type === 'action') result.push({kind:'action',content:'',attrs,action:event.action});
    return result;
  }
}
export function decodeNarration(base64: string) { return new TextDecoder().decode(Uint8Array.from(atob(base64), ch => ch.charCodeAt(0))); }
export function lessonMetadata(event: WireEvent): LessonMetadata | null {
  if(event.type!=='session' || !event.title?.trim()) return null;
  return {sessionId:event.sessionId ?? '',conceptId:event.conceptId ?? '',title:event.title.trim()};
}
export function position(attrs: Attrs, width: number, height: number) {
  if (!attrs.position) return null;
  const coordinates = attrs.position.split(',').map(Number);
  if (coordinates.length !== 2 || !coordinates.every(Number.isFinite)) return null;
  const [x,y] = coordinates;
  return attrs.anchor === 'center' ? {x:x-width/2,y:y-height/2} : {x,y};
}
export function safeMedia(value: string): {kind:'youtube'|'video'|'link';url:string} | null {
  try {
    const url = new URL(value.trim());
    if (!['https:','http:'].includes(url.protocol)) return null;
    const id = url.hostname === 'youtu.be' ? url.pathname.slice(1) : ['youtube.com','www.youtube.com','m.youtube.com'].includes(url.hostname) ? url.searchParams.get('v') ?? url.pathname.match(/^\/embed\/([^/]+)/)?.[1] : null;
    if (id && /^[\w-]{11}$/.test(id)) return {kind:'youtube',url:`https://www.youtube.com/watch?v=${id}`};
    return {kind:/\.(mp4|webm|ogg)$/i.test(url.pathname)?'video':'link',url:url.href};
  } catch { return null; }
}
