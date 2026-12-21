import {it,expect} from 'vitest';
import {LessonCue} from '../src/lessonCue';
const card={sessionId:'s',step:{id:'1',type:'step'},question:{id:'q',stem:'Next question'}};
it('holds the outgoing card through feedback and opens at introduction playback',()=>{
 const cue=new LessonCue();
 cue.stage(card,true);
 expect(cue.startSpeech()).toBeUndefined();
 cue.close();
 expect(cue.startSpeech()).toBe(card);
 expect(cue.finish()).toBeNull();
});
it('supports legacy two-sentence turns and falls back for missing speech',()=>{
 const cue=new LessonCue();
 cue.stage(card,true);
 expect(cue.startSpeech()).toBeUndefined();
 expect(cue.startSpeech()).toBe(card);
 cue.stage(card,false);
 expect(cue.finish()).toBe(card);
 cue.stage(card,false);
 expect(cue.startSpeech()).toBe(card);
});
