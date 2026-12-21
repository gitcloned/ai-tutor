import {it,expect,vi} from 'vitest';
import {makeSession,CONCEPT_COMPLETING_SOLUTIONS} from './fixtures.js';
const {get,post,cmsGet}=vi.hoisted(()=>({get:vi.fn(),post:vi.fn(),cmsGet:vi.fn()}));
vi.mock('../api.js',()=>({lp:{get,post,patch:vi.fn()},cms:{get:cmsGet}}));
import {buildContext} from '../context.js';
it('restores the saved learning steps and skips a newer session from the wrong phase',async()=>{
 const concept=CONCEPT_COMPLETING_SOLUTIONS;
 const plan:any[]=[{id:'video',type:'step',status:'done',content:{instruction:'Watch video'}},{id:'practice',type:'step',status:'in_progress',content:{instruction:'Solve problem'}}];
 const session={...makeSession(),id:'resume-me',conceptId:concept.id,journeyNodeId:'node',status:'started',conceptStateAtStart:'learning',planHistory:[{conceptId:concept.id,conceptTitle:concept.title,plan,startedAt:'2026-10-03'}]};
 cmsGet.mockResolvedValue(concept);
 get.mockImplementation(async(path:string)=>path.startsWith('/journey-nodes/')?{id:'node',journeyId:'journey',conceptId:concept.id,state:'learning'}:path.includes('/sessions?')?[{...session,id:'wrong-phase',conceptStateAtStart:'assessing'},session]:[]);
 const ctx=await buildContext('student',concept.id,'node');
 expect(ctx.session.id).toBe('resume-me');expect(ctx.plan).toEqual(plan);expect(ctx.plan[0].status).toBe('done');expect(post).not.toHaveBeenCalled();
});
it('starts mastery in the completed teaching notebook',async()=>{
 const concept=CONCEPT_COMPLETING_SOLUTIONS;
 cmsGet.mockResolvedValue(concept);
 get.mockImplementation(async(path:string)=>path.startsWith('/journey-nodes/')?{id:'node',journeyId:'journey',conceptId:concept.id,state:'clarity'}:path.includes('/sessions?')?[{...makeSession(),id:'teaching',journeyNodeId:'node',status:'completed',notebookId:'original-notebook'}]:[]);
 post.mockResolvedValue({...makeSession(),id:'practice',conceptStateAtStart:'mastering',planHistory:[]});
 const ctx=await buildContext('student',concept.id,'node');
 expect(ctx.journeyNode.state).toBe('mastering');
 expect(ctx.session.notebookId).toBe('original-notebook');
});

it('starts a fresh Learn session from needs_learning and keeps the diagnosis if the plan is missing',async()=>{
 const concept=CONCEPT_COMPLETING_SOLUTIONS;
 const node={id:'node',journeyId:'journey',conceptId:concept.id,state:'needs_learning'};
 get.mockImplementation(async(path:string)=>path.startsWith('/journey-nodes/')?node:[]);
 cmsGet.mockResolvedValueOnce({...concept,garagePlans:[]});
 await expect(buildContext('student',concept.id,'node')).rejects.toThrow(/no saved Garage learn/i);
 expect(node.state).toBe('needs_learning');
 cmsGet.mockResolvedValueOnce({...concept,garagePlans:[
   {nodeId:concept.id,phase:'assess',markdown:'## 1 (Probe)\nAssess again'},
   {nodeId:concept.id,phase:'learn',markdown:'## 2 (Lesson)\nTeach graphing'},
 ]});
 post.mockImplementationOnce(async(_path:string,body:any)=>({...makeSession(),...body,id:'lesson',planHistory:[]}));
 const ctx=await buildContext('student',concept.id,'node');
 expect(ctx.journeyNode.state).toBe('learning');
 expect(ctx.session.conceptStateAtStart).toBe('learning');
 expect(ctx.plan[0].id).toBe('2');
});
