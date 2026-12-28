export const deviceCoach='/images/coach-sprites-mobile.webp';

// Leave orientation and fullscreen to the browser. AudioPlayer handles browsers
// that require a tap before the first spoken sentence.
export function prepareDevice(){
  const image=new Image();
  image.fetchPriority='high';
  image.src=deviceCoach;
}
