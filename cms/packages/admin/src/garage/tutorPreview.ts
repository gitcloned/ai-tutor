/// <reference types="vite/client" />
const loopback = ['localhost','127.0.0.1'].includes(location.hostname);
// Pin the hosted build to its public Canvas origin, including when the editor
// is opened through a private IP or a forwarded port.
const hosted = import.meta.env.VITE_GARAGE_PREVIEW_ORIGIN as string | undefined;
export const localGarage = loopback && !hosted;
export const canPreviewDevice = localGarage || !!hosted || location.protocol === 'https:';

export function tutorPreviewUrl(value:string, tunnelOrigin?:string) {
  const configured = hosted || import.meta.env.VITE_TUTOR_URL;
  const fallback = localGarage ? `${location.protocol}//${location.hostname}:32000` : location.origin;
  const url = new URL('/home', tunnelOrigin || configured || fallback);
  if (url.protocol !== 'https:' && !(localGarage && ['localhost','127.0.0.1'].includes(url.hostname) && url.protocol==='http:')) {
    throw new Error('Configure an HTTPS Canvas address for hosted previews.');
  }
  url.searchParams.set('garagePreview','1');
  // Fragments stay out of HTTP access logs. Only the local bridge accepts plan IDs.
  url.hash=new URLSearchParams(tunnelOrigin?{plan:value}:{ticket:value}).toString();
  return url.href;
}
