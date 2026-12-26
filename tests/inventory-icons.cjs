'use strict';
const {files}=require('../tools/vanilla-cache.cjs');
require('./editor-page.cjs')(async({p,open,click,assert,shot})=>{
 // Slow optional block data must not block normal cube icons. An open
 // picker and a project with a saved model should recover in place.
 let resume;
 const hold=new Promise(resolve=>{resume=resolve});
 const intercept=async route=>{
  const req=route.request(),meta=files.get(req.url());
  if(meta?.models?.some(m=>req.headers().range==='bytes='+m.start+'-'+(m.end-1)))await hold;
  await route.fallback();
 };
 await p.route('**/client.jar',intercept);
 try{
  await open('');await click('begin-2d');
  await p.waitForSelector('#busy',{state:'hidden'});
  assert.ok(await p.evaluate(async()=>{
   const d=C.labelLayer('gui-craft');
   d.gui.slots=d.gui.slots.map(()=>C.gameUI.stack());
   d.gui.slots[0]=C.gameUI.stack('block/oak_slab');
   // The picker may wait briefly for optional geometry but never queues
   // held meshes. Those would block this path until the range times out.
   const prepare=C.blockItems.prepare;
   let warmed=false;
   C.blockItems.prepare=(...args)=>{warmed=true;return prepare(...args)};
   try{await C.gameUI.prepare([d])}finally{C.blockItems.prepare=prepare}
   if(warmed)return false;
   A.addLabel(d);
   const icon=C.inventoryIcons.icon('block/tnt');
   return icon?.height===64&&!C.vanilla.models(C.pack.version);
  }));
  await click('edit-gui');await p.fill('#gui-query','oak_slab');
 }finally{resume();await p.unroute('**/client.jar',intercept)}
 await p.waitForFunction(()=>C.inventoryIcons.icon('block/oak_slab')?.height===64);
 await p.locator('[data-gitem="block/oak_slab"]').waitFor();
 assert.equal(await p.inputValue('#gui-query'),'oak_slab');
 await p.fill('#gui-query','');await p.click('[data-gdo=clear]');
 const slot=i=>p.locator('[data-gslot="'+i+'"]');
 const item=k=>p.locator('[data-gitem="'+k+'"]');
 const run=k=>p.click('[data-gdo="'+k+'"]');
 const fill=async(i,k)=>{await slot(i).click();await item(k).click();await p.locator('#gui-apply:enabled').waitFor()};
 for(const [width,height,tool] of [[1350,814,'blue'],[1200,720,'graphite'],[976,695,'paper']]){
  await p.setViewportSize({width,height});
  await p.evaluate(v=>A.appearance.paint({layout:v==='paper'?'ore':'classic',palette:v}),tool);
  const boxes=await p.evaluate(()=>{
   const rect=n=>n.getBoundingClientRect(),grid=document.querySelector('#gui-items');
   const buttons=[...grid.querySelectorAll('[data-gitem]')];
   const a=rect(buttons[0]),next=buttons.find(b=>rect(b).top>a.top+1);
   const gui=grid.closest('#gui-editor'),panel=gui.querySelector('.gui-canvas canvas');
   return [rect(next).top-a.bottom,buttons.every(b=>{
    const d=rect(b),c=rect(b.firstChild);
    return c.top>=d.top&&c.bottom<=d.bottom&&c.left>=d.left&&c.right<=d.right&&Math.abs(c.width-c.height)<.1;
   }),Math.abs(rect(panel).width/rect(panel).height-panel.width/panel.height)];
  });
  assert.ok(boxes[0]>=3&&boxes[1]&&boxes[2]<.002,tool+': '+boxes);
 }
 await p.setViewportSize({width:1350,height:814});
 await p.evaluate(()=>A.appearance.paint({layout:'classic',palette:'blue'}));
 for(const [i,k] of [[1,'grass_block'],[4,'tnt'],[7,'diamond_block']])await fill(i,'block/'+k);
 const preview=()=>p.locator('#gui-canvas canvas').evaluate(c=>c.toDataURL());
 const blocks=await preview();
 await shot(p,'craft-blocks');
 for(const [q,id] of [['TNT','tnt'],['草方块','grass_block'],['钻石块','diamond_block'],['箱子','chest']]){
  await p.fill('#gui-query',q);
  assert.equal(await p.locator('[data-gitem]').first().getAttribute('data-gitem'),'block/'+id);
 }
 await p.fill('#gui-query','半砖');await item('block/oak_slab').waitFor();
 await p.fill('#gui-query','石砖楼梯');await fill(2,'block/stone_brick_stairs');
 await p.fill('#gui-query','盾牌');await fill(5,'item/shield');
 await p.fill('#gui-query','diamond sword');await fill(9,'item/diamond_sword');
 const flat=await preview();
 await p.check('[data-gkey=solid]');const solid=await preview();assert.notEqual(solid,flat);
 await run('undo');assert.equal(await preview(),flat);
 await run('redo');assert.equal(await preview(),solid);
 await p.check('[data-gkey=glint]');await p.fill('[data-gkey=count]','32');
 await run('copy');await slot(6).click();await run('paste');
 assert(await p.isChecked('[data-gkey=solid]'));assert(await p.isChecked('[data-gkey=glint]'));
 await slot(6).dragTo(slot(0));await slot(0).click();assert(await p.isChecked('[data-gkey=solid]'));
 await p.fill('#gui-query','');await shot(p,'craft-solid');
 const done=await preview();assert.notEqual(done,blocks);
 await p.click('#gui-apply');
 const applied=()=>p.evaluate(()=>C.gameUI.image(A.selected().obj).toDataURL());
 assert.equal(await applied(),done);
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>!A.selected().obj.gui.slots[7].resource);
 await p.keyboard.press('Control+y');await p.waitForFunction(()=>A.selected().obj.gui.slots[7].resource);
 assert.equal(await applied(),done);
 const checks=await p.evaluate(async()=>{
  const result={},u=A.selected().obj;
  const s=await C.restore(JSON.parse(JSON.stringify(C.serialise(A.s))));
  const d=s.labels.find(l=>l.uid===u.uid);
  result.exact=C.labelPNG(d,704).toDataURL()===C.gameUI.draw(u).c.toDataURL();
  result.output=C.exportCanvas(s,null,1280).toDataURL()===C.exportCanvas(A.s,null,1280).toDataURL();
  const W=C.workshop,q=W.decode(W.encode(W.create('template','合成测试','',s)));
  result.shared=q.data.labels.find(l=>l.uid===u.uid)?.gui.slots[9].solid??q.data.labels[0].gui.slots[9].solid;
  d.gui.slots[1].solid='yes';
  try{C.validateScene(s)}catch{result.invalid=true}
  const bounds=(resource,solid=false)=>{
   const c=C.canvas(64),g=c.getContext('2d');
   g.imageSmoothingEnabled=false;C.gameUI.icon(g,{resource,solid},0,0,64);
   const b=C.readPixels(c).p;
   let l=64,r=-1,t=64,f=-1,colors=new Set();
   for(let i=0;i<4096;i++)if(b[4*i+3]>20){
    const x=i%64,y=i>>6;
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);f=Math.max(f,y);
    colors.add(b[i*4]);
   }
   return [r-l+1,f-t+1,colors.size];
  };
  result.cube=bounds('block/diamond_block');result.shield=bounds('item/shield');
  result.versions=[];
  for(const version of C.vanilla.versions){
   if(C.pack.version!==version)await C.selectPack(version);
   await C.vanilla.pendingModels(C.pack.version);
   const names=C.inventoryIcons.blocks();
   const keys=['block/grass_block','block/tnt','block/diamond_block','block/furnace','block/oak_slab','block/stone_stairs','block/poppy','item/diamond_sword','block/chest','block/ender_chest','block/trapped_chest'];
   await C.inventoryIcons.prepare(keys);
   const sizes=keys.map(k=>bounds(k));
   result.versions.push([version,names.length,sizes]);
   if(names.length){
    for(const key of names){
     await C.inventoryIcons.prepare([key]);
     if(!C.inventoryIcons.icon(key))throw Error('Missing model '+key);
    }
   }
  }
  // A source texture with a non-square aspect ratio must not be stretched.
  const card=C.canvas(16,8),ink=card.getContext('2d');ink.fillStyle='#ff4400';ink.fillRect(0,0,16,8);
  const source=card.toDataURL();
  await C.selectPack(C.pack.version,{name:'inventory-test',assets:{'item/diamond':source,'block/diamond_block':source}});
  result.rect=bounds('item/diamond');result.custom=bounds('block/diamond_block');
  const bg=C.inventoryIcons.icon('block/diamond_block');
  const rgba=(x,y)=>[...bg.getContext('2d').getImageData(x,y,1,1).data];
  result.light=[rgba(32,12)[0],rgba(14,35)[0],rgba(46,35)[0]];
  return result;
 });
 assert.ok(checks.exact&&checks.output&&checks.shared&&checks.invalid,JSON.stringify(checks));
 assert.deepEqual(checks.cube.slice(0,2),[56,62]);
 assert.deepEqual(checks.shield.slice(0,2),[34,64]);assert.ok(checks.shield[2]>3,'wood texture');
 assert.deepEqual(checks.rect.slice(0,2),[64,32]);
 assert.deepEqual(checks.custom.slice(0,2),[56,62]);assert.ok(checks.light[0]>checks.light[1]&&checks.light[1]>checks.light[2]);
 for(const [version,n,sizes] of checks.versions){
  assert(n>180,version);
  assert(sizes.every(a=>a[0]>0&&a[1]>0),version);
  assert.deepEqual(sizes[1].slice(0,2),[56,62]);assert(sizes[4][1]<sizes[2][1]);
 }
 // A short window must leave room for the hint and the entire inventory.
 await p.setViewportSize({width:800,height:600});
 for(const id of ['gui-craft','gui-anvil','gui-double','gui-furnace','gui-hotbar']){
  const fit=await p.evaluate(id=>{
   const d=C.labelLayer(id);d.gui.bag=id!=='gui-hotbar';
   A.addLabel(d);A.editGameUI();
   const rect=selector=>document.querySelector(selector).getBoundingClientRect();
   const c=rect('.gui-canvas canvas'),slot=rect('[data-gslot]');
   const fits=c.top>=rect('.gui-preview').top&&c.bottom<rect('.gui-legend').top&&Math.abs(slot.width-slot.height)<.1;
   A.close();
   return fits;
  },id);
  assert.ok(fit,id+' clipped in a small window');
 }
 console.log('PASS inventory projection, slot layout, transparency, equipment depth, history, PNG and project round-trip',checks.versions.map(([v,n])=>v+' × '+n).join(', '));
});
