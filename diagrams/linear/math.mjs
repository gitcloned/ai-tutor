// Affine expressions are [x coefficient, y coefficient, constant]. No code evaluation.
const scalar = n => [0,0,n];
const scale = (p,n) => p.map(v=>v*n);
const add = (p,q) => p.map((v,i)=>v+q[i]);
const variable = p => p[0]!==0 || p[1]!==0;
export const near = (a,b=0) => Math.abs(a-b)<1e-8;
export const round = n => Number(n.toFixed(9));

export function parseLine(source,k) {
  if (!source || source.length>160) throw Error('Enter a linear equation of up to 160 characters.');
  const tokens=source.toLowerCase().replaceAll('−','-').replaceAll('×','*').replaceAll('÷','/')
    .match(/\d+(?:\.\d*)?|\.\d+|[^\s]/g) ?? [];
  let i=0;
  const take = t => tokens[i]===t && Boolean(++i);
  function atom() {
    if (take('-')) return scale(atom(),-1);
    if (take('+')) return atom();
    if (take('(')) {
      const value=sum();
      if (!take(')')) throw Error('Close the parenthesis.');
      return value;
    }
    if (take('x')) return [1,0,0];
    if (take('y')) return [0,1,0];
    if (k!==undefined && take('k')) return scalar(k);
    if (/^[.0-9]/.test(tokens[i]) && Number.isFinite(Number(tokens[i]))) return scalar(Number(tokens[i++]));
    throw Error('Expected x, y, a number or a parenthesised expression.');
  }
  function product() {
    let p=atom();
    while (true) {
      const divide=take('/');
      if (!divide && !take('*') && !['x','y','k','('].includes(tokens[i])) break;
      const q=atom();
      if (divide && (variable(q)||!q[2])) throw Error('Divide only by a non-zero scalar.');
      if (variable(p)&&variable(q)) throw Error('Only linear equations are supported.');
      p=divide?scale(p,1/q[2]):variable(q)?scale(q,p[2]):scale(p,q[2]);
    }
    return p;
  }
  function sum() {
    let p=product();
    while (tokens[i]==='+' || tokens[i]==='-') {
      const sign=tokens[i++]==='+'?1:-1;
      p=add(p,scale(product(),sign));
    }
    return p;
  }
  const left=sum();
  if (!take('=')) throw Error('Use one equals sign and linear terms only.');
  const line=add(left,scale(sum(),-1));
  if (i!==tokens.length || !variable(line) || !line.every(v=>Number.isFinite(v)&&Math.abs(v)<=1e9))
    throw Error('The equation must describe one finite straight line.');
  return line;
}

export function relation([a,b,c],[d,e,f]) {
  const det=a*e-b*d;
  const zero=(p,q)=>Math.abs(p-q)<=1e-12*Math.max(Math.abs(p),Math.abs(q));
  if (zero(a*e,b*d)) return {kind:zero(a*f,c*d)&&zero(b*f,c*e)?'coincident':'parallel'};
  return {kind:'intersecting',x:(b*f-c*e)/det,y:(c*d-a*f)/det};
}

export const onLine=([a,b,c],x,y)=>near((a*x+b*y+c)/Math.hypot(a,b));
export const snap=(n,step)=>round(Math.round(n/step)*step);
export const inside=(n,[lo,hi])=>n>=lo-1e-8 && n<=hi+1e-8;

export function segment([a,b,c],xs,ys) {
  const points=[];
  function addPoint(x,y) {
    if (inside(x,xs)&&inside(y,ys)&&!points.some(p=>near(p.x,x)&&near(p.y,y))) points.push({x,y});
  }
  if (b) for (const x of xs) addPoint(x,(-a*x-c)/b);
  if (a) for (const y of ys) addPoint((-b*y-c)/a,y);
  return points;
}
