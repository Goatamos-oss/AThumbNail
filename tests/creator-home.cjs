'use strict';
// Isolated desktop-sized web view. No accounts, analytics or system clipboard.
const {chromium}=require('playwright-core');
const path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(__dirname,'..'),base='https://amosgame.com/athumbnail/';
const late=(ms)=>new Promise(done=>setTimeout(done,ms));
const rows=Array.from({length:77},(_,i)=>({
 id:100+i,title:'公开作品 '+i,version:1,kind:'cover',state:'published',
 published:Math.floor(Date.now()/1000)-i*3600,featured:i%4===0,project:i%7===0,
 comments:2,saves:3,likes:4,author:{id:i%10+1,name:'画师 '+i%10,color:'mint'}
}));
async function check(){
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
 try{
  const p=await browser.newPage({viewport:{width:1366,height:768},locale:'zh-CN'});
  const errors=[],calls=[];
  let failOnce=true;
  p.on('pageerror',err=>errors.push(err.message));p.setDefaultTimeout(8500);
  await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{window.testClip=s}}}));
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(!u.href.startsWith(base))return r.abort();
   const name=u.pathname.slice('/athumbnail/'.length);
   if(!name)return r.fulfill({contentType:'text/html; charset=utf-8',body:
    '<!doctype html><html lang="zh-CN"><body style="margin:0"><main id="ath-discover"></main>'+
    '<div id="user-count"><strong id="user-total">7,234</strong><span id="active-meter"><b id="user-active">0</b></span></div>'+
    '<script src="editor/theme-spec.js"></script><script src="editor/interface.js"></script><script src="editor/ui-type.js"></script><script src="editor/post-details.js"></script><script src="editor/creator-home.js"></script></body></html>'});
   if(['editor/theme-spec.js','editor/interface.js','editor/ui-type.js'].includes(name)||name==='editor/creator-home.js'||name==='editor/post-details.js')return r.fulfill({path:path.join(dir,name)});
   if(/^art\/(highlights\.json|(?:stormlight|video-intro|video-winter)\.webp)$/.test(name))return r.fulfill({path:path.join(dir,'site',name)});
   if(name==='api/community/session'){
    await late(200);return r.fulfill({json:{user:{name:'TestMaker',id:1}}});
   }
   if(name.endsWith('/image')||name.endsWith('.svg'))return r.fulfill({path:path.join(dir,'editor/icon.svg')});
   if(name!=='api/community/posts')return r.abort();
   const get=k=>u.searchParams.get(k),feed=get('feed'),page=+get('page'),size=+get('size');
   calls.push([feed,page]);
   if(failOnce&&feed==='latest'&&page===3){failOnce=false;return r.fulfill({status:503})}
   if(feed==='popular')await late(90);
   const data=get('q')?rows.filter(p=>p.title===get('q')):feed==='featured'?rows.filter(p=>p.featured):feed==='popular'?[...rows].reverse():rows;
   const items=data.slice((page-1)*size,page*size);
   return r.fulfill({json:{total:data.length,page,items,next:data.length>page*size}});
  });
  await p.goto(base);
  const root=p.locator('#ath-discover'),s=key=>root.locator(key).first(),cmd=key=>s('[data-cmd="'+key+'"]').click();
  await s('article').waitFor();
  assert.equal(await s('.figures').count(),0);
  for(const selector of ['.story h2','.issue','.scene-art','article']){
   assert.equal(await s(selector).evaluate(el=>getComputedStyle(el).userSelect),'none',selector);
  }
  const heading=await s('.story h2').boundingBox();
  await p.mouse.move(heading.x+3,heading.y+heading.height/2);await p.mouse.down();
  await p.mouse.move(heading.x+heading.width,heading.y-40,{steps:8});await p.mouse.up();
  assert.equal(await p.evaluate(()=>getSelection().toString()),'');
  const searchBox=s('#search');
  await searchBox.fill('查询');await searchBox.press('Control+a');
  assert.deepEqual(await searchBox.evaluate(el=>[el.selectionStart,el.selectionEnd]),[0,2]);
  await searchBox.fill('');
  assert.equal(await s('.quick.templates').count(),0);
  await cmd('spot:read');await s('.news-note').waitFor();await p.keyboard.press('Escape');
  await cmd('spot:video');assert.equal(await s('.watch').getAttribute('href'),'https://www.bilibili.com/video/BV17VCSzfEKP/');
  await cmd('spot:next');assert.equal(await s('.watch').getAttribute('href'),'https://www.bilibili.com/video/BV1CPUjzsEVe/');
  await cmd('spot:prev');await cmd('spot:news');await cmd('info');
  assert.equal(await s('#readers').textContent(),'7,234');assert.equal(await s('#active').textContent(),'0');
  await p.evaluate(()=>document.getElementById('user-active').textContent='18');
  assert.equal(await s('#active').textContent(),'18');
  assert.equal(await s('.qq .number').evaluate(el=>getComputedStyle(el).userSelect),'text');
  await cmd('qq');assert.equal(await p.evaluate(()=>testClip),'1140346869');
  await p.keyboard.press('Escape');
  for(const width of [1920,1536,1440,1366,1280,1170,1024,932,820,768,430,390,320]){
   await p.setViewportSize({width,height:768});
   const bounds=await s('#spot').evaluate(el=>{
    const rect=e=>e.getBoundingClientRect(),outer=rect(el),items=['.news-tabs','.story','.news-action'].map(sel=>rect(el.querySelector(sel)));
    return {
     clipped:items.some(c=>c.left<outer.left-1||c.right>outer.right+1||c.bottom>outer.bottom+1),
     overlap:items.some((c,i)=>i>0&&c.top<items[i-1].bottom-1),
     width:el.getRootNode().querySelector('#scroll').scrollWidth-el.getRootNode().querySelector('#scroll').clientWidth
    };
   });
   assert.ok(!bounds.clipped&&!bounds.overlap&&bounds.width<2,'overflow at '+width+' '+JSON.stringify(bounds));
  }
  await p.setViewportSize({width:1366,height:768});
  await cmd('messages');await s('.message-links').waitFor();
  assert.equal(await root.locator('.message-links a').count(),10);
  assert.ok((await s('.message-links a[href$="filter=mentions"]').getAttribute('href')).includes('community/#notifications'));
  await p.keyboard.press('Escape');
  await s('.work').click();await s('.preview-sheet').waitFor();
  assert.deepEqual(await root.locator('.preview-sheet .stats span').allTextContents(),['2','3','4']);
  await p.keyboard.press('Escape');
  const results=()=>root.locator('article').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.post)));
  assert.equal((await results()).length,16);
  for(let i=0;i<18&&!await s('[data-cmd=top]').isVisible();i++){
   await s('#scroll').evaluate(el=>el.scrollTop=el.scrollHeight);
   await late(180);
   if(await s('.end').getByText('重试').isVisible())await cmd('load');
  }
  const ids=await results();
  assert.equal(failOnce,false);
  assert.equal(ids.length,rows.length);assert.equal(new Set(ids).size,ids.length);
  assert.deepEqual(calls.filter(([key])=>key==='latest').map(row=>row[1]),[1,2,3,3,4,5]);
  await cmd('top');await cmd('tab:featured');await s('.work').waitFor();
  assert((await results()).every(id=>rows[id-100].featured));
  await cmd('tab:popular');await cmd('tab:latest');await s('.work').waitFor();
  assert.equal((await results())[0],100);
  await p.keyboard.press('Control+k');await p.keyboard.insertText('公开作品 63');await p.keyboard.press('Enter');
  await s('article[data-post="163"]').waitFor();assert.deepEqual(await results(),[163]);
  await cmd('clear');await s('#spot').waitFor();await cmd('create');
  assert.equal(await root.locator('.choices .choice').count(),6);
  await p.keyboard.press('Escape');assert.deepEqual(errors,[]);
  console.log('PASS release news, two promo videos, 13 widths, live totals, QQ copy, 77 unique posts, retry, filters, search and preview');
 }finally{await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
