import {it,expect} from 'vitest';
import {InputParser} from '../medium/modalities/input/parser.js';
import {CanvasMedium} from '../medium/canvas.js';
import {buildModelPrompt} from '../learning/modelPrompt.js';
it('loads optics and existing graph guidance from the shared diagram library',()=>{
 const prompt=buildModelPrompt(['plane-reflection','spherical-mirror','plane-refraction','function-graph']);
 for(const id of ['plane-reflection','spherical-mirror','plane-refraction','function-graph'])expect(prompt).toContain('model: '+id);
 expect(prompt).toContain('/object-distance: 15');
});
it('records assistance and rejects invalid optics submissions',async()=>{
 const parser=new InputParser(CanvasMedium.create());
 const activity={type:'optics-attempt' as const,model:'spherical-mirror',activityId:'mirror-1',answer:-30,correct:true,assisted:true,config:{kind:'spherical-mirror','object-distance':15,'focal-length':10}};
 expect((await parser.parse({activity})).text).toContain('"assisted":true');
 await expect(parser.parse({activity:{...activity,answer:NaN}})).rejects.toThrow('Invalid optics');
 await expect(parser.parse({activity:{...activity,model:'unknown'}})).rejects.toThrow('Invalid optics');
});
