import {beforeEach,it,expect,vi} from 'vitest';
import {makeCtx,makeSession} from './fixtures.js';
import {TurnEngine} from '../engine.js';
import type {ToolRegistry} from '../tools/index.js';
import type {Skill} from '../skills.js';

const {create,output}=vi.hoisted(()=>{
  const output={text:'speak: Let’s build on that substitution.',fail:false};
  const create=vi.fn((_config:unknown)=>({sendMessageStream:async function*(){
    if(output.fail)throw new Error('stream interrupted');
    yield {text:output.text,functionCalls:[]};
  }}));
  return {create,output};
});
vi.mock('@google/genai',()=>({GoogleGenAI:class{chats={create};}}));

const observation='Q2 was evaluated correctly as 18.';
const engine=new TurnEngine({forSkill:()=>[]} as unknown as ToolRegistry,'Base');
const skill={tools:[],prompt:()=> 'Teach the next step'} as unknown as Skill;
beforeEach(()=>{
  create.mockClear();
  output.text='speak: Let’s build on that substitution.';
  output.fail=false;
});

async function respond(pending:string,resumed=false){
  const ctx=makeCtx({session:{...makeSession(),observationToStartWith:pending}});
  for await(const _ of engine.run(skill,ctx,{resumed})){}
  return ctx.session.observationToStartWith;
}

it.each([false,true])('consumes the opening once and persists a clearable value (resumed=%s)',async resumed=>{
  const saved=await respond(observation,resumed);
  expect(saved).toBe('');
  await respond(saved!,true);
  const prompts=create.mock.calls.map(([config])=>(config as any).config.systemInstruction);
  expect(prompts).toHaveLength(2);
  expect(prompts[0]).toContain(observation);
  expect(prompts[0]).toContain('Before starting the next learning activity');
  expect(prompts[1]).not.toContain(observation);
  expect(prompts[1]).not.toContain('Before starting the next learning activity');
});

it('keeps the observation available after an empty turn or interrupted stream',async()=>{
  output.text=' ';
  expect(await respond(observation)).toBe(observation);
  const ctx=makeCtx({session:{...makeSession(),observationToStartWith:observation}});
  output.fail=true;
  await expect(async()=>{for await(const _ of engine.run(skill,ctx)){} }).rejects.toThrow();
  expect(ctx.session.observationToStartWith).toBe(observation);
});
