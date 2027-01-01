'use strict';
// Delay the real status response and asset selection independently. This tests
// both phases without adding a timer to the product or touching OS input.
require('./editor-page.cjs')(async({p,origin,shot,assert})=>{
 let release,checks=0;
 const gate=new Promise(r=>release=r);
 await p.route('https://amosgame.com/athumbnail/api/community/desktop/read',async r=>{
  checks++;await gate;await r.fallback();
 });
 await p.goto(origin+'/editor/index.html',{waitUntil:'domcontentloaded'});
 const choose=p.locator('#editor-language'),intro=p.locator('#ath-launch'),home=p.locator('#creator-home');
 await choose.waitFor();
 assert.equal(checks,0);assert(!await intro.count());
 await p.evaluate(()=>{
  const C=window.CoverStudio,select=C.selectPack;
  C.selectPack=async(...args)=>{
   await new Promise(r=>window.continueLoad=r);
   C.selectPack=select;return select(...args);
  };
 });
 await choose.locator('[data-locale=zh-CN]').click();
 await intro.waitFor();
 assert.match(await intro.innerText(),/验证登录/);
 assert(await intro.evaluate(el=>el.getAnimations({subtree:true}).length>=4));
 await shot(p,'startup-check');
 release();await home.waitFor();
 await p.locator('#creator-home #ath-launch.launch-inline').waitFor();
 await p.waitForFunction(()=>window.continueLoad!==undefined);
 await home.locator('[data-cmd="prefs"]').first().click();
 await home.locator('[data-pane=options]').click();
 await home.locator('#skin-launch').waitFor();
 assert(await home.locator('#skin-launch').isChecked());assert(!await home.locator('#skin-launch').isDisabled());
 await p.evaluate(()=>window.continueLoad());
 await intro.waitFor({state:'detached'});
 await home.locator('#skin-launch').uncheck();
 await home.locator('#c-save').click();
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('athumbnail.interface.v1'))?.launch===false);
 await p.addInitScript(()=>{
  window.launchCount=0;
  new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)if(n.id==='ath-launch')window.launchCount++})
   .observe(document,{childList:true,subtree:true});
 });
 await p.reload();await home.waitFor();await p.locator('#busy').waitFor({state:'hidden'});
 assert(!await choose.isVisible());assert.equal(await p.evaluate(()=>window.launchCount),0);
 await p.evaluate(()=>localStorage.removeItem('athumbnail.interface.v1'));
 await p.emulateMedia({reducedMotion:'reduce'});
 await p.reload();await home.waitFor();await p.locator('#busy').waitFor({state:'hidden'});
 assert.equal(await p.evaluate(()=>window.launchCount),0);
 console.log('OK • language priority, sign-in, live resource load, usable home, animation opt-out and reduced motion');
},{firstLaunch:true});
