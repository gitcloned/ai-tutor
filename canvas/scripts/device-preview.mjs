// One temporary origin for live Canvas, the tutor and lesson resources.
import {preview} from 'vite';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';

const host='127.0.0.1';
const canvas='http://127.0.0.1:32000';
const agent='http://127.0.0.1:32004';
const cms='http://127.0.0.1:32001';
const diagrams='/@fs'+fileURLToPath(new URL('../../diagrams/',import.meta.url));
const localOnly=process.argv.includes('--local-only');
const plans=new Map();
let origin=localOnly?'http://127.0.0.1:32008':undefined;

function json(res,status,data){
  res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
}

// The QR identifies a saved plan. Only the local bridge handles the short-lived
// credentials required by the existing agent, once per scan.
async function launch(id,res){
  const post=(url,body)=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(body),signal:AbortSignal.timeout(18000)});
  try{
    const url=cms+'/garage/plans/'+id+'/preview-ticket';
    const result=await (await post(url,{acceptedWarnings:plans.get(id)})).json();
    if(result.warnings?.length)return json(res,409,{error:'The lesson has new warnings. Review them in Garage using Try on device.'});
    if(!result.ticket)return json(res,400,{error:result.error||'Check the saved plan in Garage.'});
    const session=await post(agent+'/garage-preview-sessions',{ticket:result.ticket});
    json(res,session.status,await session.json());
  }catch{json(res,502,{error:'Check that Garage and the tutor are running, then scan again.'});}
}

// Never expose the development server's general filesystem or CMS proxy.
function canvasFile(path){
  const file=path.split('?')[0];
  if(file.includes('..')||file.includes('\\')||file.includes('%'))return false;
  return file==='/@vite/client'||file==='/@react-refresh'||file.startsWith('/images/')||
    file.startsWith('/api/models/')||/^\/api\/content\/garage\/sprites\/[\w-]+\.png$/.test(file)||
    /^\/node_modules\/\.vite\/deps\/[\w.-]+\.js$/.test(file)||
    /^\/node_modules\/(\.pnpm\/tldraw@[\w.+@-]+\/node_modules\/)?tldraw\/tldraw\.css$/.test(file)||
    /^\/node_modules\/\.pnpm\/vite@[\w.+@-]+\/node_modules\/vite\/dist\/client\/env\.mjs$/.test(file)||
    ((file.startsWith('/src/')||file.startsWith(diagrams))&&/\.(tsx?|m?js|css|json|woff2?|webp|svg|png)$/.test(file));
}
function guard(req,res,next){
  const path=req.url;
  if(req.method==='GET'&&(path==='/home?garagePreview=1'||/^\/sessions\/[a-f0-9]{24}$/.test(path)||canvasFile(path)))return next();
  const launchId=path.match(/^\/api\/agent\/device-sessions\/([\w-]+)$/)?.[1];
  if(req.method==='POST'&&plans.has(launchId))return void launch(launchId,res);
  if(/^Bearer [\w-]{43}$/.test(req.headers.authorization??'')){
    if(req.method==='GET'&&/^\/api\/agent\/sessions\/[a-f0-9]{24}(\/next)?$/.test(path))return next();
    if(req.method==='POST'&&/^\/api\/agent\/sessions\/[a-f0-9]{24}\/continue$/.test(path))return next();
    if(['GET','PUT'].includes(req.method)&&/^\/api\/agent\/notebooks\/[a-f0-9]{24}$/.test(path))return next();
  }
  res.writeHead(404).end();
}
const socket='^/api/agent/socket[?]sessionId=[a-f0-9]{24}&ticket=[a-zA-Z0-9_-]{32}$';
const server=await preview({
  configFile:false,envFile:false,appType:'custom',
  preview:{host,port:32008,strictPort:true,cors:false,allowedHosts:['.trycloudflare.com'],
    proxy:{
      [socket]:{target:agent,changeOrigin:true,ws:true,rewrite:path=>'/'+path.slice(path.indexOf('?'))},
      '^/api/agent/':{target:agent,changeOrigin:true,rewrite:path=>path.slice('/api/agent'.length)},
      '^/[?]token=[a-zA-Z0-9_-]+$':{target:canvas,changeOrigin:true,ws:true},
      '/':{target:canvas,changeOrigin:true}
    }
  },
  plugins:[{name:'lesson-only',configurePreviewServer({middlewares}){middlewares.use(guard);}}]
});

// Registration is loopback-only and separate from the public tunnel.
const discovery=createServer(async(req,res)=>{
  const caller=req.headers.origin??'';
  const id=req.url.match(/^\/plans\/([\w-]+)$/)?.[1];
  if(!id||req.method!=='POST'||!/^http:\/\/(localhost|127\.0\.0\.1):(32001|32006)$/.test(caller)){
    res.writeHead(403).end();return;
  }
  res.setHeader('Access-Control-Allow-Origin',caller);
  if(!origin)return json(res,503,{});
  try{
    let body='';
    req.setEncoding('utf8');
    for await(const part of req){
      body+=part;
      if(body.length>100000)return json(res,413,{});
    }
    plans.set(id,JSON.parse(body||'[]'));
  }catch{return json(res,400,{});}
  json(res,200,{origin});
});
await new Promise((resolve,reject)=>discovery.once('error',reject).listen(32009,host,resolve));
if(!localOnly){
  let pending;
  console.log('Opening a temporary HTTPS tunnel for lesson previews…');
  const tunnel=spawn('cloudflared',['tunnel','--no-autoupdate','--url',server.resolvedUrls.local[0]],{stdio:['ignore','inherit','pipe']});
  createInterface({input:tunnel.stderr}).on('line',line=>{
    const url=line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/)?.[0];
    if(url)pending=url;
    if(line.includes('Registered tunnel connection')&&pending&&!origin){
      origin=pending;
      console.log('Ready. Choose Try on device in Garage. Keep this terminal open.');
    }
    if(line.includes('ERR'))console.error(line);
  });
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>tunnel.kill());
  tunnel.once('error',e=>console.error(e.message));
  tunnel.once('close',code=>{discovery.close();server.httpServer.close();process.exit(code??1);});
}
