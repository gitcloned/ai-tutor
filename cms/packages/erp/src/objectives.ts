export interface PathTopic {
  grade:number; subjectId:string; progressionId:string; topicId:string;
  title:string; assessmentId:string;
}
export interface Objective {
  id:string; title:string; subject:string; topics:PathTopic[];
}

// A child starts at the closest grade. A tie favours the earlier foundation.
export function objectiveRoute(goal:Objective,grade:string){
  const match=/^(?:grade |class )?([1-9]|1[0-2])$/i.exec(grade.trim());
  if(!match||!goal.topics.length)return [];
  const target=Number(match[1]);
  const topics=[...goal.topics].sort((a,b)=>a.grade-b.grade);
  const first=topics.reduce((best,t)=>Math.abs(t.grade-target)<Math.abs(best.grade-target)?t:best);
  return topics.slice(topics.indexOf(first)).map((t,i,route)=>({
    ...t,objectiveId:goal.id,objective:goal.title,
    previousTopicId:route[i-1]?.topicId,nextTopicId:route[i+1]?.topicId
  }));
}
