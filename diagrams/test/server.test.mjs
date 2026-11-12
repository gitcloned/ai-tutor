import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resourceServer} from '../server.mjs';
test('production server supports deep links and legacy resources',async(t)=>{
 const server=resourceServer();
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const base='http://127.0.0.1:'+server.address().port;
 for(const path of ['/','/diagrams/function-graph']){
  const res=await fetch(base+path);
  assert.equal(res.status,200);
  assert.match(await res.text(),/id="root"/);
 }
 const resource=await fetch(base+'/interactive-models/cuboid-volume-01/manifest.json');
 assert.equal((await resource.json()).id,'cuboid-volume-01');
 assert.equal((await fetch(base+'/server.mjs')).status,404);
});
