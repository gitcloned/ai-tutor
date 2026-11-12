import type {DiagramDefinition,Values} from '../types';
import type {DiagramReference} from '../reference';
import {parseAttributes} from '../syntax';
import {numberValue} from './physics';
import Renderer from './Renderer';

export type OpticsKind='plane-reflection'|'spherical-mirror'|'plane-refraction';
type Field={key:string;label:string;description:string;default:string;min?:number;max?:number;options?:string[]};
const common:Field[]=[
 {key:'mode',label:'Mode',description:'ask hides the solution and accepts an attempt; show reveals it; explore also allows changing the scene interactively.',default:'ask',options:['ask','show','explore']},
 {key:'normal',label:'Normal / axis',description:'Show the normal (or principal axis for a mirror). Turn off when asking the student to identify it.',default:'show',options:['show','hide']},
];
export const specs:Record<OpticsKind,{title:string;description:string;fields:Field[];examples:{title:string;values:Record<string,string>}[]}> = {
 'plane-reflection':{
  title:'Plane reflection',description:'Predict the reflected ray and investigate what happens when a mirror rotates.',
  fields:[
   {key:'angle-label',label:'Given angle reference',description:'Label the given angle from the surface or normal. The incidence parameter always measures from the original normal.',default:'surface',options:['surface','normal']},
   {key:'incidence',label:'Initial incidence (°)',description:'Angle of the fixed incident ray from the original normal, in degrees.',default:'50',min:0,max:85},
   {key:'rotation',label:'Mirror rotation (°)',description:'Clockwise rotation in this screen view. Incident ray stays fixed; the normal rotates with the mirror.',default:'0',min:-40,max:40},
  ],examples:[{title:'40° to the mirror surface',values:{incidence:'50'}},{title:'Rotate the mirror by 10°',values:{incidence:'50',rotation:'10'}},{title:'Head-on incidence',values:{incidence:'0'}}],
 },
 'spherical-mirror':{
  title:'Spherical mirrors',description:'Connect ray construction, signed distances and real or virtual images.',
  fields:[
   {key:'mirror',label:'Mirror',description:'Concave has negative f; convex has positive f. Light travels left to right before reflection.',default:'concave',options:['concave','convex']},
   {key:'focal-length',label:'Focal length magnitude (cm)',description:'Positive magnitude; the mirror type sets its Cartesian sign.',default:'10',min:1,max:100},
   {key:'object-distance',label:'Object distance (cm)',description:'Positive distance in front of the mirror. The displayed signed object coordinate is u = −distance.',default:'15',min:1,max:200},
   {key:'object-height',label:'Object height (cm)',description:'Height of the upright object above the principal axis.',default:'4',min:1,max:20},
  ],examples:[{title:'Real image: 15 cm, concave f = 10 cm',values:{}},{title:'Virtual image inside the focus',values:{'focal-length':'15','object-distance':'10'}},{title:'Convex rear-view mirror',values:{mirror:'convex','focal-length':'20','object-distance':'20'}},{title:'Object at the focus',values:{'object-distance':'10'}}],
 },
 'plane-refraction':{
  title:'Plane refraction',description:'Predict bending at a boundary using the normal and the two refractive indices.',
  fields:[
   {key:'n1',label:'Incident medium index',description:'Absolute refractive index above the boundary.',default:'1',min:1,max:3},
   {key:'n2',label:'Transmitted medium index',description:'Absolute refractive index below the boundary.',default:'1.5',min:1,max:3},
   {key:'incidence',label:'Angle of incidence (°)',description:'Angle measured from the normal in the incident medium.',default:'30',min:0,max:85},
  ],examples:[{title:'Air to glass at 30°',values:{}},{title:'Glass to air at 20°',values:{n1:'1.5',n2:'1',incidence:'20'}},{title:'Total internal reflection',values:{n1:'1.5',n2:'1',incidence:'50'}},{title:'Along the normal',values:{incidence:'0'}}],
 },
};

export function makeOptics(kind:OpticsKind):DiagramDefinition {
 const spec=specs[kind],fields=[...common,...spec.fields];
 const defaults=Object.fromEntries(fields.map(f=>[f.key,f.default]));
 const actions=[{id:'reveal-next',title:'Reveal next step'},{id:'reveal',title:'Reveal solution'},{id:'reset',title:'Reset attempt'}];
 const validate=(values:Record<string,string>)=>{
  const input={...defaults,...values};const config:Values={kind};
  for(const f of fields){
   if(f.options){if(!f.options.includes(input[f.key]))throw new Error(f.key+' must be '+f.options.join(', '));config[f.key]=input[f.key];}
   else config[f.key]=numberValue(input,f.key,f.min!,f.max!);
  }
  if(kind==='plane-reflection'&&(config.incidence-config.rotation<0||config.incidence-config.rotation>85))throw new Error('Keep the ray on the reflecting side: incidence − rotation must be 0° to 85°.');
  return config;
 };
 const syntax=(values:Record<string,string>)=>'model: '+kind+'\n'+Object.entries(values).map(([key,value])=>'/'+key+': '+value).join('\n');
 const reference:DiagramReference={
  command:'model: '+kind,
  note:'Ideal 2D geometric optics. Spherical mirrors use the paraxial approximation and Cartesian signs (incident light initially left to right). Ask mode hides the solution. Reveal is deliberate; changing scene parameters clears attempts. Numbers accept decimal notation.',
  attributes:[...fields.map(f=>({name:'/'+f.key,format:f.options?.join(' | ')??('number, '+f.min+' to '+f.max),description:f.description,example:'/'+f.key+': '+f.default,defaultValue:f.default})),{name:'/action',format:'reveal-next | reveal | reset',description:'Optional teaching action after configuring the scene. Studio Run starts fresh; canvas updates retain the scene for reveal actions.',example:'/action: reveal-next',defaultValue:'omitted'}],
  actions:[
   {literal:'reveal-next',description:kind==='spherical-mirror'?'Reveal the parallel ray, then the pole ray, then the image and measurements.':'Reveal the outgoing ray, then its measured answer.',example:'/action: reveal-next',scope:'Studio and lesson canvas'},
   {literal:'reveal',description:'Reveal all solution geometry and measurements.',example:'/action: reveal',scope:'Studio and lesson canvas'},
   {literal:'reset',description:'Clear the attempt and feedback; hide the solution in ask mode.',example:'/action: reset',scope:'Studio and lesson canvas'},
  ],
  events:[{name:'optics-attempt',when:'Submit prediction is pressed in ask mode with a valid answer and interaction enabled. No event is sent for slider changes or hovering.',purpose:'Record an independent prediction. Correctness refers to the configured geometric quantity, not overall concept mastery.',delivery:'Studio logs the callback; the canvas forwards it as a structured student activity. Returning false rejects submission.',parameters:[
   {name:'type',type:'"optics-attempt"',description:'Event discriminator.'},{name:'model',type:'string',description:'Diagram ID.'},{name:'activityId',type:'string',description:'Host activity identifier.'},{name:'answer',type:'number | "infinity" | "tir"',description:'Reflection with zero rotation: reflection angle from the normal. With nonzero rotation: clockwise turn from the original reflected ray (degrees). Refraction: outgoing angle from normal, or tir. Mirror: signed image distance (cm), or infinity.'},{name:'correct',type:'boolean',description:'Within 1 degree for angles; within max(0.5 cm, 2%) for image distance.'},{name:'assisted',type:'boolean',description:'Whether solution steps were revealed before the submission.'},{name:'config',type:'object',description:'Scene parameters used for assessment.'},
  ],example:{type:'optics-attempt',model:kind,activityId:'lesson-optics',answer:kind==='spherical-mirror'?-30:kind==='plane-reflection'?50:19.5,correct:true,assisted:false,config:validate(defaults)}}],
 };
 return {id:kind,title:spec.title,description:spec.description,size:{width:700,height:650},Renderer,defaults,
 fields:fields.map(f=>({key:f.key,label:f.label,...(f.options?{type:'select' as const,options:f.options}:{})})),
 examples:spec.examples.map(ex=>({title:ex.title,values:{...defaults,...ex.values}})),actions,reference,validate,
 initial:()=>({revealed:0,answer:'',special:false,feedback:'',submitted:false}),
 syntax,
 parseSyntax:source=>{const attrs=parseAttributes(source,'model: '+kind,[...Object.keys(defaults),'action']);const {action,...values}=attrs;if(action&&!actions.some(a=>a.id===action))throw new Error('Unknown action: '+action);return {values:{...defaults,...values},action};},
 async act(action,config,state){return {state:action==='reset'?{revealed:0,answer:'',special:false,feedback:'',submitted:false}:{...state,revealed:action==='reveal'?3:Math.min(3,(state.revealed??0)+1)}};},
 };
}
