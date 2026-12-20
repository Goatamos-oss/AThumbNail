'use strict';
require('./editor-page.cjs')(async({p,open,shot,assert,click})=>{
 await open('F001');
 const step=op=>p.click('#skin-art [data-sk="'+op+'"]');
 const mask=k=>p.click('[data-mask="'+k+'"]');
 const tab=k=>p.click('[data-skin-tab="'+k+'"]');
 const ready=()=>p.waitForFunction(()=>document.querySelector('#sk-actor')?.width>100);
 const edit=async()=>{await p.evaluate(()=>A.run('actor-tab','skin'));await p.locator('[data-action=skin-studio]:visible').first().click();await ready()};
 const all=await p.evaluate(()=>{
  const errors=[],actors=C.mobFilter(),dims=new Set(),noHead=[];
  for(const id of actors){
   const q=C.labelLayer(id),tex=C.mobTexture(id,q.mobLook),{joints,faces,box,zones}=C.skinCanvas.build(q,tex,true,{});
   if(!zones.has('head'))noHead.push(id);
   if(!joints.length||!faces.some(f=>f.editable)||!C.validFace(C.newFace('joy',box)))errors.push([id,'UV']);
   const shape=Object.fromEntries(joints.map(k=>[k,[109,97,108]]));
   if(!C.validMobShape(shape))errors.push([id,'shape']);
   const m=C.skinCanvas.build(q,tex,true,shape);
   if(m.faces.some(f=>![...f.p,...f.p1,...f.p2,...f.p3,...f.n].every(Number.isFinite)))errors.push([id,'bounds']);
   if(id==='mob-ender-dragon'){
    const bound=faces=>Math.max(...faces.flatMap(q=>[...q.p,...q.p1,...q.p2,...q.p3]).map(Math.abs));
    const big=C.skinCanvas.build(q,tex,true,Object.fromEntries(joints.map(k=>[k,[175,175,175]])));
    if(bound(big.faces)>bound(faces)*2.2)errors.push([id,'scale propagation']);
   }
   dims.add(tex.width+'×'+tex.height);
  }
  const glyphs=[];
  for(const [key,{rows}] of Object.entries(C.faceMasks)){
   if(rows.length!==7||rows.some(x=>!/^[.drtw]{8}$/.test(x)))errors.push([key,'mask']);
   const png=C.faceStencil(C.newFace(key,[8,8,8,8])),data=C.readPixels(png).p;
   if(data[3]||data[7*4+3]||!data.some(n=>n))errors.push([key,'alpha']);
   glyphs.push(png.toDataURL());
  }
  return {errors,dims:dims.size,total:actors.length,distinct:new Set(glyphs).size,noHead:noHead.length};
 });
 console.log(all);assert.deepEqual(all.errors,[]);assert.equal(all.total,91);assert.equal(all.distinct,36);
 assert.deepEqual(await p.evaluate(()=>{
  const s=C.template('F056'),d=C.labelLayer('mob-pig',{mobShape:{head:[123,119,105]},faceParts:C.newFace('cool',[8,8,8,8])});
  s.labels.push(d);s.actors[0].faceParts=C.newFace('joy',[8,8,8,8]);
  const copy=C.workshop.decode(C.workshop.encode(C.workshop.create('template','Studio','',s)));
  const mob=copy.data.labels.at(-1);
  return [mob.mobShape.head,mob.faceParts.eyes,copy.data.actors[0].faceParts.mouth];
 }),[[123,119,105],'cool','joy']);
 const result=await p.evaluate(()=>{
  const art=C.canvas(64),g=art.getContext('2d');g.fillStyle='#585336';g.fillRect(0,0,64,64);
  g.fillStyle='#ffffff';g.fillRect(9,11,1,1);g.fillRect(14,11,1,1);
  const base=C.readPixels(art),ink=new Uint8ClampedArray(64*64*4),region=[8,8,8,8];
  const config={kind:'pencil',area:region,color:'#ee4358',mirror:true,weight:1};
  C.skinCanvas.stroke(ink,base,config,8*64+8,8*64+10);
  const count=()=>ink.filter((n,k)=>k%4===3&&n===255).length;
  const mirrored=count();
  C.skinCanvas.stroke(ink,base,{...config,kind:'fill'},8*64+12);
  const filled=count();
  C.skinCanvas.stroke(ink,base,{...config,kind:'restore'},8*64+12);
  return {line:C.skinCanvas.eyeLine(base),mirrored,filled,restored:count()};
 });
 assert.deepEqual(result,{line:3,mirrored:6,filled:62,restored:60});
 await p.evaluate(()=>{A.pickPlayerSkin(A.currentPlayer(),{skin:'steve',slim:false,player:'',outer:true});window.raw=C.skinTexture('steve',false).p.slice()});
 await edit();await mask('joy');await step('flip-face');
 await p.selectOption('[data-feature=mouth]','tongue');
 await step('undo');assert.equal(await p.inputValue('[data-feature=mouth]'),'joy');
 await step('redo');assert.equal(await p.inputValue('[data-feature=mouth]'),'tongue');
 await mask('joy');await step('retouch');await shot(p,'face-joy');
 const png=p.waitForEvent('download');await step('mask-file');const saved=await png;
 const bytes=await require('node:fs/promises').readFile(await saved.path());
 assert.equal(bytes.readUInt32BE(16),8);assert.equal(bytes.readUInt32BE(20),8);
 await step('model-paint');await step('clear-paint');
 const actor=await p.locator('#sk-actor').boundingBox();
 await p.mouse.click(actor.x+actor.width/2,actor.y+actor.height*.285);
 await p.click('#sk-apply');await p.waitForSelector('#skin-art',{state:'detached'});
 const meta=await p.evaluate(async()=>{
  const a=A.actor(),raw=C.skinTexture(a.skin,a.slim),painted=C.skinSurface(a,raw);
  const f=C.images.get(a.paintFile);
  const saved=structuredClone(C.serialise(A.s)),card=C.captureCharacter(a,'smile');
  const restored=await C.restore(saved),b=restored.actors.find(x=>x.id===a.id);
  const again=C.skinSurface(b,C.skinTexture(b.skin,b.slim));
  const count=f&&C.readPixels(f).p.filter((v,i)=>i%4===3&&v>0).length;
  let rejected=false;try{C.publicCharacter(card)}catch{rejected=true}
  return [raw.p.every((v,i)=>v===window.raw[i]),painted!==raw,painted.p.every((v,i)=>v===again.p[i]),
   b.paintFile!==a.paintFile,a.faceParts.eyes,count,!!card.files[a.paintFile],rejected];
 });
 assert.deepEqual(meta,[true,true,true,true,'joy',1,true,true]);
 await click('undo');await p.waitForFunction(()=>!A.actor().faceParts&&!A.actor().paintFile);
 await click('redo');await p.waitForFunction(()=>!!A.actor().faceParts&&!!A.actor().paintFile);
 await edit();await step('clear-face');await p.keyboard.press('Escape');
 assert.equal(await p.evaluate(()=>A.actor().faceParts.eyes),'joy');
 await p.evaluate(()=>{A.run('actor-tab','mob');A.run('add-mob','mob-pig')});
 await p.click('#properties [data-action=skin-studio]');await ready();await tab('shape');
 await p.selectOption('#sk-joint','head');await p.fill('#sk-axis0','144');
 await shot(p,'pig-shaped');await tab('face');await mask('cool');await p.click('#sk-apply');
 await p.waitForSelector('#skin-art',{state:'detached'});
 assert.deepEqual(await p.evaluate(async()=>{
  const target=A.mobTarget(),other=C.labelLayer(target.id),actors=[C.mobActor(target),C.mobActor(other)];
  const raw=C.mobTexture(target.id),patch=C.skinSurface(actors[0],raw);
  const b=(await C.restore(structuredClone(C.serialise(A.s)))).labels.find(l=>l.uid===target.uid);
  return [b.mobShape.head,b.faceParts.mouth,patch!==raw,raw===C.skinSurface(actors[1],raw),actors[0].mobShape.head[0]];
 }),[[144,100,100],'cool',true,true,144]);
 await p.click('#properties [data-action=skin-studio]');await ready();
 for(const [width,height] of [[1024,768],[768,1024],[390,844],[320,650]]){
  await p.setViewportSize({width,height});
  await shot(p,'face-'+width);
  assert.ok(await p.evaluate(()=>['skin-art','modal-body','modal-actions'].every(k=>{
   const el=document.getElementById(k);return el.scrollWidth<=el.clientWidth+1;
  })),'size '+width);
 }
 console.log('Skin studio: direct painting, isolated edits, face-only PNG, mirror/fill, rig scaling, save/load and undo passed');
});
