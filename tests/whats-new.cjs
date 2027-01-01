'use strict';
const {version,windowsRevision}=require('../package.json');
const releases=require('../editor/releases.js');
const key='athumbnail.seenRelease.v1',build=version+'.'+windowsRevision;
// editor-page serves local fixtures and rejects unexpected requests, including update checks.
require('./editor-page.cjs')(async({p,open,origin,assert,shot})=>{
 const notice=p.locator('#modal[open] #modal-body #release-notice');
 const seen=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)||'[]'),key);
 const ready=async()=>{
  await p.waitForFunction(()=>sent.includes('desktop:ready'));
  assert.deepEqual(await p.evaluate(()=>sent),['desktop:language:zh-CN','desktop:ready']);
  assert.equal(await notice.count(),0);
 };
 const home=async()=>{
  await ready();
  await p.locator('#creator-home [data-cmd="do:resume"]:visible').first().waitFor();
  assert.equal(await p.isVisible('#new-ratio'),false);
 };
 const automatic=async()=>{
  await open('updates');
  await notice.waitFor();
  assert.deepEqual(await p.evaluate(()=>sent),['desktop:language:zh-CN']);
  assert.equal(await p.locator('dialog[open]').count(),1);
  assert.equal(await p.isVisible('#project-home'),false);
  assert.equal(await p.locator('#new-ratio,#world-load-size').count(),0);
  assert.match(await p.innerText('#modal-name'),/更新公告/);
  assert.equal(await p.inputValue('#notice-version'),version);
  assert.equal(await notice.locator('.release-meta b').innerText(),'v'+version);
 };

 // A browser visiting the same origin has no native bridge. Opening the notes
 // manually must not consume the first Windows launch in this profile.
 await open('');
 await p.waitForSelector('#new-formats');
 assert.equal(await notice.count(),0);
 await p.keyboard.press('Escape');
 await p.evaluate(()=>A.run('whats-new'));
 await notice.waitFor();
 await p.click('#modal-actions [data-action=close]');
 assert.deepEqual(await seen(),[]);

 await p.addInitScript(()=>{
  window.sent=[];
  Object.defineProperty(window.chrome,'webview',{value:{addEventListener(){},postMessage:id=>sent.push(id)}});
 });
 await open('F056');await ready();
 assert.equal(await p.evaluate(()=>A.s.ref),'F056');
 assert.equal(await p.isVisible('#project-home'),false);
 await p.goto(origin+'/editor/index.html?embedded=1');await ready();
 assert.equal(await p.isVisible('#project-home'),false);
 assert.deepEqual(await seen(),[]);

 await automatic();
 const points=notice.locator('.release-points li');
 assert.equal(await points.count(),releases[version].items.length);
 assert((await points.first().innerText()).includes(releases[version].items[0][0]));
 await shot(p,'release-notice-zh');
 const details=notice.locator('details').first();
 await details.locator('summary').click();
 assert((await details.innerText()).includes(releases[version].details[0][0]));
 await p.selectOption('#modal-actions #notice-version','0.6.15');
 assert.equal(await notice.locator('h2').innerText(),releases['0.6.15'].title[0]);
 await p.selectOption('#notice-version','0.5.0');
 assert.equal(await notice.locator('h2').innerText(),releases['0.5.0'].title[0]);
 assert.equal(await details.count(),0);
 assert((await points.first().innerText()).includes(releases['0.5.0'].items[0][0]));
 await p.click('#modal-actions [data-action=close]');await ready();
 assert.deepEqual(await seen(),[build]);
 await open(null);await home();
 await p.locator('#creator-home [data-cmd="do:resume"]:visible').first().click();
 await p.click('#desk-more');await p.click('#desk-menu [data-action=whats-new]');
 await notice.waitFor();assert.equal(await p.inputValue('#notice-version'),version);
 await p.keyboard.press('Escape');
 assert.deepEqual(await seen(),[build]);

 // A different Windows revision must still show its notes on a restored draft.
 const other=version+'.'+(windowsRevision===0?1:0);
 await p.evaluate(async({key,other})=>{
  const s=C.template('T046');s.name='未完成的草稿';
  await C.draft(C.serialise(s,true));
  localStorage.setItem(key,JSON.stringify([other]));
 },{key,other});
 await automatic();
 assert.equal(await p.evaluate(()=>A.s.name),'未完成的草稿');
 await p.keyboard.press('Escape');await ready();await open(null);await home();
 await p.locator('#creator-home [data-cmd="do:resume"]:visible').first().click();
 assert.equal(await p.locator('dialog[open]').count(),0);
 assert.deepEqual(await p.evaluate(async()=>[A.s.ref,(await C.draft()).project.name]),['T046','未完成的草稿']);
 assert.deepEqual((await seen()).sort(),[other,build].sort());
 await open(null);await home();
 assert.equal(await p.evaluate(()=>A.s.name),'未完成的草稿');

 // Resuming a saved world needs the original ZIP after the home screen.
 await p.evaluate(async k=>{
  const s=C.emptyProject(),file=await C.registerImage(C.canvas(64,36).toDataURL());
  Object.assign(s.background,{kind:'world',name:'Forest',file,view:{workspace:'3d',opt:{at:[1,2,3]}}});
  await C.draft(C.serialise(s,true));
  localStorage.setItem(k,'{broken');
 },key);
 await automatic();
 await p.mouse.click(4,4);await ready();await open(null);await home();
 await p.locator('#creator-home [data-cmd="do:resume"]:visible').first().click();
 await p.waitForSelector('#world-load-size');
 assert.deepEqual(await p.evaluate(()=>document.getElementById('world-load-size').resumeView.opt.at),[1,2,3]);
 assert.deepEqual(await seen(),[build]);

 // Denied preferences must not trap the user in the loading screen.
 await p.addInitScript(k=>{
  for(const name of ['getItem','setItem']){
   const original=Storage.prototype[name];
   Storage.prototype[name]=function(id,...args){
    if(id===k)throw new DOMException('Storage blocked','SecurityError');
    return original.call(this,id,...args);
   };
  }
 },key);
 await open(null);
 if(await notice.isVisible())await p.keyboard.press('Escape');
 await home();await p.locator('#creator-home [data-cmd="do:resume"]:visible').first().click();await p.waitForSelector('#world-load-size');
 console.log('PASS Windows release notes, repeat launches, manual access, templates, embedded editor, drafts, world reconnect and blocked storage');
});
