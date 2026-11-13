import {it,expect} from 'vitest';
import {buildConceptPlan} from '../learning/stateManagement.js';
import {CS,type Concept} from '../types.js';
it('uses the captured Garage markdown rather than the file plan',()=>{
 const concept:Concept={id:'5c41ad79-89bc-4632-8338-054edc413993',title:'Preview',garagePreview:{id:'plan',nodeId:'5c41ad79-89bc-4632-8338-054edc413993',phase:'learn',markdown:'## 1 (Introduction)\n\nGarage snapshot unique content.',questions:[]}};
 const result=buildConceptPlan(concept,CS.LEARNING);
 expect(JSON.stringify(result.plan)).toContain('Garage snapshot unique content.');
 expect(result.plan[0].id).toBe('1');
 expect(()=>buildConceptPlan(concept,CS.MASTERING)).toThrow('No saved Garage master plan');
});

it('follows Assess to Learn using the same snapshot and keeps other nodes available',()=>{
 const assess={id:'assess',nodeId:'a',phase:'assess',markdown:'## 1 (Check)\nAssess snapshot',questions:[]};
 const learn={id:'learn',nodeId:'a',phase:'learn',markdown:'## 1 (Teach)\nLearn snapshot',questions:[]};
 const other={id:'other',nodeId:'b',phase:'learn',markdown:'## 1 (Next)\nOther node snapshot',questions:[]};
 const snapshot={...assess,plans:[assess,learn,other]};
 expect(JSON.stringify(buildConceptPlan({id:'a',title:'A',garagePreview:snapshot},CS.LEARNING))).toContain('Learn snapshot');
 expect(JSON.stringify(buildConceptPlan({id:'b',title:'B',garagePreview:snapshot},CS.LEARNING))).toContain('Other node snapshot');
});
it('resolves legacy linear-equation prerequisite slugs without changing return steps',()=>{
 const concept:Concept={id:'graph',title:'Graph',garageAliases:{'ordered-pairs':'pair-uuid'},garagePlans:[{id:'p',nodeId:'graph',phase:'assess',markdown:'## 1 (Check)\nCheck pairs\n\n## 2 (Prerequisite)\nredirect: ordered-pairs\nmode: teach\nthen: 3\n\n## 3 (Return)\nContinue graphing',questions:[]}]};
 const plan=buildConceptPlan(concept,CS.ASSESSING).plan;
 expect(plan.find(s=>s.id==='2')?.content.conceptId).toBe('pair-uuid');
 expect(JSON.stringify(plan.find(s=>s.id==='2'))).toContain('3');
});
