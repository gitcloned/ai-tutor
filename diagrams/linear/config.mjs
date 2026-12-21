import {inside,near,parseLine,relation,round,snap} from './math.mjs';

export const single='linear-equation', pair='linear-equations-pair', explorer='linear-equations-explorer';
const view={'x-range':'-8,12','y-range':'-6,10','axis-labels':'x,y',quadrant:'all',snap:'1','point-labels':'yes'};
const two={line1:'2x + y = 6',line2:'4x - 2y = 4',labels:'L1,L2'};
export const defaults={
  [single]:{equation:'2x + 3y = 12',points:'2','x-targets':'','y-targets':'',...view},
  [pair]:{...two,...view},
  [explorer]:{...two,line1:'2x + 3y = 7',line2:'(k-1)x + (k+2)y = 3',range:'-5,10',step:'1',start:'0',...view}
};
export const actions={
  [single]:['setup','ask','ask-intercepts','reveal','plot','reset'],
  [pair]:['setup','ask-line1','show-line1','ask-line2','show-line2','plot','ask-intersection','reveal-solution','reset'],
  [explorer]:['explore','show-ratios','show-classification','reset']
};
function numbers(s) {
  const list=s.split(',').map(v=>v.trim());
  if (list.some(x=>!x || !Number.isFinite(Number(x)) || Math.abs(Number(x))>10000)) throw Error('Enter comma-separated finite numbers up to 10000.');
  return list.map(Number);
}
function range(s,first=false) {
  const r=numbers(s);
  if(first)r[0]=0;
  if (r.length!==2||r[1]-r[0]<1||r[1]-r[0]>200) throw Error('Ranges must increase by 1–200 units.');
  return r;
}
function labels(s){
  const result=s.split(',').map(x=>x.trim());
  if(result.length!==2||result.some(x=>!x||x.length>20))throw Error('Enter two short labels separated by a comma.');
  return result;
}
export function configure(id,attrs) {
  if(!Object.hasOwn(defaults,id))throw Error('Unknown linear diagram.');
  for (const key of Object.keys(attrs)) if(!Object.hasOwn(defaults[id],key))throw Error('Unknown field /'+key);
  const v={...defaults[id],...attrs};
  if(!['first','all'].includes(v.quadrant)||!['yes','no'].includes(v['point-labels']))throw Error('Invalid quadrant or point label option.');
  const first=v.quadrant==='first';
  const xs=range(v['x-range'],first),ys=range(v['y-range'],first);
  const step=Number(v.snap);
  if (!(step>=0.01&&step<=10)) throw Error('Snap must be between 0.01 and 10.');
  const equations=id===single?[v.equation]:[v.line1,v.line2];
  let slider;
  if(id===explorer) {
    const [lo,hi]=range(v.range),delta=+v.step,start=+v.start;
    if (!v.start.trim()||!inside(start,[lo,hi])||!(delta>0)||!Number.isFinite(delta)||(hi-lo)/delta>500||
       !near((hi-lo)/delta,Math.round((hi-lo)/delta))||!near((start-lo)/delta,Math.round((start-lo)/delta)))
      throw Error('Choose a reachable start and end with at most 500 equal steps.');
    if(!equations.some(e=>/k/i.test(e))) throw Error('Include k in a line.');
    slider={lo,hi,delta,start};
    for(let i=0;i<=Math.round((hi-lo)/delta);i++) for(const eq of equations) {
      const k=round(lo+i*delta);
      try {parseLine(eq,k);}catch(err){throw Error('At k = '+k+': '+err.message);}
    }
  }
  const lines=equations.map(e=>parseLine(e,slider?.start));
  const axis=v['y-targets']?'y':'x', targets=v[axis+'-targets']?numbers(v[axis+'-targets']):[];
  const required=Number(v.points??2);
  if (v['x-targets']&&v['y-targets']) throw Error('Choose x or y targets, not both.');
  if (targets.length>20||new Set(targets).size!==targets.length||!Number.isInteger(required)||required<1||required>20)
    throw Error('Choose 1–20 distinct points.');
  const config={id,xs,ys,step,axes:labels(v['axis-labels']),labels:v.labels?labels(v.labels):['L1'],showPoints:v['point-labels']==='yes',
    equations,lines,slider,axis,targets,required};
  if (targets.length) checkTask(config,'ask');
  return config;
}
export const reachable=(c,x,y)=>inside(x,c.xs)&&inside(y,c.ys)&&near(x,snap(x,c.step))&&near(y,snap(y,c.step));
export function checkTask(c,action) {
  if (!actions[c.id].includes(action)) throw Error('Unknown action '+action+' for '+c.id);
  if (action==='ask-intersection') {
    const r=relation(...c.lines);
    if(r.kind==='intersecting'&&!reachable(c,r.x,r.y))throw Error('The intersection must be in view and reachable with this snap.');
    return;
  }
  if (!action.startsWith('ask'))return;
  const index=action==='ask-line2'?1:0;
  const [a,b,d]=c.lines[index];
  const error='Adjust ranges or snap so all required points are reachable.';
  if (action==='ask-intercepts') {
    if(!a||!b||!d||!reachable(c,-d/a,0)||!reachable(c,0,-d/b)) throw Error('Use two distinct, reachable intercepts.');
  } else if(c.targets.length) {
    for(const t of c.targets) {
      if(c.axis==='x' ? !b||!reachable(c,t,(-a*t-d)/b) : !a||!reachable(c,(-b*t-d)/a,t))throw Error(error);
    }
  } else {
    let found=0;
    if (!b) {
      const low=Math.ceil(c.ys[0]/c.step-1e-8);
      if (reachable(c,-d/a,low*c.step))found=Math.floor(c.ys[1]/c.step+1e-8)-low+1;
    } else for(let i=Math.ceil(c.xs[0]/c.step-1e-8);i<=c.xs[1]/c.step+1e-8 && found<c.required;i++){
      const x=i*c.step;
      if(reachable(c,x,(-a*x-d)/b))found++;
    }
    if(found<c.required)throw Error(error);
  }
}
export function presets(markdown) {
  const found=[];
  const lines=markdown.split(/\r?\n/).map(line=>line.trim());
  let inSteps=false;
  for(let i=0;i<lines.length;i++){
    if(/^## /.test(lines[i])) inSteps=true;
    if(/^model:[ \t]*@/.test(lines[i])&&(!inSteps||!/^model:[ \t]*@[\w-]+[ \t]*$/.test(lines[i])||
        !/^\/action:[ \t]*[\w-]+[ \t]*$/.test(lines[i+1]??'')||lines[i+2]?.startsWith('/')))
      throw Error('Use model: @name and exactly one /action: in a numbered step.');
    if(!/^# Diagram:/.test(lines[i])) continue;
    const name=lines[i].slice(10).trim();
    if(inSteps||!/^[-a-zA-Z0-9_]{1,50}$/.test(name)||found.some(p=>p.name===name))throw Error('Use unique # Diagram: names before the first step.');
    const id=lines[++i]?.match(/^model:\s*([\w-]+)\s*$/)?.[1];
    if(!Object.hasOwn(defaults,id))throw Error('Choose a linear diagram model after # Diagram: '+name);
    const attrs={};
    while(lines[i+1]?.trim().startsWith('/')){
      const match=lines[++i].trim().match(/^\/([\w-]+):\s*(.*)$/);
      if(!match||Object.hasOwn(attrs,match[1])||!Object.hasOwn(defaults[id],match[1]))throw Error('Invalid or duplicate field in '+name);
      attrs[match[1]]=match[2];
    }
    for(const key of id===single?['equation']:['line1','line2']) if(!attrs[key])throw Error(name+' needs /'+key);
    const config=configure(id,attrs);
    found.push({id,name,attrs,equations:config.equations});
  }
  for (const match of lines.join('\n').matchAll(/^model:\s*@([\w-]+)[ \t]*\r?\n\/action:[ \t]*([\w-]+)/gm)){
    const p=found.find(p=>p.name===match[1]);
    if(!p)throw Error('Unknown diagram @'+match[1]);
    if(match[2]!=='remove')checkTask(configure(p.id,p.attrs),match[2]);
  }
  return found;
}

// Only forward recognised fields from student clients.
export function linearEvent(a){
  const {type,model,activityId,x,y,correct}=a;
  const base={type,model,activityId};
  const point=Number.isFinite(x)&&Number.isFinite(y);
  if(typeof activityId!=='string'||!activityId||activityId.length>200)throw Error('Invalid graph activity ID.');
  if(type==='graph-parameter'&&model===explorer&&a.name==='k'&&Number.isFinite(a.value)&&['parallel','intersecting','coincident'].includes(a.case))
    return {...base,name:'k',value:a.value,case:a.case};
  if(typeof correct==='boolean'){
    if(type==='graph-intersection'&&model===pair&&(a.answer==='point'?point:['none','infinite'].includes(a.answer)))
      return {...base,answer:a.answer,correct,...(a.answer==='point'?{x,y}:{})};
    if(type==='graph-point'&&point&&[single,pair].includes(model)&&(a.line===1||model===pair&&a.line===2)&&
      Number.isInteger(a.remaining)&&a.remaining>=0&&a.remaining<=20&&a.complete===(a.remaining===0))
      return {...base,x,y,correct,line:a.line,remaining:a.remaining,complete:a.complete};
  }
  throw Error('Invalid linear graph event.');
}
