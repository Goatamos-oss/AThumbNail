'use strict';
// End-to-end with real SQLite, browser cookies and review routes. Intercept ALL
// requests before navigation. Neither production nor a provider receives QA data.
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),{spawn}=require('node:child_process');
const {createInterface}=require('node:readline'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..'),pack=process.env.ATH_COMMUNITY_ROOT?
 path.resolve(process.env.ATH_COMMUNITY_ROOT):process.env.ATH_COMMUNITY_DIST?path.join(root,'dist/amosgame/athumbnail'):null;
const cache=require('../tools/vanilla-cache.cjs'),qa=process.env.ATH_QA_DIR;
const origin='https://amosgame.com',home=origin+'/athumbnail/',app=home+'community/';
const mime={'.js':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json'};
const csp="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; frame-src 'self'; form-action 'self' https://github.com; base-uri 'none'; frame-ancestors 'none'";
const missing=[],errors=[],writes=[];
function proxy(port,requests,r){
 const req=r.request(),url=new URL(req.url());
 if(url.origin==='https://editor.athumbnail.invalid'&&process.argv.includes('--access')){
  if(url.pathname==='/index.html')return r.fulfill({contentType:'text/html; charset=utf-8',body:
   '<html lang="zh-CN"><link rel="stylesheet" href="access.css"><body style="background:#0f2232"><dialog id="editor-language"></dialog><script src="access.js"></script><script>window.entered=false;athAccess.begin().then(()=>window.entered=true)</script></body></html>'});
  if(['/access.js','/access.css','/icon.svg'].includes(url.pathname))
   return r.fulfill({path:path.join(root,'editor',url.pathname),contentType:mime[path.extname(url.pathname)]});
  return r.abort();
 }
 if(!url.href.startsWith(home)){
  if(cache.files.has(url.href))return cache.resources(r);
  missing.push(req.method()+' '+url.href.slice(0,145));return r.abort();
 }
 const name=url.pathname.slice('/athumbnail/'.length);
 if(name==='api/users')return r.fulfill({json:{web:13,desktop:5,minutes:30,active:18}});
 if(name==='api/activity')return r.fulfill({status:204});
 if(name.startsWith('api/community/')){
  return new Promise(async(resolve,reject)=>{
   try{
    const headers=await req.allHeaders(),op='/'+name.slice('api/community/'.length)+url.search;
    if(req.method()==='POST')writes.push(op);
    requests.push(op);
    const h={};for(const k of ['cookie','origin','content-type','x-ath-csrf','content-length'])if(headers[k])h[k]=headers[k];
    h['x-ath-client']='192.0.2.31';
    const stream=http.request({hostname:'127.0.0.1',port,path:op,method:req.method(),headers:h},response=>{
     const parts=[];response.on('data',a=>parts.push(a));
     response.on('end',()=>{
      const opts={status:response.statusCode,headers:{'content-type':response.headers['content-type']||'application/json'},body:Buffer.concat(parts)};
       if(op==='/session'&&process.argv.includes('--legacy')){
        const session=JSON.parse(opts.body);
        delete session.submissionReceipts;
        if(session.user)delete session.user.messageFilters;
        if(session.user)delete session.user.reviewDetails;
        opts.body=Buffer.from(JSON.stringify(session));
       }
      if(response.headers['content-disposition'])opts.headers['content-disposition']=response.headers['content-disposition'];
      if(response.headers['access-control-allow-origin'])opts.headers['access-control-allow-origin']=response.headers['access-control-allow-origin'];
      if(response.headers['set-cookie'])opts.headers['set-cookie']=response.headers['set-cookie'].join('\n');
      r.fulfill(opts).then(resolve,reject);
     });
    });
    stream.on('error',reject);stream.end(req.postDataBuffer()||undefined);
   }catch(e){reject(e)}
  });
 }
 const key=!name||name.endsWith('/')?name+'index.html':name;
 if(!/^[A-Za-z0-9._/-]+$/.test(key)||key.includes('..'))return r.abort();
 const local=pack?path.join(pack,key):key==='editor.png'?path.join(root,'docs/editor.png'):key==='icon.svg'?path.join(root,'editor/icon.svg'):key.startsWith('editor/')?path.join(root,key):
  key.endsWith('.athumb')?path.join(root,'docs/guide',path.basename(key)):path.join(root,'site',key);
 if(!fs.existsSync(local)){missing.push(key);return r.abort()}
 const headers={'content-type':mime[path.extname(key)]||'application/octet-stream'};
 // Source checkouts lack generated galleries and layer assets. Render the
 // actual home header and featured shelf in isolation until the site is built.
 if(!pack&&key==='index.html'){
  const html=fs.readFileSync(local,'utf8');
  const head=html.slice(0,html.indexOf('<main>')).replace('{{PIXELS}}','')
   .replace(/<script src="(?!community\/shelf\.js)[^"]+" defer><\/script>/g,'');
  const shelf=html.slice(html.indexOf('<section class="wrap featured" id="featured"'),html.indexOf('<section class="wrap featured official-library"'));
  return r.fulfill({headers,body:head+'<main><div class="cover"></div>'+shelf+'</main></body></html>'});
 }
 if(!pack&&key==='styles.css'){
  return r.fulfill({headers,body:fs.readFileSync(local,'utf8')+'\n'+fs.readFileSync(path.join(root,'site/winter.css'),'utf8')});
 }
 if(key==='community/index.html')headers['content-security-policy']=csp;
 return r.fulfill({path:local,headers});
}
async function run(){
 const support=process.argv.includes('--support'),email=process.argv.includes('--email');
 const dashboard=process.argv.includes('--dashboard');
 const flags=[...(process.argv.includes('--submission')?['--submission']:[]),...(support?['--support']:[]),...(email?['--email']:[]),...(dashboard?['--dashboard']:[]),...(process.argv.includes('--access')?['--creator']:[])];
  if(process.argv.includes('--legacy'))flags.push('--legacy');
  const server=spawn(process.env.ATH_PYTHON||'python',['-B','tests/community_fixture.py',...flags],{cwd:root,stdio:['pipe','pipe','inherit'],windowsHide:true});
 let browser,last;
 try{
  const pipe=createInterface({input:server.stdout});
  const {port,cookies}=await new Promise((resolve,reject)=>{
   server.on('error',reject);server.on('exit',c=>reject(Error('fixture exited '+c)));
   pipe.once('line',s=>resolve(JSON.parse(s)));
  });
  browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
  async function visit(index,hash){
   const context=await browser.newContext({viewport:{width:1440,height:920},locale:'zh-CN',reducedMotion:'reduce',serviceWorkers:'block'});
   if(index>=0)await context.addCookies([{...cookies[index],domain:'amosgame.com',secure:true,sameSite:'Lax',httpOnly:true,path:'/athumbnail/api/community/'}]);
   const requests=[];
   await context.route(/^https?:/,r=>proxy(port,requests,r));
   await context.addInitScript(()=>{
    if(location.origin!=='https://amosgame.com')return;
    localStorage.setItem('athumbnail.site.language','zh-CN');
    localStorage.setItem('athumbnail.editor.language','zh-CN');
   });
   context.on('page',tab=>{tab.on('pageerror',e=>errors.push(e.message));tab.setDefaultTimeout(25000)});
   const page=last=await context.newPage();
   await page.goto(app+'#'+hash);
   await page.waitForFunction(()=>!!document.querySelector('#screen h1'));
   return page;
  }
  async function shot(p,name){
   last=p;
   await p.evaluate(async()=>{await document.fonts.ready;await Promise.all(Array.from(document.images,img=>{img.loading='eager';return img.decode()}))});
   if(await p.evaluate(()=>document.body.scrollWidth>innerWidth)){
    console.log(await p.evaluate(()=>Array.from(document.querySelectorAll('body *')).filter(e=>e.getBoundingClientRect().right>innerWidth+.5).map(e=>[e.localName,e.className?.toString(),Math.round(e.getBoundingClientRect().right)]).slice(0,18)));
    if(qa)await p.screenshot({path:path.join(qa,name+'-overflow.jpg'),fullPage:true});
   }
   assert.equal(await p.evaluate(()=>Math.max(0,document.body.scrollWidth-innerWidth)),0,name+' viewport');
   if(qa)await p.screenshot({path:path.join(qa,name+'.jpg'),quality:91,fullPage:true});
  }
  const route=async(p,key,selector)=>{
   last=p;
   await p.evaluate(key=>{location.hash=key},key);
   await p.waitForURL(app+'#'+key);if(selector)await p.locator(selector).first().waitFor();
  };
  const click=(p,name)=>p.getByRole('button',{name,exact:true}).first().click();
  if(process.argv.includes('--legacy')){
   const maker=await visit(0,'submit');
   assert.ok((await maker.evaluate(()=>window.athShelf.read('session'))).user.reviewer);
   await maker.locator('#artwork').setInputFiles(path.join(root,'site/art/solstice.webp'));
   await maker.waitForFunction(()=>document.querySelector('.upload-preview img')?.naturalWidth>240);
   await maker.fill('[name=title]','Legacy submission');
   await maker.locator('label.tick input').first().check();
   await shot(maker,'submission-before');
   const attempts=[];
   maker.on('request',r=>{if(r.url().startsWith(home+'api/community/'))attempts.push(r.url())});
   await maker.route(home+'api/community/posts',r=>r.abort(),{times:1});
   await click(maker,'提交审核');
   await maker.getByText('查看我的稿件',{exact:true}).first().waitFor();
   assert.equal(await maker.inputValue('[name=title]'),'Legacy submission');
   assert.equal(await maker.locator('[value=pending]').isEnabled(),true);
   assert.ok(!attempts.some(x=>x.includes('/submissions/')));
   await shot(maker,'submission-retry');
   const reply=maker.waitForResponse(r=>r.url()===home+'api/community/posts'&&r.request().method()==='POST');
   await click(maker,'提交审核');
   const res=await reply,body=await res.json();
   assert.equal(res.status(),201);
   assert.equal(body.state,'pending');
   assert.ok(!Object.hasOwn(res.request().postDataJSON(),'receipt'));
   await maker.getByText('审核中',{exact:true}).first().waitFor();
   const mod=await visit(1,'post/'+body.id);
   await click(mod,'通过');await click(mod.locator('#ask'),'通过');
   await mod.waitForURL(app+'#review');
   for(const i of [-1,0,1,2]){
    const view=await visit(i,'post/'+body.id);
    assert.match(await view.locator('.post-info .post-published').innerText(),/发布于 .*\d\d:\d\d:\d\d/);
    assert.equal(await view.locator('.post-review').count(),0);
    assert.equal(await view.locator('.reviewer-title').count(),0);
    assert.equal(await view.locator('.review-facts').count(),0);
    if(i===-1)await shot(view,'legacy-public');
    await view.context().close();
   }
   const inbox=await visit(0,'notifications?filter=followers');
   await inbox.getByText('当前粉丝',{exact:false}).first().waitFor();
   for(const filter of ['mentions','projects','system']){
    await inbox.click('.mailbox-tabs a[href$="'+filter+'"]');
    await inbox.locator('.mailbox-tabs a[href$="'+filter+'"][aria-current]').waitFor();
   }
   await shot(inbox,'legacy-notices');
   assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
   console.log('PASS pending service upgrade, submission after network failure, one public time, no unavailable details');return;
  }
  if(process.argv.includes('--submission')){
   for(const [index,role] of [[0,'reviewer'],[2,'author']]){
    const maker=await visit(index,'submit');
    const roles=await maker.evaluate(async()=>{const {user}=await window.athShelf.read('session');return !!user?.reviewer});
    assert.equal(roles,index===0);
    await maker.locator('#artwork').setInputFiles(path.join(root,'site/art/solstice.webp'));
    await maker.waitForFunction(()=>document.querySelector('.upload-preview img')?.naturalWidth>240&&!document.querySelector('[value=pending]').disabled);
    await maker.fill('[name=title]','通关所有类型的世界');
    await maker.locator('.extra-fields summary').click();await maker.fill('[name=caption]','新的一年新的视频');
    await maker.locator('label.tick input').first().check();
    let lost;
    if(index===2){
     // Fail before upload. Neither the selected image nor the text should change.
     await maker.route(home+'api/community/posts',r=>r.abort(),{times:1});
     await click(maker,'提交审核');
     await maker.getByText('查看我的稿件',{exact:true}).first().waitFor();
     assert.equal(await maker.inputValue('[name=title]'),'通关所有类型的世界');
     assert.equal(await maker.inputValue('[name=caption]'),'新的一年新的视频');
     assert.equal(await maker.locator('label.tick input').first().isChecked(),true);
     assert.equal(await maker.locator('[value=pending]').isEnabled(),true);
     assert.ok(await maker.locator('.upload-preview img').evaluate(i=>i.naturalWidth>240));
     // On the next try the server commits, but the browser receives a proxy error.
     await maker.route(home+'api/community/posts',r=>proxy(port,[],{
      request:()=>r.request(),fulfill:async opts=>{
       lost=JSON.parse(opts.body.toString());
       await r.fulfill({status:502,contentType:'text/html',body:'Bad Gateway'});
      }
     }),{times:1});
    }
    const answer=maker.waitForResponse(r=>r.url()===home+'api/community/posts'&&r.request().method()==='POST');
    await click(maker,'提交审核');const response=await answer;
    const body=lost||await response.json();
    console.log(role,'POST',response.status(),body.state||body.error,await maker.locator('.warn:visible').allTextContents());
    assert.equal(response.status(),index===2?502:201);assert.equal(body.state,'pending');
    await maker.getByText('审核中',{exact:true}).first().waitFor();
    assert.equal(await maker.locator('.attachments').count(),0);
    assert.equal(await maker.getByRole('button',{name:'通过',exact:true}).count(),index===0?1:0);
    const mod=await visit(1,'review');await mod.getByText('通关所有类型的世界',{exact:true}).first().waitFor();
    const mine=await maker.evaluate(()=>window.athShelf.read('posts?feed=mine'));
    assert.equal(mine.total,1);
    if(index===0){
     await route(maker,'review','article a[href="#post/'+body.id+'"]');
     await route(maker,'post/'+body.id,'.manage');
     assert.equal(await maker.getByRole('button',{name:'通过并精选',exact:true}).count(),0);
     await click(maker,'通过');await click(maker.locator('#ask'),'通过');
     await maker.waitForURL(app+'#review');
     for(const i of [-1,0,1,2]){
      const view=await visit(i,'post/'+body.id);
      await view.locator('.post-info .reviewer-title').first().waitFor();
      const stamp=await view.locator('.post-info .post-published').innerText();
      assert.match(stamp,/发布于 .*\d\d:\d\d:\d\d/);
      assert.equal(await view.locator('.post-review').count(),i===-1||i===2?0:1);
      if(i===0||i===1){
       await view.locator('.post-review summary').click();
       await view.getByText('审核通过时间',{exact:true}).waitFor();
       assert.match(await view.locator('.review-facts').innerText(),/TestMaker/);
       if(i===1)await shot(view,'post-staff');
      }else if(i===2)await shot(view,'post-guest');
      await view.context().close();
     }
    }
    if(index===0){
     await route(maker,'post/'+body.id,'.attach-more');
     await maker.locator('.attach-more summary').click();
     await maker.locator('#project-file').setInputFiles(path.join(root,'docs/guide/ice-rush.athumb'));
     await maker.locator('.project-proof img').first().waitFor({timeout:67000});
     await maker.locator('.project-send .tick input').check();
     await click(maker,'提交工程审核');
     await maker.locator('.review-project strong').waitFor();
     await route(maker,'review','article a[href="#post/'+body.id+'"]');
     await route(maker,'post/'+body.id,'.review-project');
     assert.equal(await maker.getByRole('button',{name:'通过工程',exact:true}).count(),0);
     await click(maker,'核对工程');await maker.locator('.project-proof img').first().waitFor({timeout:67000});
     await shot(maker,'review-own-project');
     await click(maker,'通过工程');await click(maker.locator('#ask'),'通过');
     await maker.waitForURL(app+'#review');
     assert.equal((await maker.evaluate(()=>window.athShelf.read('posts?feed=review'))).total,0);
    }
    await mod.context().close();await maker.context().close();
   }
   assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
   console.log('Submission checks passed');return;
  }
  if(process.argv.includes('--access')){
   assert.ok(pack,'Run with ATH_COMMUNITY_DIST=1 against the release candidate');
   const maker=await visit(0,'desktop');
   const desktop=last=await maker.context().newPage();
   await desktop.goto('https://editor.athumbnail.invalid/index.html');
   await desktop.locator('#access-choice').waitFor();
   await desktop.keyboard.press('Escape');
   assert.equal(await desktop.evaluate(()=>entered),false);
   await shot(desktop,'desktop-choice');
   const [connect]=await Promise.all([maker.context().waitForEvent('page'),desktop.click('.access-primary')]);
   await connect.locator('.connect-result').waitFor({state:'attached'});
   await click(connect,'生成桌面登录码');
   const code=await connect.inputValue('.connect-result input');
   await desktop.fill('#desktop-pass',code);
   await desktop.click('form button');await desktop.waitForFunction(()=>entered);
   assert.equal(await desktop.evaluate(()=>athAccess.member),'TestMaker');
   assert.ok(!await desktop.evaluate(value=>JSON.stringify(localStorage).includes(value),code));
   await desktop.reload();await desktop.waitForFunction(()=>entered);
   assert.equal(await desktop.locator('#access-choice').count(),0);
   await route(maker,'me','.personal');
   await maker.locator('.creator-score summary').click();
   assert.match(await maker.locator('.creator-score p').innerText(),/公开作品/);
   await click(maker,'退出登录');
   await maker.waitForURL(app+'#featured');await desktop.reload();
   await desktop.locator('#access-choice[open]').waitFor();
   assert.equal(await desktop.evaluate(()=>entered),false);
   assert.equal(await desktop.locator('.access-guest').count(),0);
   await desktop.fill('#desktop-pass',code);await desktop.click('form button');
   await desktop.waitForFunction(()=>document.querySelector('.access-status').textContent.includes('无效'));
   assert.equal(await desktop.evaluate(()=>athAccess.member),'');
   const context=maker.context(),homePage=last=await context.newPage();
   await homePage.goto(home);
   await homePage.locator('#ath-discover .toolnav').waitFor();
   const card=homePage.locator('#ath-discover [data-post]').first();
   await card.locator('.stats').waitFor();
   assert.deepEqual(await card.locator('.stats span').allTextContents(),['2','1','1']);
   await card.locator('button').first().click();await homePage.locator('.preview-sheet').waitFor();
   assert.deepEqual(await homePage.locator('.preview-sheet .stats span').allTextContents(),['2','1','1']);
   await homePage.keyboard.press('Escape');
   await homePage.goto(app+'#latest');
   const values=homePage.locator('.work-stats').first();
   await values.waitFor();
   assert.deepEqual(await values.locator('.work-score').allTextContents(),['2','1','1']);
   await homePage.goto(home+'#download');
   assert.ok(await homePage.locator('#download [download$=".exe"]').first().isVisible());
   assert.equal(await homePage.locator('#access-choice').count(),0);
   // A stale cookie and a cross-tab message never replace a server session.
   await homePage.evaluate(()=>{
    document.cookie='ath_visit=guest;path=/athumbnail/;Secure';
    sessionStorage.setItem('athumbnail.guest','1');
   });
   await homePage.goto(home+'editor/#F056');
   const gate='#access-choice[open]';
   await homePage.locator(gate).waitFor();
   await homePage.keyboard.press('Escape');
   const withTools=fs.existsSync(path.join(pack,'tools/index.html'));
   const tools=withTools?await context.newPage():null;
   if(tools){
    await tools.goto(home+'tools/#sound-library');
    await tools.locator(gate).waitFor();
    assert.equal(await tools.locator('.fx-group').count(),0);
   }
   await homePage.evaluate(()=>{const ch=new BroadcastChannel('ath-community-access');ch.postMessage('signed-in');ch.close()});
   await homePage.locator(gate+' .access-status').filter({hasText:/还没有/}).waitFor();
   assert.equal(await homePage.evaluate(()=>!!window.CoverStudio?.app?.s),false);
   const [signin]=await Promise.all([context.waitForEvent('page'),homePage.click('.access-primary')]);
   await signin.locator('.signcard').waitFor();
   await context.addCookies([{...cookies[2],domain:'amosgame.com',secure:true,sameSite:'Lax',httpOnly:true,path:'/athumbnail/api/community/'}]);
   await signin.reload();
   await homePage.waitForFunction(()=>athAccess.allowed&&!!CoverStudio.app.s&&document.querySelector('#busy').hidden,null,{timeout:60000});
   if(tools)await tools.locator('.fx-group').first().waitFor();
   assert.equal(await homePage.evaluate(()=>athAccess.member),'TestFan');
   await homePage.evaluate(()=>{window.draft=CoverStudio.app.s;draft.name='QA unsaved'});
   await route(signin,'me','.personal');await click(signin,'退出登录');
   await homePage.locator(gate).waitFor();
   if(tools)await tools.locator(gate).waitFor();
   assert.ok(await homePage.evaluate(()=>!athAccess.allowed&&CoverStudio.app.s===draft&&draft.name==='QA unsaved'));
   assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
   console.log('PASS desktop code and CORS, revocation, public downloads, account-required editor'+(tools?' and toolbox':'')+', cross-tab sign-in and draft retention');
   return;
  }
  if(dashboard){
   const mod=await visit(1,'admin');
   await mod.locator('.dev-chart').first().waitFor();
   assert.equal(await mod.locator('.dev-stat strong').first().innerText(),'28');
   await shot(mod,'dashboard');
   await route(mod,'admin/accounts','.dev-table');
   await shot(mod,'accounts');
   await mod.setViewportSize({width:320,height:700});await shot(mod,'accounts-small');
   await route(mod,'admin/reports','.dev-table');
   assert.match(await mod.locator('.dev-table').innerText(),/测试举报/);
   await route(mod,'admin/posts','.dev-table');
   assert.match(await mod.locator('.dev-table').innerText(),/冬夜/);
   await route(mod,'admin/health','.dev-health');
   await shot(mod,'health-small');
   await route(mod,'admin/reviewers','.dev-grant');
   await mod.fill('.dev-grant input','9021');await click(mod,'添加审核员');
   await click(mod.locator('#ask'),'确认');
   await mod.locator('.dev-table').waitFor();await shot(mod,'reviewer-small');
   const fan=await visit(2,'review');
   assert.equal(await fan.locator('#review-notice a[href="#review"] b').innerText(),'1');
   assert.equal(await fan.locator('a[href="#reports"],a[href="#admin"]').count(),0);
   await fan.locator('article a[href^="#post/"]').first().click();
   await fan.locator('.manage').waitFor();
   assert.deepEqual(await fan.locator('.manage button').allInnerTexts(),['通过','通过并精选','退回作者']);
   await route(fan,'picks','article');
   await fan.locator('article a[href^="#post/"]').first().click();
   await fan.locator('.manage').waitFor();
   assert.deepEqual(await fan.locator('.manage button').allInnerTexts(),['移出精选']);
   assert.equal(await fan.locator('.manage .reports').count(),0);
   await route(fan,'admin','.signcard');
   assert.equal(await fan.locator('.dev-main').count(),0);
   await click(mod,'移除');await click(mod.locator('#ask'),'确认');
   await mod.locator('.dev-empty').waitFor();
   await fan.reload();await fan.locator('.signcard').waitFor();
   assert.equal(await fan.locator('#review-notice').count(),0);
   const maker=await visit(0,'notifications');
   assert.equal(await maker.locator('#inbox-link b').innerText(),'3');
   assert.equal(await maker.locator('.mailbox-item.unread').count(),3);
   await shot(maker,'inbox');
   await maker.setViewportSize({width:320,height:700});await shot(maker,'inbox-small');
   await maker.locator('.mailbox-quote').click();await maker.locator('.inbox-target').waitFor();
   assert.equal(await maker.locator('#inbox-link b').innerText(),'2');
   await maker.click('#inbox-link');await maker.locator('.mailbox-list').waitFor();
   await maker.click('.mailbox-tabs a[href$="likes"]');
   await maker.locator('.mailbox-tabs a[href$="likes"][aria-current]').waitFor();
   assert.equal(await maker.locator('.mailbox-item').count(),1);
   await click(maker,'全部标为已读');await maker.locator('#inbox-link b').waitFor({state:'hidden'});
   await route(maker,'notifications?filter=unread','.mailbox-list .empty');
   for(const filter of ['followers','mentions','projects','system','messages','income']){
    await maker.click('.mailbox-tabs a[href$="'+filter+'"]');
    await maker.locator('.mailbox-tabs a[href$="'+filter+'"][aria-current]').waitFor();
    assert(await maker.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   await route(maker,'me','.profile-id');
   assert.equal(await maker.locator('.profile-id').innerText(),'ID 5012');
   await mod.setViewportSize({width:1440,height:920});await mod.goto(home);
   const front=mod.locator('#ath-discover'),queue=front.locator('.review-queue[href$="#review"]');
   await queue.waitFor();
   assert.equal(await queue.locator('b').innerText(),'1');
   const entry=front.locator('[data-cmd="nav:community"]');
   assert.ok((await entry.boundingBox()).height>=40);
   if(qa)await mod.screenshot({path:path.join(qa,'front.jpg'),quality:90,clip:{x:0,y:0,width:1440,height:210}});
   if(qa)await mod.screenshot({path:path.join(qa,'entry.png')});
   await mod.setViewportSize({width:320,height:700});
   assert.equal(await mod.evaluate(()=>document.body.scrollWidth),320);
   await queue.click();await mod.locator('.queues').waitFor();
   await shot(mod,'review-small');
   assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
   console.log('PASS owner dashboard, reviewer grants and revocation, private notifications, front page and mobile layout');
   return;
  }
  if(email){
   const page=await visit(-1,'submit'),mail='maker.11@163.com';
   const inbox=()=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Local test inbox timed out')),12000);
    pipe.once('line',s=>{clearTimeout(timer);resolve(JSON.parse(s).inbox)});
   });
   assert.deepEqual(writes,[]);
   assert.equal(await page.locator('.mail-card button:has-text("GitHub")').count(),1);
   assert.match(await page.innerText('#mail-availability'),/QQ 邮箱暂不可用/);
   assert.doesNotMatch(await page.getAttribute('input[name=email]','placeholder'),/qq\.com/i);
   await shot(page,'email-signin');
   await page.setViewportSize({width:320,height:790});
   await page.click('#lang');await page.click('.mail-domains summary');
   assert.match(await page.innerText('#mail-availability'),/QQ Mail is temporarily unavailable/);
   assert.doesNotMatch(await page.innerText('.mail-domains'),/qq\.com/i);await shot(page,'email-en-narrow');
   await page.click('#lang');
   await page.fill('input[name=email]','wrong@example.invalid');await click(page,'获取验证码');
   await page.getByRole('alert').filter({hasText:'请使用'}).waitFor();
   await page.fill('input[name=email]',mail);
   const [code]=await Promise.all([inbox(),click(page,'获取验证码')]);
   await page.locator('input[name=code]').waitFor();
   assert(await page.locator('.mail-code button').isDisabled());
   await shot(page,'email-verify-narrow');
   await page.fill('input[name=code]',code==='000000'?'123456':'000000');await click(page.locator('form'),'登录');
   await page.getByRole('alert').filter({hasText:'请核对邮箱'}).waitFor();
   await page.reload();await page.locator('input[name=code]').waitFor();
   await page.fill('input[name=email]',mail);
   await page.fill('input[name=code]',code);await page.press('input[name=code]','Enter');
   await page.locator('.submission').waitFor();
   assert(page.url().endsWith('#submit'));assert.deepEqual(writes,['/email/send','/email/send','/email/verify','/email/verify']);
   assert(!await page.evaluate(mail=>JSON.stringify([localStorage,sessionStorage]).includes(mail),mail));
   await page.reload();await page.locator('.submission').waitFor();
   await route(page,'me','.profile');assert.equal(await page.locator('.profile a[href^="https://github.com/"]').count(),0);
   assert(!((await page.innerText('#screen')).includes(mail)));
   await route(page,'settings','input[name=name]');await page.fill('input[name=name]','小河');await click(page,'保存资料');
   await page.getByRole('heading',{name:'小河'}).waitFor();await click(page,'退出登录');
   await page.waitForURL(app+'#featured');await page.click('#account');
   await page.locator('.mail-form').waitFor();await page.locator('#toast').waitFor({state:'hidden'});
   await shot(page,'email-logged-out');
   await page.setViewportSize({width:1280,height:820});await shot(page,'email-community');
   const noGit=await visit(-1,'featured');
   await noGit.route(home+'api/community/session',r=>r.fulfill({json:{configured:false,user:null,emailDomains:['qq.com']}}));
   await noGit.goto(app+'?email-only#login');await noGit.locator('.mail-form').waitFor();
   assert.equal(await noGit.locator('.mail-domains').count(),0);
   assert(await noGit.locator('#mail-availability').isVisible());
   assert.equal(await noGit.locator('.mail-card button:has-text("GitHub")').count(),0);
   await noGit.route(home+'api/community/session',r=>r.fulfill({json:{configured:true,user:null}}));
   await noGit.goto(app+'?legacy#login');await noGit.locator('.signcard button:has-text("GitHub")').waitFor();
   assert.equal(await noGit.locator('.mail-form').count(),0);
   assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
   console.log('PASS Email code, session, destination, privacy, logout, mobile, English and GitHub fallback');return;
  }
  if(support){
   const user=await visit(0,'settings');
   await user.setViewportSize({width:320,height:780});
   assert.equal(await user.locator('.support-panel a').getAttribute('href'),'https://afdian.com/a/EXAMPLE_ONLY');
   await click(user,'生成绑定码');
   const field=user.locator('input[name="support-code"]'),old=await field.inputValue();
   assert.match(old,/^ATH(-[A-Z2-7]{4}){4}$/);
   await click(user,'更换绑定码');await click(user,'生成新码');
   await user.waitForFunction(x=>document.querySelector('.binding-code input')?.value!==x,old);
   assert.notEqual(await field.inputValue(),old);
   assert.ok(!await user.evaluate(()=>JSON.stringify(localStorage).includes('ATH-')));
   await shot(user,'mock-code');
   const member=await visit(2,'settings');
   assert.equal(await member.locator('.support-panel [download]').getAttribute('href'),'../api/community/support/theme');
   await shot(member,'mock-member');
   await route(member,'submit','.submission');assert.equal(await member.locator('input[name=video]').count(),1);
   const visitor=await visit(-1,'post/1');
   assert.equal(await visitor.locator('.post-info .support-badge').count(),1);
   assert.equal(await visitor.locator('a[href*="bilibili.com/video/"]').first().getAttribute('href'),'https://www.bilibili.com/video/BV17VCSzfEKP/');
   await visitor.setViewportSize({width:360,height:790});
   await visitor.click('#lang');await visitor.locator('.post-info .support-badge').waitFor();
   await shot(visitor,'mock-video');
   assert.equal(await visitor.locator('.support-panel').count(),0);
   assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
   console.log('PASS mock approval, codes, badge, video, theme, languages and narrow layout');return;
  }
  const settings=await visit(0,'settings');
  assert.equal(await settings.locator('.support-panel, a[href*="afdian.com"]').count(),0);
  await settings.context().close();
  // Inspect the actual encoded form without sending QA traffic to GitHub.
  // The web client must work with the first API as well as the fixed API.
  const setup=await visit(-1,'featured'),api=home+'api/community/';
  for(const legacy of [true,false]){
   const hook={active:false,url:api+'webhook'};
   const endpoint='https://github.com/settings/apps/new?state=qa';
   await setup.route(api+'session',r=>r.fulfill({json:{configured:false,user:null}}));
   await setup.route(api+'setup',r=>r.fulfill({json:{url:endpoint,manifest:{
    name:'AThumbNail Creators',url:app,public:true,default_permissions:{},default_events:[],
    redirect_url:api+'registered',callback_urls:[api+'callback'],hook_attributes:legacy?{active:false}:hook
   }}}));
   await setup.route('https://github.com/**',r=>r.fulfill({status:204}));
   await setup.goto(app+'?qa='+(legacy?1:2)+'#setup');
   const [post]=await Promise.all([setup.waitForRequest(endpoint),click(setup,'在 GitHub 上确认')]);
   assert.equal(post.method(),'POST');
   assert.match(post.headers()['content-type'],/^application\/x-www-form-urlencoded/);
   const m=JSON.parse(new URLSearchParams(post.postData()).get('manifest'));
   assert.equal(m.url,app);assert.deepEqual(m.hook_attributes,hook);
   assert.equal(m.redirect_url,api+'registered');assert.deepEqual(m.callback_urls,[api+'callback']);
   assert.deepEqual(m.default_permissions,{});assert.deepEqual(m.default_events,[]);
  }
  await setup.context().close();
  const anonymous=await visit(-1,'featured');
  await anonymous.locator('.empty a[href="#examples"]').waitFor();
  await anonymous.click('#routes a[href="#examples"]');
  await anonymous.locator('.samples').waitFor();
  assert.equal(await anonymous.locator('article').count(),6);await shot(anonymous,'club-examples');
  await anonymous.fill('.search-form [type="search"]','光球');
  await anonymous.click('.small-search');
  await anonymous.waitForFunction(()=>document.querySelectorAll('article').length===1);
  await anonymous.click('a[href="#post/pulse"]');
  await anonymous.locator('.post-info').waitFor();
  await anonymous.locator('main a[href="#examples"]').first().waitFor();
  await route(anonymous,'workshop','.samples');
  assert.equal(await anonymous.locator('article').count(),6);await shot(anonymous,'club-workshop');
  await click(anonymous,'模型');await anonymous.waitForFunction(()=>document.querySelectorAll('article').length===1);
  await anonymous.click('a[href="#post/sample-model"]');
  await anonymous.locator('.viewer img').waitFor();await shot(anonymous,'club-lantern');
  const openAttachment=async page=>{
   const wait=page.context().waitForEvent('page');
   await page.click('.attachments a[target=_blank]');const editor=last=await wait;
   if(page===anonymous&&!(await page.context().cookies(home+'api/community/session')).some(c=>c.name===cookies[2].name)){
    await editor.locator('#access-choice[open]').waitFor();
    await page.context().addCookies([{...cookies[2],domain:'amosgame.com',secure:true,sameSite:'Lax',httpOnly:true,path:'/athumbnail/api/community/'}]);
    await editor.click('.access-retry');
   }
   await editor.locator('#steps button').first().waitFor({timeout:65000});
   await editor.locator('#busy').waitFor({state:'hidden',timeout:65000});
   return editor;
  };
  const sample=await openAttachment(anonymous);
  await sample.locator('#paste-use:enabled').waitFor();
  assert.equal(await sample.locator('#work-raw').inputValue(),fs.readFileSync(path.join(root,'site/projects/sample-model.atw'),'utf8').trim());
  const packData=await sample.evaluate(()=>{
   const C=CoverStudio,W=C.workshop;
   const data=W.create('template','冬天的场景','可编辑的模板',C.template('F001'));
   const v=C.canvas(400,225),g=v.getContext('2d');g.fillStyle='#194055';g.fillRect(0,0,400,225);
   return W.transfer(data,v);
  });
  await sample.close();
  await route(anonymous,'post/solstice','.attachments [download$=".athumb"]');
  const scene=await openAttachment(anonymous);
  const restored=await scene.evaluate(()=>({labels:CoverStudio.app.s.labels.length,title:CoverStudio.app.s.name}));
  assert(restored.labels>0);await scene.close();
  for(const [key,title] of [['snowbound','风雪归途'],['pulse','脉冲之心'],['stormlight','电光破夜']]){
   await route(anonymous,'post/'+key,'.attachments [download$=".athumb"]');
   await anonymous.locator('.attachments [href$="/'+key+'.athumb"]').waitFor();
   const studio=await openAttachment(anonymous);
   const features=await studio.evaluate(()=>{
    const s=CoverStudio.app.s;
    return [s.name,s.weather2D?.preset||'',s.fx.some(f=>f.id==='orb'&&f.bind===s.actors[0].id),!!s.actors[0].relight?.length];
   });
   assert.deepEqual(features,[title,key==='snowbound'?'snow':key==='stormlight'?'thunder':'',key==='pulse',key==='stormlight']);
   await studio.close();
  }
  await route(anonymous,'submit','.signcard');
  assert.equal(await anonymous.locator('form.submission').count(),0);assert.deepEqual(writes,[]);
  await route(anonymous,'creator/studio','.profile');await anonymous.locator('article').first().waitFor();
  assert.equal(await anonymous.locator('article').count(),12);await shot(anonymous,'club-studio');
  const maker=await visit(0,'me');
  await route(maker,'post/pulse','.attachments [download$=".athumb"]');
  const artEditor=await openAttachment(maker),beforeImage=writes.length;
  await artEditor.evaluate(()=>CoverStudio.app.workshopActions['publish-artwork']());
  await artEditor.waitForSelector('#art-post[aria-busy=false] #art-preview img');
  const originalImage=await artEditor.getAttribute('#art-preview img','src');
  const [imagePost]=await Promise.all([maker.context().waitForEvent('page'),artEditor.click('#art-continue')]);
  await imagePost.waitForURL(app+'#submit');await imagePost.waitForSelector('.upload-preview img');
  assert.equal(await imagePost.getAttribute('.upload-preview img','src'),originalImage);
  assert.equal(await imagePost.inputValue('input[name=title]'),'脉冲之心');
  assert.equal(await imagePost.inputValue('textarea[name=code]'),'');
  assert.equal(await imagePost.locator('#package').isVisible(),false);
  assert.equal(await imagePost.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('ath.work.transfer.')).length),0);
  assert.equal(writes.length,beforeImage);
  await shot(imagePost,'club-from-editor');await imagePost.close();
  await artEditor.evaluate(()=>{CoverStudio.app.close();CoverStudio.app.openAppearance()});
  await artEditor.click('[data-theme="ore-plus"]');
  await artEditor.click('[data-palette-pick="christmas"]');
  await artEditor.selectOption('#skin-type','mono');
  const themeLink=await artEditor.getAttribute('#skin-share','href');
  assert(themeLink.startsWith(app+'#submit/ui/ATUI1_ore-plus_christmas_'));
  assert.match(themeLink,/_mono_/);
  assert(!themeLink.includes('pulse'));
  await artEditor.close();
  await route(maker,'settings','input[name=name]');
  await maker.fill('[name=name]','小雪');await maker.fill('[name=bio]','雪季的创作者。');await click(maker,'保存资料');
  await maker.getByRole('heading',{name:'小雪'}).waitFor();
  const handoff=await maker.evaluate(pack=>{
   const key=Date.now()+'-'+crypto.randomUUID();
   localStorage.setItem('ath.work.transfer.'+key,JSON.stringify(pack));
   return 'submit/'+key;
  },packData);
  await maker.evaluate(hash=>{location.hash=hash},handoff);await maker.waitForURL(app+'#submit');
  await maker.locator('form.submission').waitFor();
  assert.equal(await maker.inputValue('[name=title]'),packData.title);
  assert.equal(await maker.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('ath.work.transfer.')).length),0);
  assert.deepEqual(writes,['/profile']);
  await shot(maker,'club-import');
  const check=async p=>{for(const item of await p.locator('label.tick:visible input').all())await item.check()};
  await click(maker,'保存草稿');await maker.locator('form [role=alert]:visible').waitFor();
  assert.deepEqual(writes,['/profile']);await check(maker);await click(maker,'保存草稿');
  await maker.waitForURL(/#post\/\d+$/);await maker.locator('.manage').waitFor();
  const id=maker.url().split('/').pop();
  await route(anonymous,'post/'+id,'.signcard');assert.match(await anonymous.innerText('h1'),/找不到/);
  await maker.click('.manage a[href^="#edit/"]');await maker.fill('[name=tags]','冬天，雪');
  await check(maker);await click(maker,'提交审核');await maker.getByText('审核中',{exact:true}).waitFor();
  const mod=await visit(1,'me');
  await mod.locator('.profile .op-badge').waitFor();
  assert.match(await mod.innerText('.op-badge'),/OP\s*管理员/);
  await shot(mod,'op-profile');
  await mod.click('.personal .moderation');await mod.locator('article').first().waitFor();
  assert.equal(await mod.innerText('.queue-total'),'1');
  await shot(mod,'op-moderation');
  await route(mod,'post/'+id,'.manage');await shot(mod,'club-approval');
  await click(mod,'通过并精选');await click(mod.locator('#ask'),'通过并精选');
  await mod.waitForURL(app+'#review');await mod.locator('.empty').waitFor();
  await mod.click('.queues a[href="#picks"]');await mod.locator('article').first().waitFor();
  assert.equal(await mod.locator('article').count(),1);
  await mod.setViewportSize({width:320,height:760});await shot(mod,'op-picks-mobile');
  assert(await mod.locator('#account .avatar').isVisible());
  await mod.click('.queues a[href="#published"]');await mod.locator('article').first().waitFor();
  assert.equal(await mod.locator('article').count(),1);
  await mod.setViewportSize({width:1440,height:920});
  await anonymous.reload();await anonymous.locator('.viewer').waitFor();await shot(anonymous,'club-post');
  await anonymous.locator('.member-only').waitFor();
  assert.equal(await anonymous.locator('.attachments [download],.attachments [target=_blank]').count(),0);
  const fan=await visit(2,'post/'+id);
  const download=fan.waitForEvent('download');await fan.click('.attachments [download$=".athumb"]');
  const result=JSON.parse(fs.readFileSync(await (await download).path(),'utf8'));
  assert(result.project);
  const fromPost=await openAttachment(fan);await fromPost.locator('#paste-use:enabled').waitFor();
  assert.equal(await fromPost.inputValue('#work-raw'),packData.code);await fromPost.close();
  await route(fan,'me','.personal');
  assert.equal(await fan.locator('.moderation,.op-badge').count(),0);
  for(const key of ['review','reports','picks','published']){
   await route(fan,key,'.signcard');assert.match(await fan.innerText('.signcard'),/没有此权限/);
  }
  await route(fan,'post/'+id,'.viewer');
  await click(fan,'点赞 0');await fan.getByRole('button',{name:'已赞 1'}).waitFor();
  await click(fan,'收藏');await fan.getByRole('button',{name:'已收藏'}).waitFor();
  await route(fan,'saved','.work-grid');assert.equal(await fan.locator('article').count(),1);
  await fan.click('.by-author');await fan.locator('.profile').waitFor();await click(fan,'关注');
  await fan.getByRole('button',{name:'取消关注'}).waitFor();
  await route(fan,'following','.work-grid');assert.equal(await fan.locator('article').count(),1);
  await route(fan,'report/'+id,'[name=reason]');await fan.fill('[name=reason]','测试举报');await click(fan,'提交举报');
  await fan.waitForURL(app+'#post/'+id);
  await route(mod,'reports','article');await route(mod,'post/'+id,'.reports');await mod.click('summary');
  assert.match(await mod.innerText('.reports'),/测试举报/);
  await click(mod,'退回作者');await mod.fill('#ask textarea','请注明出处。');await click(mod.locator('#ask'),'退回作者');
  await mod.waitForURL(app+'#reports');await maker.reload();await maker.locator('.notice').waitFor();
  await anonymous.reload();await anonymous.locator('.signcard').waitFor();
  await route(maker,'submit','#artwork');
  const writesBefore=writes.length;
  assert.equal(await maker.locator('#package').isVisible(),false);
  await shot(maker,'club-compose');
  for(const width of [320,390,768,980,1366]){
   await maker.setViewportSize({width,height:810});
   await shot(maker,'club-compose-'+width);
  }
  await click(maker,'分享素材');
  assert.equal(await maker.locator('#package').isVisible(),true);
  await maker.locator('.code-area summary').click();
  await maker.fill('textarea[name=code]','ATW1:private-should-never-appear-on-a-photo');
  await click(maker,'发作品');
  await maker.evaluate(async()=>{
   const c=document.createElement('canvas');c.width=1920;c.height=1080;
   c.getContext('2d').fillRect(0,0,128,128);
   const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg'));
   const dataTransfer=new DataTransfer();
   dataTransfer.items.add(new File([blob],'群山.jpg'));
   document.body.dispatchEvent(new DragEvent('drop',{dataTransfer,bubbles:true,cancelable:true}));
  });
  await maker.locator('.upload-preview img').waitFor();
  await maker.getByText('1600 × 900',{exact:true}).waitFor();
  assert.equal(await maker.inputValue('input[name=title]'),'群山');
  await maker.fill('input[name=title]','山与月');await maker.press('input[name=title]','Enter');
  await maker.locator('#artwork').setInputFiles({buffer:Buffer.from('<svg/>'),mimeType:'image/png',name:'fake.png'});
  await maker.locator('form [role=alert]:visible').waitFor();
  assert.equal(await maker.locator('.upload-preview img').count(),1);
  await maker.evaluate(async()=>{
   const c=document.createElement('canvas');c.width=240;c.height=360;
   const data=new DataTransfer();data.items.add(new File([await new Promise(ok=>c.toBlob(ok))],'image.png',{type:'image/png'}));
   document.body.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
  });
  await maker.getByText('240 × 360',{exact:true}).waitFor();
  assert.equal(await maker.inputValue('input[name=title]'),'山与月');
  assert.equal(writes.length,writesBefore);
  await maker.locator('#artwork').setInputFiles(path.join(root,'site/art/solstice.webp'));
  await maker.waitForFunction(()=>document.querySelector('.upload-preview img').naturalWidth>240);
  await shot(maker,'club-ready');
  await maker.fill('input[name=title]','单张作品');
  await check(maker);await click(maker,'提交审核');await maker.getByText('审核中',{exact:true}).waitFor();
  assert.equal(await maker.locator('.attachments').count(),0);
  const artworkId=maker.url().split('/').pop();
  await route(mod,'post/'+artworkId,'.manage');await click(mod,'通过');await click(mod.locator('#ask'),'通过');
  await mod.waitForURL(app+'#review');
  await maker.reload();await maker.locator('.review-project summary').click();
  const documentBefore=JSON.parse(fs.readFileSync(path.join(root,'docs/guide/ice-rush.athumb'),'utf8'));
  Object.assign(documentBefore.project.actors[0],{name:'private-test',player:'private-test',skin:'file-privateskin'});
  documentBefore.files['file-privateskin']='private-test';
  const testProject={name:'private-scene.athumb',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(documentBefore))};
  const projectTraffic=writes.length,privatePayload=[];
  maker.on('request',r=>{if(r.method()==='POST'&&/private-test|file-privateskin|file-5h6zra82e|private-scene/.test(r.postData()||''))privatePayload.push(true)});
  await maker.locator('#project-file').setInputFiles(testProject);
  await maker.waitForFunction(()=>!document.querySelector('#project-file').disabled,null,{timeout:67000});
  assert.equal(await maker.locator('.project-proof img').count(),1,await maker.innerText('.review-project'));
  assert.equal(writes.length,projectTraffic);
  await maker.locator('.project-send .tick input').check();
  await shot(maker,'project-attach');
  await click(maker,'提交工程审核');await maker.locator('.review-project strong').waitFor();
  assert.deepEqual(privatePayload,[]);
  await route(anonymous,'post/'+artworkId,'.discussion');
  assert.equal(await anonymous.locator('.comment-form,.review-project,.attachments').count(),0);
  await route(fan,'post/'+artworkId,'.comment-form');
  assert.equal(await fan.locator('.review-project').count(),0);
  await fan.fill('[name=comment]','你这个镜头角度是怎么调的？');
  await click(fan,'发表评论');await fan.locator('.comment-body').waitFor();
  await fan.setViewportSize({width:390,height:822});await shot(fan,'comment-phone');
  await fan.setViewportSize({width:1440,height:920});
  await route(mod,'mine','.personal');await route(mod,'review','.work-grid');
  await mod.getByText('工程待审',{exact:true}).waitFor();
  await route(mod,'post/'+artworkId,'.review-project');
  await click(mod,'核对工程');await mod.locator('.project-proof img').waitFor({timeout:67000});
  await shot(mod,'project-approve');
  await click(mod,'通过工程');await click(mod.locator('#ask'),'通过');await mod.waitForURL(app+'#review');
  await anonymous.reload();await anonymous.locator('.comment-body').waitFor();
  assert.match(await anonymous.innerText('.comment-body'),/镜头角度/);
  await anonymous.locator('.member-only').waitFor();
  await fan.goto(app+'#post/'+artworkId);await fan.reload();await fan.locator('.attachments [download]').waitFor();
  const [shared]=await Promise.all([fan.waitForEvent('download'),fan.click('.attachments [download$=".athumb"]')]);
  const received=JSON.parse(fs.readFileSync(await shared.path(),'utf8'));
  assert.deepEqual(received.files,{});
  assert(['steve','alex'].includes(received.project.actors[0].skin));
  assert(!JSON.stringify(received).includes('private-test'));
  await maker.reload();await maker.locator('.comment-body').waitFor();
  await click(maker,'删除评论');await click(maker.locator('#ask'),'删除评论');await maker.locator('.comment-body').waitFor({state:'detached'});
  await route(fan,'post/pulse','.comment-form');
  await fan.fill('[name=comment]','光球怎么调亮度？');await click(fan,'发表评论');
  await fan.locator('.comment-body').waitFor();await shot(fan,'project-comments');
  await route(maker,'post/pulse','.comment-body');
  await click(maker,'举报评论');await maker.fill('#ask textarea','审核测试');await click(maker.locator('#ask'),'举报评论');
  await maker.getByText('已提交举报',{exact:true}).waitFor();
  await route(mod,'reports','.flagged-comments .comment-entry');await click(mod,'忽略举报');await click(mod.locator('#ask'),'忽略举报');
  await mod.locator('.flagged-comments .comment-entry').waitFor({state:'detached'});
  await route(maker,'submit','.attach-more');await maker.locator('.attach-more summary').click();
  await maker.locator('#cover-project-file').setInputFiles(testProject);
  await maker.locator('.project-proof img').waitFor({timeout:67000});
  await click(maker,'移除附件');assert.equal(await maker.locator('.project-proof').count(),0);
  await maker.close({runBeforeUnload:false});
  // A theme has no user artwork or private workspace capture. It goes through
  // the ordinary consent, moderation and withdrawal flow in this local fixture.
  const beforeTheme=writes.length;
  await fan.evaluate(()=>{
   const proto=CanvasRenderingContext2D.prototype,draw=proto.fillText;
   window.themeLabels=[];
   proto.fillText=function(s,...args){
    if(this.canvas.width===1120&&this.canvas.height===630)window.themeLabels.push(s);
    return draw.call(this,s,...args);
   };
   window.endCapture=()=>{proto.fillText=draw;return window.themeLabels};
  });
  await route(fan,themeLink.slice(app.length+1),'.ui-recipe');
  const labels=await fan.evaluate(()=>window.endCapture());
  assert(labels.some(l=>/14 px\s+\/\s+Mono$/.test(l)));
  assert(labels.every(l=>!/undefined|null/.test(l)));
  assert.match(await fan.innerText('.ui-recipe small'),/Mono · 14 px/);
  await shot(fan,'club-theme-form');
  assert.equal(await fan.locator('.upload-preview img').evaluate(n=>n.naturalWidth),1120);
  assert.equal(await fan.locator('.publish-modes').isVisible(),false);
  assert.equal(await fan.locator('label.tick:visible').count(),2);
  await fan.locator('label.tick input').first().check();await click(fan,'提交审核');
  await fan.locator('form [role=alert]:visible').waitFor();
  assert.equal(writes.length,beforeTheme);
  await check(fan);await click(fan,'保存草稿');await fan.locator('.post-info .ui-code').waitFor();
  const uiId=fan.url().split('/').pop();
  await route(fan,'edit/'+uiId,'form .ui-recipe');
  assert.equal(await fan.inputValue('textarea[name=caption]'),'');
  await check(fan);await click(fan,'提交审核');await fan.getByText('审核中',{exact:true}).waitFor();
  await route(anonymous,'workshop?kind=ui','.ui-samples');
  assert.equal(await anonymous.locator('.ui-try').count(),9);
  assert.equal(await anonymous.locator('article').count(),0);
  await route(mod,'post/'+uiId,'.manage');await click(mod,'通过');await click(mod.locator('#ask'),'通过');
  await mod.waitForURL(app+'#review');await anonymous.reload();await anonymous.locator('.ui-samples').waitFor();
  await shot(anonymous,'club-ui');
  await anonymous.click('a[href="#post/'+uiId+'"]');await anonymous.locator('.post-info .member-only').waitFor();
  assert.equal(await anonymous.locator('.ui-code,.ui-recipe [download]').count(),0);
  await route(fan,'post/'+uiId,'.post-info .ui-code');
  assert.equal(await fan.textContent('.ui-code code'),themeLink.split('/').pop());
  await shot(anonymous,'club-theme-view');
  const [file]=await Promise.all([fan.waitForEvent('download'),fan.click('.ui-recipe [download]')]);
  const json=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
  assert.equal(json.font,'mono');assert.equal(json.appearance.palette,'christmas');
  const [trial]=await Promise.all([fan.context().waitForEvent('page'),fan.click('.ui-recipe a[target=_blank]')]);
  last=trial;await trial.locator('#skin-apply').waitFor({timeout:65000});
  assert.equal(await trial.getAttribute('html','data-ui'),'ore-plus');
  assert.equal(await trial.getAttribute('html','data-palette'),'christmas');
  assert.equal(await trial.evaluate(()=>localStorage.getItem('athumbnail.appearance.v2')),null);
  await trial.keyboard.press('Escape');
  await trial.waitForSelector('html[data-ui=studio]');
  await trial.close();
  await anonymous.setViewportSize({width:320,height:700});
  await route(anonymous,'workshop?kind=ui','.ui-samples');
  await shot(anonymous,'club-themes-phone');
  await anonymous.fill('input[name=q]','圣诞');
  await anonymous.locator('.small-search').click();
  await anonymous.waitForFunction(()=>document.querySelectorAll('.ui-try').length===1);
  assert.equal(await anonymous.getAttribute('.ui-try','href'),'../editor/#look-christmas');
  assert.equal(await anonymous.evaluate(()=>athUiPost.matches('ore+ 翡翠').join(',')),'ore-plus');
  assert.deepEqual(await anonymous.evaluate(()=>athUiPost.matches('Ore+ basalt')),['ore-plus']);
  assert.deepEqual(await anonymous.evaluate(()=>athUiPost.matches('原版 mint')),['ore']);
  for(const width of [390,320,768,1120]){
   await anonymous.setViewportSize({width,height:800});
   await route(anonymous,'workshop','.samples');
   await shot(anonymous,'club-'+width);
   await route(anonymous,'post/sample-pose','.post-info');
   await shot(anonymous,'club-detail-'+width);
   await anonymous.click('#lang');
   await route(anonymous,'examples','.samples');
   await shot(anonymous,'club-gallery-'+width);
  }
  assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
  console.log('PASS Community gallery, private transfer, creator, attachment, project download, editor import, review, likes, saves, follows, report, recall and responsive navigation');
 }catch(e){
  if(last&&!last.isClosed()){
   console.error('Route',new URL(last.url()).pathname,await last.evaluate(()=>document.body.innerText.slice(-330)).catch(()=>null));
   if(qa&&!process.argv.includes('--access'))await last.screenshot({path:path.join(qa,'club-error.png')}).catch(()=>{});
  }
  console.error(errors.slice(0,3),missing.slice(0,3));throw e;
 }finally{server.stdin.end('\n');await browser?.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
