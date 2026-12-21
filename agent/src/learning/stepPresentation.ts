import type {AgentContext} from '../context.js';
import type {PlanStep,Question} from '../types.js';
import {CS} from '../types.js';

export function activeStep(ctx:AgentContext){
 return ctx.plan.find(s=>s.status==='in_progress')??ctx.plan.find(s=>s.status==='pending');
}

export function diagnosticStep(ctx:AgentContext,step=activeStep(ctx)){
 return (ctx.journeyNode.state===CS.ASSESSING||ctx.journeyNode.state===CS.NOT_ASSESSED) &&
   step?.type==='step'&&!step.card ? step : undefined;
}

// Older compiled plans have no questionBank field. Match only their opening
// instruction, never a reference to another step inside a welcome or rubric.
const legacyBank=/^(?:use|call)\s+`?get_next_question(?:\(\))?`?\s+with\s+`?questions\/assessing\.json`?/i;

function lastRead(ctx:AgentContext):unknown{
 const history=ctx.session.rawHistory;
 for(let i=history.length-1;i>=0;i--){
  const entry=history[i];
  if(entry.role!=='tool_result')continue;
  if(entry.name==='update_step')break;
  if(entry.name==='get_next_question')return entry.content;
 }
}

export function resolveQuestion(ctx:AgentContext,step=activeStep(ctx),bankResult?:unknown){
 if(!step)return;
 if(step.card)return {kind:'authored' as const,question:step.card};
 const current=ctx.practice?.currentQuestion;
 if(!current)return;
 if(step.type==='practice')return {kind:'practice' as const,question:current};
 if(!current.stem?.trim()||!diagnosticStep(ctx,step))return;
 const read=(bankResult===undefined?lastRead(ctx):bankResult) as
   {done?:boolean;question?:{id:string}}|null;
 const fetched=read?.done===false&&read.question?.id===current.id;
 if(fetched||step.content.questionBank==='assessing'||legacyBank.test(String(step.content.instruction??'').trimStart()))
   return {kind:'bank' as const,question:current};
}

export function assessmentQuestion(question:Question){
 const {hints,stepsToSolve,writingHint,...evaluation}=question;
 return evaluation;
}

// Shared by the tool response and subsequent turns. Keep private evaluation
// details in the tutor context, never in the student-facing event.
export function tutorContent(ctx:AgentContext,step:PlanStep,entering=false,current=activeStep(ctx)){
 const content=step.content;
 if(step!==current)return step.card?{...content,displayedQuestion:step.card}:content;
 const display=resolveQuestion(ctx,step,entering?null:undefined);
 if(!display)return content;
 if(display.kind==='authored')return {...content,displayedQuestion:display.question};
 const question=display.kind==='bank'?assessmentQuestion(display.question):display.question;
 const instruction=String(content.instruction??'').trimStart().replace(legacyBank,'Use the displayed question');
 return {...content,instruction,displayedQuestion:question};
}

export function publicQuestion(question:NonNullable<PlanStep['card']>){
 const {id,stem,illustration,choices}=question;
 const mcq=question.type==='mcq'&&Array.isArray(choices)&&choices.length>=2&&choices.length<=8&&
   choices.every(text=>typeof text==='string'&&text.trim()&&text.length<=500);
 return {id,stem:stem??'',...(mcq?{type:'mcq' as const,choices,multiple:question.multiple===true}:{}),...(illustration?{illustration:{assetId:illustration.assetId,displayAfter:illustration.displayAfter}}:{})};
}

export function stepPresentation(ctx:AgentContext,earnedFor?:string,bankResult?:unknown){
 const step=activeStep(ctx);
 const display=resolveQuestion(ctx,step,bankResult);
 return {type:'step-changed' as const,sessionId:ctx.session.id,step:step?{id:step.id,type:step.type}:null,
   ...(earnedFor?{earnedFor}:{}),
   ...(display&&display.kind!=='practice'?{question:publicQuestion(display.question)}:{}),
   practice:step?.type==='practice'?ctx.practice?.presentation??null:null};
}
