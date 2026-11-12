import {readFile,readdir,realpath} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,sep,extname} from 'node:path';
const root=fileURLToPath(new URL('./library/',import.meta.url));
export async function resourceData(pathname){
 const models=[];
 for(const entry of await readdir(root,{withFileTypes:true})){if(!entry.isDirectory())continue;try{const m=JSON.parse(await readFile(resolve(root,entry.name,'manifest.json'),'utf8'));models.push({id:m.id,title:m.title,manifest:m.id+'/manifest.json',folder:entry.name});}catch(e){if(e.code!=='ENOENT')throw e;}}
 models.sort((a,b)=>a.id.localeCompare(b.id));
 if(pathname==='/interactive-models/catalog.json')return {type:'application/json',data:JSON.stringify({models:models.map(({folder,...m})=>m)})};
 const match=pathname.match(/^\/interactive-models\/([^/]+)\/(.+)$/);if(!match)return null;
 const model=models.find(m=>m.id===match[1]);if(!model)return null;
 const base=await realpath(resolve(root,model.folder));const file=await realpath(resolve(base,decodeURIComponent(match[2])));if(!file.startsWith(base+sep))return null;
 const type={'.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.glb':'model/gltf-binary','.gltf':'model/gltf+json','.bin':'application/octet-stream'}[extname(file)];if(!type)return null;
 return {type,data:await readFile(file)};
}
export function resourcesMiddleware(req,res,next){const pathname=new URL(req.url,'http://localhost').pathname;if(!pathname.startsWith('/interactive-models/'))return next();if(!['GET','HEAD'].includes(req.method)){res.statusCode=405;return res.end();}resourceData(pathname).then(result=>{if(!result){res.statusCode=404;return res.end('Resource not found');}res.setHeader('Content-Type',result.type);res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('X-Content-Type-Options','nosniff');res.end(req.method==='HEAD'?undefined:result.data);}).catch(()=>{res.statusCode=404;res.end('Resource not found');});}
