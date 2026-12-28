import {test,expect} from '@playwright/test';

// Opt-in only. Use a disposable local copy of the Board content and test DBs.
// The tutor HTTP session is real. Stop before WebSocket narration starts.
test('hosted Garage QR opens two fresh, isolated lessons without editor credentials',async({browser,request})=>{
  const origin=process.env.GARAGE_TEST_ORIGIN;
  test.skip(!origin,'Set GARAGE_TEST_ORIGIN for the local TLS test stack.');
  if(new URL(origin!).hostname!=='garage.localhost')throw Error('Run only against the isolated garage.localhost stack');
  const id='6fe19926-85ea-4666-ae59-ecdd2639fa94';
  const path='/admin/garage/objectives/demo-board/progressions/board-maths-class-9/nodes/2ed1389e-2d88-4ff6-8261-b3604acdbcb0?tab=plans&document=plans:'+id+'&field=markdown';
  const options={ignoreHTTPSErrors:true};
  expect((await request.get(origin+path,options)).status()).toBe(401);
  expect((await request.get(origin+'/api/garage/workspace',options)).status()).toBe(401);
  expect((await request.get(origin+'/api/cms/garage/workspace',options)).status()).toBe(403);
  expect((await request.get(origin+'/api/cms/garage/learning-objectives',options)).status()).toBe(200);
  expect((await request.post(origin+'/api/cms/garage/plans/'+id+'/device-ticket',options)).status()).toBe(403);
  const author=await browser.newContext({...options,httpCredentials:{username:'reviewer',password:process.env.GARAGE_TEST_PASSWORD!}});
  const page=await author.newPage();
  const localCalls:string[]=[];
  page.on('request',r=>{if(r.url().includes(':32009'))localCalls.push(r.url())});
  await page.goto(origin+path);
  const button=page.getByRole('button',{name:'Try on device'});
  await expect(button).toBeEnabled();
  await button.click();
  const modal=page.getByRole('dialog');
  await expect(modal.locator('svg')).toBeVisible();
  await expect(modal).toContainText('Valid until');
  const link=await modal.getByText('Open preview').getAttribute('href');
  const url=new URL(link!);
  expect(url.origin).toBe(origin);
  expect(url.pathname+url.search).toBe('/home?garagePreview=1');
  expect(url.hash).toMatch(/^#ticket=qr\.[\w-]+$/);
  const learners=new Set<string>(),sessions=new Set<string>();
  for(const width of [390,820]){
    const viewer=await browser.newContext({...options,viewport:{width,height:840},hasTouch:true});
    const phone=await viewer.newPage();
    await phone.routeWebSocket('**/ws**',()=>{});
    const launch=phone.waitForResponse(r=>r.url()===origin+'/api/agent/garage-preview-sessions');
    await phone.goto(url.href);
    const result=await launch;
    expect(result.status()).toBe(201);
    await expect(phone.locator('.connection')).toContainText('Connected',{timeout:10000});
    const lesson=await phone.evaluate(()=>{
      const session=JSON.parse(sessionStorage.getItem('prodigy-journey-lesson')!);
      return {sessionId:session.sessionId,studentId:session.studentId,conceptId:session.test?.conceptId};
    });
    expect(lesson.conceptId).toBe('2ed1389e-2d88-4ff6-8261-b3604acdbcb0');
    await expect(phone).toHaveURL(origin+'/sessions/'+lesson.sessionId);
    learners.add(lesson.studentId); sessions.add(lesson.sessionId);
    await viewer.close();
  }
  expect(learners.size).toBe(2);
  expect(sessions.size).toBe(2);
  await modal.getByRole('button',{name:'New QR code'}).click();
  await expect(modal.getByText('Open preview')).toHaveAttribute('href',/#ticket=qr\./);
  expect(await modal.getByText('Open preview').getAttribute('href')).not.toBe(link);
  expect(localCalls).toEqual([]);
  await author.close();
});
