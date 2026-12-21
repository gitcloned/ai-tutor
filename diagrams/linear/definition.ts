import type {DiagramDefinition} from '../types';
import {parseAttributes} from '../syntax';
import Renderer from './Renderer';
import {configure,defaults,actions} from './config.mjs';
import {initial,act} from './activity.mjs';

type Manifest={id:string;title:string;whenToUse:string;examples:{description:string;example:string}[];studentEvents:string[];authoring:string;parameterGuide:Record<string,string>;actionGuide:Record<string,string>};
const options:Record<string,string[]>={quadrant:['all','first'],'point-labels':['yes','no']};
const samples:Record<string,Record<string,unknown>>={
 'graph-point':{x:2,y:2,line:1,correct:true,complete:false,remaining:1},
 'graph-intersection':{answer:'point',x:2,y:2,correct:true},
 'graph-parameter':{name:'k',value:7,case:'parallel'}
};
const meanings:Record<string,string>={answer:'point, none or infinite',line:'One-based line number',remaining:'Distinct points still needed',complete:'All target points placed',correct:'Meets the current task',case:'intersecting, parallel or coincident',value:'Settled k value',x:'Selected x',y:'Selected y'};
export function definition(m:Manifest):DiagramDefinition {
  const {id}=m;
  const alias=m.examples[0].example.split('\n')[0].slice(10).trim();
  const base:Record<string,string>={name:alias,...defaults[id]};
  const command='model: '+id;
  function parseSyntax(source:string){
    const lines=source.trim().split(/\r?\n/);
    const name=lines[0].startsWith('# Diagram:')?lines.shift()!.slice(10).trim():alias;
    const {action,...attrs}=parseAttributes(lines.join('\n'),command,[...Object.keys(defaults[id]),'action']);
    return {values:{...base,...attrs,name},action};
  }
  const names=Object.keys(base);
  const guide:Record<string,string>={name:'Unique name in this lesson',...m.parameterGuide};
  const label=(k:string)=>k[0].toUpperCase()+k.slice(1).replaceAll('-',' ').replace(/(line)([12])/i,'$1 $2');
  return {id,title:m.title,description:m.whenToUse,defaults:base,Renderer,size:{width:600,height:640},
    fields:names.map(key=>({key,label:key==='name'?'Lesson name':label(key),...(options[key]?{type:'select' as const,options:options[key]}:{})})),
    examples:m.examples.map(ex=>({title:ex.description,values:parseSyntax(ex.example).values})),
    actions:actions[id].map(a=>({id:a,title:label(a)})),
    reference:{command,note:m.authoring,
      attributes:names.map(key=>({name:key==='name'?'# Diagram':'/'+key,description:guide[key],format:options[key]?.join(' | ')??'value',
        example:(key==='name'?'# Diagram':'/'+key)+': '+(base[key]||'0,2'),defaultValue:base[key]||'Optional'})),
      actions:[...actions[id],'remove'].map(a=>({literal:a,description:m.actionGuide[a]??'Unpin the diagram.',scope:'Lesson',example:'model: @'+alias+'\n/action: '+a})),
      events:m.studentEvents.map(name=>{
        const example={type:name,model:id,activityId:alias,...samples[name]};
        return {name,when:name==='graph-parameter'?'Slider released':'Answer submitted',purpose:'Guide tutor feedback',delivery:'Student activity',
          parameters:Object.entries(example).map(([key,value])=>({name:key,type:typeof value,description:meanings[key]??String(value)})),example};
      })},
    parseSyntax,
    parseAction(source,values){
      if(!source.trim().startsWith('model: @'))return;
      const {action}=parseAttributes(source,'model: @'+values.name,['action']);
      if(!actions[id].includes(action))throw Error('Choose a listed diagram action.');
      return action;
    },
    syntax:({name,...v})=>['# Diagram: '+name,command,...Object.entries(v).filter(([,v])=>v).map(([k,v])=>'/'+k+': '+v)].join('\n'),
    validate:({name,...attrs})=>{
      if(name!==undefined&&!/^[a-zA-Z0-9_-]{1,50}$/.test(name))throw Error('Use a short lesson name without spaces.');
      return configure(id,attrs);
    },initial,async act(action,c,s){return {state:act(c,s,action)};}
  };
}
