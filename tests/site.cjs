'use strict';
// Verify a built release over HTTP. Set ATHUMBNAIL_SITE to check the live
// deployment with the same manifest and EXE without changing the deployment.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {createHash}=require('node:crypto');
const {chromium}=require('playwright-core');
const dir=path.resolve(__dirname,'..');
const {version}=require('../package.json');
const meta=require('../dist/release.json');
const sha=b=>createHash('sha256').update(b).digest('hex');
const errors=[];
let server;
function start(){
 if(process.env.ATHUMBNAIL_SITE)return new URL(process.env.ATHUMBNAIL_SITE);
 return new Promise((resolve,reject)=>{
  server=spawn(process.execPath,['tools/preview.cjs','--site'],{cwd:dir,env:{...process.env,PORT:'0'},windowsHide:true});
  server.on('error',reject);server.on('exit',code=>reject(Error('HTTP server exited '+code)));
  server.stderr.on('data',data=>process.stderr.write(data));
  server.stdout.once('data',data=>resolve(new URL(data.toString().trim())));
 });
}
async function verifyDownloads(page,url){
 const live=!!process.env.ATHUMBNAIL_SITE;
 const request=async file=>{
  const resp=await page.request.get(new URL(file,url).href,{timeout:90000,headers:live?{'X-AThumbNail-Probe':'1'}:{}});
  assert.equal(resp.status(),200,file);
  return resp;
 };
 assert.equal(meta.version,version);
 assert.deepEqual(await (await request('release.json')).json(),meta);
 const {file,bytes,sha256}=meta.windows;
 assert.equal((await (await request('downloads/'+file+'.sha256')).text()).trim(),sha256+'  '+file);
 const target='downloads/'+file+'?v='+sha256;
 const res=await request(target);
 const blob=await res.body();
 assert.equal(blob.length,bytes);
 assert.equal(sha(blob),sha256);
 assert.equal(blob.toString('ascii',0,2),'MZ');
 assert.equal(page.url(),url.href);
 // The cache key on the URL must not change Chrome's filename to .txt.
 const installers=page.locator('a[download][href*=".exe?"]');
 assert.deepEqual(await installers.evaluateAll(list=>list.map(a=>[a.getAttribute('href'),a.download])),[[target,file],[target,file]]);
 assert.equal(await page.locator('a[download][href*=".sha256?"]').getAttribute('download'),file+'.sha256');
 assert.equal(await page.locator('a[download][href*=".sha256?"]').getAttribute('href'),'downloads/'+file+'.sha256?v='+sha256);
 assert.equal(await page.locator('#digest').textContent(),sha256);
 assert.equal(await page.locator('[href*="{{"]').count(),0);
 // Chromium sends <a download> outside Playwright route interception.
 // A real click in production would create a new counter entry on every run.
 // Check the exact link and HTTP response above. Test the click on loopback.
 if(live){
  assert.match(res.headers()['content-disposition']||'',/^attachment(?:;|$)/i);
  console.log('Published EXE, both links, disposition and SHA-256 verified without a visitor',version,bytes);
  return;
 }
 const download=page.waitForEvent('download');
 await page.locator('.hero-actions [download]').click();
 assert.equal(await page.locator('#access-choice').count(),0);
 const saved=await download;
 assert.equal(saved.suggestedFilename(),file);
 assert.equal(saved.url(),new URL(target,url).href);
 const stopped=await saved.failure();
 if(stopped){
  // Some browser policies decline an unsigned executable. Leave browser
  // protection active. We verified every HTTP byte separately above.
  if(stopped!=='canceled')throw Error('Browser download failed '+stopped);
  console.warn('Browser canceled the executable download after dispatch. HTTP hash verified.');
 }else{
  assert.equal(sha(fs.readFileSync(await saved.path())),sha256);
  await saved.delete();
 }
 console.log('Release, download buttons and SHA-256 checked',version,bytes);
}
async function latestOnly(page){
 const body=page.locator('body');
 assert.equal(await body.locator('#history,.news-archive,.release-index,[href="#history"],[href^="#release-"],[id^="release-0-"]').count(),0);
 assert.doesNotMatch(await body.textContent(),/历史版本|版本历史|Version history|All public releases/i);
 const links=await body.locator('a[href*="/AThumbNail/releases"]').evaluateAll(nodes=>nodes.map(a=>a.href));
 assert.ok(links.includes('https://github.com/Goatamos-oss/AThumbNail/releases/tag/v'+version));
 for(const link of links)assert.ok(link.endsWith('/latest')||link.endsWith('/tag/v'+version)||link.includes('/download/v'+version+'/'),link);
 // The changelog also names supported game versions. Check the product's
 // version badges and Release links, rather than game versions in its prose.
 assert.equal(await body.locator('#updates article').count(),1);
 assert.deepEqual(await body.locator('#updates .news-meta>span').allTextContents(),['v'+version]);
 assert.equal(await body.getAttribute('data-release'),version);
 const notes=await body.locator('#updates .news-meta,#updates .news-foot,.release,.download-row .meta').allTextContents();
 assert.deepEqual([...new Set(notes.join(' ').match(/\d+\.\d+\.\d+/g))],[version]);
 assert.doesNotMatch((await body.locator('.download-row .meta').first().textContent()).trim(),/·$/);
}
async function preview(page){
 const click=selector=>page.locator(selector).first().click();
 const locale=()=>page.locator('html').getAttribute('lang');
 const count=()=>page.locator('.tile').count();
 assert.equal(await locale(),'zh-CN');
 await latestOnly(page);
 assert.equal(await count(),8);
 const announce=page.locator('#updates .current-release');
 assert.ok(await page.locator('nav a[href="#updates"]').count());
 assert.match(await announce.innerText(),/更新公告/);
 assert.equal(await page.locator('.hero-actions .secondary').getAttribute('href'),'editor/');
 const star=page.locator('.hero-actions .source-star');
 assert.equal(await star.getAttribute('href'),'https://github.com/Goatamos-oss/AThumbNail');
 assert.match(await star.innerText(),/Star/i);
 assert.equal(await star.getAttribute('target'),'_blank');
 assert.equal(await page.locator('nav a[href="editor/"]').count(),1);
 {
  const current=require('../site/releases.cjs')[version];
  const hidden=current.details[0][0];
  const content=await announce.innerText();
  for(const [summary,,,title] of current.items){
   assert.ok(content.includes(summary)&&content.includes(title));
  }
  const fine=announce.locator('#update-details');
  assert.equal(await announce.locator('.news-items li').count(),current.items.length);
  assert.ok(!content.includes(hidden));
  await fine.locator('summary').click();
  assert.ok((await fine.innerText()).includes(hidden));
  await page.locator('#lang').click();assert.ok((await fine.innerText()).includes(current.details[0][1]));
  await page.locator('#lang').click();
  await fine.locator('summary').focus();await page.keyboard.press('Enter');
  assert.equal(await fine.locator('ul').isVisible(),false);
 }
 assert.ok((await page.locator('.lead').innerText()).length<35);
 assert.equal(await page.locator('.walkthrough li').count(),3);
 assert.doesNotMatch(await page.locator('body').textContent(),/画好队伍|九图看更新|交互草图/);
 assert.equal(await announce.locator('.news-meta span').textContent(),'v'+version);
 assert.match(await announce.locator('time').getAttribute('datetime'),/^\d{4}-\d{2}-\d{2}$/);
 assert.ok((await announce.locator('.news-link').getAttribute('href')).endsWith('/releases/tag/v'+version));
 assert.equal(await announce.locator('.btn').getAttribute('href'),'#download');
 assert.equal(await page.locator('.release').getAttribute('href'),'#updates');
 assert.equal(await page.locator('a[href="https://space.bilibili.com/495398077"]').count(),2);
 for(const [video,duration] of [['BV17VCSzfEKP','01:05'],['BV1CPUjzsEVe','02:09']]){
  const film=page.locator(`.winter-films a[href="https://www.bilibili.com/video/${video}/"]`);
  assert.equal(await film.getAttribute('target'),'_blank');
  assert.equal(await film.locator('time').textContent(),duration);
  await film.scrollIntoViewIfNeeded();
  assert.ok(await film.locator('img').evaluate(async img=>{await img.decode();return img.naturalWidth>200}));
 }
 assert.equal(await page.locator('#preview-news,#bend,#recap,.recap-strip,a[href="#recap"],#reader').count(),0);
 assert.equal(await page.locator('[data-proof]').count(),3);
 assert.ok(await page.locator('#treeLine').evaluate(c=>c.width>300));
 console.log('Announcements, release targets and live render choices passed');
 const images=new Set();
 for(const bit of [1,2,1,4,1,2,1,4]){
  const before=Number(await page.locator('#scene').getAttribute('data-mask')??7);
  await click('button[data-mask="'+bit+'"]');
  const next=before^bit;
  await page.waitForFunction(next=>document.querySelector('#scene').dataset.mask===String(next),next);
  const {on,src}=await page.evaluate(async()=>{
   const img=document.getElementById('scene');await img.decode();
   return {on:[...document.querySelectorAll('[data-mask][aria-pressed="true"]')].reduce((v,a)=>v|Number(a.dataset.mask),0),src:img.src};
  });
  assert.equal(on,next);
  assert.ok(src.endsWith('/layers/'+next+'.webp'));
  images.add(src);
 }
 assert.equal(images.size,8);
 // Coalesce fast changes without allowing a slow image to replace the latest one.
 await page.evaluate(()=>{for(const key of [1,2,4])document.querySelector('button[data-mask="'+key+'"]').click()});
 await page.waitForFunction(()=>document.getElementById('scene').dataset.mask==='0');
 await click('#more');assert.equal(await count(),100);
 const ids=await page.locator('.tile').evaluateAll(l=>l.map(el=>el.dataset.id));
 assert.equal(new Set(ids).size,100);
 assert.equal(ids[1],'CS001');
 const loaded=await page.evaluate(async()=>Promise.all([...document.querySelectorAll('.thumb img')].map(async img=>{
  img.loading='eager';await img.decode();return img.naturalWidth>320&&img.naturalWidth*9===img.naturalHeight*16;
 })));
 assert.ok(loaded.every(Boolean));
 await click('.tile');await page.locator('#preview[open]').waitFor();
 for(const i of [0,ids.length-1,0,1]){
  if(i===ids.length-1)await page.keyboard.press('ArrowLeft');
  else if(i>0||await page.locator('#source').textContent().then(t=>t.includes(ids.at(-1))))await page.keyboard.press('ArrowRight');
  assert.ok((await page.locator('#source').textContent()).includes(ids[i]));
  assert.match(await page.locator('#video').getAttribute('href'),/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/);
  assert.ok((await page.locator('#detail').textContent()).length>5);
 }
 await page.keyboard.press('Escape');
 for(let i=0;i<5;i++){
  await click('[data-filter="'+i+'"]');
  assert.equal(await count(),[24,10,16,23,27][i]);
  assert.ok(await page.locator('#more').isHidden());
 }
 assert.equal(await page.locator('[data-look]').count(),9);
 for(const key of ['ore-plus','paper','pop','end','frost','ore','classic','christmas']){
  await click('[data-look="'+key+'"]');
  const frame=page.locator('#zoom img');
  assert.equal(await frame.getAttribute('src'),'art/ui-'+key+'.webp');
  await frame.evaluate(img=>img.decode());
  assert(await frame.evaluate(img=>img.naturalWidth===1512&&img.naturalHeight===932));
  assert.equal(await page.getAttribute('#tryLook','href'),'editor/#look-'+key);
 }
 await click('#zoom');await page.locator('#full[open] #looks').waitFor();
 await page.keyboard.press('ArrowRight');
 assert.equal(await page.locator('#full #lookName').innerText(),'Ore');
 assert.match(await page.locator('#full img').getAttribute('src'),/ui-ore\.webp$/);
 await page.keyboard.press('Escape');
 await page.locator('.screens #looks').waitFor();await click('[data-look=studio]');
 for(const key of ['scene','crowd','pose','mob','vault','editor']){
  await click('[data-shot="'+key+'"]');
  assert.equal(await page.locator('.shot-tabs [aria-pressed=true]').getAttribute('data-shot'),key);
  assert.equal(await page.locator('#looks').isVisible(),key==='editor');
  const shot=page.locator('#zoom img');
  assert.equal(await shot.getAttribute('src'),key==='editor'?'editor.png':'guide/'+key+'.png');
  await shot.evaluate(async img=>{await img.decode()});
  assert.ok(await shot.evaluate(img=>img.naturalWidth===1512&&img.naturalHeight===932));
 }
 await page.keyboard.press('ArrowRight');
 assert.equal(await page.locator('.shot-tabs [aria-pressed=true]').getAttribute('data-shot'),'scene');
 await click('#zoom');await page.locator('#full[open]').waitFor();
 assert.ok((await page.locator('#full img').getAttribute('src')).endsWith('/guide/scene.png'));
 assert.ok(await page.locator('#full img').evaluate(async img=>{await img.decode();return img.naturalWidth===1512&&img.naturalHeight===932}));
 await click('#full .close');
 await click('#lang');assert.equal(await locale(),'en');assert.equal(await count(),27);
 assert.match(await page.locator('#guideHint').innerText(),/camera/);
 assert.equal(await page.locator('.winter-films').getAttribute('aria-label'),'Videos by Amows on Bilibili');
 assert.equal(await page.locator('.film strong').first().innerText(),'Meet AThumbNail');
 assert.match(await announce.innerText(),/GitHub release/);assert.match(await page.locator('.render-sleeve h3').innerText(),/^Try the projects$/);
 assert.equal(await page.locator('[data-filter="4"]').innerText(),'Challenges');
 await click('.tile');await page.locator('#preview[open]').waitFor();
 assert.equal(await page.locator('#editTemplate').getAttribute('href'),'editor/#'+await page.locator('.tile').first().getAttribute('data-id'));
 assert.match(await page.locator('#preview-title').innerText(),/[a-zA-Z]/);
 await click('#preview .close');await page.reload();assert.equal(await locale(),'en');
 for(const lang of ['en','zh-CN']){
  for(const w of [320,340,360,375,390,418,440,480,600,720,856,900,901,930,980,1040,1071,1160,1280,1300,1536,1920]){
   await page.setViewportSize({width:w,height:920});
   const dims=await page.evaluate(()=>{
    const box=s=>document.querySelector(s).getBoundingClientRect();
    const foot=box('footer'),row=box('footer .foot-row'),download=box('#download');
    return [document.documentElement.scrollWidth,window.innerWidth,foot.left,foot.right,
      row.left-download.left,row.right-download.right,row.left,document.documentElement.clientWidth];
   });
   assert.equal(dims[0],dims[1],lang+' viewport '+w);
   assert.equal(dims[2],0,'footer left '+w);
   assert.equal(dims[3],dims[7],'footer right '+w);
   assert.ok(!dims[4]&&!dims[5]&&dims[6]>=12,'footer gutters '+lang+' '+w);
  }
  if(lang==='en')await click('#lang');
 }
 console.log('8 layer combinations, 100 thumbnails, 5 filters, dialogs, keyboard and 44 viewport/language combinations passed');
}
async function checkRealms(browser,url){
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,reducedMotion:'reduce'});
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(24000);
 const folder=process.env.ATH_QA_DIR;
 try{
  await p.goto(new URL('#dimensions',url).href);
  await p.tap('#site-language [data-language=zh-CN]');
  const dialog=p.locator('#realmReader[open]');
  await dialog.waitFor();
  async function check(scene,realm){
   const file='realms/'+scene+'-'+realm+'.webp';
   await p.waitForFunction(path=>{
    const img=document.getElementById('realmShot');
    return document.getElementById('realmFrame').getAttribute('aria-busy')==='false'&&img?.naturalWidth===1280&&img.naturalHeight===720&&img.src.endsWith(path);
   },file);
   assert.equal(await dialog.locator('[data-location][aria-pressed=true]').getAttribute('data-location'),scene);
   assert.equal(await dialog.locator('[data-realm][aria-pressed=true]').getAttribute('data-realm'),realm);
   const res=await p.request.get(new URL(file,url).href);
   assert.equal(res.status(),200,file);
   assert.equal(sha(await res.body()),sha(fs.readFileSync(path.join(dir,'site',file))));
  }
  await check('void-crossing','end');
  if(folder)await dialog.screenshot({path:path.join(folder,'dimensions-mobile.png')});
  for(const scene of ['void-crossing','ember-ridge']){
   await dialog.locator('[data-location="'+scene+'"]').tap();
   for(const realm of ['overworld','nether','end']){
    await dialog.locator('[data-realm="'+realm+'"]').tap();await check(scene,realm);
   }
  }
  await p.keyboard.press('Escape');await p.locator('#lang').tap();
  await p.locator('#dimensions').tap();await dialog.waitFor();
  await p.evaluate(()=>{for(const b of document.querySelectorAll('[data-realm]'))b.click()});
  await check('ember-ridge','end');assert.match(await p.locator('#realmNote').innerText(),/The End/);
  for(const width of [320,440,920,1440]){
   await p.setViewportSize({width,height:825});
   assert(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth),'dimension viewer spills at '+width);
  }
  await dialog.locator('[data-realm=nether]').click();await check('ember-ridge','nether');
  if(folder)await dialog.screenshot({path:path.join(folder,'dimensions-wide.png')});
  await dialog.locator('.close').click();await dialog.waitFor({state:'hidden'});
  console.log('Six desktop renders, direct link, mobile actions, rapid switches, English and Chinese dimension gallery verified');
 }finally{await p.close()}
}
async function checkDuels(browser,url){
 const page=await browser.newPage({viewport:{width:390,height:820},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:'reduce'});
 page.setDefaultTimeout(17000);
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto(new URL('#pvp',url).href);
  await page.tap('#site-language [data-language=zh-CN]');
  const dialog=page.locator('#duelReader[open]'),slider=dialog.locator('#duelRange');
  await dialog.waitFor();
  const ids=[];
  for(let i=1;i<=12;i++){
   await dialog.locator('#duelStage[aria-busy=false]').waitFor();
   assert.equal(await dialog.locator('[data-cut="100"]').innerText(),'调整前');
   assert.equal(await dialog.locator('[data-cut="0"]').innerText(),'调整后');
   assert.match(await dialog.locator('#duelBefore').getAttribute('alt'),/^调整前 · /);
   assert.match(await dialog.locator('#duelAfter').getAttribute('alt'),/^调整后 · /);
   assert.equal(await slider.getAttribute('aria-valuetext'),'调整前 · 50%, 调整后 · 50%');
   const id=(await dialog.locator('#duelTitle').textContent()).split(' ')[0];
   ids.push(id);
   assert.ok(/^([A-Z]{1,2})\d{3}$/.test(id),id);
   assert.equal(await dialog.locator('#duelCounter').innerText(),String(i).padStart(2,'0')+' / 12');
   assert.equal(await slider.inputValue(),'50');
   const diff=await dialog.evaluate(element=>{
    const ctx=document.createElement('canvas').getContext('2d');
    const images=['duelBefore','duelAfter'].map(name=>element.querySelector('#'+name));
    if(images.some(img=>img.naturalWidth!==640||img.naturalHeight!==360))return 0;
    const samples=images.map(img=>{
     ctx.drawImage(img,0,0,160,90);return ctx.getImageData(0,0,160,90).data;
    });
    return samples[0].filter((n,j)=>Math.abs(n-samples[1][j])>16).length;
   });
   assert.ok(diff>800,id+' did not load two distinct renders');
   if(i===1){
    const dev=await page.context().newCDPSession(page),box=await slider.boundingBox();
    const y=Math.floor(box.y+box.height/2);
    for(const [type,x] of [['touchStart',185],['touchMove',233],['touchMove',316],['touchEnd',0]])
     await dev.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y}]:[]});
    await dev.detach();
    assert.ok(Number(await slider.inputValue())>70);
    await slider.focus();await page.keyboard.press('Home');
    assert.equal(await slider.inputValue(),'0');
    assert.equal(await dialog.locator('[data-cut="0"]').getAttribute('aria-pressed'),'true');
    await dialog.locator('[data-cut="100"]').tap();assert.equal(await slider.inputValue(),'100');
    await dialog.locator('[data-cut="50"]').tap();assert.equal(await slider.inputValue(),'50');
   }
   await dialog.locator('#duelNext').tap();
  }
  assert.deepEqual(new Set(ids),new Set(["F056","SH006","SH030","T016","T005","T028","T031","P001","T034","MP011","DO005","DO017"]));
  assert.ok((await dialog.locator('#duelTitle').textContent()).includes(ids[0]));
  await page.keyboard.press('ArrowLeft');
  assert.ok((await dialog.locator('#duelTitle').textContent()).includes(ids[11]));
  await page.keyboard.press('Escape');await page.locator('#lang').tap();
  await page.locator('.tile[data-id="F056"]').tap();
  await page.locator('#showChanges').tap();await dialog.waitFor();
  assert.match(await dialog.locator('#duelNote').textContent(),/FlameFrags/);
  assert.equal(await dialog.locator('[data-cut="100"]').innerText(),'Before');
  assert.equal(await dialog.locator('[data-cut="0"]').innerText(),'After');
  assert.equal(await slider.getAttribute('aria-valuetext'),'Before · 50%, After · 50%');
  for(const width of [320,390,900]){
   await page.setViewportSize({width,height:750});
   assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth),'comparison spills at '+width);
  }
  await dialog.locator('.close').click();
  assert.equal(await page.locator('#preview').isVisible(),true);
  console.log('12 old and new renders, shared link, touch, keyboard, languages and gallery comparison verified');
 }finally{await page.close()}
}
async function checkWinter(browser,url){
 const phone=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,reducedMotion:'reduce'});
 phone.on('pageerror',e=>errors.push(e.message));
 try{
  await phone.goto(url.href);
  await phone.tap('#site-language [data-language=zh-CN]');
  const snow=phone.locator('#toggleSnow'),sky=phone.locator('#snowfall');
  assert.equal(await snow.getAttribute('aria-pressed'),'false');
  assert(await sky.isHidden());
  await snow.tap();assert.equal(await snow.getAttribute('aria-pressed'),'true');
  await phone.waitForFunction(()=>!document.querySelector('.cover').classList.contains('winter-still'));
  assert.equal(await sky.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
  const moving=await sky.evaluate(async el=>{
   const a=el.toDataURL();await new Promise(r=>setTimeout(r,200));return a!==el.toDataURL();
  });
  assert(moving,'Snow should be moving after manual opt-in');
  await phone.reload();assert.equal(await snow.getAttribute('aria-pressed'),'true');
  await phone.locator('#updates').scrollIntoViewIfNeeded();
  await phone.waitForFunction(()=>document.querySelector('.cover').classList.contains('winter-still'));
  const fine=phone.locator('#update-details');
  if(await fine.count()){
   assert.equal(await fine.locator('ul').isVisible(),false);
   await fine.locator('summary').tap();await fine.locator('ul').waitFor();
   assert.ok(await fine.locator('li').count()>=1);
   assert.ok(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await fine.locator('summary').tap();assert.equal(await fine.locator('ul').isVisible(),false);
   await phone.goto(new URL('#update-details',url).href);
   await fine.locator('ul').waitFor();await fine.locator('summary').tap();
  }
  for(const anchor of ['#history','#release-0-6-18']){
   await phone.goto(new URL(anchor,url).href);
   await phone.waitForFunction(()=>location.hash==='#updates');
   await phone.waitForFunction(()=>document.getElementById('news-title').getBoundingClientRect().top<innerHeight);
   assert.equal(await phone.locator('#updates .news-meta span').innerText(),'v'+version);
  }
  const previews=new Set();
  for(const key of ['snowbound','pulse','stormlight']){
   const option=phone.locator('[data-proof="'+key+'"]');
   await option.tap();assert.equal(await option.getAttribute('aria-pressed'),'true');
   const item=phone.locator('#proofImage');
   assert(await item.evaluate(async (el,k)=>{await el.decode();return el.naturalWidth===1280&&el.naturalHeight===720&&el.src.endsWith(k+'.webp')},key));
   const file='art/'+key+'.webp';
   const data=await (await phone.request.get(new URL(file,url).href)).body();
   assert.equal(sha(data),sha(fs.readFileSync(path.join(dir,'site',file))));
   previews.add(sha(data));
    assert.equal(await phone.getAttribute('#editProof','href'),'editor/#project-'+key);
    assert.equal(await phone.getAttribute('#projectFile','download'),key+'.athumb');
    const pathToProject=await phone.getAttribute('#projectFile','href');
    assert.equal(pathToProject,'projects/'+key+'.athumb');
    const project=await phone.request.get(new URL(pathToProject,url).href);
    assert.equal(sha(await project.body()),sha(fs.readFileSync(path.join(dir,'docs','guide',key+'.athumb'))));
    const before='art/'+key+'-before.webp';
    const description=await item.getAttribute('alt');
    await phone.locator('#proofBefore').tap();
    assert.equal(await phone.getAttribute('#proofBefore','aria-pressed'),'true');
    assert.notEqual(await item.getAttribute('alt'),description);
    assert(await item.evaluate(async (el,path)=>{await el.decode();return el.src.endsWith(path)&&el.naturalWidth===1280},before));
    const beforeData=await (await phone.request.get(new URL(before,url).href)).body();
    assert.equal(sha(beforeData),sha(fs.readFileSync(path.join(dir,'site',before))));
    assert.notEqual(sha(beforeData),sha(data));
    await phone.locator('#proofAfter').tap();
    assert.equal(await item.getAttribute('alt'),description);
    assert.equal(await phone.getAttribute('#proofAfter','aria-pressed'),'true');
   const guide='guide/'+key+'.png';
   for(const [selector,src] of [['#viewProof',file],['#showControls',guide]]){
    await phone.locator(selector).tap();await phone.locator('#full[open]').waitFor();
    const full=phone.locator('#full img');
    assert(await full.evaluate(async (el,file)=>{await el.decode();return el.naturalWidth>=1280&&el.src.endsWith(file)},src));
    await phone.locator('#full .close').tap();
   }
  }
  assert.equal(previews.size,3);
  await phone.locator('#dimensions').tap();await phone.locator('#realmReader[open]').waitFor();
  await phone.locator('#realmReader .close').tap();
  await snow.tap();await phone.emulateMedia({reducedMotion:'no-preference'});await phone.reload();
  assert.equal(await snow.getAttribute('aria-pressed'),'false');assert(await sky.isHidden());
  await phone.evaluate(()=>localStorage.removeItem('ath.winter.snow'));await phone.reload();
  assert.equal(await snow.getAttribute('aria-pressed'),'true');
  console.log('Winter artwork, snow controls, reduced motion, scroll pause and mobile preview verified');
 }finally{await phone.close()}
}
async function checkEntrance(browser,url){
 const page=await browser.newPage({viewport:{width:1542,height:780},reducedMotion:'no-preference'});
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.addInitScript(()=>{
   window.effects=[];
   const animate=Element.prototype.animate;
   Element.prototype.animate=function(frames,options){
    if(options?.id==='ath-arrive')window.effects.push([this.id||this.className,options.delay]);
    return animate.apply(this,arguments);
   };
  });
  await page.goto(url.href);
  assert.equal(await page.evaluate(()=>effects.length),0);
  await page.click('#site-language [data-language=zh-CN]');
  await page.waitForFunction(()=>effects.some(([key])=>key==='headline'),null,{timeout:4000});
  const first=await page.evaluate(()=>effects);
  assert.ok(first.find(([key])=>key==='hero-actions')[1]>first.find(([key])=>key==='headline')[1]);
  const go=selector=>page.evaluate(key=>document.querySelector(key).scrollIntoView({behavior:'instant',block:'start'}),selector);
  await go('#faq');
  await page.waitForFunction(()=>effects.some(([key])=>key==='faq'),null,{timeout:4000});
  await go('main');await go('#faq');
  assert.equal(await page.evaluate(()=>effects.filter(([key])=>key==='faq').length),1);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>!document.getAnimations().some(a=>a.id==='ath-arrive'));
  await page.goto(url.href+'?a11y=1');
  assert.equal(await page.evaluate(()=>effects.length),0);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto(url.href+'?a11y=2#download');
  assert.equal(await page.evaluate(()=>effects.length),0);
  await page.waitForFunction(()=>document.querySelector('#download').getBoundingClientRect().top<innerHeight,null,{timeout:3000});
  console.log('Intro stagger, scroll once, language, reduced motion and direct download passed');
 }finally{await page.close()}
}
async function main(){
 const url=await start();
 const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
 try{
  const page=await b.newPage({viewport:{width:1280,height:830},reducedMotion:'reduce',acceptDownloads:true});
  const linuxVersion=require('../package.json').version;
  page.setDefaultTimeout(20000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',res=>{if(res.status()>=400&&res.url().startsWith(url.href))errors.push(res.status()+' '+res.url())});
  let count=null,countReads=0;
  if(!process.env.ATHUMBNAIL_SITE)await page.route(url.href+'api/users',route=>{countReads++;return route.fulfill({json:{users:count,...(count==null?{}:{active:count===0?0:6,minutes:30})}})});
  await page.goto(url.href);
  const picker=page.locator('#site-language');
  assert.equal(await page.locator('.linux-download a[href$=".deb"]').getAttribute('href'),
   `https://github.com/Goatamos-oss/AThumbNail/releases/download/v${linuxVersion}/athumbnail_${linuxVersion}-1_all.deb`);
  assert(await picker.isVisible());
  const meter=page.locator('#user-count'),total=page.locator('#user-total');
  if(!process.env.ATHUMBNAIL_SITE){
   assert(await meter.isHidden());
   count=0;
   await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
   await meter.waitFor();
   assert.equal(await total.innerText(),'304');
   assert.equal(await page.locator('#user-active').innerText(),'0');
   count=12345;
  }else if(process.env.ATH_LIVE_COUNTER){
   await meter.waitFor();
   assert.match(await total.innerText(),/^\d{1,3}(?:,\d{3})*$/);
  }
  await page.locator('#remember-site-language').uncheck();
  await page.click('[data-language=en]');
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  await latestOnly(page);
  const qq=page.locator('#copy-qq');
  assert.equal(await page.locator('#qq-number').innerText(),'1140346869');
  assert.match(await qq.getAttribute('aria-label'),/QQ group number 1140346869/);
  // Keep the browser test away from the system clipboard.
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.qqTest=text}}}));
  await qq.click();
  assert.equal(await page.evaluate(()=>window.qqTest),'1140346869');
  assert.equal(await page.locator('#qq-status').innerText(),'Group number copied');
  if(!process.env.ATHUMBNAIL_SITE){
   await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
   await page.waitForFunction(()=>document.getElementById('user-total').textContent==='12,649');
   assert.match(await meter.innerText(),/Users/);
   assert.match(await meter.innerText(),/Active · 30 min/);
   assert.equal(await page.locator('#user-active').innerText(),'6');
   await meter.locator('summary').click();
   assert.match(await meter.innerText(),/browser/);
   assert.equal(await meter.locator('#user-current').innerText(),'12,345');
   assert.match(await meter.innerText(),/two periods can overlap/);
   await meter.locator('[data-open-privacy]').click();
   assert(await page.isChecked('#count-toggle'));
   await page.uncheck('#count-toggle');
   await page.keyboard.press('Escape');
   assert.equal(await page.evaluate(()=>window.athUsage.allowed()),true);
   await page.click('footer [data-open-privacy]');
   await page.uncheck('#count-toggle');
   const clearing=page.waitForResponse(url.href+'api/users');
   await page.click('#count-form button');await clearing;
   assert(await meter.isHidden());
   assert.equal(await page.evaluate(()=>window.athUsage.allowed()),false);
   const saved=countReads;
   await page.reload();
   await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
   assert.equal(countReads,saved);
   await page.click('[data-language=en]');
   await page.click('footer [data-open-privacy]');
   assert.equal(await page.isChecked('#count-toggle'),false);
   await page.check('#count-toggle');await page.click('#count-form button');
   await meter.waitFor();
   await page.evaluate(()=>{
    Object.defineProperty(navigator,'globalPrivacyControl',{value:true,configurable:true});
    window.dispatchEvent(new Event('focus'));
   });
   await page.click('footer [data-open-privacy]');
   assert(await page.isDisabled('#count-toggle'));assert(await meter.isHidden());
   assert(await page.isVisible('#count-signal'));
   await page.click('#count-form button');
   await page.evaluate(()=>localStorage.removeItem('athumbnail.site.language'));
  }
  await page.reload();assert(await picker.isVisible());
  await page.locator('#remember-site-language').check();
  await page.click('[data-language=zh-CN]');
  await page.reload();assert.equal(await picker.isVisible(),false);
  assert.equal(await page.locator('html').getAttribute('lang'),'zh-CN');
  assert.match(await qq.getAttribute('aria-label'),/复制 QQ 用户群号 1140346869/);
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined}));
  await qq.focus();await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(()=>getSelection().toString()),'1140346869');
  assert.equal(await page.locator('#qq-status').innerText(),'已选中群号，请手动复制');
  await page.evaluate(()=>{delete navigator.clipboard;getSelection().removeAllRanges()});
  if(!process.env.ATHUMBNAIL_SITE||process.env.ATH_LIVE_COUNTER){
   await meter.waitFor();assert.match(await meter.innerText(),/用户人数约/);
   await meter.locator('summary').click();assert.match(await meter.innerText(),/浏览器只计一次/);
   assert.match(await meter.innerText(),/约/);
   const [previous,current,combined]=await Promise.all(['previous','current','total'].map(async name=>
    Number((await meter.locator('#user-'+name).innerText()).replaceAll(',',''))));
   assert.equal(previous,304);
   assert.equal(combined,current+previous);
   await meter.locator('summary').click();
  }
  console.log('Language dialog, one-time choice and remembered locale verified');
  assert.deepEqual(errors,[],'landing page failed to load');
  await verifyDownloads(page,url);
  const interaction=require('./playground.cjs');
  await interaction.pointer(page);
  await interaction.touch(b,url,errors);
  await preview(page);
  await checkRealms(b,url);
  await checkDuels(b,url);
  await checkWinter(b,url);
  await checkEntrance(b,url);
  if(process.env.ATHUMBNAIL_SITE||fs.existsSync(path.join(dir,'dist','amosgame','index.html'))){
   await page.goto(new URL('/',url).href);
   // The root portal ships separately. Test both destinations owned by this
   // app without constraining the newer portal's other project links.
   if(await page.locator('a.official,a.editor-link').count()){
    const choose=page.locator('[data-language="zh-CN"]');
    if(await choose.isVisible())await choose.click();
    const home=page.locator('a.official'),editor=page.locator('a.editor-link');
    for(const [link,destination] of [[home,url.href],[editor,new URL('editor/',url).href]]){
     assert.equal(await link.count(),1);
     assert.equal(await link.evaluate(a=>a.href),destination);
     for(const width of [390,1280]){
      await page.setViewportSize({width,height:830});
      await link.scrollIntoViewIfNeeded();
      assert.ok(await link.isVisible());
      const rect=await link.boundingBox();
      assert.ok(rect.width>35&&rect.x>=-1&&rect.x+rect.width<=width+1);
     }
     const popup=await link.evaluate(a=>a.target==='_blank');
     const [dest]=await Promise.all([popup?page.waitForEvent('popup'):Promise.resolve(page),link.click()]);
     try{
      await dest.waitForURL(destination,{waitUntil:'domcontentloaded'});
      await dest.locator(link===home?'#scene':'main#editor > #library').waitFor({state:'attached'});
     }finally{
      if(popup)await dest.close();else await page.goBack();
     }
    }
    console.log('New Amos Projects site and editor links verified on mobile and desktop');
   }else{
    for(const route of ['/cutecube/','/athumbnail/'])assert.ok(await page.locator('a[href="'+route+'"]').count(),route);
    for(const route of ['/game/','/elasticity/'])assert.equal(await page.locator('a[href="'+route+'"]').count(),0,route);
    // The portal deploys independently. Both layouts must present two project
    // cards on screen. Older builds also display a numeric count.
    const cards=page.locator('.cards > a[href],.projects > article a:is(.ath-project,.partner)');
    assert.deepEqual((await cards.evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href')))).sort(),['/athumbnail/','/cutecube/']);
    for(const a of await cards.all())assert.ok(await a.isVisible());
    if(await page.locator('.projects').count())assert.equal(await page.locator('.projects > article').count(),2);
    const count=page.locator('.caption');
    if(await count.count())assert.match(await count.first().innerText(),/02/);
    await page.locator('a[href="/athumbnail/"]').first().click();
    await page.locator('#scene').waitFor();assert.equal(page.url(),url.href);
    console.log('Amos Projects shows the editor and partner only');
   }
  }
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{if(server)server.kill()});
