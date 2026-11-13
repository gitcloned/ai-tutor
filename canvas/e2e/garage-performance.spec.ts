import {test,expect} from '@playwright/test';
test('Garage search and navigation stay responsive',async({page})=>{
 const workspaces:string[]=[];
 page.on('request',r=>{if(r.url().endsWith('/api/garage/workspace'))workspaces.push(r.url());});
 const start=Date.now();
 await page.goto('http://localhost:32006/admin/garage/objectives/iitjee/progressions/iitjee-classes-11-12');
 const search=page.getByRole('textbox',{name:'Search content'});
 await expect(search).toBeVisible({timeout:30000});
 console.log('browse load ms',Date.now()-start);
 const durations:number[]=[];
 for(const text of ['l','li','lig','ligh','light']){
  const t=Date.now();await search.fill(text);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  durations.push(Date.now()-t);
 }
 console.log('search frame ms',durations);
 expect(Math.max(...durations)).toBeLessThan(1000);
 const reflection=page.getByRole('link',{name:'Reflection of Light from Plane Mirror',exact:true});
 await page.getByLabel('Lesson plans',{exact:true}).selectOption('with');
 await page.getByLabel('Minimum priority',{exact:true}).selectOption('A');
 await expect(reflection).toBeVisible();
 await page.getByRole('button',{name:'Collapse all',exact:true}).click();
 await expect(reflection).toHaveCount(0);
 await page.getByRole('button',{name:'Expand all',exact:true}).click();
 await expect(reflection).toBeVisible();
 await page.getByLabel('Lesson plans',{exact:true}).selectOption('without');
 await expect(reflection).toHaveCount(0);
 await page.getByLabel('Lesson plans',{exact:true}).selectOption('with');
 await reflection.click();
 await expect(page.getByRole('textbox',{name:'Document editor'})).toBeVisible({timeout:30000});
 console.log('workspace requests',workspaces.length);
 expect(workspaces).toHaveLength(1);
 await expect(page.getByText('Connecting to your workspace',{exact:true})).toHaveCount(0);
});
