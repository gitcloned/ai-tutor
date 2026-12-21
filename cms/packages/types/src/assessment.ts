export interface Outcome {
  id: string;
  text: string;
  indicators: {id:string; text:string}[];
}
export interface AssessmentConcept {
  nodeId: string;
  subjectId: string;
  topicId: string;
  title: string;
  order: number;
  prerequisites: string[];
  outcomes: Outcome[];
}
export interface AssessmentContext {
  topicId: string;
  concepts: AssessmentConcept[];
}
export type Judgement = 'demonstrated' | 'partial' | 'difficulty' | 'inconclusive' | 'unobserved';
