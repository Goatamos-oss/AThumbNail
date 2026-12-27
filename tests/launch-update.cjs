'use strict';
const {createHash}=require('node:crypto'),{version}=require('../package.json');
require('./editor-page.cjs')(async({p,assert,origin,shot})=>{
 const site='https://amosgame.com/athumbnail/',url=origin+'/editor/index.html#F001';
 const payload=Buffer.from('release fixture'),sha256=createHash('sha256').update(payload).digest('hex');
 let requests=0,downloads=0,mode='new';
 const next='2.0.0';
 await p.addInitScript(()=>{
  Object.defineProperty(window.chrome,'webview',{value:{postMessage(){},addEventListener(){}}});
 });
 await p.route(site+'release.json',async r=>{
  requests++;
  if(mode==='offline')return r.abort();
  const v=mode==='same'?version:next;
  await r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{project:'AThumbNail',version:v,
   notes:'这是一条版本说明。<img src="forbidden">',windows:{file:'AThumbNail-'+v+'-win-x64.exe',sha256:mode==='invalid'?'invalid':sha256,bytes:payload.length}}});
 });
 await p.route(site+'downloads/*',async r=>{
  downloads++;assert.equal(r.request().url(),site+'downloads/AThumbNail-'+next+'-win-x64.exe');
  if(mode==='delay')await new Promise(resolve=>setTimeout(resolve,470));
  await r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},body:mode==='bad'?Buffer.alloc(payload.length):payload}).catch(()=>{});
 });
 const launch=async m=>{
  mode=m;
  await p.goto('about:blank');await p.goto(url);
  await p.locator('#launch-update[open]').waitFor();
  assert.equal(await p.locator('#access-choice, .start-notes img').count(),0);
 };
 const guest=async()=>{await p.locator('#access-choice .access-guest').click();await p.waitForSelector('#steps button',{state:'attached'})};
 const choose=()=>p.click('#launch-update .access-primary');
 await launch('new');
 assert.equal(await p.locator('#launch-update .access-primary').innerText().then(s=>s.includes('立即下载')),true);
 await shot(p,'launch-update');
 await p.click('#launch-update .access-guest');await guest();
 assert.equal(downloads,0);
 for(const m of ['invalid','offline','same']){
  mode=m;await p.reload();await guest();
 }
 assert.equal(requests,4);assert.equal(downloads,0);
 const saved=[];p.on('download',d=>saved.push(d.suggestedFilename()));
 await launch('delay');await Promise.all([p.waitForRequest(site+'downloads/*'),choose()]);
 await p.click('#launch-update .access-guest');await guest();
 await launch('bad');await choose();await p.getByText(/校验失败/).waitFor();
 assert.deepEqual(saved,[]);
 await p.keyboard.press('Escape');await guest();
 await launch('new');await choose();await p.getByText(/校验通过。保存后/).waitFor();
 await p.click('#launch-update .access-guest');await guest();
 assert.deepEqual(saved,['AThumbNail-2.0.0-win-x64.exe']);
 assert.equal(downloads,3);
 await p.evaluate(()=>{CoverStudio.app.desktop.linux=true;CoverStudio.updates.onLaunch()});
 assert.equal(await p.locator('#launch-update a').getAttribute('href'),'https://github.com/Goatamos-oss/AThumbNail/releases/download/v2.0.0/athumbnail_2.0.0-1_all.deb');
 await p.keyboard.press('Escape');
 console.log('PASS new version before account prompt, no automatic download, skip, invalid, offline, same, cancel, checksum failure, verified save and Linux link');
},{autoGuest:false});
