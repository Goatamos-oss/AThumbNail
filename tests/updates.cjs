'use strict';
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const payload=Buffer.from('mock public update content');
const hash=createHash('sha256').update(payload).digest('hex');
const installed=require('../package.json').version,newer='2.0.0',file=v=>'AThumbNail-'+v+'-win-x64.exe';
function manifest(v,gh,digest=hash){
 return gh?{tag_name:'v'+v,body:'Public release',assets:[{name:file(v),size:payload.length,digest:'sha256:'+digest}]}:
 {project:'AThumbNail',version:v,notes:'Website',windows:{file:file(v),bytes:payload.length,sha256:digest}};
}
require('./editor-page.cjs')(async({p,open,origin})=>{
 const server='https://amosgame.com/athumbnail/',api='https://api.github.com/repos/Goatamos-oss/AThumbNail/releases/latest';
 let github=manifest(newer,true),site=manifest(installed,false),binary='valid',count=0,record=null,versionTag=newer,records=0;
 await p.addInitScript(()=>{
  window.delivered=[];
  const listeners=new Set();
  window.fakeBytes=t=>listeners.forEach(f=>f({data:t}));
  Object.defineProperty(window.chrome,'webview',{value:{
   postMessage:text=>delivered.push(text),
   addEventListener:(type,fn)=>listeners.add(fn),
   removeEventListener:(type,fn)=>listeners.delete(fn)
  }});
  window.receivers=()=>listeners.size;
 });
 const headers={'access-control-allow-origin':'*'};
 const answer=(r,data)=>data?r.fulfill({headers,json:data}):r.fulfill({headers,body:'offline',status:503});
 await p.route(api,r=>answer(r,github));
 await p.route(server+'release.json',r=>answer(r,site));
 await p.route(server+'downloads/*',r=>r.fulfill({headers,body:'offline',status:503}));
 await p.route(origin+'/local/update/**',async route=>{
  const req=route.request(),[id,v,len]=req.url().split('/').slice(-3);
  assert.match(id,/^[a-f0-9]{32}$/);
  assert.equal(req.headers()['x-athumbnail-local'],'update');assert.equal(v,newer);
  assert.equal(+len,payload.length);count++;
  const last=binary;
  await p.evaluate(id=>{fakeBytes('update:bytes:other:97');fakeBytes('update:bytes:'+id+':4')},id);
  if(last==='stop')await new Promise(done=>setTimeout(done,150));
  const body=last==='hash'?Buffer.alloc(payload.length):last==='length'?payload.subarray(1):payload;
  await route.fulfill({body,headers:{'content-length':String(body.length)}}).catch(()=>{});
 });
 await p.route(origin+'/local/update/*/latest',async route=>{
  const req=route.request(),id=req.url().split('/').at(-2);
  assert.match(id,/^[a-f0-9]{32}$/);
  assert.equal(req.headers()['x-athumbnail-local'],'update');
  records++;
  if(!record)return answer(route,null);
  if(record==='stall'){
   await new Promise(done=>setTimeout(done,400));
   return route.abort().catch(()=>{});
  }
  return route.fulfill({headers:{'x-athumbnail-version':versionTag},json:record});
 });
 await open('T005');
 const check=()=>p.evaluate(async()=>{
  window.updateCtrl=new AbortController();
  window.testInfo=await C.updates.lookup(updateCtrl.signal);return testInfo;
 });
 const fetch=()=>p.evaluate(async()=>{
  const progress=[];
  try{
   const blob=await C.updates.binary(testInfo,updateCtrl.signal,n=>{progress.push(n);if(window.stopAtFour&&n===4)updateCtrl.abort()});
   return [progress,await blob.text()];
  }catch(e){return e.name+': '+e.message}
 });
 const size=await p.evaluate(()=>receivers());
 github.body='# Version notes\n\nHello, new release\n\n## Details\n\nMore details';
 const result=await check();assert.equal(result.notes,'Hello, new release');assert.equal(records,0);
 assert.equal(result.version,newer);assert.equal(result.from,'github','stale mirror equal to installed version');
 assert.deepEqual(await fetch(),[[4],payload.toString()]);
 assert.equal(await p.evaluate(()=>receivers()),size);
 site=manifest(newer,false);
 assert.equal((await check()).backup,true);
 assert.deepEqual(await fetch(),[[0,4],payload.toString()],'mirror outage falls back to the matching asset');
 binary='hash';assert.match(await fetch(),/校验失败/);
 binary='length';assert.match(await fetch(),/下载未完成/);
 binary='stop';await p.evaluate(()=>window.stopAtFour=true);
 assert.match(await fetch(),/AbortError/);
 assert.equal(await p.evaluate(()=>delivered.filter(s=>s.startsWith('update:cancel:')).length),1);
 assert.equal(await p.evaluate(()=>receivers()),size);
 github=manifest(newer,true,'0'.repeat(64));
 await assert.rejects(check,/校验值不一致/);
 github=null;
 assert.equal((await check()).from,'website');
 site=manifest('0.0.1',false);
 await assert.rejects(check,/未找到可验证的更新/);
 site=null;
 await assert.rejects(check,/未找到可验证的更新/);
 assert.equal(count,5);
 // Keep the editor offline. Replay a stale mirror, anonymous rate limit
 // and the separate fixed release metadata path in the Windows host.
 await p.route(api,r=>r.fulfill({status:403,headers,json:{message:'rate-limited'}}));
 site=manifest('0.0.1',false);record=manifest(newer,false);
 await p.evaluate(()=>window.stopAtFour=false);binary='valid';
 const fallback=await check();
 assert.equal(fallback.from,'github');assert.equal(fallback.version,newer);assert(fallback.newer);
 assert.deepEqual(await fetch(),[[4],payload.toString()]);
 assert.equal(count,6);assert.equal(await p.evaluate(()=>receivers()),size);
 site=manifest(newer,false);assert.equal((await check()).backup,true);
 site=manifest(newer,false,'f'.repeat(64));await assert.rejects(check,/校验值不一致/);
 site=null;versionTag='3.0.1';await assert.rejects(check,/未找到可验证的更新/);
 versionTag=newer;record.project='different';await assert.rejects(check,/未找到可验证的更新/);
 record=manifest(newer,false);record.notes='x'.repeat(32769);await assert.rejects(check,/未找到可验证的更新/);
 record=manifest(newer,false);assert.equal((await check()).single,true);
 record=manifest('0.0.1',false);versionTag='0.0.1';site=record;await assert.rejects(check,/早于/);
 const before=records;
 record='stall';const pending=p.waitForRequest(origin+'/local/update/*/latest');
 const work=check().then(()=>'',err=>err.message);await pending;
 await p.evaluate(()=>updateCtrl.abort());
 assert.match(await work,/abort/i);assert(records>before);
 assert.equal(await p.evaluate(()=>delivered.filter(s=>s.startsWith('update:cancel:')).length),2);
 // A same-version Windows revision is a managed update only if it is newer.
 const revision=require('../package.json').windowsRevision;
 versionTag=installed;site=manifest(installed,false);site.windows.revision=revision;
 record=structuredClone(site);
 assert.equal((await check()).newer,false);
 assert.equal(await p.evaluate(()=>C.windowsRevision),revision);
 for(const bad of [-1,65535,0.2,'2']){
  await assert.rejects(p.evaluate(t=>C.updates.manifest(t),{...site,windows:{...site.windows,revision:bad}}),/修订号/);
 }
 site.windows.revision=revision+1;record=structuredClone(site);
 assert.equal((await check()).newer,true);
 const inst=[],clickAction=k=>p.click('#modal-actions [data-action="'+k+'"]');
 let status=422;
 await p.route(origin+'/local/update/*/install/**',async route=>{
  const req=route.request(),parts=new URL(req.url()).pathname.split('/');
  assert.equal(req.headers()['x-athumbnail-local'],'update');assert.equal(req.method(),'POST');
  assert.match(parts[3],/^[a-f0-9]{32}$/);
  assert.deepEqual(parts.slice(6),[installed,''+payload.length,hash]);
  assert.ok(!req.postData());inst.push(parts[5]);
  await route.fulfill({status:parts[5]==='website'?status:204});
 });
 await p.evaluate(()=>{fakeBytes('desktop:state:portable');A.run('update')});
 await p.waitForSelector('#modal-actions [data-action=download-update]');
 assert.match(await p.textContent('#modal-actions'),/下载新版/);
 await clickAction('close');
 // Native dialog.close() queues its event. It can fire after the user has
 // opened the next check in the same element. Simulate this ordering.
 await p.evaluate(()=>{
  fakeBytes('desktop:state:ready');A.run('update');
  document.getElementById('modal').dispatchEvent(new Event('close'));
 });
 await p.waitForSelector('#modal-actions [data-action=download-update]');
 assert.match(await p.textContent('#modal-actions'),/下载并更新/);
 await clickAction('download-update');
 await p.waitForSelector('#modal-actions [data-action=save-update]');
 assert.match(await p.textContent('#modal-body'),/校验失败/);
 assert.deepEqual(inst,['website']);assert.ok(!await p.locator('[data-action=restart-update]').count());
 status=502;await clickAction('download-update');
 await p.waitForSelector('#modal-actions [data-action=restart-update]');
 assert.deepEqual(inst,['website','website','github']);
 assert.equal(await p.evaluate(()=>receivers()),size);
 assert.ok(!await p.evaluate(()=>delivered.includes('update:restart')));
 await clickAction('close');await p.evaluate(()=>A.run('update'));
 await clickAction('restart-update');
 assert.equal(await p.evaluate(()=>delivered.filter(k=>k==='update:restart').length),1);
 console.log('PASS managed update, revision bounds, portable fallback, corrupt download, mirror recovery and chosen restart');
 console.log('PASS public tag fallback, limited API, mismatched tag, size, stale versions and cancellation');
 console.log('PASS matching manifests, stale/offline mirror, constrained Windows transfer, progress, digest, length and cancellation');
});
