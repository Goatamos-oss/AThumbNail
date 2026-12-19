'use strict';
const ui=require('./workspace-controls.cjs');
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
 const current=()=>p.evaluate(()=>f.buildPlan||[]);
 assert.equal(await p.evaluate(()=>f.frame.cam.java),true);
 const place=async(key,mode='surface')=>{
  await p.click('[data-shelf=block]');await p.click('[data-add="block/'+key+'"]');
  await p.click('#build-inspector [data-value="'+mode+'"]');
  const b=await p.locator('#worldview').boundingBox();
  await p.mouse.click(b.x+.44*b.width,b.y+(mode==='air'?.21:.71)*b.height);await ready();
 };
 // Remove original terrain before selecting any material. An air overlay
 // must be undoable even if the save contains no player-placed blocks.
 await p.click('[data-shelf=block]');
 const viewport=await p.locator('#worldview').boundingBox();
 const ground=[viewport.x+.44*viewport.width,viewport.y+.71*viewport.height];
 const edit=async()=>{await p.mouse.click(...ground);await ready()};
 await p.click('#build-break');
 const breaking=async on=>{
  for(const selector of ['#build-break','#build-inspector [data-value=erase]']){
   assert.equal(await p.getAttribute(selector,'aria-pressed'),String(on));
  }
 };
 await breaking(true);await p.keyboard.press('Delete');await breaking(false);
 await p.keyboard.press('Backspace');await breaking(true);
 await edit();
 const hole=await current();
 assert.equal(hole.length,1);assert.equal(hole[0][2],79);assert.equal(hole[0][5],'air');
 const removed=()=>p.evaluate(()=>{
  const field=f.blocks.field,at=f.buildPlan[0].slice(1,4);
  return [field.original(at),field.lookup(at),f.data.world.cells[field.index(at)]];
 });
 assert.deepEqual(await removed(),['grass_block','air',0]);
 await shot(p,'build-break');
 await p.keyboard.press('Control+z');await ready();assert.deepEqual(await current(),[]);
 await p.keyboard.press('Control+y');await ready();assert.deepEqual(await current(),hole);
 await p.click('#build-inspector [data-value=restore]');await edit();assert.deepEqual(await current(),[]);
 await p.click('#build-inspector [data-value=erase]');await breaking(true);
 await p.click('#build-enter');await breaking(false);
 await place('diamond_block');
 const first=await current();
 assert.equal(first.length,1);assert.equal(first[0][0],'minecraft:overworld');assert.equal(first[0][2],80);
 await place('sea_lantern','air');
 const plan=await current();assert.equal(plan.length,2);assert(plan[1][2]>80);
 const verify=()=>p.evaluate(()=>{
  const field=f.blocks.field,v=f.data.world;
  return (f.buildPlan||[]).filter(([dim])=>dim===field.dim).map(([,x,y,z,n,m])=>{
   const at=[x,y,z];
   if(m==='air')return field.original(at)==='grass_block'&&v.cells[field.index(at)]===0;
   return field.original(at)==='air'&&v.cells[field.index(at)]===v.ids['mc:'+m];
  });
 });
 assert.deepEqual(await verify(),[true,true]);await shot(p,'build-world');
 await change('world-radius','6');assert.deepEqual(await current(),plan);assert.deepEqual(await verify(),[true,true]);
 await change('world-dimension','minecraft:the_end');
 assert.deepEqual(await current(),plan);assert.deepEqual(await verify(),[]);
 await place('gold_block','air');
 await p.click('#build-break');await edit();
 const mixed=await current();assert.equal(mixed.length,4);assert.equal(mixed[2][0],'minecraft:the_end');
 assert(mixed.some(([dim,,y,,,m])=>dim==='minecraft:the_end'&&y===79&&m==='air'));
 assert.deepEqual(await verify(),[true,true]);
 await change('world-dimension','minecraft:overworld');
 assert.deepEqual(await current(),mixed);assert.deepEqual(await verify(),[true,true]);
 await ui.choose(p,'#world-output','1280');await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.view?.build?.length&&A.$('busy').hidden);
 assert.deepEqual(await p.evaluate(()=>A.s.background.view.build),mixed);
 await p.evaluate(async()=>{
  C.validateScene(A.s);const doc=JSON.parse(JSON.stringify(C.serialise(A.s,true)));
  A.worldData=null;await A.openSavedScene(doc);
 });
 await ui.tool(p,'#reframe');await pick();
 assert.deepEqual(await current(),mixed);assert.deepEqual(await verify(),[true,true]);
 await change('world-dimension','minecraft:the_end');
 assert.deepEqual(await current(),mixed);assert.deepEqual(await verify(),[true,true]);
 assert.deepEqual(Buffer.from(await p.evaluate(async()=>Array.from(new Uint8Array(await sourceZip.arrayBuffer())))),bytes);
 console.log('Java world build: real ZIP picker, ground and air, radius, dimension, save and reopen, source bytes intact');
});
