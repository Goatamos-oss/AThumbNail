'use strict';
// Exercise the ZIP picker, Java angle convention and region transitions.
// All blocks are edited inside the project. Reattaching the original ZIP
// reconstructs the edited region without writing to the source.
require('./editor-page.cjs')(async({p,open,shot,assert})=>{
 p.setDefaultTimeout(60000);await open('');
 await p.evaluate(require('./flat-save.cjs'),true);
 await p.evaluate(()=>{A.close();A.worldIntro()});
 const bytes=Buffer.from(await p.evaluate(async()=>{
  const archive=window.sourceZip=fixture.zip(1);
  return Array.from(new Uint8Array(await archive.arrayBuffer()));
 }));
 const ready=()=>p.waitForFunction(()=>{
  const f=window.f=A.space;
  return f?.frame?.pic&&!f.loading&&!f.frame.live&&f.presented===f.seq&&f.frame.buildRevision===f.blocks.version;
 });
 const pick=async()=>{
  await p.selectOption('#world-load-size','4');
  const picker=p.waitForEvent('filechooser');await p.click('[data-action=world-file]');
  await (await picker).setFiles({name:'Build.zip',mimeType:'application/zip',buffer:bytes});
  await ready();
 };
 await pick();
 const change=async(id,value)=>{
  await p.click('[data-action=finder-pane][data-val=camera]');
  await p.evaluate(()=>{window.prior=f});
  await p.selectOption('#'+id,value);
  await p.waitForFunction(()=>A.space&&A.space!==prior);await ready();
 };
 const current=()=>p.evaluate(()=>f.buildPlan);
 assert.equal(await p.evaluate(()=>f.frame.cam.java),true);
 const place=async(key,mode='surface')=>{
  await p.click('[data-shelf=block]');await p.click('[data-add="block/'+key+'"]');
  await p.click('#build-inspector [data-value="'+mode+'"]');
  const b=await p.locator('#worldview').boundingBox();
  await p.mouse.click(b.x+.44*b.width,b.y+(mode==='air'?.21:.71)*b.height);await ready();
 };
 await place('diamond_block');
 const first=await current();
 assert.equal(first.length,1);assert.equal(first[0][0],'minecraft:overworld');assert.equal(first[0][2],80);
 await place('sea_lantern','air');
 const plan=await current();assert.equal(plan.length,2);assert(plan[1][2]>80);
 const verify=()=>p.evaluate(()=>{
  const field=f.blocks.field,v=f.data.world;
  return (f.buildPlan||[]).filter(([dim])=>dim===field.dim).map(([,x,y,z,n,m])=>{
   const at=[x,y,z];
   return field.original(at)==='air'&&v.cells[field.index(at)]===v.ids['mc:'+m];
  });
 });
 assert.deepEqual(await verify(),[true,true]);await shot(p,'build-world');
 await change('world-radius','6');assert.deepEqual(await current(),plan);assert.deepEqual(await verify(),[true,true]);
 await change('world-dimension','minecraft:the_end');
 assert.deepEqual(await current(),plan);assert.deepEqual(await verify(),[]);
 await place('gold_block','air');
 const mixed=await current();assert.equal(mixed.length,3);assert.equal(mixed[2][0],'minecraft:the_end');
 await change('world-dimension','minecraft:overworld');
 assert.deepEqual(await current(),mixed);assert.deepEqual(await verify(),[true,true]);
 await p.selectOption('#world-output','1280');await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.view?.build?.length&&A.$('busy').hidden);
 assert.deepEqual(await p.evaluate(()=>A.s.background.view.build),mixed);
 await p.evaluate(async()=>{
  C.validateScene(A.s);const doc=JSON.parse(JSON.stringify(C.serialise(A.s,true)));
  A.worldData=null;await A.openSavedScene(doc);
 });
 await p.click('#reframe');await pick();
 assert.deepEqual(await current(),mixed);assert.deepEqual(await verify(),[true,true]);
 assert.deepEqual(Buffer.from(await p.evaluate(async()=>Array.from(new Uint8Array(await sourceZip.arrayBuffer())))),bytes);
 console.log('Java world build: real ZIP picker, ground and air, radius, dimension, save and reopen, source bytes intact');
});
