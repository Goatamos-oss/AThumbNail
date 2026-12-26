'use strict';
require('./editor-page.cjs')(async({p,open,shot,assert})=>{
 const idle=()=>p.waitForFunction(()=>A.space?.frame?.pic&&!A.space.frame.live&&A.space.presented===A.space.seq&&!A.space.inFlight&&!A.space.loading);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await open('');
 await p.evaluate(()=>document.querySelector('[data-action=pack]').click());
 await p.waitForSelector('#pack-edition');
 await p.selectOption('#pack-edition','classic8');await shot(p,'texture-select');
 await p.click('[data-action=apply-pack]');
 await p.waitForFunction(()=>C.pack.custom?.preset==='classic8'&&!document.getElementById('pack-edition'),null,{timeout:6500});
 const s=await p.evaluate(async()=>{
  const base=C.pack;
  const q=C.serialise(A.s,true);
  const r=await C.restore(JSON.parse(JSON.stringify(q)));
  C.releaseDetached(r);
  const p=C.packEd,keys=['blocks/planks_oak','blocks/web','blocks/piston_top_normal','blocks/lever','blocks/destroy_stage_3','items/wood_pickaxe','models/armor/iron_layer_2','blocks/glass_red'];
  const png=base.custom.assets['block/oak_planks'];
  const z=fflate.zipSync(Object.fromEntries(keys.map(key=>['assets/minecraft/textures/'+key+'.png',Uint8Array.from(atob(png.split(',')[1]),c=>c.charCodeAt(0))])));
  const local=await C.packFromZip(new File([z],'1.8.9.jar'));
  return {selected:C.pack.custom?.preset,count:Object.keys(C.pack.custom.assets).length,
   names:Object.keys(local.assets).sort(),local:local.edition,
   kits:['classic8','classic12','modern21'].map(k=>Object.keys(p.preset(k).assets).length)};
 });
 assert.equal(s.selected,'classic8');assert.equal(s.local,'classic8');
 assert.deepEqual(s.names,['block/cobweb','block/destroy_stage_3','block/lever','block/oak_planks','block/piston_top','block/red_stained_glass','entity/equipment/humanoid_leggings/iron','item/wooden_pickaxe']);
 assert.deepEqual(s.kits,[106,140,178]);console.log('PASS local JAR paths, names, builtin kits and project texture persistence',s.kits);
 await p.locator('[data-action="space"]:visible').first().click({timeout:4500});
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 await p.waitForFunction(()=>A.space?.frame?.cam,null,{timeout:8500});
 await idle();
 await p.click('[data-action=finder-pane][data-val=light]');await idle();
 const era=()=>p.evaluate(()=>[A.space.profile,A.space.frame.light.voxelEra]);
 assert.deepEqual(await era(),['classic8',8]);
 await p.click('[data-action=light-edition][data-val=classic12]');await idle();assert.deepEqual(await era(),['classic12',12]);
 await shot(p,'light-select');
 await p.click('[data-action=light-edition][data-val=modern21]');await idle();assert.deepEqual(await era(),['',21]);
 await p.keyboard.press('Control+z');await idle();assert.deepEqual(await era(),['classic12',12]);
 await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene');
 const v=await p.evaluate(async()=>{
  const b=await C.restore(JSON.parse(JSON.stringify(C.serialise(A.s,true))));
  const a=[b.background.view.profile,b.background.view.light.voxelEra,C.pack.custom?.preset];C.releaseDetached(b);return a;
 });
 assert.deepEqual(v,['classic12',12,'classic8']);assert.deepEqual(errors,[]);
 console.log('PASS independent classic 1.8/1.12/modern 1.21 light, undo, project capture and restore');
});
