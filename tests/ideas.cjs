'use strict';
const fs=require('node:fs'),path=require('node:path');
require('./editor-page.cjs')(async({p,open,click,assert,shot})=>{
 const downloads=[];
 const fixture=path.resolve(__dirname,'../../Minecraft-Covers/catalog.json');
 const available=fs.existsSync(fixture)?require(fixture).filter(d=>['DO005','DO017','F056','T045','T058','T061','T072'].includes(d.ref)):[];
 await p.route('https://i.ytimg.com/**',r=>{
  downloads.push(r.request().url());return r.abort();
 });
 await open('F001');await click('ideas');
 const matches=text=>p.waitForFunction(n=>document.getElementById('idea-count').textContent===n+' 张',text);
 await matches(2815);assert.equal(downloads.length,0);
 await p.waitForFunction(()=>document.querySelector('#idea-detail .idea-render img')?.naturalWidth===640);
 assert.ok(await p.locator('#idea-detail a').getAttribute('href').then(s=>s.endsWith('aVerKM-ZFy4')));
 assert.equal(await p.locator('#idea-use').count(),1);
 await p.click('#idea-fav');await p.click('#idea-modes [data-mode="stars"]');await matches(1);
 await p.click('#idea-modes [data-mode="new"]');await matches(1000);
 await shot(p,'idea-palettes');
  const ready=await p.evaluate(()=>C.ideaIndex.filter(([id])=>Object.hasOwn(C.templateById,id)).length);
  assert.equal(ready,102,'100 templates and two split studies');
  await p.click('#idea-modes [data-mode="editable"]');await matches(ready);
 await p.click('#idea-modes [data-mode="all"]');
 if(available.length===7){
  await p.evaluate(async rows=>{
   const input=document.getElementById('idea-dir'),dt=new DataTransfer();
   for(const [filename,base] of rows)dt.items.add(new File([Uint8Array.from(atob(base),c=>c.charCodeAt(0))],filename,{type:'image/jpeg'}));
   dt.items.add(new File(['invalid'],'RA002.jpg'));input.files=dt.files;input.dispatchEvent(new Event('change'));
  },available.map(d=>[path.basename(d.image),fs.readFileSync(path.join(path.dirname(fixture),d.image),'base64')]));
  await p.waitForFunction(()=>document.querySelector('#idea-detail img')?.naturalWidth===1280);
  await p.waitForFunction(()=>document.querySelector('[data-picture="RA002"]')?.innerText.includes('校验不符'));
  assert.equal(downloads.length,0);
  assert.ok(await p.evaluate(()=>C.linkedOriginal('DO017')?.size>1000&&!C.linkedOriginal('RA002')));
 }
 await p.fill('#idea-q','F056');await matches(1);await p.click('#idea-type');
 assert.ok(await p.locator('#vault-grid [data-asset-id="forward"]').count());
 await p.click('#modal-actions [data-action="close"]');await click('ideas');await p.fill('#idea-q','DO044');await matches(1);
 await p.click('#idea-online');await p.waitForFunction(()=>document.querySelector('#idea-detail').textContent.includes('暂时无法载入'));
 assert.ok(downloads.every(u=>/^https:\/\/i\.ytimg\.com\/vi\/[\w-]{11}\/(maxresdefault|mqdefault)\.jpg$/.test(u))&&downloads.length>=1);
 await p.click('#idea-online');await p.fill('#idea-q','T046');await matches(1);
 await p.click('#idea-use');await p.waitForFunction(()=>A.s.ref==='T046'&&document.getElementById('busy').hidden);
 await click('undo');await p.waitForFunction(()=>A.s.ref==='F001');
 for(const id of ['DO017','DO005']){
  await click('ideas');await p.fill('#idea-q',id);await matches(1);
  await p.click('#idea-use');await p.waitForFunction(ref=>A.s.ref===ref&&document.getElementById('busy').hidden,id);
  assert.deepEqual(await p.evaluate(async()=>[A.s.ref,(await C.templateSettings(A.s.ref)).ref,A.s.actors.length]),[id,id,2]);
  await shot(p,'idea-use-'+id);
  await click('undo');await p.waitForFunction(()=>A.s.ref==='F001');
 }
 console.log('Reference index: counts, favorites, filters, links, privacy, offline, integrity, attribution, template/undo passed');
});
