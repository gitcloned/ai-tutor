import {test,expect,type WebSocketRoute} from '@playwright/test';

test.use({viewport:{width:390,height:820}});
for(const denied of [false,true])test(denied?'wake lock denial leaves teaching available':'lesson holds the screen awake only while visible and connected',async({page})=>{
  await page.addInitScript((denied)=>{
    sessionStorage.setItem('prodigy-journey-preview-identity',JSON.stringify({type:'student',studentId:'phone',name:'Test'}));
    Object.defineProperty(navigator,'wakeLock',{value:{
      async request(type:string){
        window.dispatchEvent(new CustomEvent('wake-test',{detail:type}));
        if(denied)throw new DOMException('Power saving','NotAllowedError');
        return Object.assign(new EventTarget(),{released:false,async release(){
          this.released=true;
          this.dispatchEvent(new Event('release'));
          window.dispatchEvent(new CustomEvent('wake-test',{detail:'release'}));
        }});
      }
    }});
    window.addEventListener('wake-test',e=>document.body.dataset.wake=(document.body.dataset.wake||'')+(e as CustomEvent).detail+' ');
  },denied);
  let socket:WebSocketRoute;
  await page.routeWebSocket('**/wake-test',ws=>{socket=ws;});
  await page.goto('/test-session?preview=1');
  const body=page.locator('body');
  await page.getByLabel('Tutor address').fill('wss://tutor.invalid/wake-test');
  await expect(body).not.toHaveAttribute('data-wake',/.*/);
  await page.getByRole('button',{name:'Connect to tutor',exact:true}).click();
  await expect(page.locator('.connection')).toContainText('Connected');
  await expect(body).toHaveAttribute('data-wake','screen ');
  if(!denied){
    for(const state of ['hidden','visible','visible']){
      await page.evaluate(state=>{
        Object.defineProperty(document,'visibilityState',{configurable:true,value:state});
        document.dispatchEvent(new Event('visibilitychange'));
      },state);
    }
    await expect(body).toHaveAttribute('data-wake','screen release screen ');
  }
  await socket!.close();
  await expect(page.locator('.connection')).not.toContainText('Connected');
  await expect(body).toHaveAttribute('data-wake',denied?'screen ':'screen release screen release ');
});
