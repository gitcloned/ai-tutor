import {phaseForState} from '../learning/stateManagement.js';
import {nextStateFor} from '../learning/what-is-next.js';
import {selectNextConcept,withSessionActivity} from '../../../cms/packages/progression/dist/index.js';
import {buildPlanFromMarkdown} from '../learning/plan-builder-v2.js';
import {NotebookFiles, NotebookConflict} from '../notebooks.js';
import {lp,cms} from '../api.js';
import {testStates,testStages,testLearner,testOwner,type TestStage} from '../test-sessions.js';
import type {Concept} from '../types.js';
import type {Session} from '../types.js';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import { createServer }              from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import type { IncomingMessage }       from 'http';
import { startHeartbeat }             from './heartbeat.js';
import type { Transport, StudentInput } from '../transport.js';
import type { LogEntry }              from '../types.js';
import type { TurnEvent }             from '../engine.js';
import type { BaseMedium }            from '../medium/base.js';
import type { SessionManager }        from '../session-manager.js';

type Handler<T> = (arg: T) => void | Promise<void>;

// ── Per-connection transport ──────────────────────────────────────────────────
// One instance per WebSocket connection. Handed to SessionManager.join().

class PerConnectionTransport implements Transport {
  private messageHandlers:      Handler<StudentInput>[] = [];
  private connectedHandlers:    Handler<void>[]         = [];
  private disconnectedHandlers: Handler<void>[]         = [];

  readonly medium?: BaseMedium;

  constructor(private readonly ws: WebSocket, medium?: BaseMedium) {
    this.medium = medium;
  }

  on(event: 'message',      handler: Handler<StudentInput>): void;
  on(event: 'connected',    handler: Handler<void>):         void;
  on(event: 'disconnected', handler: Handler<void>):         void;
  on(event: string, handler: Handler<any>): void {
    if (event === 'message')      this.messageHandlers.push(handler);
    if (event === 'connected')    this.connectedHandlers.push(handler);
    if (event === 'disconnected') this.disconnectedHandlers.push(handler);
  }

  handle(event: TurnEvent): void {
    if (this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify(event));
  }

  onLog(entry: LogEntry): void {
    const colours: Record<string, string> = {
      debug: '\x1b[90m', info: '\x1b[36m', warn: '\x1b[33m', error: '\x1b[31m',
    };
    process.stderr.write(`${colours[entry.level] ?? ''}[${entry.level.toUpperCase()}] ${entry.message}\x1b[0m\n`);
  }

  async fireConnected(): Promise<void> {
    await Promise.all(this.connectedHandlers.map(h => h()));
  }

  async fireMessage(input: StudentInput): Promise<void> {
    for (const h of this.messageHandlers) await h(input);
  }

  fireDisconnected(): void {
    this.disconnectedHandlers.forEach(h => h());
  }
}

// ── Multi-session server ──────────────────────────────────────────────────────

export interface MultiSessionServerOptions {
  port?:   number;
  medium?: () => BaseMedium;  // factory — called once per connection
}

export class MultiSessionServer {
  private readonly port:          number;
  private readonly mediumFactory: (() => BaseMedium) | undefined;

  constructor(opts: MultiSessionServerOptions = {}) {
    this.port          = opts.port   ?? 32004;
    this.mediumFactory = opts.medium;
  }

  start(sm: SessionManager): void {
    const notebooks = new NotebookFiles();
    const access = new Map<string,{studentId:string;ticket:string}>();
    const previewOwners=new Map<string,{owner:string;expires:number}>();
    async function testIdentity(req:IncomingMessage){
      const response=await fetch(`${process.env.ERP_URL??'http://localhost:32005'}/me`,{headers:{Authorization:req.headers.authorization??''},signal:AbortSignal.timeout(10000)});
      if(!response.ok)throw new Error('Please sign in to test a concept.');
      const user=await response.json() as {studentId?:string;userId?:string};
      const id=user.studentId??user.userId;if(!id)throw new Error('Missing test owner');return id;
    }
    async function authenticate(req:IncomingMessage,studentId:string){
      const owner=testOwner(studentId);
      const preview=previewOwners.get(req.headers.authorization?.replace(/^Bearer /,'')??'');
      if(owner&&preview?.owner===owner&&preview.expires>Date.now())return;
      if(owner){if(await testIdentity(req)!==owner)throw new Error('This test belongs to another user.');return;}

      const base=process.env.ERP_URL??'http://localhost:32005';
      const response=await fetch(`${base}/me?studentId=${encodeURIComponent(studentId)}`,{headers:{Authorization:req.headers.authorization??''},signal:AbortSignal.timeout(10000)});
      if(!response.ok)throw new Error('Please sign in with access to this student.');
      const user=await response.json() as {studentId?:string};
      if(user.studentId!==studentId)throw new Error('This session belongs to another student.');
    }
    function address(req:IncomingMessage,id:string,ticket:string){const url=new URL(sessionSocketUrl(req,id));url.searchParams.set('ticket',ticket);return url.href;}
    const http = createServer(async (req, res) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

      if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

      if(req.method==='GET'&&req.url?.startsWith('/test-concepts?')){
        try{
          await testIdentity(req);
          const topicId=new URL(req.url,'http://local').searchParams.get('topicId');
          if(!topicId)throw new Error('Choose a topic.');
          const concepts=await cms.get<Concept[]>(`/garage/topics/${encodeURIComponent(topicId)}/concepts`);
          res.setHeader('Content-Type','application/json');
          res.end(JSON.stringify(concepts.map(c=>({id:c.id,title:c.title,stages:testStages(c)}))));
        }catch(e){res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:String(e)}));}return;
      }
      if(req.method==='POST'&&(req.url==='/test-sessions'||req.url==='/garage-preview-sessions')){
        try{
          const body=JSON.parse(await readBody(req));
          const direct=req.url==='/garage-preview-sessions';
          const owner=direct?randomBytes(12).toString('hex'):await testIdentity(req);
          const garagePreview=direct ? await cms.post<import('../types.js').GaragePreview>('/garage/preview-tickets/redeem',{ticket:body.ticket}) : body.planId ? await cms.get<import('../types.js').GaragePreview>(`/garage/plans/${encodeURIComponent(body.planId)}/preview`) : undefined;
          const conceptId=garagePreview?.nodeId ?? body.conceptId;
          const stage=(garagePreview ? ({assess:'Assess',learn:'Learn',master:'Master'} as Record<string,string>)[garagePreview.phase] : body.stage) as TestStage;
          if(!stage)throw new Error('This plan phase is not supported by tutor preview yet.');
          if(garagePreview&&!buildPlanFromMarkdown(garagePreview.markdown,garagePreview.questions).steps.length)throw new Error('Add numbered lesson steps before trying this plan.');
          const concept=await cms.get<Concept>(`/garage/concepts/${encodeURIComponent(conceptId)}`);
          if(!garagePreview&&!testStages(concept).includes(stage))throw new Error('This stage is not available for this concept.');
          const studentId=testLearner(owner);
          const result=await sm.create({studentId,conceptId,topicId:garagePreview?.scopeId,forceState:testStates[stage],garagePreview});
          const ticket=randomBytes(24).toString('base64url');access.set(result.sessionId,{studentId,ticket});
          res.writeHead(201,{'Content-Type':'application/json'});
          const previewToken=direct?randomBytes(32).toString('base64url'):undefined;
          if(previewToken)previewOwners.set(previewToken,{owner,expires:Date.now()+8*60*60*1000});
          res.end(JSON.stringify({...result,previewToken,studentId,notebookId:result.sessionId,wsUrl:address(req,result.sessionId,ticket),test:{conceptId,stage},concept:{id:concept.id,title:concept.title}}));
        }catch(e){res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:String(e)}));}return;
      }

      if (req.method === 'GET' && req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'ok', sessions: sm.size }));
        return;
      }

      const notebookRoute = new URL(req.url ?? '/', 'http://local').pathname.match(/^\/notebooks\/([a-zA-Z0-9_-]+)$/);
      if (notebookRoute && ['GET','PUT'].includes(req.method ?? '')) {
        try {
          const id=notebookRoute[1];
          // The first session's ID is the notebook ID. Ownership survives disconnects.
          const owner=await lp.get<Session>(`/sessions/${id}`);
          await authenticate(req,owner.studentId);
          res.setHeader('Content-Type','application/json');
          if(req.method==='GET')res.end(JSON.stringify(await notebooks.get(owner.studentId,id)));
          else {
            const body=JSON.parse(await readBody(req,32*1024*1024));
            if(!Number.isInteger(body.revision)||body.revision<0||!body.snapshot?.store||!body.snapshot?.schema)throw new Error('Invalid notebook snapshot');
            const saved=await notebooks.put(owner.studentId,id,body.revision,body.snapshot,typeof body.saveId==='string'?body.saveId:undefined);
            res.end(JSON.stringify({revision:saved.revision,updatedAt:saved.updatedAt}));
          }
        } catch(error) {
          res.writeHead(error instanceof NotebookConflict?409:400,{'Content-Type':'application/json'});
          res.end(JSON.stringify({error:error instanceof Error?error.message:'Could not save notebook'}));
        }
        return;
      }

      const previewNext = new URL(req.url??'/', 'http://local').pathname.match(/^\/sessions\/([^/]+)\/(next|continue)$/);
      if(previewNext && (req.method==='GET'||req.method==='POST')){
        try {
          const stored=await lp.get<Session>(`/sessions/${encodeURIComponent(previewNext[1])}`);
          await authenticate(req,stored.studentId);
          const snapshot=stored.garagePreview;
          if(!snapshot?.nodes)throw new Error('This session has no Garage journey snapshot. Start a new preview.');
          if(snapshot.stopReason){
            res.setHeader('Content-Type','application/json');
            res.end(JSON.stringify({status:'unavailable',previewStopped:true,reason:snapshot.stopReason}));
            return;
          }
          const journeys=await lp.get<{id:string}[]>(`/students/${stored.studentId}/journeys`);
          const nodes=(await Promise.all(journeys.map(j=>lp.get<import('../types.js').JourneyNode[]>(`/journey-nodes?journeyId=${j.id}`)))).flat();
          const scope=snapshot.scopeId??snapshot.nodeId;
          const concepts=snapshot.nodes.filter(n=>n.topic===scope||n.id===scope).map(n=>({...n,supportedPhases:n.supportedPhases??[]}));
          const sessions=await lp.get<Session[]>(`/students/${stored.studentId}/sessions`);
          const activeNodes=withSessionActivity(nodes,sessions);
          const next=selectNextConcept(scope,concepts,new Map(activeNodes.map(n=>[n.conceptId,n])),activeNodes);
          if(next.status==='continue'){
            const target=snapshot.nodes.find(n=>n.id===next.conceptId);
            const state=next.state==='not_assessed'&&!target?.supportedPhases?.includes('assess')?'learning':next.state;
            const phase=phaseForState((['clarity','mastered'].includes(state)?nextStateFor(state as any,target?.supportedPhases??[]):state) as any);
            if(!snapshot.plans?.some(p=>p.nodeId===next.conceptId&&p.phase===phase)){
              res.setHeader('Content-Type','application/json');res.end(JSON.stringify({status:'unavailable',reason:`${target?.title??next.conceptId} has no saved ${phase} plan. Add it in Garage and launch a new preview.`}));return;
            }
          }
          if(next.status!=='continue'||previewNext[2]==='next'){
            res.setHeader('Content-Type','application/json');res.end(JSON.stringify(next.status==='continue'?{...next,topicId:scope,resumeSessionId:null}:next));return;
          }
          const target=snapshot.nodes.find(n=>n.id===next.conceptId);
          const result=await sm.create({studentId:stored.studentId,conceptId:next.conceptId,topicId:scope,garagePreview:snapshot,
            ...(next.state==='not_assessed'&&!target?.supportedPhases?.includes('assess')?{forceState:'learning'}:{})});
          const ticket=randomBytes(24).toString('base64url');access.set(result.sessionId,{studentId:stored.studentId,ticket});
          res.setHeader('Content-Type','application/json');res.end(JSON.stringify({...result,garageJourney:true,studentId:stored.studentId,topicId:scope,wsUrl:address(req,result.sessionId,ticket)}));
        }catch(e){res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({error:String(e)}));}return;
      }

      if(req.method==='GET'&&req.url?.startsWith('/sessions/')){
        const id=decodeURIComponent(new URL(req.url,'http://local').pathname.split('/')[2]);
        try {
          const stored=await lp.get<Session>(`/sessions/${encodeURIComponent(id)}`);
          await authenticate(req,stored.studentId);
          const test=testOwner(stored.studentId)?{conceptId:stored.conceptId,stage:Object.entries(testStates).find(([,state])=>state===stored.conceptStateAtStart)?.[0]??'Learn'}:undefined;
          if(stored.status==='completed'){
            res.setHeader('Content-Type','application/json');
            res.end(JSON.stringify({sessionId:id,test,garageJourney:!!stored.garagePreview?.nodes,studentId:stored.studentId,notebookId:stored.notebookId??id,resumed:true,completed:true,topicId:stored.originTopicId,wsUrl:''}));
            return;
          }
          let activeId=id;
          if(!sm.isActive(id)){
            const restored=await restoreActiveSession(sm,stored);
            activeId=restored.sessionId;
          }
          let allowed=access.get(activeId);
          if(!allowed){allowed={studentId:stored.studentId,ticket:randomBytes(24).toString('base64url')};access.set(activeId,allowed);}
          res.setHeader('Content-Type','application/json');
          res.end(JSON.stringify({sessionId:activeId,test,garageJourney:!!stored.garagePreview?.nodes,studentId:stored.studentId,topicId:stored.originTopicId,notebookId:sm.getAgent(activeId)?.ctx.session.notebookId??activeId,resumed:(sm.getAgent(activeId)?.ctx.session.history.length??0)>0,wsUrl:address(req,activeId,allowed.ticket)}));
        } catch(e){res.writeHead(403,{'Content-Type':'application/json'});res.end(JSON.stringify({error:String(e)}));}
        return;
      }
      if (req.method === 'POST' && req.url === '/sessions') {
        try {
          const body = await readBody(req);
          const { studentId, conceptId, topicId, resumeSessionId } = JSON.parse(body) as {
            studentId?: string; conceptId?: string; topicId?: string; resumeSessionId?: string;
          };
          if (!studentId || !conceptId) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'studentId and conceptId are required' }));
            return;
          }

          await authenticate(req,studentId);
          const result  = await sm.create({ studentId, conceptId, topicId, resumeSessionId });
          const ticket=randomBytes(24).toString('base64url');access.set(result.sessionId,{studentId,ticket});
          const agent   = sm.getAgent(result.sessionId);
          res.writeHead(201, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            sessionId: result.sessionId,
            resumed:   result.resumed,
            notebookId: agent?.ctx.session.notebookId ?? result.sessionId,
            wsUrl:     address(req, result.sessionId,ticket),
            concept:   agent?.ctx?.concept
              ? { id: agent.ctx.concept.id, title: agent.ctx.concept.title }
              : null,
            state: agent?.ctx?.journeyNode?.state ?? null,
          }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: String(err) }));
        }
        return;
      }

      res.writeHead(404);
      res.end('Not found');
    });

    const wss = new WebSocketServer({ server: http });

    wss.on('connection', async (ws: WebSocket, req: IncomingMessage) => {
      const url       = new URL(req.url ?? '/', 'http://x');
      const sessionId = url.searchParams.get('sessionId');

      const allowed=sessionId?access.get(sessionId):null;
      const ticket=url.searchParams.get('ticket')??'';
      if (!sessionId || !allowed || ticket.length!==allowed.ticket.length || !timingSafeEqual(Buffer.from(ticket),Buffer.from(allowed.ticket)) || !sm.isActive(sessionId)) {
        ws.close(1008, 'Unknown or expired session');
        return;
      }

      const connectedAt = Date.now();
      process.stdout.write(`[WS] connected  session=${sessionId}\n`);
      startHeartbeat(ws, msg => process.stderr.write(`[WS ${new Date().toISOString()}] ${msg}\n`));

      const medium    = this.mediumFactory?.();
      const transport = new PerConnectionTransport(ws, medium);

      ws.on('message', async (data: Buffer) => {
        let msg: unknown;
        try {
          msg = JSON.parse(data.toString());
        } catch {
          transport.handle({ type: 'error', message: 'Invalid JSON from client' });
          return;
        }

        if (msg !== null && typeof msg === 'object' && (msg as any).type === 'message') {
          const raw = msg as any;
          const input: StudentInput = {
            activity: raw.activity ?? undefined,
            text:     typeof raw.text === 'string' ? raw.text.trim() || undefined : undefined,
            audio:    raw.audio  ?? undefined,
            images:   Array.isArray(raw.images) && raw.images.length ? raw.images : undefined,
          };
          if (input.text || input.audio || input.images || input.activity) {
            await transport.fireMessage(input).catch(err =>
              transport.handle({ type: 'error', message: String(err) })
            );
          }
        }
      });

      ws.on('close', (code, reason) => {
        process.stdout.write(
          `[WS] disconnected session=${sessionId} code=${code} reason=${reason.toString()} connectedMs=${Date.now() - connectedAt}\n`
        );
        transport.fireDisconnected();
      });

      ws.on('error', (err: Error) => {
        process.stderr.write(`[WS] error: ${err.message}\n`);
        transport.handle({ type: 'error', message: err.message });
      });

      try {
        await sm.join(sessionId, transport);
        await transport.fireConnected();
      } catch (err) {
        transport.handle({ type: 'error', message: String(err) });
        ws.close(1011, 'Session join failed');
      }
    });

    wss.on('error', (err: Error) => {
      process.stderr.write(`[WS server error] ${err.message}\n`);
    });

    http.listen(this.port, () => {
      process.stdout.write(`\nProdigy agent server\n`);
      process.stdout.write(`  HTTP  http://localhost:${this.port}\n`);
      process.stdout.write(`  WS    ws://localhost:${this.port}\n\n`);
    });
  }
}

function readBody(req: IncomingMessage, limit=1024*1024): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = '';
    let bytes=0;
    req.on('data', chunk => { bytes+=Buffer.byteLength(chunk);if(bytes>limit){reject(new Error('Upload too large'));return;} body += chunk; });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

/** Public tunnel URL wins; otherwise match the browser-facing request origin. */
export function sessionSocketUrl(req: IncomingMessage, sessionId: string): string {
  const forwarded = String(req.headers['x-forwarded-proto'] ?? '').split(',')[0].trim();
  const base = process.env.PUBLIC_AGENT_URL ?? `${forwarded === 'https' ? 'https' : 'http'}://${req.headers.host ?? 'localhost:32004'}`;
  const url = new URL(base);
  url.protocol = ['https:', 'wss:'].includes(url.protocol) ? 'wss:' : 'ws:';
  url.searchParams.set('sessionId', sessionId);
  return url.href;
}

// Concurrent reload/reconnect requests must not create two agents for one session.
const restoringSessions=new WeakMap<SessionManager,Map<string,Promise<{sessionId:string;resumed:boolean}>>>();
export async function restoreActiveSession(sm:SessionManager,session:Session){
  let pending=restoringSessions.get(sm);
  if(!pending){pending=new Map();restoringSessions.set(sm,pending);}
  let task=pending.get(session.id);
  if(!task){
    task=sm.create({studentId:session.studentId,conceptId:session.conceptId,topicId:session.originTopicId??undefined,resumeSessionId:session.id});
    pending.set(session.id,task);
  }
  try{return await task;}finally{if(pending.get(session.id)===task)pending.delete(session.id);}
}
