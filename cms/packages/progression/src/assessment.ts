import {CS, type ConceptState, type Judgement} from '@prodigy/types';

// An assessment supplies evidence. It cannot interrupt a lesson, undo clarity,
// or award mastery. Missing evidence must never count towards clarity.
export function resolveAssessmentState(current:ConceptState, outcomes:Judgement[]):ConceptState {
  if (current !== CS.NOT_ASSESSED && current !== CS.NEEDS_LEARNING) return current;
  if (outcomes.length && outcomes.every(value => value === 'demonstrated')) return CS.CLARITY;
  if (outcomes.includes('difficulty')) return CS.NEEDS_LEARNING;
  return current;
}
