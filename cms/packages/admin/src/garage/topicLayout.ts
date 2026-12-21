import type {Workspace,Doc,Dependency} from './Garage';

export const width=382, head=104, row=64, inset=52, chip=width-2*inset;
type Point={x:number;y:number};
export type Edge=Dependency & {to:string};

export function topicIndex(data:Workspace){
  const nodes=new Map(data.nodes.map(n=>[n.id,n]));
  const topics=data.nodes.filter(n=>n.kind==='chapter'&& !['unit','subject'].includes(n.groupType)
    && (n.groupType==='chapter'||nodes.get(n.parentId)?.parentId||data.nodes.some(c=>c.parentId===n.id&&c.kind==='concept')));
  const children=new Map<string,Doc[]>(topics.map(n=>[n.id,[]]));
  for(const n of data.nodes)if(n.kind==='concept')children.get(n.parentId)?.push(n);
  for(const list of children.values())list.sort((a,b)=>a.order-b.order);
  const edges=(data.dependencies??[]).filter((e):e is Edge=>!!e.to&&[e.from,e.to].every(id=>{
    const n=nodes.get(id);
    return n?.kind==='concept'&&children.has(n.parentId);
  }));
  return {nodes,topics,children,edges};
}

// Traverse only expanded topics. Arrows point from the required chip to its learner.
export function layout(index:ReturnType<typeof topicIndex>,root:string,expanded:Set<string>,pinned:string[],redirects:boolean){
  const {nodes,children}=index;
  const edges=index.edges.filter(e=>redirects||!e.planId);
  const columns=new Map<string,number>([[root,0]]);
  const neighbors=new Map<string,Map<string,number>>();
  for(const edge of edges){
    const a=nodes.get(edge.to)!.parentId,b=nodes.get(edge.from)!.parentId;
    if(a===b)continue;
    for(const [id,other,dir] of [[a,b,1],[b,a,-1]] as const){
      if(!neighbors.has(id))neighbors.set(id,new Map());
      neighbors.get(id)!.set(other,dir);
    }
  }
  function visit(){
    for(const [id,col] of columns){
      if(id!==root&&!expanded.has(id))continue;
      for(const [other,dir] of neighbors.get(id)??[]){
        if(!columns.has(other))columns.set(other,col+dir);
      }
    }
  }
  visit();
  for(const id of pinned)if(!columns.has(id)&&children.has(id))columns.set(id,1);
  visit();
  const min=Math.min(...columns.values()),max=Math.max(...columns.values());
  const totals=new Map<number,number>();
  const cards=Array.from(columns,([id,col])=>{
    const items=children.get(id)??[];
    const h=head+row*Math.max(items.length,1)+12;
    const y=totals.get(col)??0;
    totals.set(col,y+h+60);
    return {id,col,items,h,x:(col-min)*(width+160)+34,y,more:[...neighbors.get(id)?.keys()??[]].filter(k=>!columns.has(k)).length};
  });
  const height=Math.max(...totals.values())+24;
  const positions=new Map<string,Point>();
  for(const card of cards){
    card.y+=(height-totals.get(card.col)!)/2+30;
    card.items.forEach((n,i)=>positions.set(n.id,{x:card.x+inset,y:card.y+head+i*row+24}));
  }
  const visible=edges.filter(e=>positions.has(e.to)&&positions.has(e.from));
  const paths=visible.map((edge,i)=>{
    const a=positions.get(edge.to)!,b=positions.get(edge.from)!;
    const internal=nodes.get(edge.to)!.parentId===nodes.get(edge.from)!.parentId;
    const forward=a.x<b.x;
    const right=internal?a.x>34+inset:forward;
    const x=a.x+(right?chip:0),end=b.x+((internal?right:!right)?chip:0);
    const y=a.y+(edge.planId?11:4),to=b.y+(edge.planId?-12:-5);
    const dir=right?1:-1;
    let d:string;
    if(internal){
      const bend=x+dir*(20+Math.min(37,Math.abs(y-to)*.12)+(edge.planId?7:0));
      d=`M${x} ${y} C${bend} ${y} ${bend} ${to} ${end} ${to}`;
    }else if(a.x===b.x){
      const lane=x-78-i%6*5;
      d=`M${x} ${y} H${lane} V${to} H${b.x}`;
    }else if(Math.abs(a.x-b.x)===width+160){
      const bend=(end-x)/2;
      d=`M${x} ${y} C${x+bend} ${y} ${end-bend} ${to} ${end} ${to}`;
    }else{
      // Long links use the outer lane so they never cut through another topic.
      const lane=8+i%6*4;
      d=`M${x} ${y} H${x+dir*92} V${lane} H${end-dir*92} V${to} H${end}`;
    }
    return {edge,d};
  });
  return {cards,paths,width:(max-min)*(width+160)+width+68,height};
}

export function reachable(edges:Edge[],start:string,reverse=false){
  const visited=new Set([start]);
  for(const id of visited)for(const edge of edges){
    if((reverse?edge.from:edge.to)===id)visited.add(reverse?edge.to:edge.from);
  }
  return visited;
}
