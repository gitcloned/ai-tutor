import {serviceError} from './network.js';
const CMS_BASE = process.env['CMS_URL'] ?? 'http://localhost:32001';
const LP_BASE  = process.env['LP_URL']  ?? 'http://localhost:32002';

async function req<T>(base: string, method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: body ? { 'content-type': 'application/json' } : {},
    body:    body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  }).catch(error=>{throw serviceError(`${base===CMS_BASE?'CMS':'Learning progression'} ${method} ${path.split('?')[0]}`,error);});
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status}`);
  return res.json() as Promise<T>;
}

// Content from CMS (concepts, resources, questions)
export const cms = {
  post: <T>(path:string,body:unknown) => req<T>(CMS_BASE,'POST',path,body),
  get:   <T>(path: string)                => req<T>(CMS_BASE, 'GET',   path),
  patch: <T>(path: string, body: unknown) => req<T>(CMS_BASE, 'PATCH', path, body),
};

// Student progression data (journeys, sessions, memory)
export const lp = {
  async evaluateAssessment(body:unknown) {
    const res = await fetch(LP_BASE+'/assessments/evaluate', {
      method:'POST', signal:AbortSignal.timeout(120000),
      headers:{'content-type':'application/json','x-service-secret':process.env.LP_SERVICE_SECRET ?? ''},
      body:JSON.stringify(body),
    });
    if (!res.ok) throw Error('POST /assessments/evaluate → '+res.status);
    await res.body?.cancel();
  },
  get:   <T>(path: string)                => req<T>(LP_BASE, 'GET',   path),
  post:  <T>(path: string, body: unknown) => req<T>(LP_BASE, 'POST',  path, body),
  patch: <T>(path: string, body: unknown) => req<T>(LP_BASE, 'PATCH', path, body),
};
