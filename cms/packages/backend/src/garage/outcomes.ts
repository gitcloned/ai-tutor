import type {RecordData} from './validation.js';

type Item = {id:string; text:string};
type Mapping = {outcomeId:string; indicators:Item[]};
function validId(id:unknown) {
  return typeof id==='string' && /^[a-zA-Z0-9][\w-]*$/.test(id);
}
function items(value:unknown):value is Item[] {
  return Array.isArray(value) && value.every(x=>validId(x?.id) && typeof x.text==='string' && x.text.trim())
    && new Set(value.map(x=>x.id)).size===value.length;
}

export function validateOutcomeShape(node:RecordData){
  const errors:string[]=[];
  if(node.learningOutcomes!==undefined){
    if(node.kind!=='chapter'||['subject','unit'].includes(node.groupType))errors.push('Only topics can define learning outcomes.');
    if(!items(node.learningOutcomes))errors.push('Give each outcome a unique ID and non-empty text.');
  }
  const links=node.outcomeMappings;
  if(links!==undefined){
    if(node.kind!=='concept')errors.push('Only sub-topics can map learning outcomes.');
    if(!Array.isArray(links)||!links.every(m=>validId(m?.outcomeId)&&items(m.indicators))||
      new Set(links.map(m=>m.outcomeId)).size!==links.length)
      errors.push('Choose each outcome once and give each indicator within it a unique ID and non-empty text.');
  }
  return errors;
}

export function validateOutcomeLinks(node:RecordData,nodes:RecordData[]){
  const errors:string[]=[];
  const parent=nodes.find(n=>n.id===node.parentId);
  for(const link of node.outcomeMappings??[]){
    if(!parent?.learningOutcomes?.some((o:Item)=>o.id===link.outcomeId))
      errors.push('Choose an outcome defined on the parent topic.');
  }
  const ids=new Set(node.learningOutcomes?.map((o:Item)=>o.id));
  for(const child of nodes){
    if(child.parentId===node.id && child.outcomeMappings?.some((m:Mapping)=>!ids.has(m.outcomeId)))
      errors.push('Unlink the outcome from '+child.title+' before removing it.');
  }
  return errors;
}

export function structuredOutcomes(node:RecordData,parent?:RecordData):Item[]|undefined{
  if(node.kind==='chapter')return node.learningOutcomes;
  if(!node.outcomeMappings)return undefined;
  return parent?.learningOutcomes?.filter((o:Item)=>node.outcomeMappings.some((m:Mapping)=>m.outcomeId===o.id))??[];
}
