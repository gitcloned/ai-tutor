// Run with "node --import tsx test/objective.live.mjs" from erp, with Garage seeded on :32001.
import {spawn} from 'node:child_process';
import {randomUUID,randomBytes} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {issueToken} from '../src/auth-session.ts';

const DB_NAME='prodigy_objective_test_'+randomUUID().replaceAll('-','');
const MONGO_URL='mongodb://127.0.0.1:27017';
const ERP_URL='http://127.0.0.1:32125',LP_URL='http://127.0.0.1:32122',CMS_URL='http://127.0.0.1:32001';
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
async function api(path,token,body){
  const response=await fetch(path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body)});
  assert(response.ok,path+' '+response.status);
  return response.json();
}
try{
  await mongoose.connect(MONGO_URL+'/'+DB_NAME);
  const db=mongoose.connection;
  const userId=randomUUID();
  await db.collection('users').insertOne({id:userId,firebaseUid:userId,name:'Parent',email:userId+'@example.test',roles:['parent']});
  const adult=await issueToken('adult',userId);
  await start('../learning-progression',LP_URL);
  await start('.',ERP_URL);
  Object.assign(process.env,{LP_URL,CMS_URL,ERP_URL});
  const {SessionManager}=await import('../../../../agent/src/session-manager.ts');
  const [goal]=await api(CMS_URL+'/garage/learning-objectives','');
  assert.deepEqual(goal.topics.map(t=>t.grade),[9,10]);
  for(const grade of [8,9,10,11]){
    const payload={userId,name:'Test learner',grade:'Grade '+grade,objectiveId:goal.id,setupContext:'parent',idempotencyKey:randomUUID()};
    const student=await api(ERP_URL+'/students',adult,payload);
    assert.equal(student.setupStatus,'ready');
    assert.equal((await api(ERP_URL+'/students',adult,payload)).studentId,student.studentId);
    const {token}=await api(ERP_URL+'/auth/student','',{code:student.code});
    const base=LP_URL+'/students/'+student.studentId;
    const home=()=>api(base+'/home',token);
    const expected=goal.topics[grade>=10?1:0];
    const next=()=>api(base+'/topics/'+expected.topicId+'/next',token);
    const {subjects}=await home();
    assert.equal(subjects.length,1);
    const [{topics:[topic],journeyId}]=subjects;
    assert.equal(topic.firstConceptId,expected.assessmentId);
    assert.equal((await next()).conceptId,expected.assessmentId);
    const nodes=db.collection('learning_journey_nodes');
    const open={studentId:student.studentId,topicId:expected.topicId,conceptId:expected.assessmentId};
    const {sessionId:sid}=await new SessionManager().create(open);
    const session=await db.collection('sessions').findOne({id:sid});
    assert.equal(session.conceptStateAtStart,'assessing');
    // Simulate the first spoken turn without calling a paid model.
    await db.collection('sessions').updateOne({id:sid},{$set:{status:'started',history:[{role:'student',content:'Ready',timestamp:new Date()}]}});
    assert.equal((await new SessionManager().create({...open,resumeSessionId:sid})).sessionId,sid);
    assert.equal((await home()).continueWith.resumeSessionId,sid);
    assert.equal((await next()).resumeSessionId,sid);
    if(grade===10){
      const conceptId='b9-one-equation-from-situation';
      await nodes.updateOne({journeyId,conceptId:expected.assessmentId},{$set:{state:'learn-pre-req-before',preReqToLearn:conceptId}});
      await nodes.insertOne({id:randomUUID(),journeyId,conceptId,state:'needs_learning',cameFrom:expected.assessmentId});
      assert.equal((await next()).conceptId,conceptId);
    }
    if(grade===9){
      const future=goal.topics[1];
      assert.equal((await api(base+'/topics/'+future.topicId+'/next',token)).status,'unavailable');
      for(const stop of topic.stops)await nodes.updateOne({journeyId,conceptId:stop.conceptId},{$set:{state:'exam_ready'},$setOnInsert:{id:randomUUID()}},{upsert:true});
      assert.equal((await next()).conceptId,future.assessmentId);
      assert.equal((await home()).subjects[0].topics[0].topicId,future.topicId);
    }
    console.log('Passed grade',grade);
  }
}finally{
  for(const child of services)child.kill();
  if(mongoose.connection.name===DB_NAME)await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
