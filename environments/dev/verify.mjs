// Check response bodies too. A missing API route can return Canvas HTML with HTTP 200.
const base = new URL(process.argv[2]);
const checks = [
  ['/login', html => html.includes('id="root"') && html.includes('Prodigy')],
  ...['erp','cms','lp','agent'].map(service => ['/api/'+service+'/health', data => data.status === 'ok']),
  ['/api/models/catalog.json', data => data.models?.length > 0],
  ['/api/cms/garage/learning-objectives', data => {
    const topics = data.find(o => o.id === 'demo-board')?.topics ?? [];
    return [[9,'b9-linear-equations-two-variables'],[10,'b10-pair-of-linear-equations']]
      .every(([grade,id]) => topics.some(t => t.grade === grade && t.topicId === id && t.assessmentId && t.progressionId));
  }],
];
await Promise.all(checks.map(async ([path, valid]) => {
  try {
    const res = await fetch(new URL(path,base), {signal:AbortSignal.timeout(10000),redirect:'manual'});
    if (!res.ok) throw new Error('HTTP '+res.status);
    const body = path === '/login' ? await res.text() : await res.json().catch(()=>null);
    if (!body || !valid(body)) throw new Error('unexpected response or incomplete content');
    console.log('OK',path);
  } catch (error) {
    console.error('FAIL',path,error.message);
    process.exitCode = 1;
  }
}));
