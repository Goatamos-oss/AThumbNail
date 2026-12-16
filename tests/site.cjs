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
 const request=async file=>{
  const resp=await page.request.get(new URL(file,url).href,{timeout:90000});
  assert.equal(resp.status(),200,file);
  return resp;
 };
 assert.equal(meta.version,version);
 assert.deepEqual(await (await request('release.json')).json(),meta);
 const {file,bytes,sha256}=meta.windows;
 assert.equal((await (await request('downloads/'+file+'.sha256')).text()).trim(),sha256+'  '+file);
 const res=await request('downloads/'+file);
 const blob=await res.body();
 assert.equal(blob.length,bytes);
 assert.equal(sha(blob),sha256);
 assert.equal(blob.toString('ascii',0,2),'MZ');
 assert.equal(page.url(),url.href);
 assert.deepEqual(await page.locator('a[download][href$=".exe"]').evaluateAll(list=>list.map(a=>a.getAttribute('href'))),['downloads/'+file,'downloads/'+file]);
 assert.equal(await page.locator('#digest').textContent(),sha256);
 assert.equal(await page.locator('[href*="{{"]').count(),0);
 const download=page.waitForEvent('download');
 await page.locator('.hero-actions [download]').click();
 const saved=await download;
 assert.equal(saved.suggestedFilename(),file);
 assert.equal(saved.url(),new URL('downloads/'+file,url).href);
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
async function preview(page){
 const click=selector=>page.locator(selector).first().click();
 const locale=()=>page.locator('html').getAttribute('lang');
 const count=()=>page.locator('.tile').count();
 assert.equal(await locale(),'zh-CN');
 assert.equal(await count(),8);
 const announce=page.locator('#updates .current-release');
 assert.ok(await page.locator('nav a[href="#updates"]').count());
 assert.match(await announce.innerText(),/更新公告/);
 if(version==='0.6.8'){
  assert.match(await announce.innerText(),/末地和下界/);assert.match(await announce.innerText(),/备用清单/);
  assert.equal(await page.locator('#release-0-6-7 a.news-link').getAttribute('href'),'https://github.com/Goatamos-oss/AThumbNail/releases/tag/v0.6.7');
 }
 assert.equal(await announce.locator('.news-meta span').textContent(),'v'+version);
 assert.match(await announce.locator('time').getAttribute('datetime'),/^\d{4}-\d{2}-\d{2}$/);
 assert.ok((await announce.locator('.news-link').getAttribute('href')).endsWith('/releases/tag/v'+version));
 assert.equal(await announce.locator('.btn').getAttribute('href'),'#download');
 const older=page.locator('.news-archive details');
 assert.equal(await page.locator('.release').getAttribute('href'),'#updates');
 assert.equal(await page.locator('a[href="https://space.bilibili.com/495398077"]').count(),2);
 await page.locator('#updates a[href="#history"]').click();
 assert.ok(await older.first().isVisible());
 const editions=require('../site/releases.cjs');
 const known=fs.readdirSync(path.resolve(__dirname,'../docs/releases')).filter(n=>/^\d+\.\d+\.\d+\.md$/.test(n))
  .map(n=>n.slice(0,-3)).sort((a,b)=>b.localeCompare(a,'en',{numeric:true}));
 assert.equal(known.shift(),version);
 assert.deepEqual(await older.locator('summary b').allTextContents(),known.map(n=>'v'+n));
 assert.equal(await page.locator('#history > summary small').textContent(),String(known.length));
 for(const entry of await older.all()){
  await entry.locator('summary').click();assert.ok(await entry.locator('p').first().isVisible());
  const href=await entry.locator('a').getAttribute('href');
  const v=(await entry.locator('summary b').textContent()).slice(1);
  assert.ok(href.endsWith(editions[v].date?'/releases/tag/v'+v:'/blob/main/docs/releases/'+v+'.md'));
  assert.equal(await entry.locator('summary time').count(),editions[v].date?1:0);
  await entry.locator('summary').click();
 }
 await page.locator('#history > summary').click();
 const draft=page.locator('#preview-news'),slider=page.locator('#bend');
 assert.match(await draft.innerText(),/尚未发布/);
 assert.equal(await draft.locator('a[download]').count(),0);
 const marchPath=()=>page.locator('#march-trace').getAttribute('d'),firstBend=await marchPath();
 await slider.focus();await page.keyboard.press('Home');assert.equal(await slider.inputValue(),'-100');
 assert.notEqual(await marchPath(),firstBend);
 assert.equal(await page.locator('#marchers use').count(),12);
 await page.locator('#route-svg').click({position:{x:55,y:9}});
 assert.ok(Number(await slider.inputValue())>0);
 const result=await page.locator('#bend-value').textContent();
 assert.equal(result,(await slider.inputValue())+'%');
 console.log('Announcements, release target, concept preview and keyboard/pointer controls passed');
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
 await click('#more');assert.equal(await count(),50);
 const ids=await page.locator('.tile').evaluateAll(l=>l.map(el=>el.dataset.id));
 assert.equal(new Set(ids).size,50);
 const loaded=await page.evaluate(async()=>Promise.all([...document.querySelectorAll('.thumb img')].map(async img=>{
  img.loading='eager';await img.decode();return img.naturalWidth>320&&img.naturalWidth*9===img.naturalHeight*16;
 })));
 assert.ok(loaded.every(Boolean));
 await click('.tile');await page.locator('#preview[open]').waitFor();
 for(const i of [0,49,0,1]){
  if(i===49)await page.keyboard.press('ArrowLeft');
  else if(i>0||await page.locator('#source').textContent().then(t=>t.includes(ids[49])))await page.keyboard.press('ArrowRight');
  assert.ok((await page.locator('#source').textContent()).includes(ids[i]));
  assert.match(await page.locator('#video').getAttribute('href'),/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/);
  assert.ok((await page.locator('#detail').textContent()).length>5);
 }
 await page.keyboard.press('Escape');
 for(let i=0;i<5;i++){
  await click('[data-filter="'+i+'"]');
  assert.equal(await count(),10);
  assert.ok(await page.locator('#more').isHidden());
 }
 for(const key of ['scene','crowd','pose','mob','vault','editor']){
  await click('[data-shot="'+key+'"]');
  assert.equal(await page.locator('.shot-tabs [aria-pressed=true]').getAttribute('data-shot'),key);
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
 await click('#lang');assert.equal(await locale(),'en');assert.equal(await count(),10);
 assert.match(await page.locator('#guideHint').innerText(),/camera/);
 assert.match(await announce.innerText(),/Release notes/);assert.match(await draft.innerText(),/Not released/);
 assert.equal(await page.locator('[data-filter="4"]').innerText(),'Challenges');
 await click('.tile');await page.locator('#preview[open]').waitFor();
 assert.match(await page.locator('#preview-title').innerText(),/[a-zA-Z]/);
 await click('#preview .close');await page.reload();assert.equal(await locale(),'en');
 for(const lang of ['en','zh-CN']){
  for(const w of [320,375,390,480,600,720,856,980,1040,1160,1300,1536,1920]){
   await page.setViewportSize({width:w,height:920});
   const dims=await page.evaluate(()=>[document.documentElement.scrollWidth,window.innerWidth]);
   assert.equal(dims[0],dims[1],lang+' viewport '+w);
  }
  if(lang==='en')await click('#lang');
 }
 console.log('8 layer combinations, 50 thumbnails, 5 filters, dialogs, keyboard and 26 viewport/language combinations passed');
}
async function checkRealms(browser,url){
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,reducedMotion:'reduce'});
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(24000);
 const folder=process.env.ATH_QA_DIR;
 try{
  await p.goto(new URL('#dimensions',url).href);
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
  const dialog=page.locator('#duelReader[open]'),slider=dialog.locator('#duelRange');
  await dialog.waitFor();
  const ids=[];
  for(let i=1;i<=12;i++){
   await dialog.locator('#duelStage[aria-busy=false]').waitFor();
   assert.equal(await dialog.locator('[data-cut="0"]').innerText(),'0.6.4');
   assert.match(await dialog.locator('#duelAfter').getAttribute('alt'),/^0\.6\.4 /);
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
  for(const width of [320,390,900]){
   await page.setViewportSize({width,height:750});
   assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth),'comparison spills at '+width);
  }
  await dialog.locator('.close').click();
  assert.equal(await page.locator('#preview').isVisible(),true);
  console.log('12 old and new renders, shared link, touch, keyboard, languages and gallery comparison verified');
 }finally{await page.close()}
}
async function checkRecap(browser,url){
 const phone=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,reducedMotion:'reduce',acceptDownloads:true});
 phone.on('pageerror',e=>errors.push(e.message));
 try{
  await phone.goto(new URL('#recap',url).href);
  const links=phone.locator('.recap-strip a');
  await phone.locator('#recap').scrollIntoViewIfNeeded();
  assert.equal(await links.count(),9);
  const saved=phone.waitForEvent('download');
  await phone.locator('.recap-download').tap();
  const zip=await saved;
  const {unzipSync}=require('../editor/vendor/fflate-0.8.2.js');
  const rel='recap/AThumbNail-0.5.6-0.6.3.zip';
  assert.equal(zip.url(),new URL(rel,url).href);
  assert.equal(zip.suggestedFilename(),path.basename(rel));
  const response=await phone.request.get(zip.url(),{timeout:90000});
  assert.equal(response.status(),200);
  const bytes=await response.body(),files=unzipSync(bytes);
  assert.equal(sha(bytes),sha(fs.readFileSync(path.join(dir,'dist/amosgame/athumbnail',rel))));
  // Browsers may cancel local archive downloads, as with the Windows build.
  const stop=await zip.failure();
  if(stop){
   assert.equal(stop,'canceled');
   console.warn('Browser canceled the ZIP save. Verified the archive URL, digest and contents over HTTP.');
  }else{
   assert.equal(sha(fs.readFileSync(await zip.path())),sha(bytes));
   await zip.delete();
  }
  assert.equal(Object.keys(files).length,9);
  for(let i=1;i<=9;i++){
   const el=links.nth(i-1);
   assert.equal(await el.getAttribute('href'),'recap/0'+i+'.jpg');
   await el.scrollIntoViewIfNeeded();
   assert.deepEqual(await el.locator('img').evaluate(async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight]}),[360,480]);
   assert.equal(sha(files['AThumbNail-0'+i+'.jpg']),sha(fs.readFileSync(path.join(dir,'site/recap/0'+i+'.jpg'))));
  }
  await links.first().tap();
  const sheet=phone.locator('#sheet');
  const page=async i=>{
   await phone.waitForFunction(n=>document.getElementById('sheet').src.endsWith('/0'+n+'.jpg'),i);
   assert.deepEqual(await sheet.evaluate(async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight]}),[1440,1920]);
   assert.equal(await phone.locator('#sheetSave').getAttribute('download'),'AThumbNail-0'+i+'.jpg');
  };
  await page(1);
  await phone.locator('#readerPrev').tap();await page(9);
  await phone.keyboard.press('ArrowRight');await page(1);
  const dev=await phone.context().newCDPSession(phone);
  const r=await sheet.boundingBox(),y=Math.floor(r.y+r.height/2);
  for(const [type,x] of [['touchStart',270],['touchMove',213],['touchMove',148],['touchEnd',0]])
   await dev.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y}]:[]});
  await page(2);
  await dev.detach();
  const single=phone.waitForEvent('download');
  await phone.locator('#sheetSave').click();
  const image=await single;
  assert.equal(sha(fs.readFileSync(await image.path())),sha(files['AThumbNail-02.jpg']));
  await image.delete();
  for(let i=3;i<=9;i++){await phone.locator('#readerNext').click();await page(i)}
  await phone.keyboard.press('Escape');
  assert.equal(await phone.locator('#reader').isVisible(),false);
  console.log('All nine posters, mobile swiping, keyboard navigation and downloads verified');
 }finally{await phone.close()}
}
async function main(){
 const url=await start();
 const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
 try{
  const page=await b.newPage({viewport:{width:1280,height:830},reducedMotion:'reduce',acceptDownloads:true});
  page.setDefaultTimeout(20000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',res=>{if(res.status()>=400&&res.url().startsWith(url.href))errors.push(res.status()+' '+res.url())});
  await page.goto(url.href);
  await verifyDownloads(page,url);
  const interaction=require('./playground.cjs');
  await interaction.pointer(page);
  await interaction.touch(b,url,errors);
  await preview(page);
  await checkRealms(b,url);
  await checkDuels(b,url);
  await checkRecap(b,url);
  if(process.env.ATHUMBNAIL_SITE||fs.existsSync(path.join(dir,'dist','amosgame','index.html'))){
   await page.goto(new URL('/',url).href);
   for(const route of ['/game/','/elasticity/','/cutecube/','/athumbnail/'])assert.ok(await page.locator('a[href="'+route+'"]').count(),route);
   await page.locator('a[href="/athumbnail/"]').first().click();
   await page.locator('#scene').waitFor();assert.equal(page.url(),url.href);
   console.log('Amos Projects has all four links');
  }
  assert.deepEqual(errors,[]);
 }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{if(server)server.kill()});
