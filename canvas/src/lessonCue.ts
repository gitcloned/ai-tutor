import type {PracticePresentation} from './PracticeQuestion';

/** Structured cards arrive before the tutor narrates them. Only playback
 * advances these cues, so pausing the player also pauses card transitions. */
export class LessonCue {
 private next:PracticePresentation|null=null;
 private closed=false;
 private replacing=false;
 private heardFeedback=false;

 stage(event:PracticePresentation,replacing:boolean){
  this.next=event;
  this.replacing=replacing;
 }
 close(){this.closed=true;}
 startSpeech(){
  if(!this.next?.question)return;
  // Fallback for older tutor turns without question: end. Keep the previous
  // card during the first spoken sentence, then show the new one.
  if(this.replacing&&!this.closed&&!this.heardFeedback){
   this.heardFeedback=true;
   return;
  }
  return this.finish();
 }
 finish(){
  const event=this.next;
  this.next=null;this.closed=false;this.replacing=false;this.heardFeedback=false;
  return event;
 }
}
