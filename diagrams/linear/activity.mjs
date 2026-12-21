import {checkTask,explorer,reachable} from './config.mjs';
import {near,onLine,relation} from './math.mjs';

export function initial(c) {
  return {points:[[],[]],visible:[true,true],mode:c.id===explorer?'explore':'plot',k:c.slider?.start};
}
export function act(c,s,action) {
  checkTask(c,action);
  if(action==='reset'||action==='setup')return {...initial(c),visible:action==='setup'?[false,false]:[true,true]};
  if(action==='show-ratios')return {...s,ratios:true};
  if(action==='show-classification')return {...s,classification:true};
  // Repeating an unfinished question for a hint must not erase correct work.
  if(action===s.mode && action.startsWith('ask') && !s.complete)return s;
  const visible=[...s.visible];
  const index=action.endsWith('2')?1:0;
  const points=[...s.points];
  if(action.startsWith('ask')&&action!=='ask-intersection'){
    visible[index]=false;
    points[index]=[];
  }else if(action.startsWith('show-line'))visible[index]=true;
  else visible.fill(true);
  return {...s,mode:action,index,points,visible,feedback:'',complete:false,attempt:null};
}

export function attempt(c,s,answer) {
  const {x,y}=answer;
  const selected=typeof answer==='string'?answer:'point';
  if(selected==='point'&&!reachable(c,x,y))throw Error('Choose a point on the visible snap grid.');
  if(s.mode==='ask-intersection'){
    const r=relation(...c.lines);
    const correct=r.kind==='parallel'?answer==='none':r.kind==='coincident'?answer==='infinite':
      selected==='point'&&near(x,r.x)&&near(y,r.y);
    return {state:{...s,complete:correct,attempt:selected==='point'?answer:null,
      feedback:correct?'Correct.': 'Check both equations and try again.'},
      event:{type:'graph-intersection',answer:selected,...(selected==='point'?{x,y}:{}),correct}};
  }
  const index=s.index;
  const points=[...s.points],old=points[index];
  const intercept=s.mode==='ask-intercepts';
  const duplicate=old.some(p=>near(p.x,x)&&near(p.y,y));
  const matches=intercept?near(x)||near(y):!c.targets.length||c.targets.some(t=>near(t,answer[c.axis]));
  const correct=!duplicate&&matches&&onLine(c.lines[index],x,y);
  if(correct)points[index]=[...old,{x,y}];
  const total=intercept?2:c.targets.length||c.required;
  const remaining=total-points[index].length;
  const complete=remaining===0;
  const feedback=duplicate?'Choose a different point.':!matches?'Use the requested coordinates.':!correct?'That point is off the line. Try again.':
    complete?'All points correct.':remaining+' more point'+(remaining===1?'':'s')+' to go.';
  return {state:{...s,points,feedback,complete,attempt:correct?null:answer},
    event:{type:'graph-point',line:index+1,x,y,correct,complete,remaining}};
}
