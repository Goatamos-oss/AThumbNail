'use strict';
const {version,windowsRevision}=require('../package.json');
require('./editor-page.cjs')(async({p,open,assert,shot,origin})=>{
 await p.addInitScript(build=>{
  if(location.origin!=='https://editor.athumbnail.invalid')return;
  localStorage.setItem('athumbnail.seenRelease.v1',JSON.stringify([build]));
  Object.defineProperty(window.chrome,'webview',{value:{addEventListener(){},postMessage(){}}});
 },version+'.'+windowsRevision);
 const start=async()=>{await open('my-projects');await p.waitForSelector('#project-new')};
 const home=async()=>{
  await p.click('#host .brand');await p.click('#creator-home [data-cmd="do:library"]:visible');
  await p.waitForSelector('#project-new');
 };
 const fresh=async()=>{
  await p.click('#project-new');
  await p.click('#new-formats [data-ratio="16:9"]');
  await p.click('#modal [data-action=begin-2d]');
  await p.waitForFunction(()=>!A.projectHome.visible&&!A.s.ref);
 };
 const tile=p.locator('#project-home [data-project-id]');
 const pick=async n=>{
  await tile.nth(n).click();
  await p.waitForFunction(()=>document.getElementById('project-message')?.innerText||(!A.projectHome.visible&&document.querySelector('#busy').hidden));
  assert.equal(await p.evaluate(()=>document.getElementById('project-message')?.innerText||''),'');
 };
 const setName=n=>p.evaluate(k=>A.change(()=>A.s.name=k),n);
 const count=n=>p.waitForFunction(n=>document.querySelectorAll('#project-home [data-project-id]').length===n,n);
 const current=()=>p.evaluate(()=>[A.s.name,A.s.ref,A.projects.id]);
 await start();
 assert.equal(await tile.count(),0);
 await shot(p,'project-home-empty');
 await p.click('#project-new');
 for(const ratio of ['16:9','4:3','1:1','9:16','3:4']){
  await p.click('#new-formats [data-ratio="'+ratio+'"]');
  assert.equal(await p.inputValue('#new-ratio'),ratio);
  assert.equal(await p.getAttribute('#new-formats [aria-pressed=true]','data-ratio'),ratio);
  assert.equal(await p.locator('.start-layout.cropped').count(),Number(ratio!=='16:9'));
 }
 await shot(p,'project-choose-size');
 await p.keyboard.press('Escape');
 await p.waitForSelector('#project-new');
 assert.equal(await tile.count(),0);
 await p.click('#project-new');await p.click('#new-formats [data-ratio="4:3"]');
 await p.click('#modal [data-action=begin-3d]');
 await p.waitForSelector('#world-source');
 assert.equal(await p.evaluate(()=>document.getElementById('world-source').intent.platformRatio),'4:3');
 await p.keyboard.press('Escape');await p.waitForSelector('#project-new');
 assert.equal(await tile.count(),0);
 await fresh();
 await p.evaluate(()=>A.useTemplate('T046'));
 await p.waitForFunction(()=>A.s.ref==='T046'&&A.frame&&document.getElementById('busy').hidden);
 await p.waitForTimeout(250);
 await setName('夜行 & "foo"');await home();await count(1);
 const first=await current();
 assert.equal(await tile.first().locator('strong').innerText(),first[0]);
 assert.equal(await tile.locator('strong img').count(),0);
 assert((await tile.locator('img').first().getAttribute('src')).startsWith('data:image/'));
 await p.keyboard.press('Escape');
 assert.deepEqual(await current(),first);
 assert.equal(await p.isDisabled('#undo'),false);
 await home();await fresh();
 assert.equal(await p.isDisabled('#undo'),true);
 await setName('封面 B');
 const second=await current();assert.notEqual(first[2],second[2]);
 await home();await count(2);
 await p.fill('#project-filter','封面 b');await count(1);
 await p.keyboard.press('Escape');await count(2);
 await pick(1);assert.deepEqual(await current(),first);
 assert.equal(await p.isDisabled('#undo'),true);
 await setName('夜行 A');await home();await count(2);
 await p.locator('.project-copy').first().click();
 await count(3);
 assert.match(await tile.first().innerText(),/副本/);
 await start();await count(3);
 assert.deepEqual(await current(),['夜行 A','T046',first[2]]);
 await pick(2);assert.deepEqual(await current(),second);
 await home();await count(3);
 await p.click('#project-new');await p.click('#new-formats [data-ratio="9:16"]');
 await p.click('[data-action=begin-2d]');
 await p.waitForFunction(()=>A.s.platformRatio==='9:16'&&!A.projectHome.visible);
 await p.evaluate(()=>A.useTemplate('P001'));
 await p.waitForFunction(()=>A.s.ref==='P001'&&document.getElementById('busy').hidden);
 await p.waitForTimeout(330);
 await home();await count(4);
 assert.equal(await tile.first().locator('.project-art b').innerText(),'9:16');
 await shot(p,'project-home-full');
 for(const [w,h] of [[320,568],[667,375],[1040,700],[1440,900]]){
  await p.setViewportSize({width:w,height:h});
  assert(await p.evaluate(()=>[...document.querySelectorAll('#project-home,.projects-scroll')].every(el=>el.scrollWidth<=el.clientWidth+1)),'overflow at '+w);
  if(w===320)await shot(p,'project-home-phone');
 }
 await p.click('#project-home [data-choose-language]');await p.click('[data-locale=en]');
 await p.waitForFunction(()=>document.getElementById('projects-title').innerText==='Projects');
 await shot(p,'project-home-en');
 await p.click('#project-return');
 await p.evaluate(async()=>{
  const s=C.template('T005');s.name='Older draft';await C.draft(C.serialise(s,true));
 });
 await start();await count(5);
 assert.equal((await current())[0],'Older draft');
 await fresh();await setName('after migration');await home();await count(6);
 await p.fill('#project-filter','older draft');await count(1);await pick(0);
 assert.equal((await current())[0],'Older draft');
 // A concurrent editor writes the same ID in between our reads. Both copies survive.
 await p.evaluate(async()=>{
  const last=await C.projectShelf.last();
  last.data.project.name='Other window';
  await C.projectShelf.save({...last.card,name:'Other window'},last.data);
  A.change(()=>A.s.name='This window');
  await A.flushDraft();
 });
 await home();await count(7);
 assert(await tile.getByText('Other window').count());assert(await tile.getByText('This window').count());
 await p.click('#project-return');
 const before=await current();
 await p.evaluate(()=>{C.projectShelf.save=async()=>{throw Error('No space')};A.change(()=>A.s.name='Unsaved')});
 await p.click('#host .brand');await p.click('#creator-home [data-cmd="do:library"]:visible');
 await p.waitForFunction(()=>document.getElementById('toast').innerText==='No space');
 assert(!await p.isVisible('#project-home'));
 assert.equal((await current())[2],before[2]);
 console.log('Project library: format picker, cancel, create, IDs, separate undo, reopen, duplicate, portrait, search, languages, draft migration, conflict and failed save passed');
});
