import {it,expect} from 'vitest';
import {buildPlanFromMarkdown} from '../learning/plan-builder-v2.js';
import {presetPrompt,resolveDiagram} from '../learning/diagramPresets.js';
import {CanvasMedium} from '../medium/canvas.js';
import {InputParser} from '../medium/modalities/input/parser.js';
import {OutputParser} from '../medium/modalities/output/parser.js';

const setup='# Diagram: pencils\nmodel: linear-equations-pair\n/line1: x + 2y = 8\n/line2: 2x - 3y = 2\n/axis-labels: pencils,pens\n/quadrant: first';
const command='model: @pencils\n/action: ask-intersection';
it('resolves a short live command into the authored graph and reads the answer',async()=>{
 const plan=buildPlanFromMarkdown(setup+'\n\n## 1 (Find the solution)\n'+command);
 expect(plan.models).toEqual([]);
 expect(presetPrompt(plan.diagrams!)).toContain('@pencils');
 const medium=CanvasMedium.create(),parser=new OutputParser(medium);
 const results=[];
 for await(const e of parser.parse({type:'text_chunk',content:command}))results.push(resolveDiagram(e,plan.diagrams));
 for await(const e of parser.parse({type:'text',content:command}))results.push(resolveDiagram(e,plan.diagrams));
 expect(results).toEqual([{type:'model',content:'linear-equations-pair',attrs:{line1:'x + 2y = 8',line2:'2x - 3y = 2','axis-labels':'pencils,pens',quadrant:'first',action:'ask-intersection',id:'pencils'}}]);
 const input=await new InputParser(medium).parse({activity:{type:'graph-intersection',model:'linear-equations-pair',activityId:'pencils',answer:'point',correct:true,x:4,y:2}});
 expect(input.text).toContain('"x":4,"y":2');
});
it('rejects unknown names, unsupported actions, duplicate setups and configuration overrides',()=>{
 for(const plan of [setup+'\n'+setup+'\n## 1',setup+'\n## 1\n'+command.replace('pencils','other'),setup+'\n## 1\n'+command.replace('ask-intersection','ask')])expect(()=>buildPlanFromMarkdown(plan)).toThrow();
 expect(()=>resolveDiagram({type:'model',content:'@pencils',attrs:{line1:'x=3'}},buildPlanFromMarkdown(setup+'\n## 1').diagrams)).toThrow();
});
