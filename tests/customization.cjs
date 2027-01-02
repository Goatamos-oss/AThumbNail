'use strict';
const fixture=require('./style-fixture.cjs');
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,assert,origin,shot})=>{
 const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('athumbnail.appearance.v2')));
 const view=()=>p.evaluate(()=>[document.documentElement.dataset.ui,document.documentElement.dataset.palette]);
 const show=()=>ui.tool(p,'#appearance');
 await p.addInitScript(origin=>{
  if(location.origin!==origin||localStorage.getItem('athumbnail.appearance.v2'))return;
  localStorage.setItem('athumbnail.appearance.v2',JSON.stringify({layout:'frost',palette:'cinema'}));
  localStorage.setItem('athumbnail.app-icon.v1','ink');
 },origin);
 await open('T005');
 assert.deepEqual(await view(),['studio','tide']);
 assert.equal(await p.getAttribute('link[rel=icon]','href'),'icon.svg');
 assert.equal((await saved()).layout,'frost');
 assert.deepEqual(await p.evaluate(async v=>{
  const I=window.athInterface,ok=await I.accept(v),bad=structuredClone(v);
  bad.decoration.pack.icons.ink=['javascript:foo','#ffff00'];
  return [I.member(v),I.member({...v,decoration:ok}),await I.accept({...v,id:123}),await I.accept(bad),
   I.canApply({palette:'mint',layout:'studio'},{supporter:true}),I.owner({...v,decoration:ok})];
 },fixture(-99188)),[false,false,null,null,false,'']);
 const clean=await p.evaluate(()=>JSON.stringify(A.s));
 await show();
 const enabled=(attr)=>p.locator('['+attr+']:not([data-locked])').evaluateAll((bs,attr)=>bs.map(b=>b.getAttribute(attr)),attr);
 assert.deepEqual(await enabled('data-theme'),['studio','ore-plus','classic']);
 assert.deepEqual(await enabled('data-palette-pick'),['parchment','tide','paper','porcelain']);
 assert.deepEqual(await enabled('data-app-icon'),['glacier','apricot','jade','cobalt']);
 assert.ok(await p.isHidden('.skin-pickers'));
 const check=async()=>{
  assert.ok(await p.isDisabled('#skin-apply'));
  assert.ok(await p.isDisabled('#skin-export'));
  assert.equal(await p.getAttribute('#skin-share','href'),null);
 };
 await p.click('[data-theme=end]');await check();await p.click('[data-theme=classic]');
 await p.click('[data-app-icon=graduation]');await check();await p.click('[data-app-icon=apricot]');
 await p.click('[data-palette-pick=marquee]');await check();
 assert.ok(await p.isDisabled('#skin-intro'));
 const r=await p.evaluate(()=>C.themeSpec.portable({...C.themeSpec.defaults(),layout:'frost',palette:'glacier'}));
 await p.setInputFiles('#skin-file',{name:'test.theme.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(r))});
 await p.waitForFunction(()=>!document.getElementById('skin-import').disabled);
 await check();await p.keyboard.press('Escape');
 assert.equal((await saved()).layout,'frost');assert.deepEqual(await view(),['studio','tide']);
 await show();await shot(p,'free-appearance');
 await p.click('[data-theme=ore-plus]');await p.click('[data-palette-pick=paper]');
 await p.click('[data-app-icon=jade]');await p.fill('#skin-strength','0');await p.click('#skin-apply');
 await p.waitForSelector('#modal',{state:'hidden'});
 assert.equal(await p.evaluate(()=>JSON.stringify(A.s)),clean);
 await open('T005');assert.deepEqual(await view(),['ore-plus','paper']);
 assert.equal(await p.getAttribute('html','data-motion'),'false');
 assert.equal(await p.getAttribute('link[rel=icon]','href'),'assets/icon-jade.png');
 console.log('PASS free appearance, private-session validation, imported previews, no saved setting or project loss');
});
