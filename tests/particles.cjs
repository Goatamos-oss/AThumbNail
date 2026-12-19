'use strict';
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('');await p.evaluate(()=>A.close());
 const counts=await p.evaluate(async()=>{
  const summary=[];
  for(const version of ['1.21.11','26.2','26.3']){
   await C.selectPack(version);
   const all=C.particleList(),used=new Set(),missing=[],empty=[],invalid=[];
   for(const id of all){
    const d=C.labelLayer('particle-'+id);
    if(!C.particleValid(d))invalid.push(id);
    for(const k of C.particleFrames(id)){
     const t=C.tex('particle/'+k);used.add(k);
     if(!t||!t.p.some((v,j)=>j%4===3&&v>11))missing.push(k);
    }
    if(C.debrisSources[id]&&!C.tex(d.particleBlock))missing.push(d.particleBlock);
    const img=C.labelImage(d,130);
    if(!img||!C.readPixels(img).p.some((v,i)=>i%4===3&&v>11))empty.push(id);
    if(!C.navigationModel(C.navigationSubject(d)).faces.length)empty.push(id+' 3D');
   }
   const source=C.pack.names.filter(k=>k.startsWith('particle/'));
   summary.push({version,count:C.vanillaParticles.registry[version].length,bonus:all.length-C.vanillaParticles.registry[version].length,
    missing,empty,invalid,png:source.length,unused:source.filter(k=>!used.has(k.slice(9))),debris:C.particleAssets.filter(k=>!C.tex(k))});
  }
  await C.selectPack('26.2');
  return summary;
 });
 console.log(counts);
 assert.deepEqual(counts.map(k=>k.count),[115,125,128]);
 for(const row of counts){
  for(const k of ['missing','empty','invalid','unused','debris'])assert.deepEqual(row[k],[],row.version+' '+k);
  assert.equal(row.bonus,2);
 }
 const custom=await p.evaluate(async()=>{
  const id='particle-sonic_boom',d=C.labelLayer(id,{particleShape:'single',particleGlow:0});
  const thumbs=()=>Array.from({length:16},(_,i)=>C.labelImage({...d,particleFrame:i+1},140).toDataURL());
  const frames=thumbs(),hash=new Set(frames);
  const pack=names=>new File([fflate.zipSync({'assets/minecraft/particles/sonic_boom.json':
   new TextEncoder().encode(JSON.stringify({textures:names}))})],'sequences.zip');
  const custom=await C.packFromZip(pack(['minecraft:sonic_boom_9','sonic_boom_0']));
  let rejected=false;
  try{await C.packFromZip(pack(['../not_a_texture']))}catch{rejected=true}
  await C.selectPack('26.2',custom);
  const swapped=thumbs(),different=swapped[0]===frames[9]&&swapped[15]===frames[0];
  await C.selectPack('26.2');
  const base=C.labelLayer('particle-crit'),sample=b=>C.labelImage(b,330).toDataURL();
  const same=sample(base)===sample(structuredClone(base)),newSeed=sample(base)!==sample({...base,particleSeed:86});
  const valid=Object.keys(C.particleShapes).every(shape=>{
   const a={...base,particleShape:shape,particleFrame:3,particleSpin:24,particlePath:1.4,particleLift:.6};
   return C.moteLayout(a).length===(shape==='single'?1:a.particleCount)&&sample(a).length>400;
  });
  return [hash.size,different,rejected,same,newSeed,valid];
 });
 assert.deepEqual(custom,[16,true,true,true,true,true]);
 await p.click('[data-action=step][data-val=elements]');await p.click('[data-action=element-mode][data-val=particle]');
 await p.selectOption('#filter [data-list=particle-group]','幽匿与监守者');
 assert.equal(await p.locator('#choices [data-action=label]').count(),6);
 await p.click('[data-val="particle-sonic_boom"]');
 const time=p.locator('#properties .particle-group[data-section=particles-time]');
 assert.equal(await time.locator('[data-particle-tile]').count(),16);
 await time.locator('[data-particle-tile="12"]').click();
 assert.equal(await p.evaluate(()=>A.selected().obj.particleTile),12);
 await time.locator('[data-particle-tile="12"]').click();
 assert.equal(await p.evaluate(()=>A.selected().obj.particleTile),0);
 await time.locator('[data-frame-step="1"]').click();
 assert.equal(await p.evaluate(()=>A.selected().obj.particleFrame),11);
 await shot(p,'particles-canvas');
 const freeze=await p.evaluate(async()=>{
  const k=document.querySelector('[data-clip=particleFrame] [data-frame-play]');k.click();
  await new Promise(r=>setTimeout(r,150));
  const raw=A.selected().obj.particleFrame,active=A.previewClip.frame;
  const sample=A.sampleScene(A.s).labels.find(C.isParticle).particleFrame;
  k.click();
  const layer=A.selected().obj;
  const restored=(await C.restore(C.serialise(A.s,true))).labels.find(C.isParticle);
  const bad=C.serialise(A.s,true);bad.project.labels.find(C.isParticle).particleCount=80000;
  let invalid=false;try{await C.restore(bad)}catch{invalid=true}
  const marks=new Map([['one',{right:[120,125]}],['two',{head:[720,240]}]]);
  const linked=C.particleAnchored({...layer,particleFrom:'one',particleAnchor:'right',particleTo:'two',particleGoal:'head'},marks);
  return [raw,active,sample,layer.particleFrame,restored.particleFrame,invalid,Math.round(linked.x),linked.angle>0];
 });
 assert(freeze[1]>=1&&freeze[1]<=16);
 assert.deepEqual(freeze,[11,freeze[1],freeze[1],freeze[1],freeze[1],true,420,true]);
 await p.click('[data-action=vault][data-val=particles]');
 await p.click('[data-sub="战斗与反馈"]');
 assert(await p.locator('[data-asset-id="particle-crit"]').count());
 await p.keyboard.press('Escape');
 await p.evaluate(()=>A.run('begin-3d'));
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.frame?.pic&&!f.frame.live&&
  f.presented===f.seq&&!f.inFlight&&!f.loading});
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);await ready();
 await p.click('[data-shelf=particle]');await p.fill('#space-search','监守者');
 await p.click('[data-add="particle-sonic_boom"]');
 const view=await p.locator('#worldview').boundingBox();
 await p.mouse.click(view.x+view.width*.28,view.y+view.height*.76);await ready();
 await p.click('#lens [data-clip=particleFrame] [data-frame-step="1"]');
 const tidy=await p.evaluate(()=>['stand-new','stand-full','stand-close','stand-flip','stand-face','stand-medium']
   .every(k=>!document.getElementById(k))&&!document.getElementById('stand-person').offsetHeight);
 assert(tidy,'Selected particles should not show another subject picker or player controls');
 const grid=p.locator('#lens .particle-sheet .tile-strip');
 assert.equal(await grid.locator('button').count(),16);
 assert(await grid.evaluate(el=>el.scrollHeight<=el.clientHeight+2&&el.scrollWidth<=el.clientWidth+2));
 await grid.locator('[data-particle-tile="16"]').click();await ready();
 assert.equal(await p.evaluate(()=>f.draft.labels.find(a=>a.uid===f.staging.id()).particleTile),16);
 await p.click('#lens [data-particle-auto]');await ready();
 assert.equal(await p.evaluate(()=>f.draft.labels.find(a=>a.uid===f.staging.id()).particleTile),0);
 await p.click('#lens [data-section=particles-path] summary');
 await p.selectOption('[data-setting=particleTo]','hero');
 await p.selectOption('[data-setting=particleGoal]','face');await ready();
 const id=await p.evaluate(()=>f.staging.id());
 const tied=await p.evaluate(()=>{
  const view=C.sceneDraft(f,f.frame.cam,f.frame.light),a=f.draft.labels.find(o=>o.uid===f.staging.id()),p=view.stage.find(v=>v.id===a.uid);
  const sample=()=>C.stageEmitter(a,view,p,f.draft).a.particleVector;
  const u=sample();view.stage.find(v=>v.id==='hero').at[0]+=2;const w=sample();
  const plan=f.motionCast.plan(f.frame.cam,f.frame.light,f.frame.lamp);
  return [a.particleFrame,a.particleGoal,Math.hypot(...u.map((n,i)=>n-w[i])),plan.data.groups.some(g=>g.motes),plan.boxes.some(b=>b.uid===a.uid)];
 });
 console.log('3D endpoint tracking',tied);
 assert.deepEqual([tied[0],tied[1],Math.round(tied[2]),tied[3],tied[4]],[11,'face',2,true,true]);
 await shot(p,'particles-stage');
 await ui.choose(p,'#world-output','1280');await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.view?.stage?.length);
 assert(await p.evaluate(()=>C.isParticle(A.selected().obj)));
 await p.waitForSelector('#properties [data-section="particles-path"][open] [data-field="o.particleTo"]');
 const back=await p.evaluate(async id=>{
  const s=await C.restore(C.serialise(A.s,true)),l=s.labels.find(o=>o.uid===id);
  const box=C.drawCover(C.canvas(760,427),s,C.images.get(s.background.file),760);
  return [l.particleFrame,l.particleTo,l.particleGoal,!!C.placedStand(s.background,l),box.boxes.some(b=>b.uid===id)];
 },id);
 assert.deepEqual(back,[11,'hero','face',true,true]);
 console.log('Sequence overrides, 16 sonic frames, 10 shapes, 2D, 3D, target tracking, validation and project round trip OK');
});
