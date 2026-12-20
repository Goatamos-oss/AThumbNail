'use strict';
const path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const site=path.resolve(__dirname,'../site');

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
     <div id="front-picks" class="work-grid"></div></div>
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
  for(const [width,cols] of [[1440,3],[992,3],[820,2],[668,2],[390,1],[320,1]]){
   await page.setViewportSize({width,height:900});
   assert.deepEqual(await grid.evaluate(g=>[getComputedStyle(g).gridTemplateColumns.split(' ').length,
    document.documentElement.scrollWidth<=innerWidth]),[cols,true]);
  }
  const sync=()=>page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
  await cards.nth(2).locator('.work-image').focus();
  await Promise.all([page.waitForResponse(/posts\?/),sync()]);
  await page.waitForLoadState('networkidle');
  assert.equal(await page.locator(':focus').getAttribute('href'),'community/#post/test2');
  size=4;
  await sync();
  await grid.locator('a[href$="post/pulse"]').first().waitFor();
  assert.equal(await cards.count(),9);
  await page.evaluate(()=>{document.documentElement.lang='en';document.dispatchEvent(new Event('ath-language'))});
  assert.equal(await cards.last().locator('.work-title a').innerText(),'Pulse');
  assert.equal(await cards.last().locator('small').first().innerText(),'Project included');
  size=0;
  await sync();
  await page.waitForFunction(()=>document.querySelectorAll('#front-picks article').length===6);
  assert.equal(await cards.locator('.feature-tag').first().innerText(),'Sample project');
  assert.deepEqual(errors,[]);
  console.log('Featured gallery shows nine cards, preserves focus, separates real works and examples in both languages across six widths');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
