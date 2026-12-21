import {actions,checkTask,configure,type Preset} from '../../../diagrams/linear/config.mjs';
import type {TurnEvent} from '../engine.js';

export type {Preset};

export function presetPrompt(items:Preset[]){
  if(!items.length)return '';
  return [
    '## Prepared diagrams',
    'Use exactly the named graph and one action specified in the step. The graph remembers points. Never repeat setup or supply equations.',
    'Example format (replace the action as needed):',
    'model: @'+items[0].name,
    '/action: '+actions[items[0].id][0],
    ...items.map(p=>'@'+p.name+' ('+p.equations.join(' and ')+'): '+[...actions[p.id],'remove'].join(', ')),
    'Wait after ask actions. For graph-point, coach until complete before revealing. For graph-intersection, check the answer before revealing. For graph-parameter, discuss the settled k and case. remove unpins.'
  ].join('\n');
}

export function resolveDiagram(event:TurnEvent,items:Preset[]=[]):TurnEvent {
  if(event.type!=='model'||!event.content.startsWith('@'))return event;
  const p=items.find(item=>'@'+item.name===event.content);
  if(!p)throw Error('Unknown lesson diagram '+event.content);
  if(Object.keys(event.attrs).some(key=>key!=='action'))throw Error('Prepared diagrams take only an action.');
  const action=event.attrs.action;
  if(action!=='remove')checkTask(configure(p.id,p.attrs),action);
  return {...event,content:p.id,attrs:{...p.attrs,id:p.name,action}};
}
