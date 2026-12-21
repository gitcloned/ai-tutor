/**
 * Plan selection — single source of truth for building a concept plan.
 *
 * Priority: Garage preview → saved Garage plans → local Markdown → legacy builder.
 * A Garage source owns all phases, even if the requested phase is missing.
 * Used by: context.ts, tools/state.ts, tools/redirect.ts
 */

import { CS } from '../types.js';
import type { ConceptState, Concept, PlanStep } from '../types.js';
import { buildPlan }                            from './plan-builder.js';
import { buildPlanFromMarkdown, hasProbePlan, loadProbePlan, hasTeachPlan, loadTeachPlan, hasMasteryPlan, loadMasteryPlan } from './plan-builder-v2.js';

export interface ConceptPlan {
  diagrams?: import('./diagramPresets.js').Preset[];
  plan:   PlanStep[];
  models: string[];  // model IDs declared in the markdown preamble (empty for v1 JSON plans)
}

export function buildConceptPlan(concept: Concept, state: ConceptState): ConceptPlan {
  const sources=concept.garagePreview ? (concept.garagePreview.plans ?? [concept.garagePreview]) : concept.garagePlans;
  if (sources) {
    const phase = phaseForState(state);
    const saved=sources.find(p=>p.nodeId===concept.id&&p.phase===phase);
    if(!saved)throw new Error(`No saved Garage ${phase} plan is available for ${concept.title}.`);
    const aliases=concept.garagePreview?.nodes?Object.fromEntries(concept.garagePreview.nodes.map(n=>[n.slug||n.id,n.id])):concept.garageAliases??{};
    const markdown=saved.redirectsResolved?saved.markdown:saved.markdown.replace(/^redirect:\s*(\S+)/gm,(_line,id)=>`redirect: ${aliases[id]??id}`);
    const {steps,models,diagrams}=buildPlanFromMarkdown(markdown,saved.questions);
    return {plan:steps,models,diagrams};
  }
  switch (state) {
    case CS.NOT_ASSESSED:
      if (hasProbePlan(concept.id)) {
        const { steps, models, diagrams } = loadProbePlan(concept.id);
        return { plan: steps, models, diagrams };
      }
      return { plan: buildPlan(concept, state), models: [] };

    case CS.ASSESSING:
      // Probing is re-used for this state (student is mid-assessment)
      if (hasProbePlan(concept.id)) {
        const { steps, models, diagrams } = loadProbePlan(concept.id);
        return { plan: steps, models, diagrams };
      }
      return { plan: buildPlan(concept, CS.NOT_ASSESSED), models: [] };

    case CS.NEEDS_LEARNING:
    case CS.LEARNING:
      if (hasTeachPlan(concept.id)) {
        const { steps, models, diagrams } = loadTeachPlan(concept.id);
        return { plan: steps, models, diagrams };
      }
      return { plan: buildPlan(concept, CS.LEARNING), models: [] };

    case CS.CLARITY:
    case CS.MASTERING:
      if (hasMasteryPlan(concept.id)) {
        const { steps, models, diagrams } = loadMasteryPlan(concept.id);
        return { plan: steps, models, diagrams };
      }
      return { plan: buildPlan(concept, CS.CLARITY), models: [] };

    case CS.MASTERED:
    case CS.GETTING_EXAM_READY:
      return { plan: buildPlan(concept, CS.MASTERED), models: [] };

    case CS.EXAM_READY:
      return { plan: buildPlan(concept, state), models: [] };

    case CS.LEARN_PRE_REQ_BEFORE:
      throw new Error(`buildConceptPlan: '${CS.LEARN_PRE_REQ_BEFORE}' is an internal holding state — it has no plan`);

    default:
      throw new Error(`buildConceptPlan: unknown state "${state}" for concept "${concept.id}"`);
  }
}

export function phaseForState(state:ConceptState):string {
  return state===CS.NOT_ASSESSED||state===CS.ASSESSING?'assess':(state===CS.NEEDS_LEARNING||state===CS.LEARNING)?'learn':state===CS.CLARITY||state===CS.MASTERING?'master':'getExamReady';
}
export function withPreview(concept:Concept, snapshot?:import('../types.js').GaragePreview):Concept {
  if(!snapshot)return concept;
  const saved=snapshot.nodes?.find(n=>n.id===concept.id);
  if(snapshot.nodes&&!saved)throw new Error('Concept is outside this preview snapshot.');
  return {...concept,...saved,garagePreview:snapshot};
}
