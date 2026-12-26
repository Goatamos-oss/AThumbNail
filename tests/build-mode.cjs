'use strict';
const ui=require('./workspace-controls.cjs');
// Use real clicks on screen. A second stroke can start before the first
// worker finishes, so the brush must be able to pick its own changes.
require('./editor-page.cjs')(async({p,open,shot,assert})=>{
 p.setDefaultTimeout(60000);
 await open('');await p.click('[data-action=begin-3d]');await p.click('[data-action=choose-world][data-val=orchard]');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.frame&&!f.frame.live&&!f.loading&&!f.inFlight&&f.seq===f.presented&&f.frame.buildRevision===f.blocks.version});
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);await ready();
 const base=await p.evaluate(()=>[f.stands.length,f.draft.labels.length,JSON.stringify(f.frame.cam)]);
 const size=()=>p.evaluate(()=>f.blocks.field.size);
 const changes=()=>p.evaluate(()=>f.buildPlan);
 const action=k=>p.click('#build-inspector [data-value="'+k+'"]');
 const mat=k=>p.click('[data-add="block/'+k+'"]');
 const key=k=>p.keyboard.press(k);
 await p.click('[data-shelf=block]');
 assert(await p.isVisible('#build-inspector'));assert(!(await p.isVisible('#space-track')));
 const box=await p.locator('#worldview').boundingBox();
 const xy=(x,y)=>[box.x+box.width*x,box.y+box.height*y];
 const hit=xy(.28,.19);
 await mat('diamond_block');await key('r');
 await p.mouse.move(...hit);await p.mouse.wheel(0,100);
 await p.waitForFunction(()=>A.$('build-distance').value==='6');
 await p.mouse.click(...hit);await key('r');await p.mouse.click(...hit);
 assert.equal(await size(),2);await ready();
 const pair=await changes();assert.equal(pair.length,2);
 assert.equal(pair[0][5],'diamond_block');assert.equal(pair[1][3]-pair[0][3],1);
 assert.deepEqual(await p.evaluate(()=>[f.stands.length,f.draft.labels.length,JSON.stringify(f.frame.cam)]),base);
 await key('Control+z');assert.equal(await size(),1);
 await key('Control+y');assert.deepEqual(await changes(),pair);
 await key('1');await p.mouse.click(...hit,{button:'middle'});
 assert.equal(await p.getAttribute('[data-add="block/diamond_block"]','aria-pressed'),'true');
 await action('replace');await mat('gold_block');await p.mouse.click(...hit);
 assert.equal((await changes())[0][5],'gold_block');
 await action('erase');await p.mouse.click(...hit);assert.equal(await size(),1);
 await action('restore');await p.mouse.click(...hit);assert.equal(await size(),0);
 await ready();
 await action('add');await action('air');await action('rect');
 const draw=async()=>{
  await p.mouse.move(...xy(.61,.29));await p.mouse.down();
  await p.mouse.move(...xy(.90,.72),{steps:5});
 };
 await draw();await p.waitForFunction(()=>A.$('build-hud').textContent.includes('取消'));
 await shot(p,'builder-rectangle');
 await key('Escape');await p.mouse.up();assert.equal(await size(),0);
 await action('lower');await p.fill('#build-thickness','2');await key('Enter');
 await draw();await p.mouse.up();
 const rows=await changes(),count=await size();assert(count>=12&&rows.length<count);
 assert(rows.every(r=>r[5]==='gold_block@lower'));
 await ready();assert(await p.evaluate(()=>f.data.world.models[f.data.world.ids['mc:gold_block@lower']]===3));
 await key('Control+z');await ready();assert.equal(await size(),0);
 assert.equal(await p.getAttribute('[data-value=rect]','aria-pressed'),'true');
 assert.equal(await p.inputValue('#build-thickness'),'2');
 await key('Control+y');await ready();assert.deepEqual(await changes(),rows);
 await key('h');assert.equal(await p.getAttribute('[data-value=level]','aria-pressed'),'true');
 await key('Escape');assert.equal(await p.evaluate(()=>f.staging.mode()),'select');
 assert(await p.isVisible('#space-track'));
 await key('b');await action('brush');await action('full');await action('surface');
 await p.fill('#build-thickness','1');await key('Enter');
 await p.mouse.click(...xy(.16,.85));await ready();assert.equal(await size(),count+1);
 const all=await changes();await ui.choose(p,'#world-output','1280');
 // Edit and save in the same tick. Saving must await the actual terrain.
 await p.evaluate(()=>{f.blocks.commit([{at:[101,30,21],value:'oak_planks'}]);f.history.flush();A.run('use-view')});
 await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&A.$('busy').hidden);
 const round=await p.evaluate(async()=>{
  C.validateScene(A.s);const s=await C.restore(C.serialise(A.s,true)),v=s.background.view;
  const result={rows:v.build,valid:C.validStage(v)};C.releaseDetached(s);return result;
 });
 assert(round.valid);assert.equal(round.rows.length,all.length+1);
 await p.locator('[data-action=space]:visible').first().click();await ready();
 assert.deepEqual(await changes(),round.rows);
 assert(await p.evaluate(()=>f.data.world.cells[f.blocks.field.index([101,30,21])]===f.data.world.ids['mc:oak_planks']));
 const safety=await p.evaluate(async()=>{
  const F=C.buildField,base=F.baseData(f.data),field=F.field(base),seed=[96,69,8];
  const set=Array.from({length:4096},(_,i)=>({at:[seed[0]+i%64,seed[1],seed[2]+(i>>6)],value:'sea_lantern'}));
  const plan=field.apply(set),data=await F.bake(base,plan),u=field.index(seed);
  let bad=0;
  for(const arg of [[['local',1,2,3,F.max+1,'stone']],[...plan,plan[0]],[['local',1,2,3,1,'unknown']],[[null,0,0,0,1,'stone']]]){
   if(!C.validStage({...A.s.background.view,build:arg}))bad++;
  }
  const B=C.buildBrush,opts={shape:'frame',action:'add',thickness:1};
  const g=B.gesture({axis:1,at:[1,0,1],sign:1},opts);g.extend([5,0,5]);
  const restore=field.apply(set.map(row=>({at:row.at,value:null})));
  return {bad,frame:g.points().length,runs:plan.length,size:field.size,restored:!restore,
    before:base.world.cells[u]||0,after:data.world.cells[u]===data.world.ids['mc:sea_lantern'],lit:data.world.blockLight[u]};
 });
 assert.deepEqual(safety,{bad:4,frame:16,runs:64,size:0,restored:true,before:0,after:true,lit:15});
 // Lamps in the same row must not erase unrelated, saved Java lighting
 // in the gap between them. Check local darkening and opaque edits too.
 const lit=await p.evaluate(async()=>{
  const {data:v,offset}=C.makeVolume(80,8,12);
  v.blockLight=new Uint8Array(v.cells.length);
  v.blockLight[offset(40,4,3)]=12;v.blockLight[offset(39,4,3)]=11;
  await C.prepareVolume(v);
  const src={world:v,origin:[0,0,0],heights:v.canopy,top:new Uint16Array(640)};
  const F=C.buildField,paint=(x,value)=>({at:[x,4,3],value});
  const edit=(data,batch)=>F.bake(data,F.field(data).apply(batch));
  const lamps=await edit(src,[paint(3,'sea_lantern'),paint(76,'glowstone')]);
  const off=await edit({...lamps},[paint(3,'air')]);
  const wall=await edit({...lamps},[paint(4,'stone')]);
  return [src,lamps,off,wall].map(d=>{
   if(d.world.blockLight.some(n=>n>15))throw Error('Pending light flag left in a published volume');
   return [3,4,5,39,40,76].map(x=>d.world.blockLight[offset(x,4,3)]);
  });
 });
 assert.deepEqual(lit,[[0,0,0,11,12,0],[15,14,13,11,12,15],[0,0,0,11,12,15],[15,0,11,11,12,15]]);
 console.log('Block construction: air, faces, palette, drag, cancel, restore, undo, saved volume, lighting, overflow guards and 4096 cells passed');
});
