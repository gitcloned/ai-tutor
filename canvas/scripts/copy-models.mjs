import {cp,mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
const destination=new URL('../dist/api/models/',import.meta.url);
const library=new URL('../../diagrams/library/',import.meta.url);
await mkdir(destination,{recursive:true});const models=[];
for(const entry of await readdir(library,{withFileTypes:true})){
 if(!entry.isDirectory())continue;
 let manifest;try{manifest=JSON.parse(await readFile(new URL(entry.name+'/manifest.json',library),'utf8'));}catch(e){if(e.code==='ENOENT')continue;throw e;}
 const output=new URL(manifest.id+'/',destination);await mkdir(output,{recursive:true});
 await writeFile(new URL('manifest.json',output),JSON.stringify(manifest,null,2));
 try{await cp(new URL(entry.name+'/assets/',library),new URL('assets/',output),{recursive:true});}catch(e){if(e.code!=='ENOENT')throw e;}
 models.push({id:manifest.id,title:manifest.title,manifest:manifest.id+'/manifest.json'});
}
models.sort((a,b)=>a.id.localeCompare(b.id));await writeFile(new URL('catalog.json',destination),JSON.stringify({models},null,2));
console.log('Included diagram resources in the static build.');
