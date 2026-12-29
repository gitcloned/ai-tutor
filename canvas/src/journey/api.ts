import type {Assignment} from './learning';
import {adultToken} from './google';
export type Role = 'parent'|'teacher';
export type Student = {token?:string;studentId:string;name:string;grade:string;age?:number};
export type Adult = {token?:string;userId:string;name:string;email:string;roles:Role[]};
export type Identity = ({type:'student'}&Student)|({type:'adult'}&Adult);
export type Classroom = {id:string;name:string;subject:string;grade:string;createdByUserId:string;status:string;kind?:'teacher'|'personal';topics?:Assignment[]};
export type Concept = {id:string;title:string;description?:string};
export type LessonSession = {sessionId:string;resumed:boolean;wsUrl:string;concept:{id:string;title:string}};
export const preview = new URLSearchParams(location.search).get('preview')==='1';
const alphabet='BCDFGHJKLMNPQRSTVWXYZ23456789';
export const normalizeCode=(value:string)=>value.trim().toUpperCase();
export const validCode=(value:string)=>new RegExp(`^[${alphabet}]{6}$`).test(normalizeCode(value));
const demoKey='prodigy-journey-preview-v1';
const identityKey=`prodigy-journey-${preview?'preview':'live'}-identity`;
export function readIdentity():Identity|null {
  try {return JSON.parse(sessionStorage.getItem(identityKey)||localStorage.getItem(identityKey)||'null');}catch{return null;}
}
export function refreshIdentity(identity:Identity){rememberIdentity(identity,!!localStorage.getItem(identityKey));}
export function rememberIdentity(identity:Identity|null,remember=false){
  localStorage.removeItem(identityKey);sessionStorage.removeItem(identityKey);
  if(identity)(remember?localStorage:sessionStorage).setItem(identityKey,JSON.stringify(identity));
}
export const devicePreview=import.meta.env.MODE==='device';
type Service='erp'|'agent'|'cms'|'learning';
function apiBase(service:Service){
  if(devicePreview)return location.origin+'/api/'+service;
  const configured={erp:import.meta.env.VITE_ERP_API_URL,agent:import.meta.env.VITE_AGENT_API_URL,cms:import.meta.env.VITE_CMS_API_URL,learning:import.meta.env.VITE_LEARNING_API_URL}[service];
  if(configured)return configured.replace(/\/$/,'');
  if(location.protocol==='https:')throw new Error('This service is not connected yet. Please try again once setup is complete.');
  return `http://${location.hostname.includes(':')?'['+location.hostname+']':location.hostname}:${{erp:32005,agent:32004,cms:32001,learning:32002}[service]}`;
}
export async function request<T>(path:string,body?:unknown,service:Service='erp',method?:'PUT'|'POST'|'PATCH'|'DELETE',options?:{keepalive?:boolean}):Promise<T>{
  if(preview)return demoRequest(path,body,method) as T;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
  try{
    const headers:Record<string,string>={'Content-Type':'application/json'};
    // Google identity is verified on sign-in; ERP uses the selected adult ID
    // as lightweight context for the agreed MVP.
    if(path==='/auth/google'){
      const token=await adultToken();if(token)headers.Authorization=`Bearer ${token}`;
    }else {
      const identity=readIdentity();if(identity?.token)headers.Authorization=`Bearer ${identity.token}`;
      const previewSession=path.match(/^\/(?:sessions|notebooks)\/([^/?]+)/)?.[1];
      const previewToken=service==='agent'&&previewSession?sessionStorage.getItem('prodigy-garage-preview-token-'+previewSession):null;
      if(previewToken)headers.Authorization=`Bearer ${previewToken}`;
    }
    const serialized=body===undefined?undefined:JSON.stringify(body);
    const response=await fetch(apiBase(service)+path,{keepalive:!!options?.keepalive&&new Blob([serialized??'']).size<60000,method:method??(body===undefined?'GET':path==='/me'?'PATCH':'POST'),headers,body:serialized,signal:controller.signal});
    const data=await response.json().catch(()=>({}));
    if(response.status===401&&path!=='/auth/student'&&path!=='/auth/google'){rememberIdentity(null);location.assign('/login');}
    if(!response.ok)throw new Error(data.error||'That did not work. Please try again.');
    if(service==='agent'&&path==='/sessions'&&data.sessionId&&!data.wsUrl){
      const ws=new URL(apiBase('agent'));ws.protocol=ws.protocol==='https:'?'wss:':'ws:';ws.searchParams.set('sessionId',data.sessionId);data.wsUrl=ws.href;
    }
    if(devicePreview&&service==='agent'&&data?.wsUrl){
      const socket=new URL('/api/agent/socket',location.origin);
      socket.protocol=location.protocol==='https:'?'wss:':'ws:';
      socket.search=new URL(data.wsUrl).search;
      data.wsUrl=socket.href;
    }
    return data as T;
  }catch(error){
    if((error as Error).name==='AbortError')throw new Error('The service took too long to respond. Please try again.');
    if(error instanceof TypeError)throw new Error('We could not reach Prodigy. Check your connection and try again.');
    throw error;
  }finally{clearTimeout(timer);}
}
type DemoData={students:(Student&{objectiveId?:string;userId:string;code:string})[];adults:Adult[];classes:(Classroom&{code:string})[];enrollments:{studentId:string;classroomId:string}[]};
const concepts:Concept[]=[
  {id:'2-variable-linear-equations-graphs',title:'Two-variable linear equations',description:'Explore how an equation becomes a line. Plot points and find the pattern.'},
  {id:'graphing-solutions-to-2-variable-linear-equations-1',title:'Graphing solutions',description:'Connect equations, coordinate pairs, and the points on a graph.'},
  {id:'algebraic-expression-basics',title:'Algebraic expressions',description:'Get comfortable with numbers, letters, and what they mean together.'},
];
function demoData():DemoData{
  try{const saved=localStorage.getItem(demoKey);if(saved)return JSON.parse(saved);}catch{}
  return {students:[{studentId:'preview-student',name:'Aarav',grade:'Grade 7',userId:'preview-adult',code:'K7M9R2'}],adults:[{userId:'preview-adult',name:'Meera',email:'meera@example.com',roles:[]}],classes:[{id:'preview-class',name:'Grade 7 Maths',subject:'Mathematics',grade:'Grade 7',createdByUserId:'preview-adult',status:'active',code:'B3MN8P'}],enrollments:[{studentId:'preview-student',classroomId:'preview-class'}]};
}
function code(data:DemoData){let value='';do{value=Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>alphabet[n%alphabet.length]).join('');}while([...data.students,...data.classes].some(item=>item.code===value));return value;}
function demoRequest(path:string,body:any,method?:string):unknown{
  const data=demoData(),url=new URL(path,'http://preview'),p=url.pathname,q=url.searchParams;
  const save=()=>localStorage.setItem(demoKey,JSON.stringify(data));
  if(method==='DELETE'&&p.startsWith('/children/')){
    const identity=readIdentity(),id=decodeURIComponent(p.split('/')[2]);
    if(identity?.type!=='adult'||!identity.roles.includes('parent')||
      !data.students.some(s=>s.studentId===id&&s.userId===identity.userId))throw Error('Child profile not found.');
    const rooms=data.enrollments.filter(e=>e.studentId===id).map(e=>e.classroomId);
    data.students=data.students.filter(s=>s.studentId!==id);
    data.enrollments=data.enrollments.filter(e=>e.studentId!==id);
    data.classes=data.classes.filter(c=>c.kind!=='personal'||!rooms.includes(c.id));
    save();
    return {deleted:{student:id}};
  }
  const curriculum=[{subjectId:'mathematics',title:'Mathematics',strands:[{id:'algebra',title:'Algebra',units:[{id:'equations',title:'Equations and graphs',topics:concepts.map((c,i)=>({id:c.id,title:c.title,recommended:i<2,recommendedGrades:[7],concepts:[c]}))}]}]},{subjectId:'science',title:'Science',strands:[{id:'living',title:'Living things',units:[{id:'plants',title:'Plants',topics:[{id:'plant-growth',title:'How plants grow',recommended:false,recommendedGrades:[6],concepts:[]}]}]}]}];
  if(p==='/garage/assignable')return curriculum.map(s=>({id:s.subjectId,title:s.title,
    nodes:s.strands.flatMap(st=>st.units.flatMap(u=>u.topics.map((c,order)=>({id:c.id,title:c.title,order,parentId:null,kind:'concept',phases:['learn'],path:[st.title,u.title],topicId:c.id,subjectId:s.subjectId}))))}));
  if(p==='/garage/learning-objectives')return [{id:'demo-board',title:'Board',subject:'Mathematics',topics:[{grade:9,title:'Linear Equations in Two Variables'},{grade:10,title:'Pair of Linear Equations in Two Variables'}]}];
  if(p==='/curriculum')return curriculum;
  if(p.endsWith('/home')){
    const studentId=p.split('/')[2];
    const child=data.students.find(s=>s.studentId===studentId);
    if(child?.objectiveId==='demo-board'){
      const pair=Number(child.grade.split(' ')[1])>=10;
      const stops=(pair?['Form a pair of equations','Solve by substitution']:['Write an equation','Find ordered pairs','Plot the line']).map((title,i)=>({conceptId:'sample-'+i,title,complete:false}));
      return {subjects:[{subjectId:'mathematics',title:'Mathematics',topics:[{topicId:'sample-board',title:pair?'Pair of Linear Equations in Two Variables':'Linear Equations in Two Variables',assessmentId:'sample-0',firstConceptId:'sample-0',status:'not_started',stops}]}],continueWith:null};
    }
    const assigned=data.classes.filter(c=>data.enrollments.some(e=>e.studentId===studentId&&e.classroomId===c.id)).flatMap(c=>c.topics??concepts.slice(0,2).map(t=>({subjectId:'mathematics',topicId:t.id})));
    return {subjects:curriculum.map(s=>({subjectId:s.subjectId,title:s.title,topics:s.strands.flatMap(st=>st.units.flatMap(u=>u.topics.filter(t=>assigned.some(a=>a.subjectId===s.subjectId&&a.topicId===t.id)).map(t=>({topicId:t.id,title:t.title,strandTitle:st.title,unitTitle:u.title,status:'not_started',
      stops:t.id==='2-variable-linear-equations-graphs'
        ? ['Write an equation','Find ordered pairs','Plot the line'].map((title,i)=>({conceptId:'sample-'+i,title,complete:false}))
        : t.concepts.map(c=>({conceptId:c.id,title:c.title,complete:false}))}))))})).filter(s=>s.topics.length),continueWith:null};
  }
  if(p.endsWith('/topics')&&!body){const c=data.classes.find(c=>c.id===p.split('/')[p.startsWith('/students/')?4:2]);return {topics:c?.topics??concepts.slice(0,2).map(t=>({subjectId:'mathematics',topicId:t.id}))};}
  if(p.endsWith('/topics')&&body){const c=data.classes.find(c=>c.id===p.split('/')[2]);if(c)c.topics=body.topics;save();return {status:'ready'};}
  if(p==='/auth/google')return data.adults[0];
  if(p==='/auth/student'){
    const student=data.students.find(s=>s.code===normalizeCode(body.code));
    if(!student)throw new Error("That code didn't work. Check it and try again.");
    const {code:_,userId:__,...profile}=student;return profile;
  }
  if(p==='/me'){
    const adult=data.adults.find(a=>a.userId===body.userId)!;Object.assign(adult,body);save();return adult;
  }
  if(p==='/students'&&body){const student={...body,studentId:crypto.randomUUID(),code:code(data)};data.students.push(student);if(body.setupContext==='parent'){const id=crypto.randomUUID();data.classes.push({id,name:student.name+'’s learning',subject:'',grade:student.grade,createdByUserId:body.userId,status:'active',kind:'personal',code:'',topics:body.topics??[]});data.enrollments.push({studentId:student.studentId,classroomId:id});}save();return {...student,setupStatus:'ready'};}
  if(p==='/students')return data.students.filter(s=>s.userId===q.get('userId')).map(({code:_,...s})=>s);
  if(p.startsWith('/students/')&&p.endsWith('/code')){const student=data.students.find(s=>s.studentId===p.split('/')[2]);if(!student)throw new Error('Student not found.');return {code:student.code};}
  if(p.startsWith('/students/')&&p.endsWith('/reset-code')){
    const student=data.students.find(s=>s.studentId===p.split('/')[2]);if(!student)throw new Error('Student not found.');student.code=code(data);save();return {code:student.code};
  }
  if(p==='/classrooms/join'){
    const classroom=data.classes.find(c=>c.code===normalizeCode(body.classCode));if(!classroom)throw new Error("We couldn't find that class. Check the code with your teacher.");
    const exists=data.enrollments.some(e=>e.studentId===body.studentId&&e.classroomId===classroom.id);
    if(!exists)data.enrollments.push({studentId:body.studentId,classroomId:classroom.id});save();return {status:exists?'already_joined':'joined',classroomId:classroom.id,name:classroom.name};
  }
  if(p==='/classrooms'&&body){const classroom={id:crypto.randomUUID(),name:body.name,subject:body.subject??'',topics:body.topics??[],kind:'teacher' as const,grade:body.grade,createdByUserId:body.userId,status:'active',code:code(data)};data.classes.push(classroom);save();return {...classroom,classroomId:classroom.id,classCode:classroom.code};}
  if(p==='/classrooms')return data.classes.filter(c=>q.has('userId')?c.createdByUserId===q.get('userId'):data.enrollments.some(e=>e.studentId===q.get('studentId')&&e.classroomId===c.id)).map(({code:_,...c})=>c);
  if(p.startsWith('/classrooms/')&&p.endsWith('/reset-code')){const classroom=data.classes.find(c=>c.id===p.split('/')[2])!;classroom.code=code(data);save();return {code:classroom.code};}
  if(p.startsWith('/classrooms/')&&p.endsWith('/students')){
    const classroomId=p.split('/')[2];
    if(body){if(!data.enrollments.some(e=>e.classroomId===classroomId&&e.studentId===body.studentId))data.enrollments.push({classroomId,studentId:body.studentId});save();return {status:'joined'};}
    return data.students.filter(s=>data.enrollments.some(e=>e.classroomId===classroomId&&e.studentId===s.studentId)).map(({code:_,...s})=>s);
  }
  if(p==='/concepts')return concepts;
  if(p==='/sessions')throw new Error('Preview lessons do not connect to a live tutor. Exit preview to start a real lesson.');
  throw new Error('This preview action is not available.');
}

// Keep the same creation key after a timeout or refresh, so retrying cannot
// accidentally create a second child/class. The successful caller clears it.
export function creationAttempt(scope:string,payload:unknown){
  const storageKey=`prodigy-create-${readIdentity()?.type==='adult'?(readIdentity() as Adult).userId:'student'}-${scope}`;
  const fingerprint=JSON.stringify(payload);
  let saved:{fingerprint:string;key:string}|null=null;
  try{saved=JSON.parse(sessionStorage.getItem(storageKey)||'null');}catch{}
  const key=saved?.fingerprint===fingerprint?saved.key:crypto.randomUUID();
  sessionStorage.setItem(storageKey,JSON.stringify({fingerprint,key}));
  return {key,done:()=>sessionStorage.removeItem(storageKey)};
}
