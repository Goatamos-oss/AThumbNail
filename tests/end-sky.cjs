'use strict';
const ui=require('./workspace-controls.cjs');
// Production ZIP reader, End skybox and flash, independent eye emission and save/reframe.
require('./editor-page.cjs')(async({p,open,assert})=>{
 const study=require('../tools/void-crossing.cjs')();
 const zip={name:'Void-Crossing.zip',mimeType:'application/zip',buffer:Buffer.from(study.zip)};
 const fs=require('node:fs'),path=require('node:path'),folder=process.env.ATH_QA_DIR;
 const press=action=>p.locator('[data-action="'+action+'"]:visible').first().click();
 await open('');await press('begin-3d');await p.click('[data-action="choose-world"][data-val="zip"]');
 await p.waitForSelector('#world-load-size');
 await p.evaluate(()=>C.vanilla.prepareModels(C.pack.version));
 const [picker]=await Promise.all([p.waitForEvent('filechooser'),p.evaluate(()=>A.run('world-file'))]);await picker.setFiles(zip);
 const ready=()=>p.waitForFunction(()=>{const f=window.f=A.space;
  return f?.frame?.pic&&!f.loading&&f.presented===f.seq&&f.frame.pic.width===f.quality.width(false)&&!f.frame.live});
 await ready();
 const details=await p.evaluate(async()=>{
  const d=f,dim=C.sceneDimension(d.data);
  d.draft.name='末地 · 虚空长桥';
  const hero=C.blankActor('hero','旅人','alex');
  Object.assign(hero,{armor:C.armorSet('diamond'),pose:'sky',right:'none',left:'none'});
  d.draft.actors=[hero];d.draft.labels=[];d.stands=[{id:hero.id,at:[66.45,68,51.9],heading:351,dim,height:1.86,raise:0}];d.teams=[];
  for(const [id,x,y,z,height,raise,heading,settings] of [
    ['ender-dragon',64,68,64,2.95,2.65,181,{wingLift:12,mobRoll:6,wingSpread:100,mobPose:'roar',neckPitch:33,neckCurl:-20,tailCurl:53,phase:44,gazeTarget:hero.id}],
    ['enderman',59.98,68,51.45,1.9,0,134,{}],
    ['enderman',67.6,68,67,1.95,0,171,{}]
   ]){
   const a=C.labelLayer('mob-'+id);Object.assign(a,settings);d.draft.labels.push(a);
   d.stands.push({id:a.uid,at:[x,y,z],height,raise,heading,dim});
  }
  const crystal=C.labelLayer('floating-crystal');
  d.draft.labels.push(crystal);
  d.stands.push({id:crystal.uid,at:[76.5,76,63.5],height:2.3,raise:.3,heading:230,dim});
  const motes=C.labelLayer('particle-portal',{particleFrame:7,particleDuration:24,particleSpread:1.35,particleSize:.1,particleCount:32,particleGlow:82});
  d.draft.labels.push(motes);d.stands.push({id:motes.uid,at:[59.98,68,51.45],height:2,raise:1.18,heading:180,dim});
  C.applyLightStyle(d,'studio');
  d.opt.f=654;
  Object.assign(d.finish,{skyReflection:34});
  Object.assign(d.sky,{endFlash:72,realmTint:39,realmFog:89});
  Object.assign(d.tune,{azimuth:5,altitude:19,power:104});
  await d.render();
  return [dim,!!d.data.world.environment.end_sky,!!d.data.world.environment.end_flash,d.opt.f];
 });
 assert.deepEqual(details,['minecraft:the_end',true,true,654]);await ready();
 await p.click('#finder-pane [data-val="sky"]');
 assert.equal(await p.locator('#lens [data-sky=realm]').inputValue(),'auto');
 assert.equal(await p.locator('#lens [data-sky=cloud]').count(),0);
 assert(await p.locator('#lens [data-action=sky-frame]').isVisible());
 const checks=await p.evaluate(async()=>{
  const {cam,light,lamp}=f.frame,world=f.data.world,w=864,h=486;
  const valid=C.validSky({...f.sky,endSky:200,endFlash:100})&&!C.validSky({...f.sky,endFlash:-1})&&!C.validSky({...f.sky,endSky:201});
  const climate=[light.realm,light.atmosphere.body,light.atmosphere.cloud,light.atmosphere.stars];
  const sample=(pos,flash,sky=100,v=world,dir=[0,0,1])=>{
   const d={...light,atmosphere:{...light.atmosphere,endFlash:flash,endSky:sky}};
   return Array.from(C.createSky(v,{...cam,pos},d,()=>0).sky(...dir,0,0,0));
  };
  const sky=sample(cam.pos,0),moved=sample([-203,64,9001],0),raw=world.environment.end_sky.p;
  const texture=sky.every((v,i)=>Math.abs(v-raw[i]*40/255*raw[3]/255)<.0001);
  const pulse=sample(cam.pos,100,100,world,light.sun).map((v,i)=>v-sample(cam.pos,0,100,world,light.sun)[i]);
  const fallback=sample(cam.pos,100,100,{environment:{}});
  const levels=sample(cam.pos,0,170).every((v,i)=>Math.abs(v-sky[i]*1.7)<.0001);
  const frameTry={...f,tune:{...f.tune},sky:{...f.sky,endFlash:0}};
  C.frameSun(frameTry);
  const result={valid,climate,texture,levels,fallback,pulse,same:sky.join()===moved.join(),flash:frameTry.sky.endFlash};
  const pixels=c=>c.getContext('2d').getImageData(0,0,w,h).data;
  const draw=()=>C.renderStands(f,C.rayImage(world,cam,w,{...light,captureDepth:true}),cam,light,lamp);
  const cpu=draw(),full=pixels(cpu);
  const e=f.draft.labels.find(a=>a.id==='mob-enderman'),intensity=e.eyeLight;
  e.eyeLight=0;
  const dim=pixels(draw());e.eyeLight=intensity;
  const eyes=(a,b)=>{
   let count=0;
   for(let y=140;y<280;y++)for(let x=680;x<w;x++){
    const i=(x+y*w)*4;
    if(a[i]>144&&a[i+2]>163&&a[i]-a[i+1]>32&&(!b||b[i]+66<a[i]))count++;
   }
   return count;
  };
  result.eyes=eyes(full,dim);
  const runner=C.navigationGPU();
  try{
   await runner.prepare(world,cam,light);
   if(runner.available(world)){
    const l={...light,quick:true},plan=f.motionCast.plan(cam,l,lamp);
    const frame=await runner.render(world,cam,w,l,plan);
    if(frame?.accelerated){
     const canvas=C.canvas(w,h);C.presentView(canvas,frame,true);const gpu=pixels(canvas);
     result.movingEyes=eyes(gpu);
     const mean=(x1,y1,x2,y2)=>{
      let t=0;
      for(let y=y1;y<y2;y++)for(let x=x1;x<x2;x++){
       const i=(x+y*w)*4;
       for(let c=0;c<3;c++)t+=Math.abs(full[i+c]-gpu[i+c]);
      }
      return +(t/(3*(x2-x1)*(y2-y1))).toFixed(2);
     };
     result.diff={all:mean(0,0,w,h),sky:mean(200,5,330,80),dragon:mean(348,73,466,250),enderman:mean(700,184,826,455)};
     const board=C.canvas(w*2,h),ctx=board.getContext('2d');ctx.drawImage(cpu,0,0);ctx.drawImage(canvas,w,0);
     result.board=board.toDataURL();
    }
   }
   result.issue=runner.reason;
  }finally{runner.stop()}
  return result;
 });
 if(checks.board&&folder)fs.writeFileSync(path.join(folder,'end-light.png'),Buffer.from(checks.board.split(',')[1],'base64'));
 delete checks.board;console.log('End stage',checks);
 assert.deepEqual(checks.climate,['end','off','off',0]);
 assert(checks.valid&&checks.levels&&checks.same&&checks.texture&&checks.pulse[2]>0&&checks.flash===65);
 assert.deepEqual(checks.fallback,[0,0,0]);
 assert(checks.eyes>10);
 if(process.env.ATH_REQUIRE_GPU)assert(checks.diff,checks.issue);
 if(checks.diff){
  assert(checks.movingEyes>10);
  assert(checks.diff.all<8&&checks.diff.sky<4&&checks.diff.dragon<12&&checks.diff.enderman<12);
 }
 await ui.choose(p,'#world-output','1280');
 await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.view?.stage?.length&&document.getElementById('busy').hidden);
 if(folder)fs.writeFileSync(path.join(folder,'Void-Crossing.zip'),zip.buffer);
 const capture=async(label)=>{
  const data=await p.evaluate(async()=>{
   const frame=s=>{
    const w=1280,canvas=C.canvas(w,720),plate=C.images.get(s.background.file);C.validateScene(s);C.drawCover(canvas,s,plate,w);
    return canvas.toDataURL();
   };
   const shot=frame(A.s),save=C.serialise(A.s,true);
   const check=await C.restore(save);await C.prepareActors(check);
   const reloaded=frame(check);
   return {shot,save,equal:shot===reloaded};
  });
  console.log('PNG roundtrip identical?',data.equal);
  assert(data.equal);
  if(!folder)return;const file=path.join(process.env.ATH_QA_DIR,label);
  fs.writeFileSync(file+'.png',Buffer.from(data.shot.split(',')[1],'base64'));fs.writeFileSync(file+'.athumb',JSON.stringify(data.save));
 };
 await capture('void-crossing');
 await press('space');await ready();
 assert.deepEqual(await p.evaluate(()=>[f.frame.light.realm,f.sky.endFlash,f.sky.realmTint,f.stands.length]),['end',72,39,6]);
});
