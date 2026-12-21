import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resourceData} from '../resources.mjs';
test('legacy model URLs resolve from library manifests',async()=>{
 const catalog=JSON.parse((await resourceData('/interactive-models/catalog.json')).data);
 assert.deepEqual(catalog.models.map(m=>m.id),['cuboid-volume-01','function-graph','linear-equation','linear-equations-explorer','linear-equations-pair','plane-reflection','plane-refraction','spherical-mirror','svg']);
 for(const model of catalog.models){
  const manifest=JSON.parse((await resourceData('/interactive-models/'+model.manifest)).data);
  assert.equal(manifest.id,model.id);
 }
});
test('resources do not expose implementation or parent files',async()=>{
 assert.equal(await resourceData('/interactive-models/function-graph/index.ts'),null);
 assert.equal(await resourceData('/interactive-models/function-graph/../unit-cubes/manifest.json'),null);
 assert.equal(await resourceData('/interactive-models/missing/manifest.json'),null);
});
