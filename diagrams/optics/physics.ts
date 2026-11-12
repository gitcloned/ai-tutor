export const radians=(angle:number)=>angle*Math.PI/180;
export const degrees=(angle:number)=>angle*180/Math.PI;
export const round=(value:number)=>Math.round(value*10)/10;

export function reflection(incidence:number,rotation:number){
  return {incidence:incidence-rotation,outgoing:180-incidence+2*rotation,turn:2*rotation};
}
export function refraction(incidence:number,n1:number,n2:number){
  const sine=n1*Math.sin(radians(incidence))/n2;
  if(sine>1+1e-12)return {tir:true,angle:null};
  return {tir:false,angle:degrees(Math.asin(Math.min(1,sine)))};
}
export function mirrorImage(distance:number,focal:number){
  const u=-distance;
  if(Math.abs(u-focal)<1e-9)return {u,v:null,m:null,nature:'at infinity'};
  const v=focal*u/(u-focal),m=-v/u;
  return {u,v,m,nature:v<0?'real':'virtual'};
}
export function numberValue(values:Record<string,string>,key:string,min:number,max:number){
  if(!values[key]?.trim())throw new Error(key+' needs a number.');
  const n=Number(values[key]);
  if(!Number.isFinite(n)||n<min||n>max)throw new Error(key+' must be between '+min+' and '+max+'.');
  return n;
}
