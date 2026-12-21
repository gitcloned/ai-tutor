import type {AssessmentContext, ISession, Judgement, RawTurn} from '@prodigy/types';

interface Step {
  id:string; type:string; status:string; outcome?:string;
  card?:{stem:string;choices?:string[];idealAnswer?:string;successCriteria?:string[];stepsToSolve?:string[]};
  content:{question?:string;instruction?:string};
}
export interface Snapshot {plan:Step[]; turns:RawTurn[]}
export interface Attempt {
  stepId:string; question:string; expected?:string; criteria?:string[]; solution?:string[];
  outcome?:string; conversation:{role:string;content:string;timestamp:Date}[];
}
export interface Finding {
  nodeId:string; outcomeId:string; judgement:Exclude<Judgement,'unobserved'>;
  stepIds:string[]; reason:string;
}

export function sessionSnapshot(session:ISession):Snapshot {
  const first = session.planHistory.find(entry=>entry.conceptId===session.conceptId);
  if (!first || (!session.conceptStateAtEnd && session.status!=='completed' && session.planHistory.length<2))
    throw new Error('Assessment has not finished');
  // For manual replays, stop before any subsequent teaching plan reuses step IDs.
  const end = session.planHistory[session.planHistory.indexOf(first)+1]?.startedAt;
  return {plan:first.plan as Step[], turns:session.rawHistory.filter(t=>!end || t.timestamp<=end)};
}

export function attempts(snapshot:Snapshot):Attempt[] {
  const steps = new Map(snapshot.plan.filter(s=>s.status==='done' && s.type!=='redirect').map(s=>[s.id,s]));
  const result:Attempt[]=[];
  let conversation:Attempt['conversation']=[];
  for (const t of snapshot.turns) {
    if ((t.role==='student'||t.role==='agent') && typeof t.content==='string') {
      if (t.content!=='Begin the session.') conversation.push({role:t.role,content:t.content,timestamp:t.timestamp});
    }
    if (t.role!=='tool_call'||t.name!=='update_step') continue;
    const id = (t.content as {id?:string})?.id;
    const step = id && steps.get(id);
    if (step && conversation.some(m=>m.role==='student') &&
        (step.card || step.content.question || ['pass','fail','not_sure'].includes(step.outcome ?? ''))) {
      const stem=step.card?.stem ?? step.content.question ?? step.content.instruction ?? '';
      const choices=step.card?.choices?.map((text,i)=>String.fromCharCode(65+i)+'. '+text)??[];
      result.push({stepId:step.id,question:[stem,...choices].join('\n'),
        expected:step.card?.idealAnswer,criteria:step.card?.successCriteria,solution:step.card?.stepsToSolve,outcome:step.outcome,conversation});
      steps.delete(step.id);
    }
    conversation=[];
  }
  return result;
}

export function validateFindings(raw:unknown, context:AssessmentContext, answers:Attempt[]):Finding[] {
  const rows=(raw as {evaluations?:Finding[]})?.evaluations;
  if (!Array.isArray(rows)) throw Error('Missing assessment evaluations');
  const seen=new Set<string>();
  return rows.map(row=>{
    const node=context.concepts.find(n=>n.nodeId===row?.nodeId);
    const key=JSON.stringify([row?.nodeId,row?.outcomeId]);
    if (!node || !node.outcomes.some(o=>o.id===row.outcomeId) || seen.has(key) ||
        !['demonstrated','difficulty','partial','inconclusive'].includes(row.judgement) ||
        typeof row.reason!=='string'||!row.reason.trim()||row.reason.length>1000 ||
        !Array.isArray(row.stepIds)||!row.stepIds.length ||
        !row.stepIds.every(id=>answers.some(a=>a.stepId===id))) throw Error('Invalid assessment evidence');
    seen.add(key);
    return {nodeId:row.nodeId,outcomeId:row.outcomeId,judgement:row.judgement,
      stepIds:[...new Set(row.stepIds)],reason:row.reason};
  });
}
