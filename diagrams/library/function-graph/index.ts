import type {DiagramDefinition} from '../../types';
import Renderer from './Renderer';
import reference from './reference';
import {parseAttributes} from '../../syntax';
import {graphConfig} from './logic';
const defaults={equation:'y = 2*x + 1',action:'ask',targets:'0,2,3','x-range':'-5,9','y-range':'-2,10',snap:'1'};
const definition:DiagramDefinition={id:'function-graph',title:'Function graph',description:'Explore equations, plot coordinates and reveal the relationship between them.',size:{width:560,height:660},Renderer,defaults,fields:[{key:'equation',label:'Equation'},{key:'action',label:'Mode',type:'select',options:['ask','plot','explore']},{key:'targets',label:'Target x values'},{key:'x-range',label:'X range'},{key:'y-range',label:'Y range'},{key:'snap',label:'Snap interval'}],examples:[{title:'Plot three points',values:defaults},{title:'Explore a parabola',values:{...defaults,equation:'y = x^2',action:'explore',targets:''}}],actions:[{id:'reveal',title:'Reveal curve'},{id:'clear',title:'Clear points'}],reference,parseSyntax:source=>{const values={...defaults,...parseAttributes(source,"model: function-graph",Object.keys(defaults))};if(!["ask","plot","explore"].includes(values.action))throw new Error("Mode must be ask, plot or explore.");return {values};},validate:graphConfig,initial:()=>({points:[]}),syntax:v=>'model: function-graph\n'+Object.entries(v).map(([k,v])=>`/${k}: ${v}`).join('\n'),async act(action,config,state){return action==='reveal'?{config:{...config,mode:'plot'},state,values:{action:'plot'}}:{state:{...state,points:[]}};}};
export default definition;
