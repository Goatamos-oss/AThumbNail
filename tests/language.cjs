'use strict';
// Deliberately skip the standard fixture's saved Chinese language.
// Exercise launch blocking, a deep link and the desktop file handshake.
require('./editor-page.cjs')(async({p,open,origin,assert,shot})=>{
 p.setDefaultTimeout(62000);
 const prompt=p.locator('#editor-language');
 const select=async (l,save=true)=>{
  await prompt.locator('input').setChecked(save);
  await prompt.locator('[data-locale="'+l+'"]').click();
  await prompt.waitFor({state:'hidden'});
  assert.equal(await p.evaluate(()=>document.documentElement.lang),l);
 };
 const ready=async()=>{
  await p.waitForFunction(()=>window.CoverStudio?.app?.s&&document.getElementById('busy').hidden);
  await p.evaluate(()=>{window.C=CoverStudio;window.A=C.app});
 };
 const prefs=()=>p.evaluate(()=>[localStorage.getItem('athumbnail.site.language'),localStorage.getItem('athumbnail.editor.language')]);
 const change=async(l,save=true)=>{await require('./workspace-controls.cjs').tool(p,'#change-language');await select(l,save)};
 await p.addInitScript(()=>{
  if(location.origin==='https://editor.athumbnail.invalid')localStorage.setItem('athumbnail.site.language','zh-CN');
 });
 await p.goto(origin+'/editor/index.html#F056');
 await prompt.waitFor();
 assert.equal(await prompt.locator('[aria-pressed=true]').count(),0);
 await p.keyboard.press('Escape');
 assert(await prompt.isVisible(),'a first launch requires a choice');
 for(const [width,height] of [[320,568],[568,320],[1440,880]]){
  await p.setViewportSize({width,height});
  assert(await prompt.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().bottom<=innerHeight));
 }
 await shot(p,'first-launch');
 await select('en');await ready();
 assert.equal(await p.evaluate(()=>C.i18n.text('5 项 · 左后右前')),'5 layers · Back to front');
 assert.equal(await p.evaluate(()=>C.i18n.text('1 项 · 左后右前')),'1 layer · Back to front');
 assert.equal(await p.evaluate(()=>A.s.ref),'F056');
 assert.deepEqual(await prefs(),['zh-CN','en']);
 assert.match(await p.innerText('#host'),/3D scene/);
 await p.click('[data-action=player-view][data-val=pose]');
 assert.match(await p.innerText('#properties'),/Pose Studio/i);
 assert.match(await p.innerText('#command'),/Export/);
 assert.equal(await p.evaluate(()=>C.gameUI.initial('gui-craft').title),'Crafting');
 await p.keyboard.press('Control+k');
 for(const [q,expected] of [['pose studio','Rotate joints & pose'],['Ender Dragon','Ender Dragon'],['末影龙','Ender Dragon'],['diamond sword','Diamond Sword'],['language','Language']]){
  await p.fill('#tool-query',q);
  assert.equal(await p.locator('#tool-list [aria-selected=true] b').first().textContent(),expected);
 }
 await p.keyboard.press('Enter');await prompt.waitFor();await p.keyboard.press('Escape');
 await prompt.waitFor({state:'hidden'});
 const name='镜头 · 换皮肤';
 await p.evaluate(()=>A.run('rename'));await p.fill('#doc-name',name);await p.keyboard.press('Enter');
 await p.waitForFunction(name=>A.s.name===name,name);
 const data=()=>p.evaluate(()=>JSON.stringify(A.s));
 const image=()=>p.evaluate(()=>C.exportCanvas(A.s,A.background,640,'cover').toDataURL());
 const state=await data(),pixels=await image();
 assert.equal(await p.textContent('#title'),name);
 const project=await p.evaluate(()=>JSON.stringify(C.serialise(A.s,true)));
 await change('zh-CN');
 assert.deepEqual(await prefs(),['zh-CN','zh-CN']);
 assert.match(await p.innerText('#host'),/3D 布景/);
 assert.match(await p.innerText('#properties'),/动作编排/);
 assert.equal(await p.evaluate(()=>C.gameUI.initial('gui-craft').title),'合成');
 assert.equal(await data(),state);
 assert((await image())===pixels,'Switching languages must not alter a single exported pixel');
 await change('en');assert.equal(await data(),state);
 await p.reload();await ready();
 assert(!await prompt.isVisible());
 assert.equal(await p.evaluate(()=>C.i18n.locale),'en');
 await change('en',false);
 assert.deepEqual(await prefs(),['zh-CN',null]);
 await p.addInitScript(()=>{
  window.sent=[];
  Object.defineProperty(window.chrome,'webview',{value:{addEventListener:()=>{},postMessage:id=>sent.push(id)}});
 });
 const ticket='f'.repeat(32);let requested=0;
 await p.route(origin+'/local/project/'+ticket,route=>{requested++;return route.fulfill({body:project,contentType:'application/octet-stream'})});
 await p.goto('about:blank');await p.goto(origin+'/editor/index.html#open-'+ticket);
 await prompt.waitFor();
 assert.equal(requested,0);assert.deepEqual(await p.evaluate(()=>sent),[]);
 assert.equal(await p.locator('#release-notice').count(),0);
 await select('en');await ready();
 await p.locator('#modal[open] #release-notice').waitFor();
 assert.match(await p.innerText('#modal-name'),/what['’]s new/i);
 const release=require('../editor/releases.js')[require('../package.json').version];
 assert((await p.innerText('#release-notice .release-points')).includes(release.items[0][1]));
 assert.equal(await p.evaluate(()=>A.s.name),name);
 assert.deepEqual(await p.evaluate(()=>sent),['desktop:language:en','project:done:'+ticket]);
 await shot(p,'release-notice-en');
 await p.click('#modal .cap [data-action=close]');
 await p.waitForFunction(()=>sent.includes('desktop:ready'));
 assert.equal(requested,1);
 assert.equal(await p.evaluate(()=>A.s.name),name);
 assert.deepEqual(await p.evaluate(()=>sent),['desktop:language:en','project:done:'+ticket,'desktop:ready']);
 await change('zh-CN');
 assert.equal(await p.evaluate(()=>sent.at(-1)),'desktop:language:zh-CN');
 await open('T031');assert.equal(await p.evaluate(()=>C.i18n.locale),'zh-CN');
 await p.addInitScript(()=>{
  const key='athumbnail.editor.language';
  const get=Storage.prototype.getItem,set=Storage.prototype.setItem;
  Storage.prototype.getItem=function(k){if(k===key)throw new Error('storage disabled');return get.call(this,k)};
  Storage.prototype.setItem=function(k,v){if(k===key)throw new Error('storage disabled');return set.call(this,k,v)};
 });
 await p.reload();await prompt.waitFor();await select('en');await ready();
 assert.equal(await p.evaluate(()=>C.i18n.locale),'en');
 console.log('Independent language preferences, deep links, search, project pixels, Windows hand-off and blocked storage passed');
},{firstLaunch:true});
