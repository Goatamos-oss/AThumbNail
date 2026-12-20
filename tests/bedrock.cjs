'use strict';
const ui=require('./workspace-controls.cjs');
const fixture=require('./bedrock-save.cjs');
require('./editor-page.cjs')(async({p,open,shot,assert})=>{
 p.setDefaultTimeout(70000);
 await open('F056');
 const probe=async cfg=>p.evaluate(async({data,cancel})=>{
  const source=new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],'world.mcworld');
  const controller=new AbortController();
  const report=msg=>{if(cancel&&msg.includes('索引'))controller.abort()};
  try{
   const reader=await C.openWorld([source],report,controller.signal);
   const sample=await reader.sample(undefined,undefined,undefined,{radius:4});
   const {world:w,origin:o,chunks,failed}=sample;
   const keys=Object.fromEntries(Object.entries(w.ids).map(([key,id])=>[id,key]));
   keys[0]='air';
   const at=(x,y,z)=>keys[w.cells[x-o[0]+w.width*(z-o[2]+w.depth*(y-o[1]))]];
   const cell=(x,z)=>at(-32+x,-48,z);
   const camera=C.playerView(sample);
   const second=await reader.sample(undefined,undefined,undefined,{radius:4});
   return {title:reader.title,chunks,failed,reused:second.reused,
    dims:reader.locations.map(l=>l.regionDim).filter(Boolean).sort(),
    eye:camera.at.map((v,i)=>+(v+o[i]).toFixed(2)),aim:[camera.angle,camera.elevation],
    blocks:[cell(12,13),cell(9,14),cell(5,6),cell(3,5),cell(13,12),at(-33,-48,2),at(-27,-49,4)]};
  }catch(e){return {error:e.name,message:e.message}}
 },{data:fixture(cfg).toString('base64'),cancel:!!cfg.cancel});
 const reference=await probe({});
 assert.deepEqual(reference.eye,[-18.5,-46.38,7.5],JSON.stringify(reference));
 assert.deepEqual(reference.aim,[-12,23]);
 assert.equal(reference.title,'群山 · 基岩');
 assert.deepEqual(reference.dims,['minecraft:overworld','minecraft:the_end','minecraft:the_nether']);
 assert.deepEqual([reference.chunks,reference.failed,reference.reused],[36,0,36]);
 const [diamond,slab,stairs,water,other,deleted,ground]=reference.blocks;
 assert.equal(diamond,'mc:diamond_block');assert.equal(slab,'mc:oak_planks@upper~8');assert.equal(stairs,'mc:oak_planks@stair6');assert.equal(water,'mc:water');
 assert.equal(other,'air');assert.equal(deleted,'air');assert.match(ground,/grass/);
 for(const cfg of [{codec:0},{codec:1},{prefix:'备份/世界/',codec:2},{logsOnly:true}])assert.deepEqual(await probe(cfg),reference);
 for(const damage of ['manifest','log','table','level'])assert.match((await probe({damage})).message,/基岩版/);
 assert.equal((await probe({cancel:true})).error,'AbortError');
 const archive=fixture({prefix:'我的世界/'});
 const ready=()=>p.waitForFunction(()=>{
  const f=window.f=A.space;
  return f?.frame?.pic&&!f.loading&&!f.frame.live&&f.presented===f.seq&&f.frame.buildRevision===f.blocks.version;
 });
 const pick=async(name,bytes)=>{
  await p.selectOption('#world-load-size','4');
  const picker=p.waitForEvent('filechooser');
  await p.click('[data-action=world-file]');
  const chooser=await picker;
  assert.equal(await chooser.element().getAttribute('accept'),'.zip,.mcworld');
  await chooser.setFiles({name,mimeType:'application/octet-stream',buffer:bytes});
  await ready();
 };
 await p.evaluate(()=>A.worldIntro());
 await pick('World.MCWORLD',archive);
 const view=()=>p.evaluate(()=>[f.data.place.dim,f.data.failed,f.data.chunks,Object.keys(f.data.world.ids)]);
 assert.equal((await view())[0],'minecraft:overworld');
 await shot(p,'bedrock-height');
 const change=async dim=>{
  await p.click('[data-action=finder-pane][data-val=camera]');
  await p.evaluate(()=>{window.prior=f});
  await p.selectOption('#world-dimension',dim);
  await p.waitForFunction(()=>A.space&&A.space!==prior);await ready();
 };
 for(const [realm,key] of [['the_nether',/netherrack/],['the_end',/end_stone/],['overworld',/diamond/]]){
  await change('minecraft:'+realm);
  const [dim,fail,chunks,ids]=await view();
  assert.equal(dim,'minecraft:'+realm);
  assert.equal(fail,0);assert(chunks>0);assert.match(ids.join(','),key);
 }
 await p.click('[data-shelf=block]');
 await p.click('[data-add="block/gold_block"]');
 await p.click('#build-inspector [data-value="air"]');
 const v=await p.locator('#worldview').boundingBox();
 await p.mouse.click(v.x+v.width*.43,v.y+v.height*.29);await ready();
 const plan=await p.evaluate(()=>f.buildPlan);
 assert.equal(plan.length,1);
 const camera=()=>p.evaluate(()=>[...f.frame.cam.pos.map((n,i)=>+(n+f.data.origin[i]).toFixed(3)),f.opt.angle,f.opt.elevation]);
 const before=await camera();
 await ui.choose(p,'#world-output','1280');await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.view?.build?.length&&A.$('busy').hidden);
 const saved=await p.evaluate(async()=>{
  C.validateScene(A.s);
  const doc=JSON.parse(JSON.stringify(C.serialise(A.s,true)));
  A.worldData=null;await A.openSavedScene(doc);
  return A.s.background.view.build;
 });
 assert.deepEqual(saved,plan);
 await ui.tool(p,'#reframe');await pick('我的存档.zip',archive);
 assert.deepEqual(await p.evaluate(()=>f.buildPlan),plan);
 assert.deepEqual(await camera(),before);
 assert.equal((await view())[0],'minecraft:overworld');
 await shot(p,'bedrock-reopen');
 console.log('Bedrock import OK · dimensions, camera, four codecs, WAL, deleted chunks, waterlogging, CRC, abort and reframe',reference.blocks);
});
