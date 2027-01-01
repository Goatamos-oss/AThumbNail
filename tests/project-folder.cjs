'use strict';
const {version,windowsRevision}=require('../package.json');
require('./editor-page.cjs')(async({p,open,assert,shot,origin})=>{
 const files=new Map(),headers=new Map();
 let directory='',cancel=true,broken=false;
 await p.addInitScript(build=>{
  if(location.origin!=='https://editor.athumbnail.invalid')return;
  localStorage.setItem('athumbnail.seenRelease.v1',JSON.stringify([build]));
  window.athProjectLibrary=1;
  Object.defineProperty(window.chrome,'webview',{value:{addEventListener(){},postMessage(){}}});
 },version+'.'+windowsRevision);
 await p.route(origin+'/local/library/**',async route=>{
  const req=route.request(),key=req.url().split('/local/library/')[1];
  assert.equal(req.headers()['x-athumbnail-local'],'library');
  const send=(body='',status=200)=>route.fulfill({status,body,contentType:'text/plain;charset=utf-8'});
  if(key==='status')return send(directory);
  if(key==='choose'){
   assert.equal(req.method(),'POST');
   if(cancel)return send('',204);
   return send(directory='D:\\创作\\AThumbNail Projects');
  }
  if(broken)return send('',503);
  if(key==='list')return send([...headers].map(([id,meta])=>id+' '+meta).join('\n')+'\n');
  assert.match(key,/^item\/p[a-f0-9]{32}$/);
  const id=key.slice(5);
  if(req.method()==='POST'){
   const data=req.postDataBuffer().toString();
   const file=JSON.parse(data);
   const meta=JSON.parse(Buffer.from(file.athumbnailLibrary,'base64'));
   assert.equal(id,meta.id);assert.equal(file.project.name,meta.name);
   assert(!data.includes(directory.split('\\')[1]));
   files.set(id,data);headers.set(id,file.athumbnailLibrary);
   return send();
  }
  return files.has(id)?send(files.get(id)):send('',404);
 });
 const launch=async()=>{await open('my-projects');await p.waitForSelector('#project-new')};
 await launch();await shot(p,'first-folder');
 await p.click('#project-folder');await p.waitForFunction(()=>!document.getElementById('project-home').hasAttribute('aria-busy'));
 assert(await p.isVisible('#project-storage'));cancel=false;
 await p.click('#project-folder');await p.waitForSelector('#project-storage',{state:'hidden'});
 assert.equal(await p.innerText('#project-location'),directory);
 await p.click('#project-new');await p.click('#modal [data-action=begin-2d]');await p.waitForFunction(()=>!A.projectHome.visible);
 await p.evaluate(async()=>{A.change(()=>A.s.name='云海');await A.flushDraft()});
 const id=await p.evaluate(()=>A.projects.id);assert(files.has(id));
 assert.equal(files.size,1);
 assert(JSON.parse(Buffer.from(headers.get(id),'base64')).thumbnail.startsWith('data:image/'));
 await launch();assert(!await p.isVisible('#project-storage'));
 await p.waitForSelector('[data-project-id]');
 assert.equal(await p.locator('[data-project-id]').count(),1);
 const original=files.get(id);
 await p.click('.project-trash');await p.waitForSelector('#project-bin');
 await launch();await p.waitForSelector('#project-bin');
 assert.equal(await p.locator('[data-project-id]').count(),0);
 await p.click('#project-bin');await p.click('.project-restore');await p.waitForSelector('[data-project-id]');
 assert.equal(files.get(id),original);
 await p.click('.project-trash');await p.click('#project-bin');
 await p.click('.project-purge');await p.click('#project-purge-confirm');
 await p.waitForSelector('#project-new');await launch();
 assert.equal(files.get(id),original);
 assert.equal(await p.locator('[data-project-id]').count(),0);
 assert.equal(await p.evaluate(id=>C.projectShelf.get(id),id),undefined);
 await p.evaluate(async()=>{
  const db=await new Promise(ok=>{const r=indexedDB.open('athumbnail-projects',1);r.onsuccess=()=>ok(r.result)});
  const tx=db.transaction('work','readwrite');
  tx.objectStore('work').clear();await new Promise(ok=>tx.oncomplete=ok);
  db.close();
 });
 await launch();await p.click('[data-project-id]');
 await p.waitForFunction(()=>!A.projectHome.visible&&A.s.name==='云海'&&document.getElementById('busy').hidden);
 assert.equal(await p.evaluate(()=>A.projects.id),id);
 broken=true;
 await p.evaluate(async()=>{A.change(()=>A.s.name='本地恢复');await A.flushDraft()});
 assert.equal(await p.evaluate(async()=>(await C.draft()).project.name),'本地恢复');
 assert.equal(JSON.parse(files.get(id)).project.name,'云海');
 await p.click('#host .brand');await p.click('#creator-home [data-cmd="do:library"]:visible');await p.waitForSelector('#project-message');
 await p.click('#project-location');await p.click('#project-local');
 await p.waitForSelector('#project-storage',{state:'hidden'});
 await launch();
 assert.equal(await p.evaluate(()=>A.projects.info().mode),'device');
 assert.equal(await p.evaluate(()=>A.s.name),'本地恢复');
 console.log('Native folder: first run, picker cancellation, file roundtrip, recovery on a fresh device, disconnected drive and local mode passed');
});
