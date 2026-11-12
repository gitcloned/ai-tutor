import { z } from 'zod';
export const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/);
export const version = z.string().min(1).describe('Exact updatedAt value from the last read.');
export const object = z.record(z.string(), z.unknown());
export const document = z.object({id, title:z.string().min(1)}).passthrough();
export function tool(server,name,description,shape,fn,readOnly=false) {
 server.registerTool(name,{description,inputSchema:shape,annotations:{readOnlyHint:readOnly,destructiveHint:!readOnly,openWorldHint:name==='external_sources_khan_academy_start_scrape'}},async args=>{
  try { const data=await fn(args);return {content:[{type:'text',text:JSON.stringify(data,null,2)}]}; }
  catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
 });
}
export function crud(server,api,prefix,kind,allowed=()=>true,defaults={}) {
 tool(server,prefix+'_list','List matching records; returns at most limit records with pagination.',{query:z.string().optional(),offset:z.number().int().min(0).default(0),limit:z.number().int().min(1).max(100).default(30)},async({query,offset,limit})=>{const w=await api.workspace();const rows=w[kind].filter(allowed).filter(d=>!query||JSON.stringify(d).toLowerCase().includes(query.toLowerCase()));return {total:rows.length,items:rows.slice(offset,offset+limit)};},true);
 tool(server,prefix+'_get','Read a record, including updatedAt for concurrency-safe updates.',{id},async({id})=>{const d=await api.get(kind,id);if(!allowed(d))throw new Error('Record belongs to another module.');return d;},true);
 tool(server,prefix+'_create','Create a record. Supply a unique id, title and required domain fields. Backend validates relationships.',{document},async({document})=>{const d={...defaults,...document};id.parse(d.id);if(!allowed(d))throw new Error('Unsupported record type for this module.');return api.create(kind,d);});
 tool(server,prefix+'_update','Patch a record without replacing unrelated fields. Requires the last-read updatedAt.',{id,expectedUpdatedAt:version,patch:object},async({id,expectedUpdatedAt,patch})=>{const d=await api.get(kind,id);if(!allowed(d)||!allowed({...d,...patch}))throw new Error('Unsupported record type for this module.');return api.update(kind,id,patch,expectedUpdatedAt);});
}
