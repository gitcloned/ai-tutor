import {QRCodeSVG} from 'qrcode.react';

export type DeviceLink={url:string;expiresAt?:string};

export async function deviceOrigin(id:string,warnings:unknown[] = []){
  try{
    const result=await fetch('http://127.0.0.1:32009/plans/'+encodeURIComponent(id),{method:'POST',body:JSON.stringify(warnings),signal:AbortSignal.timeout(3500)});
    const {origin}=await result.json();
    if(result.ok&&typeof origin==='string'&&/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(origin))return origin;
  }catch{/* Show the launch command when discovery is offline. */}
  return '';
}

export function DevicePreview({link,close,retry,busy}:{link:DeviceLink;close:()=>void;retry:()=>void;busy:boolean}){
  return <dialog className="gg-dialog cg-device" aria-labelledby="device-title"
    ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={close}>
    <h2 id="device-title">Try on another device</h2>
    {!link.url?<><p>Your plan is saved. To open an HTTPS tunnel, run this from the project root and keep it running.</p>
      <pre>cd canvas{('\n')}npm run device:preview</pre>
      <p>Once the terminal says Ready, try again.</p></>:<><p>Scan with your camera to open the lesson. Use portrait or landscape.</p>
      <QRCodeSVG value={link.url} level="M" size={248} marginSize={4} title="Reusable lesson preview"/>
      <p>Scan again to start a fresh session with the latest saved lesson.</p>
      {link.expiresAt ? <>
        <small>Valid until {new Date(link.expiresAt).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}. Anyone with this link can preview the lesson. Student progress is unaffected.</small>
        <a href={link.url} target="_blank" rel="noopener noreferrer">Open preview</a>
      </> : <small>Anyone with this code can preview this plan while the tunnel is running. Student progress is unaffected.</small>}</>}
    <footer><button onClick={close}>Close</button>
      {(!link.url||link.expiresAt)&&<button className="cg-primary" disabled={busy} onClick={retry}>{link.url?'New QR code':'Try again'}</button>}</footer>
  </dialog>;
}
