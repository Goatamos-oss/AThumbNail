'use strict';
const ui=require('./workspace-controls.cjs');
const fs=require('node:fs/promises');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 const press=name=>p.locator('[data-action="'+name+'"]:visible').first().click();
 const get=()=>p.evaluate(()=>structuredClone(A.currentPlayer()));
 const choose=async id=>{
  await p.locator('[data-head-key="'+id+'"]').click();
  await p.waitForSelector('#head-apply:enabled');
 };
 const ready=()=>p.waitForFunction(()=>A.space?.frame?.pic&&A.space.seq===A.space.presented&&!A.space.loading);
 const waitApply=async()=>{
  await p.click('#head-apply:enabled');
  await p.waitForSelector('#head-picker',{state:'detached'});
 };
 await open('F001');
 await p.click('#properties [data-action=player-view][data-val=gear]');await press('gear');const base=await get();
 await press('head-picker');
 await p.waitForSelector('#head-apply:enabled');
 await p.waitForFunction(()=>[...document.querySelectorAll('.head-grid button canvas')].slice(0,12)
  .every(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v)));
 await p.click('[data-head-filter="skull"]');
 assert.equal(await p.locator('[data-head-key]').count(),7);
 await p.click('[data-head-filter="easter"]');
 await choose('block/end_rod');
 assert.ok(await p.isChecked('#head-vanilla'));
 const draw=()=>p.evaluate(()=>document.querySelector('#head-preview').toDataURL());
 const horn=await draw();await p.uncheck('#head-vanilla');await p.waitForSelector('#head-apply:enabled');
 assert.notEqual(await draw(),horn);
 await p.check('#head-vanilla');await p.waitForSelector('#head-apply:enabled');
 assert.equal(await draw(),horn);
 const r=await p.locator('#head-preview').boundingBox();
 await p.mouse.move(r.x+25,r.y+100);await p.mouse.down();
 await p.mouse.move(r.x+102,r.y+100,{steps:5});await p.mouse.up();
 await p.waitForFunction(before=>document.querySelector('#head-preview').toDataURL()!==before,horn);
 await p.keyboard.press('Escape');assert.deepEqual(await get(),base);
 await press('head-picker');
 await p.waitForSelector('#head-apply:enabled');
 for(const [input,key] of [['南瓜头','block/carved_pumpkin'],['minecraft:ender_pearl','item/ender_pearl'],
  ['minecraft:creeper_head','block/creeper_head'],['diamond_sword','item/diamond_sword'],['mdz','block/end_rod'],['独角兽','block/end_rod']]){
  await p.fill('#head-query',input);
  assert.equal(await p.locator('[data-head-key]').first().getAttribute('data-head-key'),key);
 }
 await p.fill('#head-query','');
 await choose('block/end_rod');await shot(p,'head-picker');await waitApply();
 assert.equal((await get()).headItem.key,'block/end_rod');
 assert.deepEqual((await get()).armor,base.armor);
 await p.locator('[data-field="a.headItem.vanilla"]').uncheck();
 assert.equal((await get()).headItem.vanilla,false);
 await p.keyboard.press('Control+z');
 await p.waitForFunction(()=>A.actor().headItem?.vanilla===true);
 assert.equal(await p.evaluate(()=>A.tab),'gear');
 const fine=p.locator('#choices details[data-id="头饰微调"]');
 await fine.locator('summary').click();
 const input=key=>fine.locator('input[type=number][data-field="a.headItem.'+key+'"]');
 await input('scale').fill('135');await input('scale').press('Tab');
 assert.equal((await get()).headItem.scale,135);
 await fine.locator('[data-field="a.headItem.glint"]').check();
 await p.keyboard.press('Control+z');
 await p.waitForFunction(()=>!A.actor().headItem.glint);
 assert.ok(await fine.evaluate(el=>el.open),'fine tuning stays open');
 await p.keyboard.press('Control+y');await p.waitForFunction(()=>A.actor().headItem.glint);
 await press('head-reset');assert.equal((await get()).headItem.scale,100);assert.equal((await get()).headItem.glint,true);
 const round=await p.evaluate(async()=>{
  const a=A.actor(),W=C.workshop;
  const local=C.captureCharacter(a,'头饰');
  const card=W.decode(W.encode(W.create('character','头饰','',local)));
  const template=W.decode(W.encode(W.create('template','模板','',A.s)));
  const restored=await C.restore(structuredClone(C.serialise(A.s,true)));
  const match=q=>JSON.stringify(q.headItem)===JSON.stringify(a.headItem);
  const bad=['vanilla','scale','key','extra'].every(field=>{
   const q=structuredClone(restored);
   q.actors[0].headItem[field]=({vanilla:'yes',scale:10000,key:'item/../../secret',extra:'private'})[field];
   try{C.validateScene(q);return false}catch{return true}
  });
  return [match(card.data.look),match(template.data.actors[0]),match(restored.actors[0]),bad];
 });
 assert.deepEqual(round,[true,true,true,true]);
 await p.click('#properties [data-action=player-view][data-val=pose]');await press('pose-studio');await p.waitForSelector('#rig-canvas[data-ready=yes]');
 // Canvas2D can switch between hardware and software anti-aliasing on readback.
 // Compare completed frames, allowing for fractional-pixel edges.
 const rig=async()=>{
  await p.waitForSelector('#rig-canvas[data-ready=yes]');
  return p.evaluate(()=>{
   const c=document.querySelector('#rig-canvas'),data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   if(!window.baseline){window.baseline=data;return 0}
   if(data.length!==baseline.length)throw Error('Pose window resized');
   let delta=0;
   for(let i=0;i<data.length;i++)delta+=Math.abs(data[i]-baseline[i]);
   return delta/data.length;
  });
 };
 await rig();await p.uncheck('#rig-gear');
 const hidden=await rig();assert.ok(hidden>3);
 await p.check('#rig-gear');
 assert.ok(await rig()<hidden*.12,'gear restored');
 await p.click('#modal-actions [data-action=close]');
 await press('head-clear');assert.deepEqual(await get(),base);
 // A PNG remains local, survives remapping and is rejected by public drafts.
 await press('head-picker');
 const uri=await p.evaluate(()=>C.tex('item/diamond_sword').image.toDataURL());
 const [picker]=await Promise.all([p.waitForEvent('filechooser'),press('head-png')]);
 await picker.setFiles({name:'ornament.png',mimeType:'image/png',buffer:Buffer.from(uri.split(',')[1],'base64')});
 await p.waitForFunction(()=>A.actor().headItem?.key.startsWith('file-'));
 const files=await p.evaluate(async()=>{
  const a=A.actor(),id=a.headItem.key,profile=C.captureCharacter(a,'自定义');
  const exportData=structuredClone(C.serialise(A.s,true)),q=await C.restore(exportData);
  const r=q.actors[0];
  let blocked=false;
  try{C.publicCharacter(profile)}catch{blocked=true}
  const ok=[!!profile.files[id],!!exportData.files[id],r.headItem.key!==id,
   C.images.has(r.headItem.key),C.navigationModel(r).faces.some(f=>f.headItem&&f.side),blocked];
  C.releaseDetached(q);C.equipHead(a,'none');await C.wearCharacter(profile,'armor');
  return [...ok,A.actor().headItem.key!==id&&C.images.has(A.actor().headItem.key)];
 });
 assert.deepEqual(files,[true,true,true,true,true,true,true]);
 // User-supplied JAR models keep their own display.head transform and local atlas.
 await p.evaluate(()=>{
  const head={rotation:[14,3,0],translation:[0,14,0],scale:[.8,.85,1]};
  const model={parent:'minecraft:block/cube_all',display:{head},textures:{all:'minecraft:block/polished_andesite'}};
  const jar=fflate.zipSync({'assets/fixture/models/block/hat.json':fflate.strToU8(JSON.stringify(model))});
  return A.openMod(new File([jar],'hat.jar'),'head');
 });
 await p.waitForSelector('#mod-add:enabled');assert.equal(await p.inputValue('#mod-use'),'head');
 await p.click('#mod-add');await p.waitForFunction(()=>A.actor().headItem?.cuboids);
 const mod=await p.evaluate(async()=>{
  const a=A.actor(),old=a.headItem,scene=await C.restore(structuredClone(C.serialise(A.s,true)));
  const actor=scene.actors[0],h=actor.headItem;
  const full=C.navigationModel(actor).faces.filter(f=>f.headItem);
  let blocked=false;
  try{C.publicCharacter(C.captureCharacter(a,'模组'))}catch{blocked=true}
  const facts=[h.vanilla,old.key!==h.key,C.headModel(h).head,full.length,blocked];
  C.releaseDetached(scene);return facts;
 });
 assert.deepEqual(mod,[true,true,{rotation:[14,3,0],translation:[0,14,0],scale:[.8,.85,1]},6,true]);
 const sprite=await p.evaluate(async()=>{
  const head={rotation:[0,0,-45],translation:[0,-4.5,-6.5],scale:[1,1,1]};
  const model={parent:'minecraft:item/generated',display:{head},textures:{layer0:'minecraft:item/bone'}};
  const jar=fflate.zipSync({'assets/fixture/models/item/bone.json':fflate.strToU8(JSON.stringify(model))});
  await A.openMod(new File([jar],'bone.jar'),'head');
  return head;
 });
 await p.click('#mod-add:enabled');
 await p.waitForFunction(()=>A.actor().headItem?.display);
 assert.deepEqual(await p.evaluate(async()=>{
  const q=await C.restore(structuredClone(C.serialise(A.s,true))),a=q.actors[0];
  const facts=[a.headItem.vanilla,C.headModel(a.headItem).head,C.navigationModel(a).faces.some(f=>f.headItem&&f.side)];
  C.releaseDetached(q);return facts;
 }),[true,sprite,true]);
 await p.click('#desk-more');await press('new-document');await press('begin-3d');
 await p.click('[data-action=choose-world][data-val=orchard]');await ready();
 const before=await p.evaluate(()=>JSON.stringify(A.s));
 await p.click('[data-edit-player]');await p.waitForSelector('#stage-player');await p.click('#lens [data-look-tab=gear]');
 const action=k=>p.click('#lens [data-action="'+k+'"]');
 await action('head-picker');await choose('block/carved_pumpkin');await waitApply();await ready();
 await shot(p,'head-stage');
 assert.equal((await get()).headItem.key,'block/carved_pumpkin');
 await p.uncheck('#lens [data-wear="a.headItem.vanilla"]');await ready();
 assert.equal((await get()).headItem.vanilla,false);
 await p.keyboard.press('Control+z');await ready();
 assert.equal((await get()).headItem.vanilla,true);
 assert.ok(await p.locator('#lens [data-wear="a.headItem.vanilla"]').isVisible());
 assert.equal(await p.evaluate(()=>JSON.stringify(A.s)),before);
 const id=(await get()).id;
 await ui.choose(p,'#world-output','1280');await ready();
 await p.click('#space-project');const [file]=await Promise.all([p.waitForEvent('download'),press('space-save')]);
 const saved=JSON.parse(await fs.readFile(await file.path(),'utf8')).project.actors.find(a=>a.id===id);
 assert.deepEqual(saved.headItem,(await get()).headItem);
 await p.keyboard.press('Control+k');await p.fill('#tool-query','头饰');await p.keyboard.press('Enter');
 await p.waitForSelector('#head-apply:enabled');assert.equal(await p.locator('#head-id').textContent(),'minecraft:carved_pumpkin');
 await p.keyboard.press('Escape');await ready();assert.deepEqual((await get()).headItem,saved.headItem);
 await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&document.getElementById('busy').hidden);
 assert.deepEqual(await p.evaluate(id=>A.s.actors.find(a=>a.id===id).headItem,id),saved.headItem);
 const sample=JSON.parse(await fs.readFile(require('path').join(__dirname,'../docs/guide/headwear.athumb'),'utf8'));
 assert.deepEqual(sample.files,{});assert.equal(sample.custom,null);
 assert.deepEqual(await p.evaluate(async sample=>{
  const q=await C.restore(sample);C.validateScene(q);
  return q.actors.map(a=>[a.skin,a.headItem.key,a.headItem.vanilla,C.navigationModel(a).faces.some(f=>f.headItem)]);
 },sample),[['alex','item/spyglass',true,true],['steve','block/end_rod',true,true]]);
 console.log('Head picker, search, pose studio, character, workshop safety, PNG, JAR models, undo/redo, 3D save, 2D return and sample passed');
});
