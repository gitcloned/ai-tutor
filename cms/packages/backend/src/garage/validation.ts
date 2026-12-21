import {questionRefs,questionSources} from '../../../../lesson-questions.mjs';
import {validateOutcomeShape,validateOutcomeLinks} from './outcomes.js';
import {presets} from '../../../../../diagrams/linear/config.mjs';
export const kinds = ['objectives', 'progressions', 'concepts', 'nodes', 'resources', 'plans', 'teachers'] as const;
export type Kind = typeof kinds[number];
export type RecordData = { id: string; title: string; updatedAt?: string; [key: string]: any };
export const phases = ['assess', 'learn', 'master', 'getExamReady'];
export const resourceTypes = ['video', 'activity', 'note', 'theorem', 'question', 'practice-test', 'quiz', 'simulation', 'model', 'book-chapter'];
const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every(x => typeof x === 'string');
export function validateShape(kind: Kind, doc: RecordData): string[] {
  const errors: string[] = [];
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(doc.id)) errors.push('ID must contain only letters, numbers, hyphens or underscores.');
  if (typeof doc.title !== 'string' || !doc.title.trim()) errors.push('Title is required.');
  if (kind === 'teachers') {
    if (typeof doc.persona !== 'string' || !doc.persona.trim() || doc.persona.length > 1500) errors.push('Provide a persona of up to 1500 characters.');
    const voice = doc.voice;
    if (!['khan','sumeet'].includes(voice)) {
      if (voice?.provider !== 'inworld') errors.push('Select Inworld as the voice provider.');
      if (typeof voice?.model !== 'string' || !/^[a-zA-Z0-9._-]{1,100}$/.test(voice.model)) errors.push('Enter a valid model ID.');
      if (typeof voice?.voiceId !== 'string' || voice.voiceId.length > 256 || /\s/.test(voice.voiceId) ||
          (!voice.voiceId && !['khan','sumeet'].includes(voice.alias))) errors.push('Enter a voice ID.');
      if (voice && Object.keys(voice).some(k=>!['provider','model','voiceId','alias'].includes(k))) errors.push('Unexpected voice setting.');
    }
    if (doc.avatar != null && (typeof doc.avatar !== 'string' || !/^\/(images\/coach\/[a-zA-Z0-9_-]+\.(png|webp)|garage\/sprites\/[a-f0-9]{64}\.png)$/.test(doc.avatar))) errors.push('Use a local coach sprite sheet or null.');
  }
  if (kind === 'nodes' && doc.teacherIds !== undefined && (!strings(doc.teacherIds) || new Set(doc.teacherIds).size !== doc.teacherIds.length)) errors.push('teacherIds must be a list of unique teacher IDs.');
  if (kind === 'progressions' && typeof doc.objectiveId !== 'string') errors.push('Choose an objective.');
  if (kind === 'concepts' || kind === 'nodes') {
    if (!strings(doc.resources)) errors.push('resources must be an array of resource IDs.');
  }
  if (kind === 'nodes') {
    errors.push(...validateOutcomeShape(doc));
    if (doc.priority != null && !['', 'A', 'Adv', 'B', 'C', 'D'].includes(doc.priority)) errors.push('Priority must be A, Adv, B, C, D or empty.');
    if (doc.groupType != null && !['subject','unit','chapter'].includes(doc.groupType)) errors.push('groupType must be subject, unit or chapter.');
    if (typeof doc.progressionId !== 'string') errors.push('Choose a progression.');
    if (!['chapter', 'concept'].includes(doc.kind)) errors.push('kind must be chapter or concept.');
    if (doc.kind === 'concept' && typeof doc.conceptId !== 'string') errors.push('Concept nodes need a conceptId.');
    if (doc.kind !== 'concept' && Array.isArray(doc.phases) && doc.phases.length) errors.push('Only leaf concepts can support lesson phases.');
    if (!Number.isFinite(doc.order)) errors.push('order must be a number.');
    if (!strings(doc.phases) || doc.phases.some((p: string) => !phases.includes(p))) errors.push('phases must contain assess, learn, master or getExamReady.');
    if (!Array.isArray(doc.prerequisites) || doc.prerequisites.some((p: any) => !p || typeof p.nodeId !== 'string' || (p.requiredPhase && !phases.includes(p.requiredPhase)))) errors.push('prerequisites must contain { nodeId, requiredPhase? }.');
  }
  if (kind === 'plans') {
    if (typeof doc.nodeId !== 'string' || !phases.includes(doc.phase)) errors.push('A plan needs nodeId and a supported phase.');
    if (typeof doc.markdown !== 'string') errors.push('markdown must be text.');
    if (!strings(doc.questionResources)) errors.push('questionResources must be an array of resource IDs.');
  }
  if (kind === 'resources') {
    if ('conceptIds' in doc) errors.push('Link resources from concepts, not from resources.');
    if (!resourceTypes.includes(doc.type)) errors.push('Choose a supported resource type.');
    if (!doc.data || typeof doc.data !== 'object' || Array.isArray(doc.data)) errors.push('data must be an object.');
    if (doc.type === 'question') {
      const q = doc.data ?? {};
      if (typeof q.stem !== 'string' || !q.stem.trim()) errors.push('Question stem is required.');
      if (!['open', 'mcq'].includes(q.type)) errors.push('Question type must be open or mcq.');
      // Older questions sometimes include choices in the stem alone.
      if (q.choices !== undefined || q.multiple !== undefined) {
        if (q.type !== 'mcq') errors.push('Use mcq for questions with choices.');
        if (q.multiple !== undefined && typeof q.multiple !== 'boolean') errors.push('multiple must be a boolean.');
        if (!Array.isArray(q.choices) || q.choices.length < 2 || q.choices.length > 8 ||
            q.choices.some((choice:unknown)=>typeof choice !== 'string' || !choice.trim() || choice.length > 500))
          errors.push('Provide 2 to 8 choices with up to 500 characters each.');
      }
      if (!Number.isFinite(q.score) || q.score < 0) errors.push('Question score must be non-negative.');
      if (!strings(q.stepsToSolve) || !strings(q.hints)) errors.push('stepsToSolve and hints must be arrays of text.');
      if (q.illustration !== undefined) {
        const image = q.illustration;
        if (!image || typeof image !== 'object' || Array.isArray(image)) errors.push('illustration must be an object.');
        else {
          if (image.assetId !== undefined && image.assetId !== 'taxi-fare') errors.push('Unknown illustration assetId.');
          if (image.displayAfter !== undefined && (!Number.isFinite(image.displayAfter) || image.displayAfter < 0))
            errors.push('illustration.displayAfter must be a non-negative number of seconds.');
        }
      }
      if (q.timeSeconds != null && (!Number.isFinite(q.timeSeconds) || q.timeSeconds <= 0)) errors.push('timeSeconds must be positive.');
    }
    if (['practice-test', 'quiz'].includes(doc.type) && (!Array.isArray(doc.data?.items) || doc.data.items.some((i: any) => !i || typeof i.questionId !== 'string'))) errors.push('items must contain questionId references.');
  }
  return errors;
}
export function validateLinks(kind: Kind, doc: RecordData, all: Record<Kind, RecordData[]>): string[] {
  const errors: string[] = [];
  const exists = (k: Kind, id: string) => all[k].find(d => d.id === id);
  const requireRef = (k: Kind, id: string) => { if (!exists(k, id)) errors.push(`Missing ${k} reference: ${id}`); };
  if (kind === 'nodes') for (const id of doc.teacherIds ?? []) requireRef('teachers', id);
  if (kind === 'progressions') requireRef('objectives', doc.objectiveId);
  if (kind === 'concepts' || kind === 'nodes') for (const id of doc.resources) requireRef('resources', id);
  if (kind === 'concepts') for (const node of all.nodes.filter(n => n.conceptId === doc.id)) {
    if (node.resources.some((id: string) => !doc.resources.includes(id))) errors.push(`Resource is still selected by node: ${node.title}`);
  }
  if (kind === 'nodes') {
    requireRef('progressions', doc.progressionId);
    if (doc.kind === 'concept') {
      requireRef('concepts', doc.conceptId);
      const concept = exists('concepts', doc.conceptId);
      if (concept && doc.resources.some((id: string) => !concept.resources.includes(id))) errors.push('Node resources must be selected from the concept’s resources.');
    }
    if (doc.parentId && exists('nodes', doc.parentId)?.kind === 'concept') errors.push('Concepts are leaves and cannot contain child nodes.');
    if (doc.kind === 'concept' && all.nodes.some(n => n.parentId === doc.id)) errors.push('A concept must be a leaf. Move its children first.');
    if (doc.kind !== 'concept' && all.plans.some(p => p.nodeId === doc.id)) errors.push('Remove this concept’s plans before converting it to a group.');
    const nodes = all.nodes.filter(n => n.id !== doc.id).concat(doc);
    errors.push(...validateOutcomeLinks(doc,nodes));
    // Parent must stay inside this progression so the tree remains intact.
    if (doc.parentId) {
      const parent = nodes.find(n => n.id === doc.parentId);
      if (!parent || parent.progressionId !== doc.progressionId) errors.push(`Parent ${doc.parentId} must belong to this progression.`);
    }
    // Prerequisites may point to any existing node, including other progressions/grades.
    if(new Set(doc.prerequisites.map((p:any)=>p.nodeId)).size!==doc.prerequisites.length)errors.push('Choose each prerequisite once.');
    for (const p of doc.prerequisites) {
      if (!nodes.some(n => n.id === p.nodeId)) errors.push(`Prerequisite ${p.nodeId} does not exist.`);
    }
    for (const field of ['parentId', 'prerequisites']) {
      const visit = (id: string, seen: Set<string>): boolean => {
        if (seen.has(id)) return true;
        const n = nodes.find(n => n.id === id); if (!n) return false;
        const next = field === 'parentId' ? [n.parentId].filter(Boolean) : n.prerequisites.map((p: any) => p.nodeId);
        return next.some((key: string) => visit(key, new Set([...seen, id])));
      };
      if (visit(doc.id, new Set())) errors.push(`${field} cannot contain a cycle.`);
    }
    for (const p of doc.prerequisites) if (p.requiredPhase && !exists('nodes', p.nodeId)?.phases.includes(p.requiredPhase)) errors.push(`Prerequisite ${p.nodeId} does not support ${p.requiredPhase}.`);
    for (const plan of all.plans.filter(p => p.nodeId === doc.id)) {
      if (!doc.phases.includes(plan.phase)) errors.push(`Remove the ${plan.phase} plan before removing its phase.`);
      if (plan.questionResources.some((id: string) => !doc.resources.includes(id))) errors.push(`Resource is used by ${plan.title}.`);
    }
  }
  if (kind === 'plans') {
    requireRef('nodes', doc.nodeId);
    const node = exists('nodes', doc.nodeId);
    if (node && (node.kind !== 'concept' || all.nodes.some(n => n.parentId === node.id))) errors.push('Lesson plans are only supported on leaf concepts.');
    if (node && !node.phases.includes(doc.phase)) errors.push('Enable this phase on the node first.');
    if (all.plans.some(p => p.id !== doc.id && p.nodeId === doc.nodeId && p.phase === doc.phase)) errors.push('This node already has a plan for this phase.');
    try {
      const {refs,banks}=questionSources(doc.markdown??"");
      if(banks.size){
        if(doc.phase!=='assess')errors.push('Use questions: assessing only in Assess plans.');
        const linked=new Set(refs.values());
        const available=(id:string)=>!linked.has(id)&&!!exists('resources',id)?.data?.stem?.trim();
        const hasBank=doc.questionResources.some((id:string)=>{
          const resource=exists('resources',id);
          return resource?.type==='question'?available(id):resource?.data?.items?.some((item:any)=>available(item.questionId));
        });
        if(!hasBank)errors.push('Select at least one bank question that is not assigned to an individual step.');
      }
      for(const [step,id] of refs){
        if(!['assess','learn'].includes(doc.phase))errors.push('Step '+step+' needs an Assess or Learn plan for question:.');
        const question=exists('resources',id);
        if(!doc.questionResources.includes(id)||question?.type!=='question'||!question.data?.stem?.trim())
          errors.push('Step '+step+': select the individual question '+id+' on this plan.');
      }
    } catch(error){errors.push((error as Error).message);}
    for (const id of doc.questionResources) {
      const r = exists('resources', id);
      if (!r || !['question', 'practice-test', 'quiz'].includes(r.type)) errors.push(`Not a question or question set: ${id}`);
      if (node && !node.resources.includes(id)) errors.push(`Select ${id} in the node’s resources first.`);
    }
  }
  if (kind === 'resources') {
    if(doc.type!=='question' && all.plans.some(p=>p.questionResources.includes(doc.id)&&[...questionRefs(p.markdown??"").values()].includes(doc.id)))
      errors.push('This question is linked directly to a lesson step.');
    if (!['question', 'practice-test', 'quiz'].includes(doc.type) && all.plans.some(p => p.questionResources.includes(doc.id))) errors.push('This resource is used as questions in a plan.');
    if (doc.type !== 'question' && all.resources.some(r => r.data?.items?.some((i: any) => i.questionId === doc.id))) errors.push('This resource is used as a question in a question set.');
  }
  if (kind === 'resources' && ['practice-test', 'quiz'].includes(doc.type)) for (const item of doc.data.items) {
    if (exists('resources', item.questionId)?.type !== 'question') errors.push(`Missing question: ${item.questionId}`);
  }
  return errors;
}
export function planErrors(plan: RecordData): string[] {
  const ids = [...plan.markdown.matchAll(/^## (?:Step )?([\w][\w-]*)(?:\s+\([^)]+\))?\s*$/gm)].map(m => m[1]);
  const errors: string[] = [];
  try { presets(plan.markdown); } catch (err) { errors.push(plan.title+': '+(err as Error).message); }
  if (!ids.length) errors.push(`${plan.title}: add numbered steps, such as ## 1 (Introduction).`);
  if (new Set(ids).size !== ids.length) errors.push(`${plan.title}: step numbers must be unique.`);
  for (const m of plan.markdown.matchAll(/^then:\s*(\S+)/gm)) if (!ids.includes(m[1])) errors.push(`${plan.title}: then references missing step ${m[1]}.`);
  if (/^practice:\s*true\s*$/m.test(plan.markdown) && !plan.questionResources.length) errors.push(`${plan.title}: select questions for practice.`);
  return errors;
}
