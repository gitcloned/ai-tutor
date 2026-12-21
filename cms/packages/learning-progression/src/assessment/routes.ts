import type {Express,Request,Response} from 'express';
import {readFileSync} from 'node:fs';
import {TopicEvaluator} from './evaluator.js';
import {AssessmentService} from './service.js';
import {Evaluations} from './store.js';

function modelSettings() {
  // Local development already configures Gemini in agent/.env.
  const local:Record<string,string>={};
  const file=process.env.ASSESSMENT_ENV_FILE ??
    (process.env.NODE_ENV!=='production' ? new URL('../../../../../agent/.env',import.meta.url) : undefined);
  if (file && !process.env.GEMINI_API_KEY) {
    try {
      for (const line of readFileSync(file,'utf8').split(/\r?\n/)) {
        const pair=/^(GEMINI_API_KEY|GEMINI_MODEL)=(.*)$/.exec(line.trim());
        if (pair) local[pair[1]]=pair[2].trim().replace(/^["']|["']$/g,'');
      }
    } catch { /* Missing configuration is reported only when evaluating. */ }
  }
  return {key:process.env.GEMINI_API_KEY ?? local.GEMINI_API_KEY ?? '',
    model:process.env.ASSESSMENT_MODEL ?? process.env.GEMINI_MODEL ?? local.GEMINI_MODEL ?? 'gemini-3.8-flash'};
}

export function registerAssessments(app:Express,imageDir:string,
  authorize:(req:Request,res:Response)=>boolean,cmsGet:(path:string)=>Promise<any>) {
  const {key,model}=modelSettings();
  const service=new AssessmentService(new TopicEvaluator(imageDir,key,model),
    topic=>cmsGet('/garage/topics/'+encodeURIComponent(topic)+'/assessment-context'));
  app.post('/assessments/evaluate',async(req,res)=>{
    if (!authorize(req,res)) return;
    try {res.json(await service.evaluate(req.body));}
    catch (error) {
      console.error('Assessment evaluation failed',req.body?.sessionId,(error as Error).message);
      res.status(422).json({error:'Unable to evaluate this assessment'});
    }
  });
  app.get('/students/:studentId/assessments',async(req,res,next)=>{
    try {
      res.json(await Evaluations.find({studentId:req.params.studentId})
        .select('sessionId assessedAt results.nodeId results.outcomes.stepIds')
        .sort({assessedAt:-1}).lean());
    } catch(error){next(error);}
  });
  app.get('/sessions/:id/assessment',async(req,res,next)=>{
    try {res.json(await Evaluations.findOne({sessionId:req.params.id}).lean());}
    catch(error){next(error);}
  });
}
