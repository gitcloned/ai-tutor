import {test,expect,type Page,type WebSocketRoute} from '@playwright/test';
import {resolve} from 'node:path';

async function mark(page:Page,x:number,y:number){
  await page.locator('.linear-graph svg').first().click({trial:true});
  const rect=await page.locator('.linear-graph svg').first().boundingBox();
  if(!rect)throw Error('No coordinate grid');
  await page.mouse.click(rect.x+rect.width*(48+510*(x+8)/20)/600,rect.y+rect.height*(397-370*(y+6)/16)/438);
}
test('Studio supports staged plotting, case answers and exploring k',async({page})=>{
 const studio='http://127.0.0.1:32003/diagrams/';
 const action=(name:string)=>page.locator('.actions').getByRole('button',{name,exact:true}).click();
 const card=page.locator('.linear-graph');
 await page.goto(studio+'linear-equation');
 await action('Ask intercepts');
 await mark(page,0,4);await mark(page,6,0);
 await expect(card).toContainText('All points correct.');
 await action('Reveal');
 await expect(card.locator('line')).toHaveCount(1);
 await page.goto(studio+'linear-equations-pair');
 await action('Setup');await action('Ask line 1');
 await mark(page,0,6);await mark(page,2,2);
 await action('Show line 1');await action('Ask line 2');
 await mark(page,0,-2);await mark(page,2,2);await action('Show line 2');
 await expect(card.locator('line')).toHaveCount(2);
 await action('Ask intersection');await mark(page,2,1);await expect(card).toContainText('try again');
 await mark(page,2,2);await expect(card).toContainText('Correct');
 await action('Reveal solution');await expect(card).toContainText('One solution');
 await page.screenshot({path:test.info().outputPath('pair.png')});
 for(const [label,answer] of [['Parallel lines','No intersection'],['Coincident lines','Infinitely many']]){
  await page.locator('.controls select').first().selectOption({label});
  await action('Ask intersection');
  await card.getByText(answer).click();
  await expect(card).toContainText('Correct');
 }
 await page.goto(studio+'linear-equations-explorer');
 await action('Show ratios');await action('Show classification');
 const slider=page.getByLabel('Parameter k');
 await slider.press('End');
 for(let i=0;i<3;i++) await slider.press('ArrowLeft');
 await expect(card).toContainText('Parallel');
 await page.screenshot({path:test.info().outputPath('slider.png')});
 await page.getByRole('button',{name:'Syntax',exact:true}).click();
 await page.getByRole('button',{name:'Run syntax'}).click();
 await expect(card).toContainText('k = 0');
 await page.locator('.syntax-editor textarea').fill('model: @slider\n/action: show-classification');
 await page.getByRole('button',{name:'Run syntax'}).click();
 await expect(card).toContainText('One solution');
});

for(const width of [1440,390])test('lesson Canvas sends a structured intersection answer and keeps the solution at '+width,async({page})=>{
 await page.setViewportSize({width,height:width===390?844:1000});
 if(process.env.LINEAR_DIST){
  const root=resolve(process.env.LINEAR_DIST);
  await page.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.origin!=='http://127.0.0.1:32000')return r.abort();
   const path=resolve(root,'.'+(u.pathname==='/test-session'?'/index.html':u.pathname));
   return path.startsWith(root+'/')?r.fulfill({path}):r.abort();
  });
 }
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(()=>sessionStorage.setItem('prodigy-journey-live-identity',JSON.stringify({type:'student',studentId:'child',token:'test',name:'Child'})));
 await page.route('**/me',r=>r.fulfill({json:{type:'student',studentId:'child',name:'Child'}}));
 let socket:WebSocketRoute;
 const messages:any[]=[];
 await page.routeWebSocket('**/linear-test',ws=>{socket=ws;ws.onMessage(data=>messages.push(JSON.parse(String(data))));});
 await page.goto('/test-session');
 await page.getByLabel('Tutor address').fill('ws://localhost:32004/linear-test');
 await page.getByRole('button',{name:'Connect to tutor',exact:true}).click();
 await expect(page.locator('.connection')).toContainText('Connected');
 const show=(action:string)=>{
   socket.send(JSON.stringify({type:'model',content:'linear-equations-pair',attrs:{id:'pair',line1:'2x+y=6',line2:'4x-2y=4',action}}));
   socket.send(JSON.stringify({type:'event',event:{type:'tutor-ended'}}));
 };
 show('ask-intersection');
 const card=page.locator('.linear-graph');
 await expect(card).toContainText('Mark the intersection');
 await expect(card.getByText('No intersection')).toBeEnabled();
 if(width===390){
   await expect(card).toBeInViewport();
   expect((await card.boundingBox())!.width).toBeGreaterThan(290);
 }
 await mark(page,2,2);
 await expect.poll(()=>messages.find(m=>m.activity)?.activity).toMatchObject({type:'graph-intersection',activityId:'pair',correct:true,x:2,y:2});
 show('reveal-solution');
 await expect(card).toContainText('One solution');
 show('remove');await expect(card).toContainText('Saved graph');
});
