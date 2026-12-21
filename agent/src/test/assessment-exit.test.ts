import {beforeEach,expect,it,vi} from 'vitest';
import {evaluateOnExit} from '../learning/assessmentExit.js';
import {makeCtx,makeNode} from './fixtures.js';
import {lp} from '../api.js';
vi.mock('../api.js',()=>({lp:{evaluateAssessment:vi.fn(()=>new Promise(()=>{}))}}));
beforeEach(()=>vi.clearAllMocks());

function setup(){
  const ctx=makeCtx({journeyNode:makeNode({state:'assessing',topicId:'topic'})});
  ctx.concept={...ctx.concept,topic:'topic'};
  ctx.plan=[{id:'1',status:'done',outcome:'fail',type:'step',ifCorrect:null,ifWrong:null,content:{}}];
  ctx.session.rawHistory=[{role:'student',content:'Not sure',timestamp:new Date().toISOString()}];
  return ctx;
}
it('captures the assessment before teaching and does not await the POST',async()=>{
  const ctx=setup();
  const change=evaluateOnExit(async(_,current)=>{
    current.journeyNode.state='learning';
    current.plan=[];
    return {ok:true};
  });
  await change({},ctx);
  expect(lp.evaluateAssessment).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    topicId:'topic',sessionId:ctx.session.id,snapshot:{plan:[expect.objectContaining({id:'1'})],turns:ctx.session.rawHistory},
  }));
});
it('ignores ordinary steps, aborted previews and temporary assessment detours',async()=>{
  const ctx=setup();
  await evaluateOnExit(async()=>({ok:true}))({},ctx);
  await evaluateOnExit(async()=>({previewStopped:true}))({},ctx);
  await evaluateOnExit(async(_,c)=>{
    c.session.resumeFromStep='1';
    c.session={...c.session,id:'other'};
    return {ok:true};
  })({},ctx);
  expect(lp.evaluateAssessment).not.toHaveBeenCalled();
});
it('a failed POST cannot interrupt an assessment exit',async()=>{
  const ctx=setup();
  const log=vi.spyOn(console,'error').mockImplementation(()=>{});
  vi.mocked(lp.evaluateAssessment).mockRejectedValueOnce(Error('offline'));
  const done=await evaluateOnExit(async(_,c)=>{c.journeyNode.state='clarity';return {ok:true};})({},ctx);
  expect(done).toEqual({ok:true});
  expect(log).toHaveBeenCalled();
  log.mockRestore();
});
it('keeps the source assessment when starting a different concept',async()=>{
  const ctx=setup();
  const source=ctx.session.id;
  const node=ctx.concept.id;
  await evaluateOnExit(async(_,c)=>{
    c.session={...c.session,id:'destination',rawHistory:[]};
    c.concept={...c.concept,id:'next'};
    c.plan=[];
    return {ok:true};
  })({},ctx);
  expect(lp.evaluateAssessment).toHaveBeenCalledWith(expect.objectContaining({
    sessionId:source,assessmentNodeId:node,snapshot:expect.objectContaining({
      turns:[expect.objectContaining({content:'Not sure'})],
    }),
  }));
});
