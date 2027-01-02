'use strict';
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,shot,assert})=>{
 p.setDefaultTimeout(42000);
 const ready=()=>p.waitForFunction(()=>A.space?.frame?.pic&&!A.space.loading&&A.space.presented===A.space.seq&&!A.space.inFlight);
 const esc=()=>p.keyboard.press('Escape');
 const view=()=>p.evaluate(()=>JSON.stringify([A.space.opt,A.space.stands,A.space.draft.actors,A.space.draft.labels]));
 const show=async()=>{
  if(await p.isVisible('#space-more'))await p.click('#space-more');
  await p.click('[data-action=appearance]:visible');
 };
 await open('');await p.click('[data-action=begin-3d]');
 await p.click('[data-action=choose-world][data-val=orchard]');await ready();
 await p.evaluate(()=>{window.scene=A.space;window.view=document.getElementById('worldview');window.rig=A.space.cameras});
 const state=await view();
 const intact=async()=>{
  assert.equal(await p.evaluate(()=>A.space===scene&&A.space.cameras===rig&&document.getElementById('worldview')===view),true);
  assert.equal(await view(),state);
  for(const key of ['#world-output','#accept-view','#save-view','#flight-keys','#camera-rack','#worldview'])assert.equal(await p.locator(key).count(),1,key);
 };
 await p.focus('#worldview');await p.keyboard.press('?');await p.waitForSelector('#space-tips:visible');
 assert(await p.isVisible('#flight-config')&&await p.isVisible('#preview-quality'));
 await esc();await p.focus('#worldview');await p.keyboard.press('Tab');
 await p.waitForSelector('#space-editor.immersive');
 for(const el of ['.space-top','.space-inspector','.space-library','#weather','#space-track'])assert(!await p.isVisible(el),el);
 await shot(p,'desk-world-focus');await p.keyboard.press('Tab');await ready();await intact();
 await p.click('#space-extra');await p.click('#desk-immersive');await esc();
 await p.waitForSelector('#space-editor:not(.immersive)');
 await p.click('#space-output-opts');await p.focus('#world-output');
 await p.keyboard.press('Tab');assert(!await p.isVisible('#space-editor.immersive'));
 await esc();await intact();
 await show();
 for(const name of ['classic','studio','ore','frost','paper','ore-plus','end','pop','studio']){
  await p.click('[data-theme="'+name+'"]');await intact();
  assert.equal(await p.isVisible('#space-more'),!['classic','ore','ore-plus'].includes(name));
  const counts=await p.evaluate(()=>[...document.querySelectorAll('#scene-tree summary button')].filter(b=>b.offsetHeight).map(b=>{
   const row=b.closest('summary').getBoundingClientRect(),box=b.getBoundingClientRect();
   return box.top>=row.top-.5&&box.bottom<=row.bottom+.5;
  }));
  assert(counts.length&&counts.every(Boolean),name+' group count overlaps the next object');
 }
 await p.click('[data-theme=classic]');await esc();
 assert.equal(await p.getAttribute('html','data-ui'),'studio');
 await ready();await intact();
 await show();await p.click('[data-theme=classic]');await p.click('#skin-apply');await ready();await intact();
 assert(await p.isVisible('#space-editor #world-output'));
 await show();await p.click('[data-theme=frost]');await p.click('#skin-apply');await ready();await intact();
 assert(await p.isVisible('#space-output-opts'));
 await p.click('#space-project');assert(await p.isVisible('#space-menu [data-action=space-save]'));await esc();
 await p.click('#space-more');await p.click('#space-menu [data-choose-language]');await p.click('[data-locale=en]');
 await ready();await intact();
 await shot(p,'desk-world-frost');
 for(const [width,height] of [[1366,768],[1024,660],[768,900],[680,395],[390,844],[320,660]]){
  await p.setViewportSize({width,height});await p.waitForTimeout(190);
  const covered=await p.evaluate(()=>{
   const buttons=['#accept-view','#space-project','#space-more','#save-view','#space-output-opts','#desk-keys','#space-focus','#stage-snap'];
   return buttons.filter(id=>{
    const b=document.querySelector(id),r=b?.getBoundingClientRect();
    return !b?.offsetWidth||!b.contains(document.elementFromPoint(r.left+r.width*.5,r.top+r.height*.5));
   });
  });
  if(width===390||width===680||width===768||covered.length)await shot(p,'desk-world-'+width);
  assert.deepEqual(covered,[],'World commands not available at '+width);
  if(width<=680){
   const dock=p.locator('#space-dock');
   assert(await dock.isVisible());
   assert.match(await dock.innerText(),/Properties/);
   await dock.locator('[data-dock=assets]').click();
   assert(await p.isVisible('#space-shelf'));
   assert((await p.locator('#space-shelf').boundingBox()).height>65);
   await dock.locator('[data-dock=properties]').click();
   assert(await p.isVisible('#finder-pane'));
   assert(!await p.isVisible('#space-shelf'));
   await dock.locator('[data-dock=assets]').click();
  }
 }
 await p.setViewportSize({width:1440,height:900});await ready();
 await ui.choose(p,'#world-output','1280');
 await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.view&&document.getElementById('busy').hidden);
 assert.equal(await p.locator('#space-menu,#space-output-menu,#space-tips,#space-tools-menu').count(),0);
 assert(await p.isVisible('#thumbnail-review #review-image'));
 console.log('PASS 3D controls, keyboard, switching styles live, camera continuity, mobile access and 2D return');
},{supporter:true});
