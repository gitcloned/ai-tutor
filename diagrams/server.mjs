import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,sep,extname} from 'node:path';
import {resourcesMiddleware} from './resources.mjs';
const dist=resolve(fileURLToPath(new URL('./dist/',import.meta.url)));
export const resourceServer=()=>createServer((req,res)=>resourcesMiddleware(req,res,async()=>{try{
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
 const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 const route=pathname==='/'||pathname==='/diagrams'||/^\/diagrams\/[\w-]+\/?$/.test(pathname);
 const file=route?resolve(dist,'index.html'):resolve(dist,'.'+pathname);
 if(!file.startsWith(dist+sep)){res.writeHead(404);res.end();return;}
 const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'};const type=types[extname(file)];if(!type)throw Error('Not found');const body=await readFile(file);res.writeHead(200,{'Content-Type':type,'X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:body);
 }catch{res.writeHead(404);res.end('Not found. Build Diagram Studio with pnpm --dir diagrams build.');}}));
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))resourceServer().listen(Number(process.env.PORT||32003),'127.0.0.1',()=>console.log('Diagram Studio: http://127.0.0.1:'+(process.env.PORT||32003)+'/diagrams'));
