import { test, expect } from '@playwright/test';
test.use({ actionTimeout: 10000 });
const api = 'http://127.0.0.1:32001/garage';
test('navigate hierarchy, author a resource and plan, and restore routed editor after reload', async ({ page, request }) => {
  const prefix = `garage-test-${Date.now()}`;
  const created: Array<[string,string]> = [];
  const put = async (kind: string, data: any) => {
    const r=await request.put(`${api}/${kind}/${data.id}`,{data}); expect(r.ok(),await r.text()).toBeTruthy();created.push([kind,data.id]);return r.json();
  };
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  try {
    const o=await put('objectives',{id:prefix+'-o',title:prefix});
    const p=await put('progressions',{id:prefix+'-p',title:'Grade 9 review',objectiveId:o.id,audience:'Starting in Grade 9'});
    const c=await put('concepts',{id:prefix+'-c',title:'Ordered pairs',resources:[]});
    const n=await put('nodes',{id:prefix+'-n',title:'Ordered pairs',kind:'concept',progressionId:p.id,conceptId:c.id,parentId:null,order:0,phases:['master'],resources:[],prerequisites:[],outline:'',slug:'ordered-pairs'});
    await page.goto(process.env.GARAGE_URL || 'http://127.0.0.1:32004/admin/garage');
    await page.locator('.gp-list').getByRole('link',{name:new RegExp(prefix)}).click();
    await expect(page).toHaveURL(new RegExp(`/objectives/${o.id}$`));
    await page.locator('.gp-list').getByRole('link',{name:/Grade 9 review/}).click();
    await page.getByRole('link',{name:'Ordered pairs',exact:true}).click();
    const editor=page.getByLabel('Document editor');
    await editor.fill('# Outline\n\nStart with an ordered pair, then check it in the equation.');
    const save=async()=>{await page.getByRole('button',{name:'Save',exact:true}).click();await expect(page.getByRole('status')).toHaveText('Saved');};
    await save();await page.getByRole('button',{name:'Split',exact:true}).click();
    await expect(page.locator('.cg-preview')).toContainText('Start with an ordered pair');
    await page.reload(); await expect(editor).toHaveValue(/Start with an ordered pair/);
    await page.getByRole('link',{name:'Resources',exact:true}).click();
    await page.getByRole('button',{name:'＋ Create resource',exact:true}).click();
    await page.getByLabel('Name',{exact:true}).fill('Review question');
    await page.getByLabel('Resource type',{exact:true}).selectOption('question');
    await page.getByRole('button',{name:'Create',exact:true}).click();
    await expect(editor).toHaveValue(/Write your question here/);
    const w=await (await request.get(api+'/workspace')).json();
    const savedNode=w.nodes.find((x:any)=>x.id===n.id); const r=w.resources.find((x:any)=>x.id===savedNode.resources[0]);created.push(['resources',r.id]);
    const q=JSON.parse(await editor.inputValue());q.data.stem='What is y when x = 2 in y = 2x + 1?';q.data.idealAnswer='5';q.data.timeSeconds=60;
    await editor.fill(JSON.stringify(q,null,2));await save();
    await page.getByRole('link',{name:'← Back',exact:true}).click();
    await page.getByRole('navigation',{name:'Resource types'}).getByRole('link',{name:/Notes/}).click();
    await expect(page.locator('.gp-list')).not.toContainText('Review question');
    await expect(page.locator('.gp-empty')).toContainText('No notes attached yet');
    await page.getByRole('navigation',{name:'Resource types'}).getByRole('link',{name:/Questions/}).click();
    await expect(page.locator('.gp-list')).toContainText('Review question');
    await page.getByRole('link',{name:'Lesson plans',exact:true}).click();
    await page.getByRole('button',{name:/Master No lesson plan yet/}).click();
    await expect(editor).toHaveValue(/# Master/);
    const withPlan=await (await request.get(api+'/workspace')).json();const plan=withPlan.plans.find((x:any)=>x.nodeId===n.id);created.push(['plans',plan.id]);
    await editor.fill('# Mastery\n\n## 1 (Practice)\npractice:true\n\nWait for an independent attempt.');await save();
    await page.getByRole('button',{name:'＋ Select questions',exact:true}).click();
    await page.getByRole('dialog').getByRole('button',{name:'Review question question',exact:true}).click();await save();
    // The JSON selection is saved; return to the lesson through its routed tab.
    await page.getByRole('button',{name:'Lesson',exact:true}).click();
    await page.reload();await expect(editor).toHaveValue(/Wait for an independent attempt/);
    await expect(page).toHaveURL(/document=plans/);
    const exported=await request.get(`${api}/export/${p.id}`);expect(exported.ok(),await exported.text()).toBeTruthy();
    const bundle=await exported.json();expect(bundle.files['ordered-pairs/mastery.md']).toContain('practice:true');
    await page.getByRole('button',{name:'Split',exact:true}).click();
    await page.screenshot({path:'/tmp/content-garage-pages-editor.png',fullPage:true});
    await page.getByRole('navigation',{name:'Breadcrumb'}).getByRole('link',{name:'Grade 9 review'}).click();
    await expect(page.locator('.gp-tree')).toBeVisible();await page.goBack();await expect(editor).toHaveValue(/Wait for an independent attempt/);
    expect(errors).toEqual([]);
  } finally {
    for(const kind of ['plans','nodes','concepts','resources','progressions','objectives'])for(const [k,id]of created.filter(([k])=>k===kind))await request.delete(`${api}/${k}/${id}`);
  }
});

test('browse by subject, unit and persisted priority; leave most of the viewport for writing', async ({ page, request }) => {
  const prefix=`garage-browse-${Date.now()}`;
  const created:Array<[string,string]>=[];
  async function put(kind:string,data:any){const r=await request.put(`${api}/${kind}/${data.id}`,{data});expect(r.ok(),await r.text()).toBeTruthy();created.push([kind,data.id]);return r.json();}
  try {
    await put('objectives',{id:prefix+'-o',title:prefix});
    await put('progressions',{id:prefix+'-p',title:'Subject browsing',objectiveId:prefix+'-o'});
    await put('concepts',{id:prefix+'-c',title:'Ordered pairs',resources:[]});
    const nodeBase={progressionId:prefix+'-p',kind:'chapter',conceptId:null,order:0,phases:[],resources:[],prerequisites:[]};
    await put('nodes',{...nodeBase,id:prefix+'-math',title:'Mathematics',groupType:'subject',parentId:null});
    await put('nodes',{...nodeBase,id:prefix+'-physics',title:'Physics',groupType:'subject',parentId:null});
    await put('nodes',{...nodeBase,id:prefix+'-unit',title:'Algebra',groupType:'unit',parentId:prefix+'-math'});
    await put('nodes',{...nodeBase,id:prefix+'-chapter',title:'Linear equations',groupType:'chapter',parentId:prefix+'-unit'});
    await put('nodes',{...nodeBase,id:prefix+'-n',title:'Ordered pairs',kind:'concept',conceptId:prefix+'-c',parentId:prefix+'-chapter',outline:''});
    const root=(process.env.GARAGE_URL || 'http://127.0.0.1:32004/admin/garage')+`/objectives/${prefix}-o/progressions/${prefix}-p`;
    await page.goto(root);
    await page.getByRole('navigation',{name:'Subjects'}).getByRole('button',{name:'Mathematics',exact:true}).click();
    await expect(page.locator('.gp-tree')).toContainText('Algebra');
    await expect(page.locator('.gp-tree')).not.toContainText('Physics');
    await page.getByLabel('Priority for Linear equations',{exact:true}).selectOption('A');
    await expect(page.getByLabel('Priority for Linear equations',{exact:true})).toBeEnabled();
    await page.getByRole('button',{name:'Priority',exact:true}).click();
    await expect(page.locator('.gp-priority-group h2')).toContainText('A · High');
    await page.reload();
    await expect(page.getByLabel('Priority for Linear equations',{exact:true})).toHaveValue('A');
    await expect(page.locator('.gp-priority-group h2')).toContainText('A · High');
    await page.getByRole('button',{name:'Unit',exact:true}).click();
    await page.screenshot({path:'/tmp/content-garage-subject-units.png',fullPage:true});
    await page.getByRole('link',{name:'Ordered pairs',exact:true}).click();
    const editor=page.getByLabel('Document editor');await expect(editor).toBeVisible();
    const box=await editor.boundingBox();expect(box!.y).toBeLessThan(230);expect(box!.height).toBeGreaterThan(700);
    await expect(page.getByRole('navigation',{name:'Progression tree'}).getByRole('link',{name:'Ordered pairs',exact:true})).toHaveAttribute('aria-current','page');
    await page.screenshot({path:'/tmp/content-garage-compact.png',fullPage:true});
    await page.getByRole('navigation',{name:'Progression tree'}).getByRole('link',{name:'Linear equations',exact:true}).click();
    await expect(page.getByRole('navigation',{name:'Content sections'}).getByRole('link',{name:'Lesson plans',exact:true})).toHaveCount(0);
    await page.goto(root+`/nodes/${prefix}-chapter?tab=plans`);
    await expect(page.getByText('Lesson plans belong to leaf concepts.',{exact:false})).toBeVisible();
    const invalidPlan=await request.put(`${api}/plans/${prefix}-invalid`,{data:{id:prefix+'-invalid',title:'Invalid group plan',nodeId:prefix+'-chapter',phase:'learn',markdown:'## 1 (Intro)',questionResources:[]}});
    expect(invalidPlan.status()).toBe(422);
  } finally {
    for(const kind of ['nodes','concepts','progressions','objectives'])for(const [k,id]of created.filter(([k])=>k===kind).reverse())await request.delete(`${api}/${k}/${id}`);
  }
});
