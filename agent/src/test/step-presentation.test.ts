import {it,expect,vi} from 'vitest';
vi.mock('../api.js',()=>({lp:{patch:vi.fn().mockResolvedValue({})}}));
import {PracticeExercise} from '../learning/practiceExercise.js';
import {stepPresentation} from '../learning/stepPresentation.js';
import {makeCtx} from './fixtures.js';
it('sends public practice metadata only for an active practice step, including on resume',async()=>{
 const ctx=makeCtx();ctx.plan=[{id:'p',type:'practice',status:'in_progress',content:{}} as any];
 ctx.practice=new PracticeExercise([{id:'q1',type:'open',stem:'Solve this',score:3,timeSeconds:60,idealAnswer:'SECRET',hints:['SECRET'],stepsToSolve:['SECRET']},{id:'q2',type:'open',stem:'Next',score:2}],[],ctx.session.id);
 const event=stepPresentation(ctx);
 expect(event.practice).toMatchObject({index:1,total:2,earnedPoints:0,question:{id:'q1',stem:'Solve this',points:3,timeSeconds:60}});
 expect(JSON.stringify(event)).not.toContain('SECRET');
 await ctx.practice.next('pass');
 expect(stepPresentation(ctx).practice).toMatchObject({index:2,earnedPoints:3});
 await ctx.practice.next();expect(stepPresentation(ctx).practice?.earnedPoints).toBe(3);
 ctx.practice=new PracticeExercise([{id:'q1',type:'open',score:3},{id:'q2',type:'open',score:2}],ctx.practice.progress,ctx.session.id);
 expect(stepPresentation(ctx).practice).toMatchObject({index:2,earnedPoints:3});
 ctx.plan[0].type='step';expect(stepPresentation(ctx).practice).toBeNull();
});
it('does not award points for uncertainty or failure',async()=>{
 const exercise=new PracticeExercise([{id:'a',type:'open',score:2},{id:'b',type:'open',score:3}],[],'s');
 await exercise.next('not_sure');await exercise.next('fail');expect(exercise.presentation.earnedPoints).toBe(0);
});

import {buildConceptPlan} from '../learning/stateManagement.js';
import {loadPractice} from '../context.js';
import {CS} from '../types.js';
import {update_step} from '../tools/plan.js';
import {SkillLoader} from '../skills.js';
it('displays an attached card on a normal update, keeping evaluation and practice separate',async()=>{
 const ctx=makeCtx();
 const card={id:'taxi',type:'open',stem:'Taxi fare?',illustration:{assetId:'taxi-fare',displayAfter:1.5},score:5,timeSeconds:10,idealAnswer:'SECRET answer',stepsToSolve:['SECRET working']};
 const saved={id:'assess',nodeId:ctx.concept.id,phase:'assess',questions:[card],markdown:'## 0 (Welcome)\nGreet\n## 1 (Taxi)\n\nquestion: taxi\nWait for the answer.\n## 2\nContinue'};
 ctx.session.garagePreview=saved;
 ctx.plan=buildConceptPlan({...ctx.concept,garagePreview:saved},CS.NOT_ASSESSED).plan;
 ctx.practice=await loadPractice(CS.NOT_ASSESSED,ctx.concept.id,ctx.session,ctx.plan);
 expect(ctx.practice).toBeUndefined();
 expect(stepPresentation(ctx)).not.toHaveProperty('question');
 await update_step.run({id:'0',outcome:'done',nextStep:'1'},ctx);
 const event=stepPresentation(ctx);
 expect(event).toMatchObject({step:{id:'1',type:'step'},practice:null,question:{id:'taxi',stem:'Taxi fare?',illustration:{assetId:'taxi-fare',displayAfter:1.5}}});
 expect(JSON.stringify(event)).not.toMatch(/SECRET|score|timeSeconds/);
 expect(new SkillLoader('skills').get(CS.NOT_ASSESSED).prompt(ctx)).toContain('SECRET answer');
 expect(ctx.plan[1].content.instruction).toBe('Wait for the answer.');
 await update_step.run({id:'1',outcome:'pass',nextStep:'2'},ctx);
 expect(stepPresentation(ctx)).not.toHaveProperty('question');
});

import {get_next_question} from '../tools/question.js';
it.each([CS.NOT_ASSESSED,CS.ASSESSING])('displays a legacy bank only after a read in %s and restores the same public stem',async state=>{
 const ctx=makeCtx();
 ctx.journeyNode.state=state;
 ctx.plan=[{id:'2',type:'step',status:'in_progress',content:{},ifCorrect:null,ifWrong:null}];
 const first={id:'linear',type:'open',stem:'Which equations are linear?',idealAnswer:'SECRET',score:1};
 ctx.practice=new PracticeExercise([first,{...first,id:'pairs',stem:'Find two pairs.'}],[],ctx.session.id);
 const read=async(args:Record<string,unknown>)=>{
  const result=await get_next_question.run(args,ctx);
  ctx.session.rawHistory.push({role:'tool_result',name:'get_next_question',content:result,timestamp:new Date().toISOString()});
  return stepPresentation(ctx,undefined,result);
 };
 expect(stepPresentation(ctx)).not.toHaveProperty('question');
 const card=await read({});
 expect(card.question).toEqual({id:first.id,stem:first.stem});
 expect(card.practice).toBeNull();
 expect(stepPresentation(ctx)).toEqual(card);
 expect(await read({})).toEqual(card);
 expect((await read({outcome:'pass'})).question?.id).toBe('pairs');
 expect(await read({outcome:'fail'})).not.toHaveProperty('question');
 expect(stepPresentation(ctx)).not.toHaveProperty('question');
});

it('presents the returned diagnostic question and clears the read on a step change',async()=>{
 const ctx=makeCtx();
 ctx.plan=[{id:'2',type:'step',status:'in_progress',content:{},ifCorrect:null,ifWrong:null}];
 ctx.practice=new PracticeExercise([{id:'a',type:'open',stem:'First'},{id:'b',type:'open',stem:'Second'}],[],ctx.session.id);
 const result=await get_next_question.run({outcome:'fail'},ctx);
 expect(stepPresentation(ctx,undefined,result).question).toEqual({id:'b',stem:'Second'});
 expect(ctx.practice.currentQuestion?.id).toBe('b');
 const content=await get_next_question.run({},ctx);
 ctx.session.rawHistory.push({role:'tool_result',name:'get_next_question',content,timestamp:''});
 expect(stepPresentation(ctx).question?.id).toBe('b');
 ctx.session.rawHistory.push({role:'tool_result',name:'update_step',content:{ok:true},timestamp:''});
 expect(stepPresentation(ctx)).not.toHaveProperty('question');
});
