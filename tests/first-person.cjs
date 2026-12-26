'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('F001');
 await p.setViewportSize({width:1366,height:768});
 const original=await p.evaluate(()=>structuredClone(A.s.actors));
 const select=action=>p.locator('#properties [data-action="'+action+'"]');
 const hand=()=>p.evaluate(()=>A.selected().obj);
 await p.click('#steps [data-action=step][data-val=actors]');
 await p.click('#filter [data-val=pose]');
 await p.click('#choices [data-action=label][data-val=first-person]');
 await p.waitForFunction(()=>A.frame?.boxes.some(b=>b.pov));
 const starting=await hand();
 assert.equal(starting.id,'first-person');
 assert.equal(starting.povSkin,original[0].skin);
 assert.equal(await p.locator('#edit-pins .corner').count(),4);
 assert.equal(await p.evaluate(()=>A.s.background.toneAmount),0);
 assert.equal(await p.evaluate(()=>A.s.labels.length),1);
 await p.click('#properties [data-action=pov-side][data-val=left]');
 assert.equal((await hand()).x,1280-starting.x);
 await p.click('#properties [data-action=pov-pose][data-val=swing]');
 assert.equal((await hand()).povPose,'swing');
 await select('pov-item').click();
 await p.fill('#item-q','钻石斧');
 await p.click('#item-choice [data-val="item/diamond_axe"]');
 await p.waitForFunction(()=>A.selected().obj.resource==='item/diamond_axe');
 assert.deepEqual(await p.evaluate(()=>A.s.actors),original);
 await select('pov-aim').click();
 await p.waitForFunction(()=>A.frame?.boxes.some(b=>b.uid===A.s.labels.find(l=>l.id==='aim-ring')?.uid));
 const ring=await p.evaluate(()=>{
  const ring=A.s.labels.find(l=>l.id==='aim-ring');
  const box=A.frame.boxes.find(b=>b.uid===ring.uid),ref=A.frame.anchors.get(ring.bind).center;
  return {target:ring.bind,atChest:box.x===ref[0]&&box.y===ref[1],center:C.pickAt([box],box.x,box.y)?.uid||'',
   hit:C.pickAt([box],box.x+box.w*77/240,box.y)?.uid===box.uid,
   title:A.s.labels.some(d=>d.text==='AIM GUIDE'&&d.behind),blue:A.s.background.toneAmount>0};
 });
 assert.deepEqual(ring,{target:original[0].id,atChest:true,center:'',hit:true,title:true,blue:true});
 await shot(p,'first-person');
 await p.keyboard.press('Control+z');
 await p.waitForFunction(()=>A.s.labels.length===1);
 assert.equal((await hand()).uid,starting.uid);
 assert.equal(await p.evaluate(()=>A.s.background.toneAmount),0);
 await p.keyboard.press('Control+y');
 await p.waitForFunction(()=>A.s.labels.length===3);
 await select('pov-aim').click();
 assert.equal(await p.evaluate(()=>A.s.labels.length),3);
 assert.deepEqual(await p.evaluate(()=>A.s.actors),original);
 await p.keyboard.press('Control+k');
 await p.fill('#tool-query','背景滤镜');await p.keyboard.press('Enter');
 await p.waitForSelector('#properties [data-id="背景滤镜"][open]');
 await p.selectOption('#properties [data-field="b.toneMode"]','solid');
 await p.click('#properties [data-action=bg-tone][data-val=deep]');
 assert.deepEqual(await p.evaluate(()=>[A.s.background.toneMode,A.s.background.toneColor]),['solid','#254396']);
 await p.click('#properties [data-action=bg-tone][data-val=off]');
 assert.equal(await p.evaluate(()=>A.s.background.toneAmount),0);
 await p.keyboard.press('Control+k');await p.fill('#tool-query','第一人称');
 // With an existing layer the top hit selects it. The explicit command adds another.
 await p.keyboard.press('Enter');await p.waitForFunction(id=>A.selection===id,starting.uid);
 await p.keyboard.press('Control+k');await p.fill('#tool-query','添加第一人称动作');
 await p.keyboard.press('Enter');await p.waitForFunction(()=>A.s.labels.filter(d=>d.id==='first-person').length===2);
 const check=await p.evaluate(async()=>{
  const s=C.emptyProject(true);
  const hand=C.labelLayer('first-person'),fixture=C.canvas(160,90),g=fixture.getContext('2d');
  g.fillStyle='#141414';g.fillRect(0,0,80,90);
  g.fillStyle='#cccccc';g.fillRect(80,0,80,90);
  const draw=()=>C.exportCanvas(s,fixture,320,'background');
  const rgb=(c,x,y=20)=>[...c.getContext('2d').getImageData(x,y,1,1).data].slice(0,3);
  const raw=draw();
  Object.assign(s.background,{toneMode:'mono',toneAmount:100,toneColor:'#009ddd'});
  const mono=draw(),dark=rgb(mono,40),bright=rgb(mono,222);
  const titleSafe=()=>{
   const scene={...s,actors:[],labels:[C.labelLayer('aim-ring',{x:640,y:360,width:240,color:'#ff0000',border:23})],
    light:{...s.light,saturation:100,contrast:100,vignette:0,bloom:0,upperFade:0,lowerFade:0}};
   return rgb(C.exportCanvas(scene,fixture,640),359,180);
  };
  const ringA=titleSafe();s.background.toneMode='solid';const ringB=titleSafe();
  const solid=rgb(draw(),46);s.background.toneAmount=0;const clear=draw().toDataURL()===raw.toDataURL();
  const crops=Object.keys(C.aspectRatios).every(platformRatio=>[0,37,100].every(cropPosition=>{
   const state={platformRatio,cropPosition},b=C.platformBounds(state);
   return ['right','left'].every(povSide=>{
    const d={povSide};C.povHome(d,state);
    return d.x>b.x&&d.x<b.x+b.width&&Math.abs(d.x-b.x-b.width/2)>b.width*.18;
   });
  }));
  s.labels=[hand];s.background.toneAmount=74;
  await C.prepareActors(s);
  const poses=Object.keys(C.povPoses).map(povPose=>C.labelPNG({...hand,povPose},172).toDataURL());
  const motions=[0,25,50,75].map(povFrame=>C.labelPNG({...hand,povPose:'swing',povFrame},144).toDataURL());
  const left=C.labelPNG({...hand,povSide:'left'},172);
  const isSolid=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>50);
  const recipe=C.workshop.template(s,'第一人称');
  const skin=C.canvas(64,64);skin.getContext('2d').drawImage(C.skinTexture('steve',false).image,0,0);
  hand.povSkin=await C.registerImage(skin.toDataURL(),'skin');
  const saved=C.serialise(s),restored=await C.restore(saved);
  C.validateScene(restored);
  const file=restored.labels[0].povSkin,local=file!==hand.povSkin&&C.images.has(file)&&
   saved.files[hand.povSkin]===skin.toDataURL()&&C.labelPNG(hand,225).toDataURL()===C.labelPNG(restored.labels[0],225).toDataURL();
  const rejects=fn=>{try{fn();return false}catch{return true}};
  const privateSkin=rejects(()=>C.workshop.template(s,'本机皮肤'));
  const invalid=[{resource:'invalid'},{povFrame:101},{povTint:'red'},{povPose:'constructor'},{povSide:'both'}]
   .every(patch=>rejects(()=>C.validateScene({...s,labels:[{...hand,...patch}]})))&&
    rejects(()=>C.validateScene({...s,background:{...s.background,toneAmount:101}}));
  C.releaseDetached(restored);C.releaseDetached(s);
  return {shades:dark[0]<dark[2]&&bright[2]>dark[2]&&bright[0]<bright[2],solid,clear,ringA,ringB,crops,local,privateSkin,invalid,
   recipe:recipe.labels[0].povPose==='ready'&&recipe.background.toneAmount===74,
   poses:new Set(poses).size,motions:new Set(motions).size,otherHand:isSolid(left)&&left.toDataURL()!==poses[0]};
 });
 assert.deepEqual(check,{shades:true,solid:[0,157,221],clear:true,ringA:[255,0,0],ringB:[255,0,0],crops:true,local:true,privateSkin:true,
  invalid:true,recipe:true,poses:6,motions:4,otherHand:true});
 console.log('PASS hand poses, grip, independent enemy and reticle, blue background only, undo, crops, export, skin round-trip and workshop privacy');
});
