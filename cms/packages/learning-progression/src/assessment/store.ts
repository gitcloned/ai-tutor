import {Schema,model,Types} from 'mongoose';
import {CS,type AssessmentContext,type ConceptState,type Judgement,type Outcome} from '@prodigy/types';
import {resolveAssessmentState} from '@prodigy/progression';
import {LearningJourney,LearningJourneyNode} from '../models/index.js';
import type {Attempt,Finding} from './evidence.js';

interface Evidence extends Outcome {
  judgement:Judgement; reason?:string; stepIds:string[];
}
interface Result {
  nodeId:string; title:string; previousState:ConceptState; resultingState:ConceptState;
  outcomes:Evidence[];
}
export interface Evaluation {
  sessionId:string; studentId:string; assessmentNodeId:string; topicId:string;
  assessedAt:Date; evaluatedAt:Date; model:string; attempts:Attempt[]; results:Result[];
}
const schema=new Schema<Evaluation>({
  sessionId:{type:String,unique:true},studentId:String,assessmentNodeId:String,topicId:String,
  assessedAt:Date,evaluatedAt:Date,model:String,attempts:[Schema.Types.Mixed],results:[Schema.Types.Mixed],
},{collection:'assessment_evaluations'});
schema.index({studentId:1,assessedAt:-1});
export const Evaluations=model<Evaluation>('AssessmentEvaluation',schema);

function sameRubric(a:Outcome,b:Outcome) {
  return a.id===b.id && a.text===b.text && JSON.stringify(a.indicators)===JSON.stringify(b.indicators);
}

// Prior independent work may fill a missing outcome. A newer observed difficulty
// or ambiguous attempt replaces the earlier signal for that outcome.
export function decision(current:ConceptState, outcomes:Evidence[], prior:Result[]) {
  if (!outcomes.some(o=>o.judgement==='demonstrated'||o.judgement==='difficulty')) return current;
  const combined=outcomes.map(o=>{
    if (o.judgement!=='unobserved') return o.judgement;
    const earlier=prior.flatMap(p=>p.outcomes).find(e=>sameRubric(e,o)&&e.judgement!=='unobserved');
    return earlier?.judgement ?? 'unobserved';
  });
  return resolveAssessmentState(current,combined);
}

const id=()=>new Types.ObjectId().toHexString();
export class AssessmentStore {
  async apply(record:Omit<Evaluation,'results'>,context:AssessmentContext,findings:Finding[]) {
    const {studentId,sessionId,assessedAt}=record;
    const previous=await Evaluations.find({studentId,sessionId:{$ne:sessionId},
      'results.nodeId':{$in:context.concepts.map(n=>n.nodeId)}})
      .select('results assessedAt').sort({assessedAt:-1}).limit(40).lean();
    const journeys=await LearningJourney.find({studentId}).lean();
    const subjectJourneys=new Map(journeys.map(j=>[j.subjectId,j.id]));
    const nodes=await LearningJourneyNode.find({journeyId:{$in:journeys.map(j=>j.id)},
      conceptId:{$in:context.concepts.map(c=>c.nodeId)}}).lean();
    const results:Result[]=[];
    const writes:Parameters<typeof LearningJourneyNode.bulkWrite>[0]=[];
    for (const concept of context.concepts) {
      const {nodeId,subjectId,topicId,order,title}=concept;
      const outcomes=concept.outcomes.map(o=>{
        const f=findings.find(e=>e.nodeId===nodeId && e.outcomeId===o.id);
        return {...o,judgement:f?.judgement ?? 'unobserved' as const,stepIds:f?.stepIds ?? [],reason:f?.reason};
      });
      const existing=nodes.filter(n=>n.conceptId===nodeId);
      const node=existing.find(n=>n.journeyId===subjectJourneys.get(subjectId)) ?? existing[0];
      const current=node?.state ?? CS.NOT_ASSESSED;
      const relevant=previous.filter(e=>e.results.some(r=>r.nodeId===nodeId && r.outcomes.some(o=>o.stepIds.length)));
      const stale=relevant.some(e=>e.assessedAt>assessedAt) || (node?.lastActivity && node.lastActivity>assessedAt);
      const target=stale || existing.length>1 || nodeId===record.assessmentNodeId ? current :
        decision(current,outcomes,relevant.flatMap(e=>e.results.filter(r=>r.nodeId===nodeId)));
      results.push({nodeId,title,previousState:current,resultingState:current,outcomes});
      if (target===current || !subjectId) continue;
      if (node) {
        // Compare and set: never overwrite a concurrent lesson or later evaluation.
        writes.push({updateOne:{filter:{id:node.id,state:current,
          $or:[{assessmentAt:null},{assessmentAt:{$lte:assessedAt}}]},
          update:{$set:{state:target,assessmentAt:assessedAt}}}});
      } else {
        let journeyId=subjectJourneys.get(subjectId);
        if (!journeyId) {
          const journey=await LearningJourney.findOneAndUpdate({studentId,subjectId},
            {$setOnInsert:{id:id(),studentId,subjectId,objective:'Learn subject'}},{upsert:true,new:true});
          if (!journey?.id) throw Error('Missing subject journey');
          journeyId=String(journey.id);
          subjectJourneys.set(subjectId,journeyId);
        }
        // If a lesson created the node during evaluation, leave that record intact.
        writes.push({updateOne:{filter:{journeyId,conceptId:nodeId},upsert:true,
          update:{$setOnInsert:{id:id(),journeyId,conceptId:nodeId,topicId,order,state:target,assessmentAt:assessedAt,
            goTo:context.concepts.filter(c=>c.topicId===topicId && c.order>order).sort((a,b)=>a.order-b.order)[0]?.nodeId ?? null}}}});
      }
    }
    if (writes.length) await LearningJourneyNode.bulkWrite(writes);
    const saved=await LearningJourneyNode.find({journeyId:{$in:[...subjectJourneys.values()]},
      conceptId:{$in:results.map(r=>r.nodeId)}}).lean();
    for (const r of results) r.resultingState=saved.find(n=>n.conceptId===r.nodeId)?.state ?? r.previousState;
    return Evaluations.findOneAndUpdate({sessionId},{$set:{...record,results}},{new:true,upsert:true}).lean();
  }
}
