import test from 'node:test';
import assert from 'node:assert/strict';
import {validateOutcomeLinks,validateOutcomeShape} from './outcomes.js';
import {dependencyOverview} from './dependencies.js';
const item={id:'one',text:'Form a pair'};
const topic={id:'t',title:'Topic',kind:'chapter',learningOutcomes:[item,{id:'two',text:'Solve'}]};
const mapping={outcomeId:'one',indicators:[{id:'a',text:'Names both variables'}]};
const child={id:'c',title:'Concept',kind:'concept',parentId:'t',outline:'## Learning objectives\n- Old',outcomeMappings:[mapping]};
const nodes=[topic,child];
test('selected outcomes follow topic renames and override outline summaries',()=>{
  for(const n of nodes){
    assert.deepEqual(validateOutcomeShape(n),[]);
    assert.deepEqual(validateOutcomeLinks(n,nodes),[]);
  }
  assert.deepEqual(dependencyOverview({nodes,plans:[]}).outcomes,{t:['Form a pair','Solve'],c:['Form a pair']});
  const renamed={...topic,learningOutcomes:[{...item,text:'Updated'}]};
  assert.deepEqual(dependencyOverview({nodes:[renamed,child],plans:[]}).outcomes.c,['Updated']);
  assert.equal(dependencyOverview({nodes:[topic,{...child,outcomeMappings:[]}],plans:[]}).outcomes.c,undefined);
});
test('protect mapped outcomes and direct parent scope',()=>{
  assert.ok(validateOutcomeLinks({...child,parentId:'another'},nodes).length);
  assert.ok(validateOutcomeLinks({...topic,learningOutcomes:[]},nodes).length);
  assert.ok(validateOutcomeLinks({...child,outcomeMappings:[{...mapping,outcomeId:'missing'}]},nodes).length);
});
test('reject malformed indicators, duplicate IDs and wrong node kinds',()=>{
  for(const invalid of [{...topic,learningOutcomes:[item,item]},{...child,outcomeMappings:[mapping,mapping]},
    {...child,outcomeMappings:[{...mapping,indicators:[{id:'x',text:'  '}]}]},
    {...topic,groupType:'unit'},{...child,learningOutcomes:[item]}])assert.ok(validateOutcomeShape(invalid).length);
});
