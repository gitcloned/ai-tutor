import {test,expect} from '@playwright/test';
test('filters lesson plans and priority while preserving ancestors and collapse controls',async({page})=>{
 const nodes=[{id:'subject',title:'Physics',kind:'chapter',groupType:'subject',parentId:null},{id:'chapter',title:'Motion',kind:'chapter',parentId:'subject'},{id:'a',title:'High with plan',kind:'concept',parentId:'chapter',priority:'A'},{id:'b',title:'Medium without plan',kind:'concept',parentId:'chapter',priority:'B'},{id:'c',title:'Low with plan',kind:'concept',parentId:'chapter',priority:'C'}].map((n,order)=>({...n,order,progressionId:'p',phases:['learn'],resources:[]}));
 await page.route('**/garage/workspace',route=>route.fulfill({json:{objectives:[{id:'o',title:'Board'}],progressions:[{id:'p',objectiveId:'o',title:'Test progression'}],nodes,plans:[{id:'pa',nodeId:'a'},{id:'pc',nodeId:'c'}],concepts:[],resources:[]}}));
 await page.goto('http://localhost:32006/admin/garage/objectives/o/progressions/p');
 await expect(page.getByRole('link',{name:'High with plan',exact:true})).toBeVisible();
 await page.getByLabel('Lesson plans',{exact:true}).selectOption('with');
 await expect(page.getByRole('link',{name:'Medium without plan',exact:true})).toHaveCount(0);
 await expect(page.getByRole('link',{name:'Low with plan',exact:true})).toBeVisible();
 await page.getByLabel('Minimum priority',{exact:true}).selectOption('B');
 await expect(page.getByRole('link',{name:'Low with plan',exact:true})).toHaveCount(0);
 await expect(page.getByRole('link',{name:'High with plan',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Collapse all',exact:true}).click();
 await expect(page.getByRole('link',{name:'High with plan',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Expand all',exact:true}).click();
 await expect(page.getByRole('link',{name:'High with plan',exact:true})).toBeVisible();
 await page.getByLabel('Lesson plans',{exact:true}).selectOption('without');
 await expect(page.getByRole('link',{name:'Medium without plan',exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'High with plan',exact:true})).toHaveCount(0);
 await page.getByLabel('Minimum priority',{exact:true}).selectOption('A');
 await expect(page.getByText('No matching content.',{exact:true})).toBeVisible();
});

test('saves edited Garage markdown before opening tutor preview',async({page,context})=>{
 const plan={id:'preview-plan',title:'Preview lesson',nodeId:'leaf',phase:'learn',markdown:'## 1 (Introduction)\n\nOriginal.',outline:'',scratchpad:'',questionResources:[]};
 const workspace={database:'prodigy_cms',objectives:[{id:'o',title:'Board'}],progressions:[{id:'p',objectiveId:'o',title:'Preview progression'}],nodes:[{id:'leaf',title:'Preview concept',kind:'concept',progressionId:'p',parentId:null,phases:['learn'],resources:[],prerequisites:[]}],plans:[plan],concepts:[],resources:[]};
 let saved='';
 await page.route('**/garage/workspace',r=>r.fulfill({json:workspace}));
 await page.route('**/garage/plans/preview-plan',async r=>{const doc=r.request().postDataJSON();saved=doc.markdown;Object.assign(plan,doc);await r.fulfill({json:plan});});
 await page.route('**/garage/plans/preview-plan/preview-ticket',r=>r.fulfill({json:{ticket:'one-use-ticket'}}));
 await context.route('http://localhost:32000/home?garagePreview=*',r=>r.fulfill({body:'Tutor preview handoff'}));
 await page.goto('http://localhost:32006/admin/garage/objectives/o/progressions/p/nodes/leaf?tab=plans&document=plans:preview-plan&field=markdown');
 await page.getByLabel('Document editor').fill('## 1 (Introduction)\n\nFresh Garage content.');
 const popupPromise=context.waitForEvent('page');
 await page.getByRole('button',{name:'Save & try with tutor',exact:true}).click();
 const popup=await popupPromise;
 await expect(popup).toHaveURL('http://localhost:32000/home?garagePreview=1#ticket=one-use-ticket');
 expect(saved).toContain('Fresh Garage content.');
 await expect(page.getByRole('status')).toHaveText('Saved');
 await popup.close();

 let online=false;
 await page.route('**/garage/plans/preview-plan/preview',r=>r.fulfill({json:{warnings:[]}}));
 await page.route('http://127.0.0.1:32009/plans/preview-plan',r=>r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{origin:online?'https://example.trycloudflare.com':''}}));
 await page.getByLabel('Document editor').fill('## 1 (Introduction)\n\nDevice content.');
 await page.getByRole('button',{name:'Try on device'}).click();
 await expect(page.getByRole('dialog')).toContainText('npm run device:preview');
 expect(saved).toContain('Device content.');
 online=true;
 await page.getByRole('button',{name:'Try again'}).click();
 await expect(page.locator('dialog svg')).toBeVisible();
 await expect(page.getByRole('dialog')).toContainText('Scan again');
 await page.getByRole('button',{name:'Close',exact:true}).click();
});

test('Garage handoff starts automatically without a learner login',async({page})=>{
 let launches=0;
 await page.route('**/garage-preview-sessions',async route=>{
   launches++;expect(route.request().postDataJSON()).toEqual({ticket:'launch-ticket'});
   await route.fulfill({json:{sessionId:'isolated-preview',previewToken:'preview-access',studentId:'test-owner-preview',wsUrl:'ws://localhost:32004',notebookId:'isolated-preview'}});
 });
 await page.route('**/sessions/isolated-preview',r=>r.fulfill({body:'Preview opened'}));
 await page.goto('http://localhost:32000/home?garagePreview=1#ticket=launch-ticket');
 await expect(page).toHaveURL('http://localhost:32000/sessions/isolated-preview');
 expect(launches).toBe(1);
 expect(await page.evaluate(()=>sessionStorage.getItem('prodigy-garage-preview-token-isolated-preview'))).toBe('preview-access');
 await expect(page.getByLabel('Student access code',{exact:true})).toHaveCount(0);
});

test('device preview keeps tutor and notebook traffic on the preview host',async({page})=>{
 test.skip(!process.env.DEVICE_URL,'Requires the local device preview server');
 const origin=process.env.DEVICE_URL!;
 const failures:string[]=[];
 page.on('response',r=>{if(r.url().startsWith(origin)&&r.status()>=400)failures.push(r.url())});
 page.on('pageerror',e=>failures.push(e.message));
 for(const letter of ['a','b']){
   const sessionId=letter.repeat(24),previewToken='b'.repeat(43);
   const query='?sessionId='+sessionId+'&ticket='+'c'.repeat(32);
   const session={sessionId,previewToken,studentId:'test-owner-preview',wsUrl:'ws://localhost:32004/'+query,notebookId:sessionId};
   await page.route(origin+'/api/agent/device-sessions/preview-plan',async route=>{
     expect(route.request().method()).toBe('POST');
     await route.fulfill({json:session});
   });
   await page.route(origin+'/api/agent/sessions/'+sessionId,async route=>{
     expect(route.request().headers().authorization).toBe('Bearer '+previewToken);
     await route.fulfill({json:session});
   });
   let notebookRead=false,connected=false;
   await page.route(origin+'/api/agent/notebooks/'+sessionId,async r=>{
     expect(r.request().headers().authorization).toBe('Bearer '+previewToken);
     notebookRead=true;
     await r.fulfill({contentType:'application/json',body:'null'});
   });
   await page.routeWebSocket(origin.replace('http','ws')+'/api/agent/socket'+query,()=>{connected=true;});
   await page.setViewportSize(letter==='a'?{width:844,height:390}:{width:390,height:844});
   await page.goto(origin+'/home?garagePreview=1#plan=preview-plan');
   await expect(page).toHaveURL(origin+'/sessions/'+sessionId);
   await expect.poll(()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('prodigy-journey-lesson')||'{}').wsUrl)).toBe(origin.replace('http','ws')+'/api/agent/socket'+query);
   await expect.poll(()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('prodigy-journey-lesson')||'{}').sessionId)).toBe(sessionId);
   await expect.poll(async()=>failures.length?failures:await page.locator('.tl-canvas').isVisible()).toBe(true);
   await expect.poll(()=>notebookRead).toBe(true);
   await expect.poll(()=>connected).toBe(true);
   expect(failures).toEqual([]);
 }
 const sessionId='b'.repeat(24);
 for(const endpoint of ['/admin','/api/content/garage/workspace','/api/agent/health','/api/agent/sessions/'+sessionId]){
   expect((await page.request.get(origin+endpoint)).status()).toBe(404);
 }
});
