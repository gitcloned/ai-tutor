import {test,expect,type WebSocketRoute} from '@playwright/test';

for(const embedded of [false,true])test('question stays readable across annotations and resize in '+(embedded?'phone.html':'responsive canvas'),async({page},info)=>{
  await page.setViewportSize({width:390,height:820});
  let socket:WebSocketRoute;
  await page.addInitScript(()=>sessionStorage.setItem('prodigy-journey-preview-identity',JSON.stringify({type:'student',studentId:'phone',name:'Test'})));
  await page.routeWebSocket('**/phone-focus',ws=>{socket=ws});
  if(embedded){
    await page.route('**/login?preview=1',r=>r.fulfill({status:302,headers:{location:'/test-session?preview=1'}}));
    await page.goto('/phone.html?preview=1');
  }else await page.goto('/test-session?preview=1');
  const canvas=embedded?page.frameLocator('iframe'):page;
  await canvas.getByLabel('Tutor address').fill('wss://tutor.invalid/phone-focus');
  await canvas.getByRole('button',{name:'Connect to tutor',exact:true}).click();
  await expect(canvas.locator('.connection')).toContainText('Connected');
  const send=(type:string,content='',attrs={})=>socket.send(JSON.stringify({type,content,attrs}));
  const event=(type:string)=>socket.send(JSON.stringify({type:'event',event:{type}}));
  const card=(id:string,stem:string)=>socket.send(JSON.stringify({type:'event',event:{
    type:'step-changed',sessionId:'phone',step:{id,type:'step'},question:{id,stem}
  }}));
  const check=async(text:string)=>{
    const current=canvas.locator('.practice-card').filter({hasText:text});
    await expect(current).toBeVisible();
    await expect.poll(async()=>{
      const box=await current.boundingBox();
      const board=await canvas.locator('.canvas-area').boundingBox();
      if(!board||!box||box.y<board.y||box.y+box.height>board.y+board.height)return false;
      if(board.width>600)return box.x>=board.x+100&&box.x+box.width<=board.x+board.width;
      return Math.abs(box.x-board.x-16)<1&&Math.abs(box.width-board.width+32)<2;
    },{timeout:2500}).toBe(true);
  };
  event('tutor-started');card('one','Is x = 1 a solution?');event('tutor-ended');
  await check('Is x = 1');
  event('tutor-started');card('two','Which equation is linear?');event('tutor-ended');
  await check('Which equation');
  event('tutor-started');
  send('question','work');
  send('text_chunk','Linear equations');
  send('annotate','',{mark:'circle',target:'Linear equations'});
  event('tutor-ended');
  await expect(canvas.getByText('Linear equations',{exact:true}).first()).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({path:info.outputPath('working.png')});
  await check('Which equation');
  event('tutor-started');card('three','Is x = 5, y = 2 a solution to 4x − y = 18?');
  send('question','end');event('tutor-ended');
  await check('Is x = 5');
  await page.screenshot({path:info.outputPath('third.png')});
  for(const width of [320,430,600,820,1280,390]){
    await page.setViewportSize({width,height:780});
    await check('Is x = 5');
  }
});

for(const width of [320,390,600,1280])test('written hints keep the equation readable at '+width,async({page},info)=>{
  await page.setViewportSize({width,height:820});
  await page.emulateMedia({reducedMotion:'reduce'});
  let socket:WebSocketRoute;
  await page.addInitScript(()=>sessionStorage.setItem('prodigy-journey-preview-identity',JSON.stringify({type:'student',studentId:'phone',name:'Test'})));
  await page.routeWebSocket('**/hint-layout',ws=>{socket=ws});
  await page.goto('/test-session?preview=1');
  await page.getByLabel('Tutor address').fill('wss://tutor.invalid/hint-layout');
  await page.getByRole('button',{name:'Connect to tutor',exact:true}).click();
  await expect(page.locator('.connection')).toContainText('Connected');
  const send=(type:string,content:string,attrs={})=>socket.send(JSON.stringify({type,content,attrs}));
  const box=async(text:string)=>{
    const item=page.getByText(text,{exact:true}).first();
    await expect(item).toBeVisible();
    return (await item.boundingBox())!;
  };
  const equation='x - 5y = -15',pair='(___, -2)',hint='Find the missing number';
  socket!.send(JSON.stringify({type:'event',event:{type:'tutor-started'}}));
  send('question','Q1');
  send('text_chunk',equation+'\n'+pair);
  const before=await box(equation);
  send('annotate',hint,{target:'-2',mark:'underline'});
  const note=await box(hint),after=await box(equation),bottom=await box(pair);
  await page.screenshot({path:info.outputPath('hint.png')});
  if(width>600){expect(note.x).toBeGreaterThan(after.x+after.width);return;}
  expect(Math.abs(after.height-before.height)).toBeLessThan(1);
  expect(Math.abs(after.x-before.x)).toBeLessThan(1);
  expect(Math.abs(after.y-before.y)).toBeLessThan(1);
  expect(note.y).toBeGreaterThan(bottom.y+bottom.height);
  expect(note.height).toBeLessThan(after.height);
  expect(note.x+note.width).toBeLessThanOrEqual(width);
  send('annotate','Substitute y first.');
  const second=await box('Substitute y first.');
  expect(second.y).toBeGreaterThan(note.y+note.height);
  send('text_chunk','x + 10 = -15');
  expect((await box('x + 10 = -15')).y).toBeGreaterThan((await box('Substitute y first.')).y+second.height);
});

test('phone warnings stay clear of captions and controls',async({page},info)=>{
  await page.setViewportSize({width:390,height:820});
  await page.emulateMedia({reducedMotion:'reduce'});
  let socket:WebSocketRoute;
  await page.addInitScript(()=>sessionStorage.setItem('prodigy-journey-preview-identity',JSON.stringify({type:'student',studentId:'phone',name:'Test'})));
  await page.routeWebSocket('**/phone-warning',ws=>{socket=ws});
  await page.goto('/test-session?preview=1');
  await page.getByLabel('Tutor address').fill('wss://tutor.invalid/phone-warning');
  await page.getByRole('button',{name:'Connect to tutor',exact:true}).click();
  await expect(page.locator('.connection')).toContainText('Connected');
  const send=(type:string,content:string,attrs={})=>socket.send(JSON.stringify({type,content,attrs}));
  for(const width of [1280,820,390,320]){
    await page.setViewportSize({width,height:840});
    const orb=(await page.locator('.orb').boundingBox())!;
    const footer=(await page.locator('.tutor-space').boundingBox())!;
    expect(orb.y).toBeLessThan(footer.y);
    expect(orb.y+orb.height).toBeGreaterThan(footer.y);
    if(width<=600){
      expect(orb.width).toBe(64);
      const caption=(await page.locator('.caption').boundingBox())!;
      expect(caption.x+caption.width).toBeLessThanOrEqual(orb.x);
    }
  }
  await page.setViewportSize({width:390,height:820});
  send('annotate','',{target:'missing',mark:'circle'});
  send('ask','Look at the equation and substitute the value of y. You can write on your screen whenever you are ready to find that missing number.');
  const warning=page.getByRole('button',{name:/Lesson warnings/});
  await expect(warning).toBeVisible();
  await expect(page.locator('.caption p')).toContainText('missing number');
  for(const width of [390,320,360,600]){
    if(width===320){
      socket!.send(JSON.stringify({type:'event',event:{type:'step-changed',sessionId:'phone',step:{id:'reward',type:'step'},earnedFor:'one'}}));
      await expect(page.locator('.assessment-stars')).toBeVisible();
    }
    await page.setViewportSize({width,height:780});
    const bounds=async(selector:string)=>(await page.locator(selector).boundingBox())!;
    await expect.poll(async()=>{
      const question=await bounds('.tl-shape[data-shape-type="text"]');
      return question.x>=0&&question.x+question.width<=width;
    }).toBe(true);
    const caption=await bounds('.caption p'),orb=await bounds('.orb'),button=await warning.boundingBox();
    const tools=await bounds('.phone-tools');
    expect(button!.y+button!.height).toBeLessThan(tools.y);
    expect(button!.x+button!.width).toBeLessThanOrEqual(orb.x);
    expect(Math.abs(button!.y+button!.height/2-orb.y-orb.height/2)).toBeLessThan(2);
    const header=await page.locator('.canvas-back,.lesson-breadcrumb,.assessment-stars,.clap-counter').evaluateAll(els=>els.map(el=>el.getBoundingClientRect()).sort((a,b)=>a.x-b.x));
    for(const rect of header)expect(Math.abs(rect.y+rect.height/2-26)).toBeLessThan(1);
    for(let i=2;i<header.length;i++)expect(header[i].left-header[i-1].right).toBe(10);
    expect(caption.x+caption.width).toBeLessThanOrEqual(button!.x);
    expect(orb.width).toBe(64);
    expect(Math.abs(orb.y+orb.height/2-(await bounds('.tutor-space')).y)).toBeLessThan(2);
    expect(await page.locator('.caption p').evaluate(p=>p.scrollWidth<=p.clientWidth&&getComputedStyle(p).scrollbarWidth==='none')).toBe(true);
    await page.screenshot({path:info.outputPath('warning-'+width+'.png')});
    await warning.click();
    const panel=await bounds('.warning-history');
    expect(panel.x).toBeGreaterThanOrEqual(0);
    expect(panel.x+panel.width).toBeLessThanOrEqual(width);
    await page.getByRole('button',{name:'Close warnings'}).click();
  }
  await page.setViewportSize({width:1280,height:900});
  await expect.poll(async()=>(await warning.boundingBox())!.y).toBeGreaterThan(800);
});
