// One temporary origin for live Canvas, the tutor and lesson resources.
import {preview} from 'vite';
import {buildDeviceApp} from './build-device-app.mjs';
import qr from 'qrcode-terminal';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';

const host='127.0.0.1';
const erp='http://127.0.0.1:32005';
const learning='http://127.0.0.1:32002';
const agent='http://127.0.0.1:32004';
const cms='http://127.0.0.1:32001';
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
  try{
    const url=cms+'/garage/plans/'+id+'/preview-ticket';
    const result=await (await post(url,{acceptedWarnings:plans.get(id)})).json();
    if(result.warnings?.length)return json(res,409,{error:'The lesson has new warnings. Review them in Garage using Try on device.'});
    if(!result.ticket)return json(res,400,{error:result.error||'Check the saved plan in Garage.'});
    const session=await post(agent+'/garage-preview-sessions',{ticket:result.ticket});
    json(res,session.status,await session.json());
  }catch{json(res,502,{error:'Check that Garage and the tutor are running, then scan again.'});}
}

// Check before building so a second invocation never clears the live assets.
const running=await fetch('http://127.0.0.1:32009/status',{signal:AbortSignal.timeout(1500)}).catch(()=>null);
if(running){
  const status=await running.json().catch(()=>null);
  if(status?.service==='prodigy-device'&&status.origin){
    console.log('Student preview already running:',status.origin);
    if(!status.localOnly)qr.generate(status.origin,{small:true});
  }else console.log('A preview is already starting or an older preview is running. Check the original terminal for the link.');
  process.exit(0);
}

// Serve a compiled app, never the Vite source server or its filesystem routes.
const config=await buildDeviceApp();

const auth=/^Bearer [\w-]{43}$/;
const loginAttempts=[];
async function readJson(req){
  let text='';
  for await(const chunk of req){
    text+=chunk;
    if(text.length>2048)throw Error('Request too large');
  }
  return JSON.parse(text);
}
async function post(url,data,authorization){
  return fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...(authorization?{authorization}:{})},
    body:JSON.stringify(data),signal:AbortSignal.timeout(18000)});
}
async function signIn(req,res){
  const {code}=await readJson(req);
  if(typeof code!=='string'||!/^[BCDFGHJKLMNPQRSTVWXYZ23456789]{6}$/.test(code))
    return json(res,400,{error:'Enter your six-character student code.'});
  const now=Date.now();
  while(loginAttempts.length&&loginAttempts[0]<now-60000)loginAttempts.shift();
  if(loginAttempts.length>=12)return json(res,429,{error:'Too many attempts. Try again in a minute.'});
  loginAttempts.push(now);
  const login=await post(erp+'/auth/student',{code});
  return json(res,login.status,await login.json());
}
async function startLesson(req,res){
  const {studentId,topicId,conceptId}=await readJson(req);
  if(![studentId,topicId,conceptId].every(v=>typeof v==='string'&&/^[\w-]+$/.test(v)))
    return json(res,400,{error:'Invalid lesson.'});
  // Only the authenticated student's assigned next step can be launched.
  // Resolve the resume ID on the server, including prerequisite detours.
  const authorization=req.headers.authorization;
  const result=await fetch(learning+'/students/'+studentId+'/topics/'+topicId+'/next',
    {headers:{authorization},signal:AbortSignal.timeout(12000)});
  if(!result.ok)return json(res,result.status,{error:'Cannot access this lesson.'});
  const next=await result.json();
  if(next.status!=='continue'||next.topicId!==topicId||next.conceptId!==conceptId)
    return json(res,409,{error:'Your next step changed. Refresh Learn and try again.'});
  const session=await post(agent+'/sessions',{studentId,topicId,conceptId,resumeSessionId:next.resumeSessionId},authorization);
  return json(res,session.status,await session.json());
}
async function guard(req,res,next){
  const path=req.url, get=req.method==='GET';
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Cache-Control','no-store');
  if(get&&(['/', '/login','/home','/home?garagePreview=1'].includes(path)||/^\/sessions\/[a-f0-9]{24}$/.test(path))){
    req.url='/index.html';return next();
  }
  if(get&&(path==='/manifest.webmanifest'||/^\/icons\/prodigy-(192|512)\.png$/.test(path)||
    path==='/images/coach/coach-sprites.png'||/^\/(assets|images)\/[\w.-]+$/.test(path)||
    /^\/api\/models\/[\w-]+\/manifest\.json$/.test(path)||
    /^\/api\/content\/garage\/sprites\/[\w-]+\.png$/.test(path)))return next();
  const launchId=path.match(/^\/api\/agent\/device-sessions\/([\w-]+)$/)?.[1];
  if(req.method==='POST'&&plans.has(launchId))return launch(launchId,res);
  if(req.method==='POST'&&path==='/api/erp/auth/student')return signIn(req,res);
  if(auth.test(req.headers.authorization??'')){
    // Garage preview tokens and student tokens are checked by the agent.
    if(get&&/^\/api\/agent\/sessions\/[a-f0-9]{24}(\/next)?$/.test(path))return next();
    if(req.method==='POST'&&/^\/api\/agent\/sessions\/[a-f0-9]{24}\/continue$/.test(path))return next();
    if(['GET','PUT'].includes(req.method)&&/^\/api\/agent\/notebooks\/[a-f0-9]{24}$/.test(path))return next();
    const profile=await fetch(erp+'/me',{headers:{authorization:req.headers.authorization},signal:AbortSignal.timeout(5000)});
    const student=profile.ok?await profile.json():null;
    if(student?.type!=='student')return json(res,401,{error:'Please sign in as a student.'});
    if(get&&path==='/api/erp/me')return json(res,200,student);
    if(req.method==='POST'&&path==='/api/erp/auth/logout')return next();
    if(req.method==='POST'&&path==='/api/agent/sessions')return startLesson(req,res);
    if(get){
      const id=student.studentId;
      const classTopics=path.match(/^\/api\/erp\/students\/([a-f0-9]{24})\/classes\/[a-f0-9]{24}\/topics$/);
      const progress=path.match(/^\/api\/learning\/students\/([a-f0-9]{24})\/(?:home|topics\/[\w-]+\/next)$/);
      if(path==='/api/erp/classrooms?studentId='+id||classTopics?.[1]===id||progress?.[1]===id||
        path==='/api/cms/garage/curriculum'||/^\/api\/cms\/garage\/nodes\/[\w-]+$/.test(path))return next();
    }
  }
  res.writeHead(404).end();
}
const socket='^/api/agent/socket[?]sessionId=[a-f0-9]{24}&ticket=[a-zA-Z0-9_-]{32}$';
const service=(target,prefix,replacement='')=>({target,changeOrigin:true,rewrite:path=>replacement+path.slice(prefix.length)});
const server=await preview({
  ...config,appType:'custom',
  preview:{host,port:32008,strictPort:true,cors:false,allowedHosts:['.trycloudflare.com'],
    proxy:{
      [socket]:{target:agent,changeOrigin:true,ws:true,rewrite:path=>'/'+path.slice(path.indexOf('?'))},
      '/api/agent/':service(agent,'/api/agent'),
      '/api/learning/':service(learning,'/api/learning'),
      '/api/erp/':service(erp,'/api/erp'),
      '/api/cms/':service(cms,'/api/cms'),
      '/api/content/':service(cms,'/api/content'),
      '/api/models/':service('http://127.0.0.1:32003','/api/models','/interactive-models'),
    }
  },
  plugins:[{name:'device-bridge',configurePreviewServer({middlewares}){
    middlewares.use((req,res,next)=>guard(req,res,next).catch(()=>{
      if(!res.headersSent)json(res,502,{error:'Could not open this request. Check the local Prodigy services.'});
    }));
  }}]
});

// Registration is loopback-only and separate from the public tunnel.
const discovery=createServer(async(req,res)=>{
  if(req.method==='GET'&&req.url==='/status'&&!req.headers.origin&&req.headers.host==='127.0.0.1:32009')
    return json(res,200,{service:'prodigy-device',origin,localOnly});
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
if(localOnly)console.log('Student app:',origin);
if(!localOnly){
  let pending;
  console.log('Opening a temporary HTTPS tunnel for students and Garage previews…');
  const tunnel=spawn('cloudflared',['tunnel','--no-autoupdate','--url',server.resolvedUrls.local[0]],{stdio:['ignore','inherit','pipe']});
  createInterface({input:tunnel.stderr}).on('line',line=>{
    const url=line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/)?.[0];
    if(url)pending=url;
    if(line.includes('Registered tunnel connection')&&pending&&!origin){
      origin=pending;
      console.log('Ready. Open the student app on your phone:\n'+origin+'\n');
      qr.generate(origin,{small:true});
      console.log('Use a student code to sign in. For a single lesson, use Try on device in Garage.');
      console.log('Keep this terminal open. Ctrl+C closes the tunnel.');
    }
    if(line.includes('ERR'))console.error(line);
  });
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>tunnel.kill());
  tunnel.once('error',e=>console.error(e.message));
  tunnel.once('close',code=>{discovery.close();server.httpServer.close();process.exit(code??1);});
}
