import type {Values} from '../types';
import type {Point} from './math.mjs';
export function initial(config:Values):Values;
export function act(c:Values,s:Values,action:string):Values;
export function attempt(c:Values,s:Values,answer:Point|'none'|'infinite'):{state:Values;event:Values};
