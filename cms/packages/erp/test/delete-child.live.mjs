// Run from erp with node --import tsx test/delete-child.live.mjs (local MongoDB).
import {spawn} from 'node:child_process';
import {randomUUID,randomBytes} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {issueToken} from '../src/auth-session.ts';

const DB_NAME='prodigy_deletion_test_'+randomUUID().replaceAll('-','');
const MONGO_URL='mongodb://127.0.0.1:27017';
const ERP_URL='http://127.0.0.1:32135',LP_URL='http://127.0.0.1:32132',CMS_URL='http://127.0.0.1:32001';
const services=[];
async function start(cwd,url){
  if(await fetch(url+'/health').catch(()=>null))throw Error('Test port in use');
  const child=spawn(process.execPath,['--import','tsx','src/server.ts'],{cwd,stdio:'inherit',env:{
    ...process.env,DB_NAME,MONGO_URL,ERP_URL,LP_URL,CMS_URL,PORT:new URL(url).port,
    CODE_ENCRYPTION_KEY:randomBytes(32).toString('base64')
  }});
  services.push(child);
  for(let i=0;i<100&&child.exitCode===null;i++){
    if(await fetch(url+'/health').catch(()=>null))return;
    await wait(100);
  }
  throw Error('Could not start '+cwd);
}

try {
  assert.equal(await fetch(LP_URL+'/health').catch(()=>null),null);
  await mongoose.connect(MONGO_URL+'/'+DB_NAME);
  const db=mongoose.connection;
  const owner=randomUUID(),other=randomUUID(),teacher=randomUUID();
  for(const id of [owner,other,teacher])await db.collection('users').insertOne({id,firebaseUid:id,email:id+'@example.test',roles:[id===teacher?'teacher':'parent']});
  const parent=await issueToken('adult',owner),child=await issueToken('student','a');
  const tables=['learning_journeys','learning_journey_topics','learning_journey_nodes','sessions','memories','assessment_evaluations','students','classrooms','enrollments','class_assignments'];
  for(const id of ['a','b']){
    for(const table of tables){
      const row={id};
      if(table==='students')row.createdByUserId=id==='a'?owner:teacher;
      else if(table==='classrooms')Object.assign(row,{kind:'personal',personalStudentId:id});
      else if(table==='class_assignments')row.classroomId=id;
      else if(table==='learning_journey_topics'||table==='learning_journey_nodes')row.journeyId=id;
      else row.studentId=id;
      await db.collection(table).insertOne(row);
    }
  }
  await db.collection('classrooms').insertOne({id:'shared',kind:'teacher'});
  await db.collection('class_assignments').insertOne({id:'shared',classroomId:'shared'});
  await db.collection('enrollments').insertOne({id:'membership',studentId:'a',classroomId:'shared'});
  await start('.',ERP_URL);
  const remove=(token,id='a')=>fetch(ERP_URL+'/children/'+id,{method:'DELETE',headers:{Authorization:'Bearer '+token}});
  assert.equal((await remove('')).status,401);
  assert.equal((await remove(child)).status,403);
  assert.equal((await remove(await issueToken('adult',other))).status,404);
  assert.equal((await remove(await issueToken('adult',teacher),'b')).status,403);
  assert.equal((await remove(parent)).status,503);
  for(const t of tables)assert(await db.collection(t).findOne({id:'a'}),t);
  await start('../learning-progression',LP_URL);
  const response=await remove(parent);
  assert.equal(response.status,200);
  assert.equal((await response.json()).deleted.lp.evaluations,1);
  for(const t of tables){
    assert.equal(await db.collection(t).findOne({id:'a'}),null,t);
    assert(await db.collection(t).findOne({id:'b'}),t);
  }
  assert.equal(await db.collection('enrollments').countDocuments({studentId:'a'}),0);
  assert(await db.collection('class_assignments').findOne({id:'shared'}));
  assert(await db.collection('classrooms').findOne({id:'shared'}));
  assert.equal((await fetch(ERP_URL+'/me',{headers:{Authorization:'Bearer '+child}})).status,401);
  assert.equal((await remove(parent)).status,404);
  console.log('Passed ownership, outage, retry, session revocation and scoped deletion');
} finally {
  for(const child of services)child.kill();
  if(mongoose.connection.name===DB_NAME)await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
