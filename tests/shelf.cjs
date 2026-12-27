'use strict';
const path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const site=path.resolve(__dirname,'../site');
const controls=require('node:fs').readFileSync(path.join(site,'index.html'),'utf8').match(/<div id="shelf-controls"[\s\S]+?<\/div>/)[0];

(async()=>{
 const browser=await chromium.launch({headless:true,channel:process.env.CHROME_CHANNEL||'chrome'});
 try{
  const page=await browser.newPage(),errors=[],sizes=[];
  page.on('pageerror',e=>errors.push(e.message));
  const sample=Array.from({length:10},(_,i)=>({
   id:'test'+i,title:'测试作品 '+i+' · 这是很长的标题用来检查不同时候的换行',state:'published',featured:true,project:i%2===0,
   kind:'cover',author:{id:'author'+i,name:'作者'+i,login:'test'},version:'a',likes:i
  }));
  let size=10;
  await page.route('**/*',route=>{
   const {pathname,searchParams}=new URL(route.request().url());
   if(pathname==='/')return route.fulfill({contentType:'text/html',body:`<!doctype html><html lang="zh-CN">
    <link rel="stylesheet" href="system.css"><link rel="stylesheet" href="winter.css">
    <div class="wrap"><a id="community-account"><span></span></a>
     <section id="featured"><div id="front-picks" class="work-grid"></div>${controls}</section>
     <div id="front-examples" class="work-grid"></div></div>
    <script src="community/shelf.js"></script>`});
   if(pathname==='/api/community/posts'){
    sizes.push([searchParams.get('feed'),searchParams.get('size')]);
    return route.fulfill({json:{items:sample.slice(0,size)}});
   }
   if(pathname==='/api/community/session')return route.fulfill({json:{user:null}});
   if(pathname==='/icon.svg')return route.fulfill({path:path.join(site,'../editor/icon.svg')});
   if(pathname.endsWith('/image'))return route.fulfill({path:path.join(site,'art','snowbound.webp')});
   if(/^\/(system\.css|winter\.css|community\/shelf\.js|icon\.svg|art\/[\w-]+\.webp)$/.test(pathname))
    return route.fulfill({path:path.join(site,pathname)});
   return route.abort();
  });
  await page.goto('https://shelf.test/');
  const grid=page.locator('#front-picks'),cards=grid.locator('article');
  await page.waitForFunction(()=>document.querySelectorAll('#front-picks article').length===9);
  assert.deepEqual(sizes,[['featured','9']]);
  assert.equal(await cards.last().locator('.work-image').getAttribute('href'),'community/#post/test8');
  assert.equal(await cards.last().locator('.by-author').getAttribute('href'),'community/#creator/author8');
  const projects=page.locator('#front-examples article');
  assert.equal(await projects.count(),6);
  assert.equal(await projects.first().locator('.work-image').getAttribute('href'),'community/#post/ice-rush');
  assert.equal(await projects.last().locator('.work-image').getAttribute('href'),'community/#post/stormlight');
  for(const [width,cols] of [[1440,3],[992,3],[820,2],[668,2],[390,1],[320,1]]){
   await page.setViewportSize({width,height:900});
   assert.deepEqual(await grid.evaluate(g=>[Array.from(g.children,r=>[r.childElementCount,
    Math.floor((r.clientWidth+2)/r.children[0].getBoundingClientRect().width),r.scrollWidth>r.clientWidth]),
    g.children[0].getBoundingClientRect().bottom<=g.children[1].getBoundingClientRect().top,
    document.documentElement.scrollWidth<=innerWidth]),[[[5,cols,true],[4,cols,true]],true,true]);
  }
  await page.setViewportSize({width:1200,height:900});
  const play=page.locator('#shelf-play'),lane=grid.locator('.work-lane').first();
  // Each post keeps one focusable card across the seam. Hover only holds
  // the row being read, and both rows resume from their current positions.
  const positions=()=>grid.evaluate(g=>Array.from(g.children,r=>r.firstElementChild.getBoundingClientRect().left));
  const moving=()=>page.waitForFunction(()=>Array.from(document.querySelectorAll('.work-lane')).every(
   row=>row.firstElementChild.getAnimations().some(a=>a.id==='ath-shelf'&&a.playState==='running'&&!a.pending)));
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.mouse.move(1,1);await moving();
  const start=await positions();await page.waitForTimeout(240);
  const rolled=await positions();
  assert.ok(start[0]>rolled[0]+2&&start[1]<rolled[1]-2);
  await lane.hover();
  await page.waitForFunction(()=>document.querySelector('.work-lane article').getAnimations().some(
   a=>a.id==='ath-shelf'&&a.playState==='paused'&&!a.pending));
  const held=await positions();await page.waitForTimeout(240);
  const after=await positions();
  assert.ok(Math.abs(after[0]-held[0])<.5&&after[1]>held[1]+2);
  await page.mouse.move(1,1);await moving();
  assert.equal(await cards.count(),9);
  // A completed touch after dragging can arrive without a synthesized click.
  // A finger that slides off the control must not change playback.
  const touchControl=dx=>play.evaluate((btn,dx)=>{
   const box=btn.getBoundingClientRect(),x=box.left+box.width/2,y=box.top+box.height/2;
   const touch=shift=>new Touch({identifier:41,target:btn,clientX:x+shift,clientY:y});
   const send=(name,point)=>btn.dispatchEvent(new TouchEvent(name,{
    bubbles:true,cancelable:true,touches:name==='touchend'?[]:[point],changedTouches:[point]
   }));
   send('touchstart',touch(0));
   if(dx)send('touchmove',touch(dx));
   send('touchend',touch(0));
   return btn.dataset.paused;
  },dx);
  assert.equal(await touchControl(22),'false');
  assert.equal(await touchControl(0),'true');
  assert.equal(await touchControl(0),'false');
  await moving();
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>document.querySelector('#shelf-play').dataset.paused==='true');
  await play.click();assert.equal(await play.getAttribute('data-paused'),'false');
  await play.click();assert.equal(await play.getAttribute('data-paused'),'true');
  await page.locator('[data-scroll="1"]').click();
  assert.ok(await grid.evaluate(g=>[...g.children].every(r=>r.scrollLeft>5)));
  await page.locator('[data-scroll="-1"]').click();
  assert.ok(await grid.evaluate(g=>[...g.children].every(r=>r.scrollLeft<2)));
  const {x,y,width}=await lane.boundingBox();
  await page.mouse.move(x+width*.55,y+58);await page.mouse.down();
  await page.mouse.move(x+width*.24,y+58,{steps:10});await page.mouse.up();
  assert.ok(await lane.evaluate(r=>r.scrollLeft>5));
  assert.equal(page.url(),'https://shelf.test/');
  await cards.nth(1).locator('.work-image').focus();await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator(':focus').getAttribute('href'),'community/#post/test2');
  const sync=()=>page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
  await cards.nth(2).locator('.work-image').focus();
  await Promise.all([page.waitForResponse(/posts\?/),sync()]);
  await page.waitForLoadState('networkidle');
  assert.equal(await page.locator(':focus').getAttribute('href'),'community/#post/test2');
  size=4;
  await sync();
  await page.waitForFunction(()=>document.querySelectorAll('#front-picks article').length===4);
  assert.equal(await projects.count(),6);
  assert.equal(await grid.locator('a[href$="post/pulse"]').count(),0);
  await page.evaluate(()=>{document.documentElement.lang='en';document.dispatchEvent(new Event('ath-language'))});
  assert.equal(await projects.nth(4).locator('.work-title a').innerText(),'Pulse');
  assert.equal(await projects.last().locator('small').first().innerText(),'Project included');
  size=0;
  await sync();
  await page.waitForFunction(()=>document.querySelector('#featured').hidden);
  assert.equal(await cards.count(),0);
  assert.equal(await projects.count(),6);
  assert.ok(await projects.last().isVisible());
  assert.deepEqual(errors,[]);
  console.log('Two featured rows, nine cards, mouse drag, playback, keyboard, preserved focus and sample labels in both languages at six widths');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
