import type {AssessmentContext} from '@prodigy/types';
import {learningOutcomes} from './dependencies.js';
import {structuredOutcomes} from './outcomes.js';
import type {RecordData} from './validation.js';

export function assessmentContext(topicId:string, nodes:RecordData[]):AssessmentContext {
  const byId = new Map(nodes.map(n => [n.id,n]));
  const topic = nodes.filter(n => n.kind === 'concept' && n.parentId === topicId);
  const links = (n:RecordData):string[] => (n.prerequisites ?? []).map((p:{nodeId:string}) => p.nodeId);
  const scope = new Set([...topic.map(n=>n.id), ...topic.flatMap(links)]);
  const concepts = nodes.filter(n=>n.kind==='concept' && scope.has(n.id)).map(n => {
    const parent = byId.get(n.parentId);
    let subject = parent;
    const seen = new Set<string>();
    while (subject?.parentId && subject.groupType !== 'subject' && !seen.has(subject.id)) {
      seen.add(subject.id);
      subject = byId.get(subject.parentId);
    }
    const mapped = structuredOutcomes(n,parent);
    const outcomes = mapped?.map(o => ({
      ...o, indicators:n.outcomeMappings.find((m:{outcomeId:string})=>m.outcomeId===o.id)?.indicators ?? [],
    })) ?? learningOutcomes(n.outline ?? '').map((text,i)=>({id:'outline-'+(i+1),text,indicators:[]}));
    return {nodeId:n.id, subjectId:subject?.id ?? '', topicId:n.parentId, title:n.title,
      order:n.order ?? 0, prerequisites:links(n), outcomes};
  });
  return {topicId,concepts};
}
