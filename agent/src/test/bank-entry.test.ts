import {it,expect,vi} from 'vitest';
import {makeCtx} from './fixtures.js';
import {SkillLoader} from '../skills.js';
import {ToolRegistry} from '../tools/index.js';
import {get_next_step,update_step} from '../tools/plan.js';
import {get_next_question} from '../tools/question.js';
import {loadPractice} from '../context.js';
import {buildPlanFromMarkdown} from '../learning/plan-builder-v2.js';
import {stepPresentation} from '../learning/stepPresentation.js';
import {CS} from '../types.js';
import {TurnEngine} from '../engine.js';

const {send}=vi.hoisted(()=>({send:vi.fn()}));
vi.mock('@google/genai',()=>({GoogleGenAI:class{chats={create:()=>({sendMessageStream:send})};}}));
vi.mock('../api.js',()=>({lp:{patch:vi.fn().mockResolvedValue({})}}));

async function lesson(source:string){
 const ctx=makeCtx();
 const markdown='## 0 (Welcome)\nChoose a worksheet or questions.\n## 1 (Worksheet)\nReview the upload.\n## 2 (Questions)\n'+source+'\nApply rubric.\n## 3\nFinish.';
 const questions=['linear','pairs'].map(id=>({id,stem:id+'?',idealAnswer:'KEY '+id,hints:['HINT'],stepsToSolve:['PRIVATE'],type:'open'}));
 ctx.session.garagePreview={id:'preview',nodeId:ctx.concept.id,phase:'assess',markdown,questions};
 ctx.plan=buildPlanFromMarkdown(markdown,questions).steps;
 ctx.practice=await loadPractice(CS.NOT_ASSESSED,ctx.concept.id,ctx.session,ctx.plan);
 return ctx;
}

it.each(['questions: assessing','Use `get_next_question` with `questions/assessing.json` as diagnostic material.'])('enters %s with one update and no extra read',async source=>{
 const ctx=await lesson(source);
 const registry=new ToolRegistry().add(update_step,get_next_question,get_next_step);
 const engine=new TurnEngine(registry,'Base');
 const skill=new SkillLoader('skills').get(CS.NOT_ASSESSED);
 send.mockReset().mockResolvedValueOnce([{functionCalls:[{name:'update_step',args:{id:'0',outcome:'done',nextStep:'2'}}]}])
   .mockResolvedValueOnce([{text:'question: end\nspeak: Try this first question.'}]);
 const events=[];
 for await(const event of engine.run({...skill,tools:['update_step','get_next_question']},ctx))events.push(event);
 expect(events.filter(e=>e.type==='tool_call').map(e=>e.name)).toEqual(['update_step']);
 const presentations=events.flatMap(e=>e.type==='event'&&e.event.type==='step-changed'?[e.event]:[]);
 expect(presentations[0]).not.toHaveProperty('question');
 expect(presentations[1].question).toEqual({id:'linear',stem:'linear?'});
 expect(presentations[1].practice).toBeNull();
 const next=send.mock.calls[1][0].message[0].functionResponse.response.nextStep;
 expect(next.content.displayedQuestion.idealAnswer).toBe('KEY linear');
 expect(JSON.stringify(next)).not.toMatch(/PRIVATE|HINT|get_next_question/);
 expect(skill.prompt(ctx)).toContain('KEY linear');
 expect(ctx.practice?.progress).toEqual([]);
 const result=await get_next_question.run({outcome:'pass'},ctx);
 expect(stepPresentation(ctx,undefined,result).question?.id).toBe('pairs');
 expect(skill.prompt(ctx)).toContain('KEY pairs');
 expect(skill.prompt(ctx)).not.toContain('KEY linear');
 await update_step.run({id:'2',outcome:'done',nextStep:'3'},ctx);
 expect(stepPresentation(ctx,undefined,null)).not.toHaveProperty('question');
});

it('keeps the worksheet branch separate and advances the bank with outcome alone',async()=>{
 const ctx=await lesson('questions: assessing');
 await update_step.run({id:'0',outcome:'done',nextStep:'1'},ctx);
 expect(stepPresentation(ctx)).not.toHaveProperty('question');
 await update_step.run({id:'1',outcome:'done',nextStep:'2'},ctx);
 expect(Object.keys(get_next_question.schema.properties as object)).toEqual(['outcome']);
 const content=await get_next_question.run({outcome:'fail'},ctx);
 ctx.session.rawHistory.push({role:'tool_result',name:'get_next_question',content,timestamp:''});
 expect(stepPresentation(ctx).question).toEqual({id:'pairs',stem:'pairs?'});
 expect(new SkillLoader('skills').get(CS.ASSESSING).prompt(ctx)).toContain('KEY pairs');
});
