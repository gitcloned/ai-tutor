import {spawn} from 'node:child_process';
import {readFile,writeFile,rename,open} from 'node:fs/promises';
const file=process.argv[2];const job=JSON.parse(await readFile(file,'utf8'));
const save=async()=>{await writeFile(file+'.tmp',JSON.stringify(job,null,2));await rename(file+'.tmp',file);};
try{
 job.status='running';job.pid=process.pid;await save();
 const log=await open(job.log,'a');
 const child=spawn(process.execPath,[job.script,job.url,'--out',job.exportRoot,'--limit',String(job.limit),...(job.images?['--images']:[]),...(job.sampleAssessments?['--sample-assessments']:[])],{stdio:['ignore',log.fd,log.fd]});
 const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',(code,signal)=>resolve(signal?null:code));});
 await log.close();job.exitCode=code;job.status=code===0?'completed':code===2?'partial':'failed';
}catch(e){job.status='failed';job.error=e.message;}
job.finishedAt=new Date().toISOString();await save();
