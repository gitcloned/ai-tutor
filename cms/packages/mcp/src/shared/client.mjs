export class GarageClient {
  constructor(base = process.env.GARAGE_API ?? 'http://127.0.0.1:32001/garage') { this.base = base.replace(/\/$/, ''); }
  async request(route, method = 'GET', body) {
    const response = await fetch(this.base + route, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(30000) });
    const text = await response.text(); let result;
    try { result = JSON.parse(text); } catch { throw new Error(`Garage returned HTTP ${response.status} with non-JSON content.`); }
    if (!response.ok) throw new Error(`Garage HTTP ${response.status}: ${result.error ?? text}`);
    return result;
  }
  async workspace() { const w = await this.request('/workspace'); if (w.database !== 'prodigy_cms') throw new Error('MCP requires the isolated prodigy_cms database.'); return w; }
  async get(kind, id) { const w = await this.workspace(); const doc = w[kind].find(d => d.id === id); if (!doc) throw new Error(`${kind}: ${id} not found`); return doc; }
  async create(kind, document) { const w = await this.workspace(); if(w[kind].some(d=>d.id===document.id))throw new Error('ID already exists. Use update with expectedUpdatedAt.'); return this.request(`/${kind}/${encodeURIComponent(document.id)}`, 'PUT', document); }
  async update(kind, id, patch, expectedUpdatedAt) {
    const current = await this.get(kind,id);
    if (current.updatedAt !== expectedUpdatedAt) throw new Error('Conflict: document changed. Read it again before updating.');
    if ('id' in patch || 'updatedAt' in patch || '_id' in patch) throw new Error('Patch cannot change id, updatedAt or _id.');
    return this.request(`/${kind}/${encodeURIComponent(id)}`, 'PUT', {...current,...patch,updatedAt:expectedUpdatedAt});
  }
}
