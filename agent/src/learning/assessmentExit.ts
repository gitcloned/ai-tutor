import type {AgentContext} from '../context.js';
import {CS} from '../types.js';
import {lp} from '../api.js';
import type {Tool} from '../tools/index.js';

const assessing = (state:string) => state === CS.ASSESSING || state === CS.NOT_ASSESSED;

// Keep references to the source plan and session: redirects can replace both
// before update_step returns, and normal turn persistence runs later still.
export function evaluateOnExit(run:Tool['run']):Tool['run'] {
  return async (args,ctx:AgentContext) => {
    const {session,concept,journeyNode,plan} = ctx;
    const topicId = concept.topic ?? journeyNode.topicId;
    const wasAssessing = assessing(journeyNode.state);
    const result = await run(args,ctx);
    if (!topicId || !wasAssessing || session.garagePreview?.stopReason ||
        !result || typeof result !== 'object' || !('ok' in result) || !result.ok) return result;

    const switched = ctx.session.id !== session.id;
    if (!switched && assessing(ctx.journeyNode.state) && session.status !== 'completed') return result;
    // A detour with an outstanding assessment step will return here later.
    if (switched && session.resumeFromStep &&
        plan.find(s=>s.id===session.resumeFromStep)?.type !== 'redirect') return result;

    const snapshot = {
      plan:plan.filter(s=>s.status==='done'),
      turns:session.rawHistory.filter(t=>t.role==='student' || t.role==='agent' ||
        (t.role==='tool_call' && t.name==='update_step')),
    };
    void lp.evaluateAssessment({sessionId:session.id,topicId,assessmentNodeId:concept.id,snapshot})
      .catch(error=>console.error('Assessment evaluation failed',session.id,String(error)));
    return result;
  };
}
