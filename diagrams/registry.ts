import type {DiagramDefinition} from './types';
const modules=import.meta.glob<{default:DiagramDefinition}>('./library/*/index.ts',{eager:true});
export const diagrams=Object.values(modules).map(m=>m.default).sort((a,b)=>a.title.localeCompare(b.title));
if(new Set(diagrams.map(d=>d.id)).size!==diagrams.length)throw new Error('Diagram IDs must be unique.');
