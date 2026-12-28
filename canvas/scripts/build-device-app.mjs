import {build,loadEnv} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';

export async function buildDeviceApp(){
  const outDir=fileURLToPath(new URL('../node_modules/.vite-device-preview',import.meta.url));
  // Only the public editor license belongs in this build. In particular, do
  // not inherit production API origins or point a phone at localhost.
  const key=loadEnv('production',process.cwd(),'VITE_TLDRAW_LICENSE_KEY').VITE_TLDRAW_LICENSE_KEY;
  if(!key)console.warn('Cloudflare lessons need VITE_TLDRAW_LICENSE_KEY in the Canvas environment.');
  const config={configFile:false,envFile:false,mode:'device',envPrefix:'PRODIGY_DEVICE_PUBLIC_',
    define:{'import.meta.env.VITE_TLDRAW_LICENSE_KEY':JSON.stringify(key??'')},
    build:{outDir,emptyOutDir:false,sourcemap:false},logLevel:'error'};
  console.log('Building the student app…');
  await build({...config,plugins:[react()],resolve:{dedupe:['react','react-dom']}});
  return config;
}
