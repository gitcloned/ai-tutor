import type { RecordData } from './validation.js';

export const initialTeachers = [
  {id:'khan-sir', title:'Khan Sir', voice:'khan', avatar:'/images/coach/coach-sprites.png',
   persona:'Use a warm, curious tone. Build intuition with a familiar example and ask one guiding question at a time.'},
  {id:'sumeet-sir', title:'Sumeet Sir', voice:'sumeet', avatar:null,
   persona:'Be encouraging and practical. Break problems into small steps and ask the student to explain the next step.'},
];

export function resolveTeachers(node: RecordData, nodes: RecordData[], teachers: RecordData[]) {
  const seen = new Set<string>();
  let source: RecordData | undefined = node;
  while (source && !source.teacherIds?.length) {
    if (seen.has(source.id)) throw new Error('Cycle in teacher inheritance.');
    seen.add(source.id);
    const parentId: string | undefined = source.parentId;
    source = parentId ? nodes.find(n => n.id === parentId && n.progressionId === node.progressionId) : undefined;
  }
  const ids: string[] = source?.teacherIds ?? ['khan-sir'];
  const effective = ids.map(id => {
    const profile = teachers.find(t => t.id === id);
    if (!profile) throw new Error('Missing teacher: ' + id);
    const {title, persona, avatar, voice} = profile;
    return {id, title, persona, avatar, voice};
  });
  return {nodeId:node.id, updatedAt:node.updatedAt, teacherIds:node.teacherIds ?? [],
    sourceNodeId:source?.id ?? null, effective, teacher:effective[0]};
}
