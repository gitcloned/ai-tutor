import type {RawTurn} from '../types.js';

function note(value:unknown){
  return typeof value==='string' ? value.trim().slice(0,600) || undefined : undefined;
}

// Assessment can pass through a decision step after recording the evidence.
// Never borrow an observation from a different student turn.
export function transitionObservation(explicit:unknown,turns:RawTurn[]){
  const supplied=note(explicit);
  if(supplied)return supplied;
  for(let i=turns.length-1;i>=0;i--){
    const turn=turns[i];
    if(turn.role==='student'||turn.role==='agent')break;
    if(turn.role!=='tool_call'||!turn.content||typeof turn.content!=='object')continue;
    const args=turn.content as Record<string,unknown>;
    const evidence=turn.name==='update_step'?note(args.observation):
      turn.name==='store_memory'?note(args.content):undefined;
    if(evidence)return evidence;
  }
}
