import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import mongoose from 'mongoose';
import express from 'express';
import {resolveAssessmentState,CS} from '@prodigy/progression';
import {registerAssessments} from '../dist/assessment/routes.js';
import {attempts,validateFindings} from '../dist/assessment/evidence.js';
import {Evaluations,decision} from '../dist/assessment/store.js';
import {Session,LearningJourney,LearningJourneyNode} from '../dist/models/index.js';
import {assessmentContext} from '../../backend/dist/garage/assessment.js';

const outcome={id:'o',text:'Classify lines',indicators:[]};
const nodes=['origin','graph','known','master','skipped','late','partial'].map((id,order)=>({
  id,order,kind:'concept',parentId:'topic',title:id,outcomeMappings:[{outcomeId:'o',indicators:[{id:'i',text:'Parallel lines'}]}],
}));
nodes[0].prerequisites=[{nodeId:'foundation'}];
const context=assessmentContext('topic',[...nodes,{id:'topic',parentId:'math',learningOutcomes:[outcome]},
  {id:'math',groupType:'subject'},{id:'foundation',kind:'concept',parentId:'other',prerequisites:[{nodeId:'unrelated'}],outline:'## Learning objectives\n- Write one equation'},
  {id:'other',parentId:'math9'},{id:'math9',groupType:'subject'},{id:'unrelated',kind:'concept',parentId:'other'}]);
const finding=(nodeId,judgement='difficulty',outcomeId='o')=>({nodeId,outcomeId,judgement,reason:'Example',stepIds:['9']});
const timestamp=new Date();
const plan=[{id:'9',type:'step',status:'done',content:{},outcome:'fail',card:{stem:'How many solutions?',idealAnswer:'None'}}];
const turns=[{role:'agent',content:'Choose',timestamp},{role:'student',content:'Unsure',timestamp},
  {role:'tool_call',name:'update_step',content:{id:'9'},timestamp},{role:'agent',content:'Later teaching',timestamp}];

test('scope includes one prerequisite hop, structured indicators and outline fallbacks',()=>{
  assert.equal(context.concepts.length,8);
  assert.equal(context.concepts[0].outcomes[0].indicators[0].text,'Parallel lines');
  assert.equal(context.concepts.at(-1).outcomes[0].text,'Write one equation');
  assert.equal(context.concepts.at(-1).subjectId,'math9');
});
test('only explicit evidence changes pending or unassessed nodes',()=>{
  for (const state of Object.values(CS).filter(s=>!['not_assessed','needs_learning'].includes(s))) {
    assert.equal(resolveAssessmentState(state,['difficulty']),state);
    assert.equal(resolveAssessmentState(state,['demonstrated']),state);
  }
  assert.equal(resolveAssessmentState('needs_learning',['demonstrated']),'clarity');
  assert.equal(resolveAssessmentState('not_assessed',['partial','unobserved']),'not_assessed');
  assert.equal(resolveAssessmentState('not_assessed',[]),'not_assessed');
  const evidence=[{...outcome,judgement:'unobserved'},{...outcome,id:'q',judgement:'demonstrated'}];
  const prior=[{outcomes:[{...outcome,judgement:'demonstrated'}]}];
  assert.equal(decision('not_assessed',evidence,prior),'clarity');
  prior[0].outcomes[0].text='Modified';
  assert.equal(decision('not_assessed',evidence,prior),'not_assessed');
});
test('snapshot preserves card and excludes later teaching, fabricated IDs and duplicate evidence',()=>{
  const answers=attempts({plan,turns});
  assert.equal(answers[0].question,'How many solutions?');
  assert.equal(answers[0].conversation.length,2);
  for(const rows of [[finding('fake')],[finding('origin','difficulty','fake')],[finding('graph'),finding('graph')],
    [{...finding('graph'),stepIds:['8']}],[finding('known','mastered')]]) {
    assert.throws(()=>validateFindings({evaluations:rows},context,answers));
  }
});

test('HTTP evaluation uses one model request, is replayable and preserves live progress',
  {skip:process.env.TEST_LOCAL_MONGO!=='1'},async t=>{
  const dbName='assessment_test_'+randomUUID().replaceAll('-','');
  await mongoose.connect('mongodb://127.0.0.1:27017/'+dbName,{serverSelectionTimeoutMS:3000});
  t.after(async()=>{assert.equal(mongoose.connection.name,dbName);await mongoose.connection.dropDatabase();await mongoose.disconnect()});
  await Promise.all([Session.init(),LearningJourney.init(),LearningJourneyNode.init(),Evaluations.init()]);
  const studentId='test';
  const j=await LearningJourney.create({studentId,subjectId:'math',objective:'test'});
  for(const [conceptId,state] of Object.entries({origin:'learning',known:'clarity',master:'mastered',late:'not_assessed'}))
    await LearningJourneyNode.create({journeyId:j.id,conceptId,order:1,state});
  await Session.create({id:'assessment',studentId,conceptId:'origin',journeyNodeId:'node',status:'started',
    conceptStateAtStart:'assessing',conceptStateAtEnd:'learning',teachingPlan:{content:'Assess'},
    planHistory:[{conceptId:'origin',conceptTitle:'Origin',plan}],rawHistory:turns});
  const nativeFetch=globalThis.fetch;
  let calls=0;
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    assert.ok(url.startsWith('https://generativelanguage.googleapis.com/'));
    calls++;
    assert.ok(!opts.body.includes('Later teaching'));
    await LearningJourneyNode.updateOne({conceptId:'late'},{$set:{state:'learning'}});
    const evaluations=[...['origin','graph','known','master','late'].map(id=>finding(id)),finding('partial','partial'),
      finding('foundation','demonstrated','outline-1')];
    return Response.json({candidates:[{content:{parts:[{text:JSON.stringify({evaluations})}]}}]});
  });
  process.env.GEMINI_API_KEY='mock';
  const app=express();app.use(express.json());
  registerAssessments(app,'',()=>true,async()=>context);
  const server=app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port;
  const post=async(force=false)=>{
    const r=await nativeFetch(base+'/assessments/evaluate',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({sessionId:'assessment',assessmentNodeId:'origin',topicId:'topic',force})});
    assert.equal(r.status,200);return r.json();
  };
  await Promise.all([post(),post()]);
  const saved=await post();
  assert.equal(calls,1);
  assert.equal(saved.results.length,8);
  const states=Object.fromEntries((await LearningJourneyNode.find().lean()).map(n=>[n.conceptId,n.state]));
  assert.deepEqual(states,{origin:'learning',known:'clarity',master:'mastered',late:'learning',graph:'needs_learning',foundation:'clarity'});
  assert.equal(await LearningJourney.countDocuments(),2);
  await post(true);
  assert.equal(calls,2);
  assert.equal(await Evaluations.countDocuments(),1);
  const evidence=await (await nativeFetch(base+'/sessions/assessment/assessment')).json();
  assert.equal(evidence.attempts[0].conversation[1].content,'Unsure');
});
