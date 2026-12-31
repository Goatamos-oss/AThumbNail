'use strict';
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 p.setDefaultTimeout(18000);
 await open('');
 await p.locator('[data-action="begin-3d"]:visible').first().click();
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.frame?.pic&&!f.frame.live&&
  f.presented===f.seq&&!f.inFlight&&!f.loading});
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);await ready();
await p.click('#camera-add');await p.click('[data-action="finder-pane"][data-val="stage"]');await ready();
await shot(p,'tree-main');
await p.click('[data-shelf="mob"]');await p.click('[data-add="mob-pig"]');const point=await p.locator('#worldview').boundingBox();
await p.mouse.click(point.x+point.width*.72,point.y+point.height*.81);await ready();
await p.click('#scene-tree [data-tree-action=manage]');await p.click('#scene-tree [data-tree-action=rename]');await p.fill('.tree-edit input','飞天猪');await p.keyboard.press('Enter');await ready();await shot(p,'tree-pig');

 const pig=await p.evaluate(()=>f.staging.id());
 const button=(k,id='')=>p.locator((id?'[data-tree-id="'+id+'"] ':'#scene-tree ')+'[data-tree-action="'+k+'"]').first();
 const hit=()=>p.evaluate(()=>f.hitBoxes.map(x=>x.uid).sort());
 const both=['hero',pig].sort();
 const entry=id=>button('pick',id);
 const click=async(k,id)=>{await button(k,id).click();await ready()};
 const context=async(el,key)=>{
  await el.click({button:'right'});await p.click('[data-layer-command="'+key+'"]');await ready();
 };
 await context(entry('hero'),'hide-others');assert.deepEqual(await hit(),['hero']);
 assert.notEqual(await p.evaluate(k=>f.objects[k].output,pig),false);
 await context(entry('hero'),'hide-others');assert.deepEqual(await hit(),both);
 await context(p.locator('#space-track [data-entry=hero]'),'lock-others');
 assert(await p.evaluate(k=>f.objects[k].locked,pig));
 await context(entry('hero'),'unlock-all');assert(!await p.evaluate(k=>f.objects[k].locked,pig));
 assert.deepEqual(await hit(),both);
 await entry('hero').click({modifiers:['Shift']});assert.deepEqual(await p.evaluate(()=>f.staging.ids().sort()),both);
 await button('manage').click();await button('group').click();await p.fill('.tree-edit input','前排');await p.keyboard.press('Enter');await ready();
 assert.equal(await p.locator('[data-branch="group:前排"] [data-tree-id]').count(),2);
 await click('locked','hero');
 await entry('hero').click();assert(await p.locator('#stand-flip').isDisabled());
 const at=await p.evaluate(()=>f.stands.map(x=>x.at));
 await p.keyboard.press('ArrowLeft');await p.keyboard.press('Delete');
 assert.deepEqual(await p.evaluate(()=>f.stands.map(x=>x.at)),at);
 await click('solo');assert.deepEqual(await hit(),['hero']);
 assert.deepEqual(await p.evaluate(()=>f.cameras.output().delivery&&C.sceneFlags(f.cameras.output()).solo||[]),[]);
 await click('unsolo');assert.deepEqual(await hit(),both);
 await click('editor','hero');assert.deepEqual(await hit(),[pig]);
 await entry(pig).click();await button('manage').click();await click('keep');assert(await p.evaluate(id=>f.objects[id].keep,pig));
 await click('editor','hero');await click('output',pig);assert.deepEqual(await hit(),both);
 const first=await p.evaluate(()=>f.cameras.active());
 await click('shot','hero');await p.click('#camera-add');await ready();
 const second=await p.evaluate(()=>f.cameras.active());assert.notEqual(first,second);
 const visible=()=>p.evaluate(()=>{
  const v=C.sceneDraft(f.cameras.output(),f.frame.cam,f.frame.light);
  return v.stage.filter(p=>C.sceneVisible(v,p.id)).map(p=>p.id).sort()
 });
 assert.deepEqual(await visible(),['hero']);
 await p.selectOption('#camera-active',first);await ready();assert.deepEqual(await visible(),[]);
 await p.selectOption('#camera-active',second);await ready();
 await p.click('[data-action="finder-pane"][data-val="stage"]');
 await entry('hero').click();await p.evaluate(async()=>{f.opt.distance=50;await f.render()});await ready();
 assert(await p.evaluate(()=>{
  const pins=document.querySelector('#camera-pins'),first=pins.querySelector('[data-shot-id]');
  f.cameras.paint(true);
  return !pins.hasAttribute('hidden')&&first?.isConnected&&first.hasAttribute('transform')&&pins.querySelectorAll('[data-shot-id]').length===2;
 }),'Camera gizmos follow the view without losing their click target');
 await p.keyboard.press('f');await ready();assert(await p.evaluate(()=>f.opt.distance<15));
 await click('editor','hero');await shot(p,'outliner');
 await ui.choose(p,'#world-output','1280');await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.view&&A.frame?.boxes.some(x=>x.uid==='hero'));
 const state=await p.evaluate(()=>{
  C.validateScene(A.s);
  const v=A.s.background.view,r=structuredClone(v);
  r.objects.hero.except=[{}];const good=!C.validStage(r);
  return {ids:A.frame.boxes.map(x=>x.uid),rig:v.cameraRig.items.length,good,active:v.cameraRig.active,
   editor:v.objects.hero.editor,locked:v.objects.hero.locked,group:v.objects.hero.group};
 });
 assert.deepEqual(state,{ids:['hero'],rig:2,good:true,active:second,editor:false,locked:true,group:'前排'});
 await p.evaluate(()=>A.run('reframe'));await ready();
 assert.deepEqual(await hit(),[pig]);
 console.log('Outliner: multi-select, group, lock, F, solo, editor vs output, two cameras, validation, 2D and reframe OK');
});
