import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveTeachers, initialTeachers } from './teachers.js';
import { validateShape, validateLinks } from './validation.js';

const group = {id:'group',title:'Group',kind:'chapter',progressionId:'p',teacherIds:['sumeet-sir','khan-sir']};
const node = {id:'n',title:'N',kind:'chapter',progressionId:'p',parentId:'group',resources:[],prerequisites:[],phases:[],order:0};
test('nearest assignment wins, clearing restores inheritance and unmapped roots use Khan',()=>{
  const resolve=(teacherIds:string[])=>resolveTeachers({...node,teacherIds},[group],initialTeachers);
  assert.equal(resolve([]).sourceNodeId,group.id);
  assert.equal(resolve([]).teacher.avatar,null);
  assert.deepEqual(resolve([]).effective.map(t=>t.id),group.teacherIds);
  assert.equal(resolve(['khan-sir']).teacher.id,'khan-sir');
  assert.equal(resolveTeachers(node,[],initialTeachers).teacher.id,'khan-sir');
  assert.throws(()=>resolveTeachers({...node,parentId:'n'},[{...node,parentId:'n'}],initialTeachers),/Cycle/);
});
test('reject duplicate, missing and malformed references and nonlocal avatars',()=>{
  const all={nodes:[group],teachers:initialTeachers,progressions:[{id:'p',title:'P'}],plans:[],objectives:[],resources:[],concepts:[]};
  assert.match(validateLinks('nodes',{...node,teacherIds:['missing']},all).join(),/Missing teachers/);
  for(const teacherIds of [['a','a'],null,123])assert.match(validateShape('nodes',{...node,teacherIds}).join(),/teacherIds/);
  for(const t of initialTeachers)assert.deepEqual(validateShape('teachers',t),[]);
  assert.match(validateShape('teachers',{...initialTeachers[0],avatar:'https://example.org/x.png'}).join(),/sprite/);
});

import {decodeSprite} from './sprites.js';
import {readFileSync} from 'node:fs';

test('voice config requires a supported provider, model and voice ID or legacy alias',()=>{
  const valid={provider:'inworld',model:'inworld-tts-2',voiceId:'custom-id'};
  const check=(voice:unknown)=>validateShape('teachers',{...initialTeachers[0],voice});
  assert.deepEqual(check(valid),[]);
  assert.deepEqual(check({...valid,voiceId:'',alias:'khan'}),[]);
  for (const patch of [{provider:'other'},{model:''},{voiceId:''},{apiKey:'secret'}]) assert.ok(check({...valid,...patch}).length);
});

test('sprite uploads use content addresses and reject non-PNG and non-square inputs',()=>{
  const png=readFileSync(new URL('../../../../../canvas/public/images/coach/coach-sprites.png',import.meta.url));
  const load=()=>decodeSprite('data:image/png;base64,'+png.toString('base64'));
  const sprite=load()!;
  assert.match(sprite.file,/^[a-f0-9]{64}\.png$/);
  assert.equal(load()?.file,sprite.file);
  assert.deepEqual(validateShape('teachers',{...initialTeachers[0],avatar:'/garage/sprites/'+sprite.file}),[]);
  png.writeUInt32BE(1000,16);
  assert.equal(load(),null);
  assert.equal(decodeSprite('data:image/png;base64,AAAA'),null);
});
