import type { TurnEvent } from './engine.js';

type SessionSource = {
  session: { teacher?: import('./types.js').Teacher; id: string; notebookId?: string };
  concept: { id: string; title: string };
};

export function makeSessionEvent(ctx: SessionSource): Extract<TurnEvent, {type:'session'}> {
  const teacher = ctx.session.teacher;
  return {
    ...(teacher ? {teacher:{id:teacher.id,title:teacher.title,avatar:teacher.avatar}} : {}),
    type: 'session',
    sessionId: ctx.session.id,
    notebookId: ctx.session.notebookId ?? ctx.session.id,
    conceptId: ctx.concept.id,
    title: ctx.concept.title,
  };
}
