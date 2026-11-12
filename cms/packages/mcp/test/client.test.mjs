import test from 'node:test';
import assert from 'node:assert/strict';
import {GarageClient} from '../src/shared/client.mjs';
test('updates reject stale versions before issuing writes',async()=>{
 const api=new GarageClient();api.get=async()=>({id:'a',updatedAt:'new',title:'Original'});let wrote=false;api.request=async()=>{wrote=true;};
 await assert.rejects(api.update('nodes','a',{title:'Changed'},'old'),/Conflict/);assert.equal(wrote,false);
});
test('updates preserve unrelated fields and forward optimistic concurrency',async()=>{
 const api=new GarageClient();api.get=async()=>({id:'a',title:'Original',updatedAt:'v1',resources:['r']});api.request=async(route,method,body)=>({route,method,body});
 const r=await api.update('nodes','a',{outline:'New'},'v1');assert.deepEqual(r.body.resources,['r']);assert.equal(r.body.updatedAt,'v1');assert.equal(r.body.outline,'New');
 await assert.rejects(api.update('nodes','a',{id:'b'},'v1'),/cannot change/);
});
test('workspace rejects accidental live database configuration',async()=>{const api=new GarageClient();api.request=async()=>({database:'prodigy'});await assert.rejects(api.workspace(),/isolated/);});
