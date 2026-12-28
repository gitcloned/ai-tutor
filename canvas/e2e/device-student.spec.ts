import {test,expect} from '@playwright/test';

// Opt-in integration check against the local bridge and a seeded Garage.
test('student device link opens a protected assessment and resumes it',async({page,request})=>{
  const url=process.env.DEVICE_STUDENT_URL;
  test.skip(!url,'Set DEVICE_STUDENT_URL to the local device preview or its HTTPS URL.');
  if(!url||!/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$|^http:\/\/127\.0\.0\.1:32008$/.test(url))throw Error('Expected the device bridge');
  const erp='http://127.0.0.1:32005',lp='http://127.0.0.1:32002';
  const [objective]=await (await request.get('http://127.0.0.1:32001/garage/learning-objectives')).json();
  const entry=objective.topics.find((item:{grade:number})=>item.grade===9);
  const created=await request.post(erp+'/admin/students',{data:{name:'Device Test',grade:'Grade 9'}});
  expect(created.ok()).toBe(true);
  const {studentId,code}=await created.json();
  try{
    const assignment=await request.put(lp+'/students/'+studentId+'/class-assignments/device-test',{data:{
      assignments:[{...entry,objectiveId:objective.id,objective:objective.title}],revision:Date.now()}});
    expect(assignment.ok()).toBe(true);
    await page.setViewportSize({width:390,height:844});
    await page.goto(url);
    await expect(page.getByText('Parent or teacher',{exact:true})).toHaveCount(0);
    await page.getByLabel('Student access code',{exact:true}).fill(code);
    await page.getByRole('button',{name:'Let’s get started'}).click();
    await expect(page.locator('.ml [aria-current=step]')).toContainText('First assessment',{timeout:20000});
    const headers=await page.evaluate(()=>({Authorization:'Bearer '+JSON.parse(sessionStorage.getItem('prodigy-journey-live-identity')!).token}));
    for(const path of ['/admin','/src/main.tsx','/api/erp/students/all','/api/learning/students','/api/agent/health','/api/cms/garage/assignable']){
      expect((await request.get(url+path,{headers})).status()).toBe(404);
    }
    const socket=page.waitForEvent('websocket',ws=>ws.url().startsWith(url.replace(/^http/,'ws')+'/api/agent/socket?'));
    await page.locator('.ml li button').click();
    await (await socket).waitForEvent('framereceived',{timeout:20000});
    const session=page.url();
    await expect(page.getByText('Start lesson',{exact:true})).toHaveCount(0);
    await expect(page.locator('.tl-canvas')).toBeVisible();
    await expect(page.locator('.coach-portrait')).toBeVisible({timeout:12000});
    await expect(page.locator('.coach-portrait')).toHaveCSS('background-image',/coach-sprites-mobile/);
    // A production license failure removes the editor five seconds after mount.
    await page.waitForTimeout(6000);
    await expect(page.locator('.tl-canvas')).toBeVisible();
    await expect(page.locator('.tl-shape[data-shape-type="text"],.practice-card').first()).toBeVisible({timeout:30000});
    // The initial socket handshake arrives before the first tutor response.
    await expect.poll(async()=>{
      const current=await request.get(lp+'/sessions/'+session.split('/').pop());
      return (await current.json()).status;
    },{timeout:35000}).toBe('started');
    await page.getByRole('button',{name:'Go back',exact:true}).click();
    await expect(page.locator('.ml [aria-current=step]')).toContainText('Resume assessment',{timeout:20000});
    await page.locator('.ml li button').click();
    await expect(page.locator('.tl-canvas')).toBeVisible({timeout:20000});
    expect(page.url()).toBe(session);
    await page.evaluate(()=>fetch('/api/erp/auth/logout',{method:'POST',headers:{Authorization:'Bearer '+JSON.parse(sessionStorage.getItem('prodigy-journey-live-identity')!).token}}).then(r=>r.ok));
  }finally{
    await page.close();
    await request.delete(erp+'/students/'+studentId);
  }
});
