import {test,expect} from '@playwright/test';

for(const width of [320,390,430]){
 test('phone login, journey and lesson handoff at '+width,async({page})=>{
  await page.setViewportSize({width,height:width===320?640:844});
  const student={type:'student',studentId:'phone-test',name:'Raghu',grade:'Grade 10',token:'fixture'};
  const next={status:'continue',topicId:'pair',conceptId:'graph',conceptTitle:'Graphical solutions',state:'learning',resumeSessionId:'saved'};
  const stops=['Forming a pair of equations from a situation','Graphical solution & three cases','Substitution method','Elimination method','Solving word problems with a pair of equations'].map((title,i)=>({title,conceptId:i===1?'graph':String(i),complete:i===0}));
  const subjects=[{subjectId:'maths',title:'Mathematics',topics:[
   {topicId:'pair',title:'Pair of Linear Equations in Two Variables',status:'in_progress',stops},
   {topicId:'one',title:'Linear equations',status:'not_started',stops:[]}
  ]}];
  const mock=(url:string,json:unknown)=>page.route(url,r=>r.fulfill({json}));
  await mock('**/auth/student',student);
  await mock('**/me',student);
  await mock('**/classrooms?studentId=*',[]);
  await mock('**/students/phone-test/home',{subjects,continueWith:next});
  await mock('**/topics/pair/next',next);
  await page.route('**/sessions',r=>r.fulfill({json:{sessionId:'saved',wsUrl:'wss://tutor.invalid/test'}}));
  await page.route('**/sessions/saved',r=>r.abort());
  await page.goto('/login');
  await page.getByLabel('Student access code',{exact:true}).fill('K7M9R2');
  await page.screenshot({path:test.info().outputPath('login.png')});
  await page.getByRole('button',{name:'Let’s get started'}).click();
  await expect(page.locator('.ml li button')).toBeVisible();
  await page.locator('.ml-switch').click();
  await page.locator('.ml-topic').last().click();
  await expect(page.locator('.ml li button')).toHaveText('Linear equations');
  await page.locator('.ml-switch').click();
  await page.locator('.ml-topic').first().click();
  await expect(page.locator('[aria-current=step]')).toContainText('Graphical solution');
  await page.screenshot({path:test.info().outputPath('map.png')});
  const sessionRead=page.waitForRequest('**/sessions/saved');
  const post=page.waitForRequest(r=>r.method()==='POST'&&r.url().endsWith('/sessions'));
  await expect(page.getByRole('button',{name:'Start learning'})).toHaveCount(0);
  await page.locator('.ml li[aria-current=step]').click({position:{x:20,y:60}});
  expect((await post).postDataJSON()).toEqual({studentId:'phone-test',topicId:'pair',conceptId:'graph',resumeSessionId:'saved'});
  await sessionRead;
 });
}

test('phone preview accepts the sample code without live student access',async({page})=>{
  await page.goto('/phone.html?preview=1');
  const phone=page.frameLocator('iframe');
  await expect(phone.locator('.j-entry-panel')).toBeVisible();
  await expect.poll(()=>phone.locator('.j-entry-panel').evaluate(el=>getComputedStyle(el,'::before').backgroundImage)).toContain('savanna.jpg');
  await page.evaluate(()=>document.fonts.ready);
  await phone.getByLabel('Student access code',{exact:true}).fill('K7M9R2');
  await phone.locator('body').screenshot({path:test.info().outputPath('tree.png')});
  await phone.getByRole('button',{name:'Let’s get started'}).click();
  await expect(phone.locator('.ml li button')).toBeVisible();
  await expect(phone.locator('.ml ol')).toContainText('Write an equation');
});
