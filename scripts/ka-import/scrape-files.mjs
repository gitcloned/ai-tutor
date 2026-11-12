/** Public-page filesystem exporter. See README.md. No CMS writes or saved logins. */
import { chromium } from 'playwright';
import { mkdir, readFile, writeFile, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const types = { v: 'video', a: 'article', e: 'exercise', quiz: 'quiz', test: 'unit-test' };
export function canonical(raw) {
  const u = new URL(raw);
  if (u.protocol !== 'https:' || !['www.khanacademy.org', 'khanacademy.org'].includes(u.hostname) || u.username || u.password) throw new Error('Expected a public HTTPS Khan Academy URL.');
  return 'https://www.khanacademy.org' + u.pathname.replace(/\/+$/, '');
}
export function folder(url) {
  const slug = new URL(url).pathname.split('/').pop().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0,90);
  return slug + '-' + createHash('sha256').update(url).digest('hex').slice(0,8);
}
export function inventory(links, source) {
  const root = new URL(source).pathname;
  const found = new Map();
  for (const link of links) {
    let url; try { url = canonical(link.url); } catch { continue; }
    const pathname = new URL(url).pathname;
    if (!pathname.startsWith(root + '/')) continue;
    const match = pathname.match(/\/(v|a|e|quiz|test)\/([^/]+)$/);
    if (!match) continue;
    const title = link.text.replace(/\s*\(Opens a modal\)/g, '').trim();
    const key = match[1] + ":" + match[2];
    const previous = found.get(key);
    if (!previous || title.length > previous.title.length) found.set(key, { url, title, type: types[match[1]], sourceSlug: match[2], lessonUrl: 'https://www.khanacademy.org'+pathname.slice(0, match.index), directory: 'resources/'+types[match[1]]+'/'+folder(url) });
  }
  return [...found.values()];
}
async function json(file, value) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file+'.tmp', JSON.stringify(value,null,2)+'\n');
  await rename(file+'.tmp',file);
}
async function readJson(file) { try { return JSON.parse(await readFile(file,'utf8')); } catch { return null; } }
async function extract(page) {
  return page.evaluate(() => {
    const root = document.querySelector('main') || document.body;
    const copy = root.cloneNode(true);
    copy.querySelectorAll('script,style,iframe,form').forEach(e=>e.remove());
    copy.querySelectorAll('*').forEach(e=>{for(const a of [...e.attributes])if(a.name.startsWith('on'))e.removeAttribute(a.name);});
    return {
      title: document.title,
      headings: [...root.querySelectorAll('h1,h2,h3,h4')].map(e=>({level:Number(e.tagName[1]),text:e.textContent.trim()})),
      text: root.innerText, html: copy.outerHTML,
      links: [...root.querySelectorAll('a[href]')].map(e=>({text:e.innerText,url:e.href})),
      images: [...root.querySelectorAll('img[src]')].filter(e=>!e.src.startsWith('data:')).map(e=>({url:e.src,alt:e.alt})),
      math: [...root.querySelectorAll('math')].map(e=>e.outerHTML),
      youtubeUrls: [...document.querySelectorAll('a[href],iframe[src]')].map(e=>e.href||e.src).filter(u=>/https:\/\/(www\.)?youtube(?:-nocookie)?\.com\//.test(u)),
      transcripts: [...root.querySelectorAll('[data-test-id*="transcript"], [class*="transcript"]')].map(e=>e.innerText).filter(t=>t&&t.trim()!=='Video transcript')
    };
  });
}
async function open(page,url) {
  const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  if(!response?.ok())throw new Error('HTTP '+response?.status());
  await page.locator('main').waitFor({timeout:20000});
  await page.waitForTimeout(1800);
  if(/access denied|verify you are human|just a moment/i.test(await page.title()))throw new Error('Access challenge; stopped without bypassing it.');
  const cookie=page.getByRole('button',{name:'Strictly Necessary Only',exact:true});
  if(await cookie.isVisible())await cookie.click();
}
async function snapshot(page,dir) {
  const data=await extract(page);
  await mkdir(dir,{recursive:true});
  await writeFile(path.join(dir,'page.html'),data.html);
  await writeFile(path.join(dir,'content.md'),'# '+data.title+'\n\nSource: '+page.url()+'\n\n'+data.text+'\n');
  await json(path.join(dir,'page.json'),data);
  return data;
}
async function assets(context,dir,images) {
  const results=[];
  for(const image of new Map(images.map(i=>[i.url,i])).values()) {
    const u=new URL(image.url);
    if(u.protocol!=='https:'||u.hostname!=='cdn.kastatic.org')continue;
    try {
      const response=await context.request.get(u.href,{timeout:20000,maxRedirects:0});
      if(!response.ok())throw new Error('HTTP '+response.status());
      const mime=response.headers()['content-type']?.split(';')[0];
      const ext=({'image/png':'.png','image/jpeg':'.jpg','image/svg+xml':'.svg','image/webp':'.webp','image/gif':'.gif'})[mime];
      if(!ext)throw new Error('Not a supported image');
      if(Number(response.headers()['content-length'])>10_000_000)throw new Error('Image exceeds 10MB');
      const body=await response.body(); if(body.length>10_000_000)throw new Error('Image exceeds 10MB');
      const file='assets/'+createHash('sha256').update(u.href).digest('hex').slice(0,20)+ext;
      await mkdir(path.join(dir,'assets'),{recursive:true});await writeFile(path.join(dir,file),body);
      results.push({...image,file,status:'saved'});
    }catch(e){results.push({...image,status:'failed',error:e.message});}
  }
  return results;
}
async function main(args) {
  if(!args.length||args.includes('--help')){console.log('node scrape-files.mjs <unit-or-lesson-url> [--out DIRECTORY] [--limit N] [--refresh] [--images] [--sample-assessments]');return;}
  const source=canonical(args[0]);
  if(/\/(v|a|e|quiz|test)\//.test(source))throw new Error('Start with a unit or lesson URL.');
  const value=flag=>{const i=args.indexOf(flag);if(i<0)return null;if(!args[i+1]||args[i+1].startsWith('--'))throw new Error('Missing '+flag+' value');return args[i+1];};
  const limit=Number(value('--limit')??Infinity);if(!(limit>=0)||(!Number.isInteger(limit)&&limit!==Infinity))throw new Error('Invalid --limit');
  const output=path.resolve(value('--out')??fileURLToPath(new URL('./exports/',import.meta.url)),folder(source));
  const runId=new Date().toISOString().replace(/[:.]/g,'-');
  const run={id:runId,source,startedAt:new Date().toISOString(),output,options:{images:args.includes('--images'),sampleAssessments:args.includes('--sample-assessments')},results:[]};
  await mkdir(output,{recursive:true});
  const browser=await chromium.launch({headless:true});
  const context=await browser.newContext();
  const page=await context.newPage();page.setDefaultTimeout(12000);
  try {
    await open(page,source);
    const catalog=await snapshot(page,path.join(output,'catalog'));
    const resources=inventory(catalog.links,source);
    if(!resources.length)throw new Error('No resources discovered. The page may not have loaded; no successful catalogue claimed.');
    const lessons = [...new Set(resources.filter(r=>!['quiz','unit-test'].includes(r.type)).map(r=>r.lessonUrl))].map((url,order)=>({url,order:order+1,resources:resources.filter(r=>r.lessonUrl===url).map(r=>r.directory)}));
    await json(path.join(output,'hierarchy.json'),{source,title:catalog.title,headings:catalog.headings,lessons,assessments:resources.filter(r=>['quiz','unit-test'].includes(r.type))});
    await json(path.join(output,'inventory.json'),{schemaVersion:1,source,fetchedAt:new Date().toISOString(),title:catalog.title,headings:catalog.headings,resources});
    console.log(`Discovered ${resources.length} resources. Saving to ${output}`);
    // Interleave types so --limit is useful for representative smoke tests.
    const queues=Object.values(types).map(type=>resources.filter(r=>r.type===type));const ordered=[];
    while(queues.some(q=>q.length))for(const q of queues)if(q.length)ordered.push(q.shift());
    for(const resource of ordered.slice(0,limit)) {
      const dir=path.join(output,resource.directory);
      const existing=await readJson(path.join(dir,'metadata.json'));
      if(existing?.status==='captured'&&!args.includes('--refresh')&&(!run.options.images||existing.options?.images)&&(!run.options.sampleAssessments||existing.options?.sampleAssessments)) {run.results.push({url:resource.url,status:'reused'});continue;}
      console.log(`Fetching ${resource.type}: ${resource.title}`);
      const meta={...resource,schemaVersion:1,fetchedAt:new Date().toISOString(),status:'captured',options:run.options,limitations:[]};
      try {
        await open(page,resource.url);
        if(resource.type==='video') {
          const transcript=page.getByText('Video transcript',{exact:true});
          if(await transcript.count()){await transcript.first().click();await page.waitForTimeout(1200);}
        }
        if(['quiz','unit-test'].includes(resource.type)&&run.options.sampleAssessments) {
          const begin=page.getByRole('button',{name:'Let’s go',exact:true});
          await begin.waitFor({state:'visible',timeout:15000});await begin.click();await page.getByText('Problem',{exact:true}).first().waitFor({timeout:15000});
        }
        const data=await snapshot(page,dir);
        meta.youtubeUrls=data.youtubeUrls;
        if(resource.type==='video') {
          const transcript=[...new Set(data.transcripts)].join('\n\n');
          meta.transcriptStatus=transcript.length>100?'captured':'unavailable';
          if(meta.transcriptStatus==='captured')await writeFile(path.join(dir,'transcript.txt'),transcript);
          else { await rm(path.join(dir,'transcript.txt'),{force:true}); meta.limitations.push('No transcript text captured. Description is not a full account of what the video teaches.'); }
        }
        if(['exercise','quiz','unit-test'].includes(resource.type)) {
          meta.questionCoverage=/\bProblem\b/.test(data.text)?'single-visible-sample':'landing-page-only';
          meta.limitations.push('Not the complete question bank. Answers, hints and solutions are not verified.');
        }
        meta.assets=run.options.images?await assets(context,dir,data.images):[];
        if(meta.assets.some(a=>a.status==='failed'))meta.status='partial';
        if(!run.options.images&&data.images.length)meta.limitations.push('Images referenced by URL only; use --images to save supported CDN images.');
      }catch(e){meta.status='failed';meta.error=e.message;}
      await json(path.join(dir,'metadata.json'),meta);
      run.results.push({url:resource.url,status:meta.status,error:meta.error});
      await json(path.join(output,'runs',runId+'.json'),run);
      await page.waitForTimeout(700);
    }
    run.discovered=resources.length;run.notVisited=resources.length-run.results.length;
    await writeFile(path.join(output,'README.md'),`# ${catalog.title}\n\nSource: ${source}\n\nCatalogue: ${resources.length} resources. This run visited/reused ${run.results.length}; ${run.notVisited} not visited.\n\nCatalogue structure: inventory.json and catalog/. Each resource has metadata.json, page.json, content.md and page.html; optional assets/ and transcript.txt. HTML is a reference snapshot, not a standalone interactive exercise. content.md contains extracted page text, not an AI summary.\n\n## Resources\n\n`+resources.map(r=>`- ${r.type}: [${r.title.replace(/[\[\]]/g,'')}](${r.url}) — ${r.directory}`).join('\n')+'\n');
  }catch(e){run.error=e.message;throw e;}finally{
    run.finishedAt=new Date().toISOString();await json(path.join(output,'runs',runId+'.json'),run);await browser.close();
  }
  console.log(JSON.stringify({output,discovered:run.discovered,notVisited:run.notVisited,statuses:run.results.reduce((a,r)=>(a[r.status]=(a[r.status]||0)+1,a),{})},null,2));
  if(run.results.some(r=>['failed','partial'].includes(r.status)))process.exitCode=2;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
