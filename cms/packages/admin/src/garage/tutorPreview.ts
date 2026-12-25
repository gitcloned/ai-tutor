/// <reference types="vite/client" />
export function tutorPreviewUrl(value:string,origin?:string) {
  const configured=origin || import.meta.env.VITE_TUTOR_URL as string|undefined;
  if(!configured && !['localhost','127.0.0.1'].includes(location.hostname))throw new Error('Configure VITE_TUTOR_URL to open tutor previews.');
  const url=new URL('/home',configured || `${location.protocol}//${location.hostname}:32000`);
  url.searchParams.set('garagePreview','1');
  url.hash=new URLSearchParams(origin?{plan:value}:{ticket:value}).toString();
  return url.href;
}
