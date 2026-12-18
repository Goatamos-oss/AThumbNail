'use strict';
require('./editor-page.cjs')(async({p,open,click,assert,shot})=>{
 await open('');await click('begin-2d');
 await p.waitForSelector('#busy',{state:'hidden'});
 await p.setViewportSize({width:1200,height:720});
 const show=async id=>{
  await p.evaluate(async id=>{const d=C.labelLayer(id);await C.gameUI.prepare([d]);A.addLabel(d)},id);
  await click('edit-gui');await p.waitForSelector('#gui-editor');
 };
 const slot=i=>p.locator('[data-gslot="'+i+'"]');
 const put=async(i,k)=>{
  await slot(i).click();await p.fill('#gui-query',k.split('/')[1]);
  await p.click('[data-gitem="'+k+'"]');await p.waitForSelector('#gui-apply:enabled');
 };
 const hash=data=>require('node:crypto').createHash('sha256').update(data).digest('hex');
 const picture=async()=>hash(await p.locator('#gui-canvas canvas').evaluate(c=>c.toDataURL()));
 await show('gui-anvil');
 for(const [i,k] of ['grass_block','tnt','diamond_block'].entries())await put(i,'block/'+k);
 await p.fill('#gui-query','');await shot(p,'anvil-blocks');
 const blocks=await picture(),undo=()=>p.keyboard.press('Control+z'),redo=()=>p.keyboard.press('Control+y');
 await put(1,'item/diamond_sword');const flat=await picture();
 await p.check('[data-gkey=solid]');const solid=await picture();assert.notEqual(solid,flat);
 await slot(2).click();await undo();assert.equal(await picture(),flat);
 assert.equal(await slot(2).getAttribute('aria-pressed'),'true');
 await redo();assert.equal(await picture(),solid);assert.equal(await p.inputValue('#gui-query'),'diamond_sword');
 const count='[data-gkey=count]';
 await p.fill(count,'23');await undo();assert.equal(await p.inputValue(count),'1');
 assert.ok(await p.locator(count).evaluate(e=>document.activeElement===e));
 await redo();assert.equal(await p.inputValue(count),'23');
 await p.check('[data-gkey=bag]');await slot(5).click();await undo();
 assert.equal(await slot(5).count(),0);assert.equal(await slot(2).getAttribute('aria-pressed'),'true');
 await p.fill('#gui-query','');await shot(p,'anvil-items');
 const final=await picture();assert.notEqual(final,blocks);await p.click('#gui-apply');
 assert.equal(hash(await p.evaluate(()=>C.gameUI.image(A.selected().obj).toDataURL())),final);
 const totals=await p.evaluate(async()=>{
  const G=C.gameUI,keys=['block/grass_block','block/tnt','block/diamond_block','item/diamond_sword','item/shield','block/oak_slab'];
  await C.vanilla.pendingModels(C.pack.version);await C.inventoryIcons.prepare(keys);
  const controls=keys.map((key,i)=>({...G.stack(key,1,i===3),solid:i===3||i===4}));
  const ref=C.labelLayer('gui-craft');ref.gui.slots.splice(0,controls.length,...controls);
  const expected=G.draw(ref).c.getContext('2d',{willReadFrequently:true});
  const crop=(ctx,[x,y])=>ctx.getImageData(x*4,y*4,64,64).data;
  const samples=controls.map((q,i)=>{
   const icon=document.createElement('canvas');icon.width=icon.height=64;
   const ctx=icon.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.scale(4,4);
   G.icon(ctx,q,0,0);
   return {object:crop(ctx,[0,0]),workbench:crop(expected,G.specs['gui-craft'].coords[i])};
  });
  let checked=0,images=0,gui=[];
  for(const [id,spec] of Object.entries(G.specs)){
   if(!spec.coords)continue;
   gui.push(id);
   const d=C.labelLayer(id);
   for(const bag of spec.kind==='container'?[false,true]:[false]){
    d.gui.bag=bag;d.gui.slots=spec.coords.map((_,i)=>controls[i%controls.length]);
    const {c,regions}=G.draw(d),g=c.getContext('2d',{willReadFrequently:true});
    if(regions.length!==(bag?spec.coords.length:spec.count))throw Error('slot count '+id);
    for(const i of regions.keys()){
     const [x,y]=spec.coords[i],{object,workbench}=samples[i%samples.length],actual=crop(g,[x,y]);
     const [l,t,w,h]=regions[i];
     if(x+8!==l+w/2||y+8!==t+h/2||(x+16)*4>c.width||(y+16)*4>c.height)throw Error('misaligned '+id+' '+i);
     // Compare the fully opaque object to the corresponding workbench
     // slot. The inventory background and transparency may differ.
     let pixels=0;
     for(let j=0;j<object.length;j+=4){
      if(object[j+3]!==255)continue;
      for(let k=j;k<j+4;k++)if(object[k]!==workbench[k]||object[k]!==actual[k])
       throw Error('different item at '+id+' '+i+' pixel '+j);
      pixels++;
     }
     if(pixels<160)throw Error('blank '+id+' '+i);
     checked++;
    }
    if(C.labelPNG(d,c.width).toDataURL()!==c.toDataURL())throw Error('export '+id);
    images++;
   }
  }
  return [gui,images,checked];
 });
 assert.ok(totals[0].includes('gui-anvil')&&totals[0].length>=14);
 console.log('Anvil draft, selected slot, undo, 3D items and export. Containers, images, slots:',totals[0].length,totals[1],totals[2]);
});
