'use strict';
require('./editor-page.cjs')(async({p,open,assert,click,shot})=>{
 const field=k=>p.locator('[data-gkey="'+k+'"]');
 const action=k=>p.locator('[data-action="'+k+'"]:visible').first().click();
 const ready=()=>p.waitForFunction(()=>{const d=A.space;return !!d?.frame?.pic&&!d.loading&&d.presented===d.seq&&d.frame.pic.width===d.quality.width(false)});
 await open('');await action('begin-3d');await p.click('[data-action=choose-world][data-val=orchard]');await ready();
 await p.fill('#space-search','成就墙');await p.click('[data-add=gui-advancements]');
 await p.waitForSelector('#stand-gui');await p.click('#place-right');await ready();
 await p.click('#stand-gui');await field('columns').selectOption('6');await p.click('#gui-apply:enabled');await ready();
 assert.deepEqual(await p.evaluate(()=>{
  const d=A.space,v=d.draft.labels.at(-1);
  const panel=C.navigationModel(C.navigationSubject(v,d.stands.at(-1)));
  return [v.gui.slots.length,panel.faces.filter(v=>v.panel).length];
 }),[18,2]);
 await shot(p,'advancement-3d');
 await open('F056');
 const test=async()=>{
  const base=C.emptyProject(false),w=1280,h=720,pic=C.canvas(w,h),g=pic.getContext('2d');
  g.fillStyle='#86b8f9';g.fillRect(0,0,w,h);g.fillStyle='#556344';g.fillRect(0,256,w,h-256);
  // A blue lake disconnected from the sky cannot be selected with the sky sample.
  g.fillStyle='#86b8f9';g.fillRect(100,480,200,120);
  pic.depth=new Float32Array(w*h);pic.depth.fill(8,w*256);
  const b=base.background={kind:'scene',scene:'orchard',...C.backdropDefaults(),
    file:await C.registerImage(pic.toDataURL()),depthFile:await C.saveDepth(pic)};
  const snap=(canvas,x,y)=>[...canvas.getContext('2d').getImageData(x,y,1,1).data];
  const sky=C.skyPNG(base,pic,'sky',1280),land=C.skyPNG(base,pic,'terrain',1280);
  const set=[snap(sky,1,1)[3],snap(sky,0,256)[3],snap(land,1,255)[3],snap(land,200,559)[3]];
  const mix=C.canvas(w,h),ctx=mix.getContext('2d');
  ctx.drawImage(sky,0,0);ctx.drawImage(land,0,0);
  const original=g.getImageData(0,0,w,h).data;
  if(!ctx.getImageData(0,0,w,h).data.every((v,i)=>v===original[i]))throw Error('seam at sky edge');
  const live={...base,background:{...b,liveDepth:pic,inMotion:true}};
  pic.framePixels=g.getImageData(0,0,w,h);
  if(snap(C.skyPNG(live,pic,'terrain',1280),64,64)[3])throw Error('live image ignored mask');
  const cave={...b,liveDepth:{width:w,height:h,depth:new Float32Array(w*h).fill(50)}};
  const sample={kind:'image',...C.backdropDefaults(),file:b.file,skyCut:{tolerance:3,points:[[.5,.2]]}};
  const first=C.skyLayer(sample,pic,w,h);
  const sampled=[first.contains(60,30),first.contains(144,505),C.roomForBadges(cave,pic)];
  sample.skyCut.points.push([.11,.72]);
  sampled.push(C.skyLayer(sample,pic,w,h).contains(144,505));
  Object.assign(sample,{zoom:130,dx:90,dy:-30});
  const [left,top,sx,sy]=C.photoBox(pic,sample);
  const mask=C.skyLayer(sample,pic,w,h);
  sampled.push(mask.contains(left+.7*sx,top+.18*sy),mask.contains(left+.7*sx,top+.91*sy));
  // A bloom on the sky also lights the terrain below it. Disable grading
  // for this exact geometry comparison; the two passes straddle grading.
  Object.assign(base.light,{bloom:0,vignette:0,saturation:100,contrast:100});
  await A.replace(base);
  A.placeLabel('gui-advancements');
  const d=A.s.labels[0],G=C.gameUI;
  await G.prepare([d]);
  const plain={...A.s,labels:[]},fg=structuredClone(A.s);
  delete fg.labels[0].occlusion;
  const render=s=>C.readPixels(C.exportCanvas(s,A.background,w)).p;
  const clean=render(plain),front=render(fg),between=render(A.s);
  let above=0,diff=0,below=0;
  for(let i=0;i<front.length;i++)if(front[i]!==clean[i]){
   if(i<256*w*4)above++;else below++;
   if(between[i]!== (i<256*w*4?front:clean)[i])diff++;
  }
  if(above<1000||below<1000||diff)throw Error('terrain clip '+[above,below,diff]);
  return {set,sampled,kind:d.occlusion?.kind,slots:G.draw(d).regions.length};
 };
 assert.deepEqual(await p.evaluate(test),{set:[255,0,0,255],sampled:[true,false,false,true,true,false],kind:'sky',slots:21});
 await shot(p,'advancement-matte');
 await click('edit-gui');await p.waitForSelector('#gui-editor');
 const slot=i=>p.locator('[data-gslot="'+i+'"]');
 await slot(3).click();await field('frame').selectOption('challenge');await field('obtained').check();
 await p.click('[data-gdo=style]');
 await field('links').selectOption('across');
 await field('columns').selectOption('8');await field('lines').selectOption('4');
 assert.equal(await p.locator('[data-gslot]').count(),32);
 await slot(23).click();await p.fill('#gui-query','golden_apple');
 await p.click('[data-gitem="item/golden_apple"]');await p.waitForSelector('#gui-apply:enabled');
 await p.click('[data-gdo=undo]');await p.click('[data-gdo=redo]');
 await field('sparse').check();
 await shot(p,'advancement-edit');
 await p.click('#gui-apply:enabled');
 const check=await p.evaluate(async()=>{
  const s=A.s,d=s.labels[0],w=C.workshop,u=d.gui;
  const copy=await C.restore(C.serialise(s,true)),a=copy.labels[0];
  const send=w.decode(w.encode(w.publicCopy(s,'成就挑战').recipe)).data.labels[0];
  const same=v=>v.occlusion?.kind==='sky'&&C.gameUI.image(v).toDataURL()===C.gameUI.image(d).toDataURL();
  let invalid=0;
  for(const f of [u=>u.columns=14,u=>u.slots.pop(),u=>u.slots[2].frame='bogus',u=>u.gap=-1]){
   const edited=structuredClone(C.serialise(s,true));f(edited.project.labels[0].gui);
   try{await C.restore(edited)}catch{invalid++}
  }
  return [u.slots[23].resource,u.slots[3].resource,u.slots[10].frame,u.slots[10].obtained,u.links,u.sparse,same(a),same(send),invalid];
 });
 assert.deepEqual(check,['item/golden_apple','item/diamond','challenge',true,'across',true,true,true,4]);
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>A.s.labels[0]?.gui.slots.length===21);
 const missing=await p.evaluate(async()=>{
  const errors=[],G=C.gameUI;
  for(const version of ['1.21.11','26.2','26.3']){
   if(C.pack.version!==version)await C.selectPack(version);
   const single=C.labelLayer('gui-advancement'),d=C.labelLayer('gui-advancements');
   await G.prepare([single,d]);
   if(G.draw(single).regions.length!==1)errors.push('single');
   for(const entry of d.gui.slots)if(!C.inventoryIcons.icon(entry.resource))errors.push([version,entry.resource]);
   for(const shape of ['task','goal','challenge'])for(const state of ['obtained','unobtained']){
    const key='gui/sprites/advancements/'+shape+'_frame_'+state;
    if(!C.tex(key)?.image)errors.push([version,key]);
   }
  }
  return errors;
 });
 assert.deepEqual(missing,[]);
 // The 2D selection has its own command. Sharing "sky-reset" with the
 // 3D weather panel used to make that panel's reset button a no-op.
 await p.evaluate(async()=>{
  const project=C.emptyProject(false);
  project.background={kind:'image',...C.backdropDefaults(),file:A.s.background.file,
    skyCut:{tolerance:3,points:[[.5,.2]]},skyPart:'sky'};
  await A.replace(project);
 });
 await action('sky-cut-reset');
 assert.equal(await p.evaluate(()=>!A.s.background.skyCut&&!A.s.background.skyPart),true);
 await p.keyboard.press('Control+z');
 await p.waitForFunction(()=>A.s.background.skyCut?.points?.length===1);
 console.log('PASS advancement icons and six frames in 3 packs, GUI edit + undo, sharing, 3D, sky depth, manual samples, transparent split and lossless recombination');
});
