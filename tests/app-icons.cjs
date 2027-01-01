'use strict';
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,assert,shot,origin})=>{
 await p.addInitScript(origin=>{
  if(location.origin!==origin)return;
  window.sent=[];
  Object.defineProperty(window.chrome,'webview',{value:{addEventListener(){},postMessage:value=>sent.push(value)}});
 },origin);
 const show=()=>ui.tool(p,'#appearance');
 const saved=()=>p.evaluate(()=>localStorage.getItem('athumbnail.app-icon.v1'));
 const sent=()=>p.evaluate(()=>window.sent.filter(s=>s.startsWith('desktop:icon:')));
 const icon=()=>p.getAttribute('link[rel=icon]','href');
 await open('T005');
 const project=await p.evaluate(()=>JSON.stringify(A.s));
 await show();
 const choices=p.locator('[data-app-icon]');
 assert.equal(await choices.count(),12);
 const files=await choices.evaluateAll(async buttons=>Promise.all(buttons.map(async b=>{
  const img=b.querySelector('img');await img.decode();return [b.dataset.appIcon,img.naturalWidth,img.naturalHeight,img.src];
 })));
 assert.equal(new Set(files.map(a=>a[3])).size,12);
 for(const [name,width,height] of files){
  assert.deepEqual([width,height],[128,128]);
  await p.click('[data-app-icon="'+name+'"]');
  assert.equal(await icon(),'assets/icon-'+name+'.png');
 }
 await shot(p,'choose-icon');
 assert.deepEqual(await sent(),[]);
 await p.keyboard.press('Escape');
 assert.equal(await icon(),'icon.svg');assert.equal(await saved(),null);
 await p.keyboard.press('Control+k');await p.fill('#tool-query','软件图标');await p.keyboard.press('Enter');
 await p.waitForSelector('#app-icon-picker');
 await p.click('[data-app-icon=christmas]');await p.click('#skin-apply');
 await p.waitForSelector('#modal',{state:'hidden'});
 assert.deepEqual(await sent(),['desktop:icon:christmas']);assert.equal(await saved(),'christmas');
 assert.equal(await p.evaluate(()=>JSON.stringify(A.s)),project);
 await open('T005');
 assert.equal(await p.getAttribute('#host .brand img','src'),'assets/icon-christmas.png');
 assert.equal(await icon(),'assets/icon-christmas.png');assert.deepEqual(await sent(),['desktop:icon:christmas']);
 await p.click('#host .brand');await p.click('#creator-home [data-cmd="do:library"]:visible');await p.waitForSelector('#project-new');
 assert.equal(await p.getAttribute('.projects-brand img','src'),'assets/icon-christmas.png');
 await p.click('#projects-look');await p.waitForSelector('#app-icon-picker');
 await p.click('[data-theme=classic]');await p.click('#skin-apply');
 assert.equal(await saved(),'christmas');
 await p.click('#projects-look');await p.click('#app-icon-default');await p.click('#skin-apply');
 assert.equal(await icon(),'icon.svg');assert.equal(await saved(),'default');
 assert.deepEqual(await sent(),['desktop:icon:christmas','desktop:icon:default']);
 assert.equal(await p.getAttribute('.projects-brand img','src'),'icon.svg');
 await p.evaluate(()=>localStorage.setItem('athumbnail.app-icon.v1','../untrusted.ico'));await open('T005');
 assert.equal(await icon(),'icon.svg');assert.deepEqual(await sent(),[]);
 console.log('PASS 12 app icons, project and theme isolation, no native preview changes, cancel, persist, restore and invalid key');
},{supporter:true});
