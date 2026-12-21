import type {Line} from './math.mjs';
export const single:'linear-equation',pair:'linear-equations-pair',explorer:'linear-equations-explorer';
export const defaults:Record<string,Record<string,string>>;
export const actions:Record<string,string[]>;
export type Preset={id:string;name:string;attrs:Record<string,string>;equations:string[]};
export type Config={id:string;xs:number[];ys:number[];axes:string[];step:number;slider?:{lo:number;hi:number;start:number;delta:number};equations:string[];lines:Line[];labels:string[];showPoints:boolean;axis:string;targets:number[];required:number};
export function presets(markdown:string):Preset[];
export function configure(id:string,attrs:Record<string,string>):Config;
export function checkTask(c:Config,action:string):void;
type Meta={activityId:string;model:string};
export type LinearEvent=Meta & (
  | {type:'graph-point';line:number;x:number;y:number;correct:boolean;complete:boolean;remaining:number}
  | {type:'graph-intersection';correct:boolean;answer:'point'|'none'|'infinite';x?:number;y?:number}
  | {type:'graph-parameter';name:'k';value:number;case:'parallel'|'coincident'|'intersecting'}
);
export function linearEvent(value:unknown):LinearEvent;
