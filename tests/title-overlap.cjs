'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('F001');
 await p.keyboard.press('Control+k');await p.fill('#tool-query','标题穿插');await p.keyboard.press('Enter');
 const field='#properties [data-field="o.titleOverlap"]';
 await p.waitForSelector(field);
 const id=await p.evaluate(()=>A.selection);
 await p.selectOption(field,'arms');
 await p.waitForFunction(id=>A.frame.boxes.find(b=>b.uid===id)?.cutout,id);
 assert.equal(await p.evaluate(()=>A.selected().obj.behind),false);
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>!A.selected().obj.titleOverlap);
 await p.keyboard.press('Control+y');await p.waitForFunction(()=>A.selected().obj.titleOverlap==='arms');
 assert.equal(await p.evaluate(()=>A.selection),id);
 await shot(p,'title-overlap');
 const checks=await p.evaluate(async()=>{
  // A nearer torso must fill the hole from an occluded item. Check both
  // sides, then rotate/flip the title while the model stays in place.
  const coverage=C.titleCoverage(1280,720),title=C.labelLayer('font-hours',{titleOverlap:'items',width:160,x:640,y:360});
  const blank=C.canvas(160,160);blank.getContext('2d').fillRect(0,0,160,160);
  const part=(w,id)=>({w,h:160,alpha:new Uint8ClampedArray(w*160*4).fill(255),parts:new Uint8Array(w*160).fill(id)});
  const obj={x:640,y:360,rotation:0};
  coverage.record(obj,part(160,3),560,280,1);
  coverage.record(obj,part(80,0),640,280,1);
  const test=props=>{
   const c=coverage.cut({...title,...props},blank),g=c.getContext('2d');
   return [[20,80],[140,80],[80,20],[80,140]].map(([x,y])=>g.getImageData(x,y,1,1).data[3]);
  };
  const masks=[test({}).slice(0,2),test({flip:true}).slice(0,2),test({angle:90}).slice(2),test({titleOverlap:'head'}).slice(0,2)];
  const s=C.emptyProject(true),a=s.actors[0];
  Object.assign(a,{x:654,y:668,size:529,pose:'leap',armor:C.armorSet('netherite'),right:'item/diamond_sword',shadow:0,roll:-4,
   angles:{body:[11,-10,3],head:[-11,20,1],ra:[-105,-3,-35],la:[25,-9,14],rl:[-58,7,21],ll:[50,0,9]}});
  const d=C.labelLayer('font-hours',{text:'BOSS',width:980,y:294,angle:-5});s.labels=[d];
  await C.prepareActors(s);C.validateScene(s);
  const draw=(mode='none')=>{
   d.titleOverlap=mode;
   const c=C.canvas(640,360),frame=C.drawCover(c,s,null,640),sprite=frame.boxes.find(o=>o.kind==='actor').sprite;
   const parts=sprite.parts?[...new Set(sprite.parts)].sort():[];
   return {url:c.toDataURL(),parts};
  };
  const normal=draw(),modes=['items','arms','head','upper'].map(mode=>draw(mode));
  const exact=draw().url===normal.url;
  d.titleOverlap='arms';
  const hidden=structuredClone(s);hidden.actors[0].visible=false;
  const same=C.exportCanvas(hidden,null,640).toDataURL();hidden.labels[0].titleOverlap='none';
  const clear=same===C.exportCanvas(hidden,null,640).toDataURL();
  const recipe=C.workshop.template(s,'穿插');
  const restored=await C.restore(C.serialise(s));C.validateScene(restored);
  const asyncCanvas=await C.exportAsync(restored,null,1920);
  const pixelMatch=asyncCanvas.toDataURL()===C.exportCanvas(s,null,1920).toDataURL();
  const invalid=structuredClone(s);invalid.labels[0].titleOverlap='invalid';
  let rejected=false;try{C.validateScene(invalid)}catch{rejected=true}
  return {masks,visible:new Set([normal,...modes].map(d=>d.url)).size,normal:normal.parts,parts:modes[0].parts,
   exact,clear,pixelMatch,rejected,recipe:recipe.labels[0].titleOverlap,worker:C.workerExport(restored,1920)};
 });
 assert.deepEqual(checks,{masks:[[0,255],[255,0],[255,0],[255,255]],visible:5,normal:[],parts:[0,1,2,3],
  exact:true,clear:true,pixelMatch:true,rejected:true,recipe:'arms',worker:true});
 console.log('PASS title interleaving, front occluders, transform, undo and identical worker export');
});
