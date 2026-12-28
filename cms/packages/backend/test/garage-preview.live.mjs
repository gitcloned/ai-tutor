// node --import tsx --test test/garage-preview.live.mjs in cms/packages/backend
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import mongoose from 'mongoose';
import express from 'express';

test('desktop snapshots are single-use and device grants follow one saved plan until expiry',async t=>{
  const name='garage_preview_test_'+randomUUID().replaceAll('-','');
  process.env.CONTENT_GARAGE_DB_NAME=name;
  const {garage,initializeGarage}=await import('../src/garage/routes.ts');
  await mongoose.connect('mongodb://127.0.0.1:27017/'+name);
  t.after(async()=>{
    await mongoose.connection.getClient().db(name).dropDatabase();
    await mongoose.disconnect();
  });
  await initializeGarage();
  const db=mongoose.connection.db;
  const nodes=['start','other'].map(id=>({id,slug:id,kind:'concept',title:id,progressionId:'p',parentId:null,phases:['learn'],prerequisites:[]}));
  await db.collection('garage_nodes').insertMany(nodes);
  const plans=db.collection('garage_plans');
  const original='## 1 (Introduction)\n\nFirst version.';
  await plans.insertOne({id:'lesson',title:'Lesson',phase:'learn',nodeId:'start',markdown:original,questionResources:[]});
  const app=express();
  app.use(express.json(),garage);
  const server=app.listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await once(server,'listening');
  async function post(path,body={},status=200){
    const response=await fetch('http://127.0.0.1:'+server.address().port+path,{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
    });
    assert.equal(response.status,status);
    return response.json();
  }
  const redeem=(ticket,status)=>post('/preview-tickets/redeem',{ticket},status);
  const device='/plans/lesson/device-ticket';
  const desktop=await post('/plans/lesson/preview-ticket');
  const qr=await post(device);
  assert.ok(Date.parse(qr.expiresAt)>Date.now());
  assert.equal((await redeem(qr.ticket)).markdown,original);
  const update=markdown=>plans.updateOne({id:'lesson'},{$set:{markdown}});
  await update('## 1 (Introduction)\n\nSecond version.');
  assert.match((await redeem(qr.ticket)).markdown,/Second version/);
  assert.equal((await redeem(desktop.ticket)).markdown,original);
  await redeem(desktop.ticket,403);
  await redeem('lesson',403);
  await update(original+'\nredirect: other');
  await redeem(qr.ticket,409);
  const warning=await post(device);
  assert.ok(warning.warnings.length);
  assert.equal(warning.ticket,undefined);
  const approved=await post(device,{acceptedWarnings:warning.warnings});
  assert.equal((await redeem(approved.ticket)).id,'lesson');
  await db.collection('garage_preview_tickets').updateOne({ticket:approved.ticket},{$set:{expiresAt:new Date(0)}});
  await redeem(approved.ticket,403);
});
