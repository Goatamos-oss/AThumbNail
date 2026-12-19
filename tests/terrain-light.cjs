'use strict';
const ui=require('./workspace-controls.cjs');
// A terrain-only fixture, without any bundled game textures. Exercise a
// lava ridge from ZIP to final image and three distinct light receivers.
require('./editor-page.cjs')(async({p,open,assert})=>{
 const study=require('../tools/ember-ridge.cjs')();
 const zip={name:'Ember-Ridge.zip',mimeType:'application/zip',buffer:Buffer.from(study.zip)};
 const fs=require('node:fs'),path=require('node:path'),folder=process.env.ATH_QA_DIR;
 const press=action=>p.locator('[data-action="'+action+'"]:visible').first().click();
 await open('');await press('begin-3d');await p.click('[data-action="choose-world"][data-val="zip"]');
 await p.waitForSelector('#world-load-size');
 await p.evaluate(()=>C.vanilla.prepareModels(C.pack.version));
 const [picker]=await Promise.all([p.waitForEvent('filechooser'),p.evaluate(()=>A.run('world-file'))]);await picker.setFiles(zip);
 const ready=()=>p.waitForFunction(()=>{const f=window.f=A.space;
  return f?.frame?.pic&&!f.loading&&f.presented===f.seq&&f.frame.pic.width===f.quality.width(false)&&!f.frame.live});
 await ready();
 const info=await p.evaluate(async({points,mobs})=>{
  const d=f,dim=C.sceneDimension(d.data),t=C.worldTeam(dim);
  C.applyLightStyle(d,'studio');Object.assign(d.tune,{azimuth:171,altitude:27,power:102});Object.assign(d.sky,{realmTint:37,realmFog:110,realmHeat:43});
  d.draft.name='下界 · 熔岩山脊';d.draft.actors=[];d.draft.labels=[];d.stands=[];d.teams=[t];
  Object.assign(t,{name:'山脊哨兵',follow:'camera',jitter:8});
  t.points=points.map(at=>[...at,0,...C.standLight(d.data,{at,height:t.height})]);
  for(const [key,x,y,z,height,raise] of mobs){
   const m=C.labelLayer(key);d.draft.labels.push(m);
   const at=[x,y,z],p={id:m.uid,heading:180,at,height,raise,dim};
   d.stands.push(p);
  }

  await d.render();
  return [dim,d.opt.at,d.frame.cam,f.frame.light.realm,d.teams[0].points.length];
 },{points:study.points,mobs:study.mobs});
 assert(info[0]==='minecraft:the_nether'&&info[3]==='nether'&&info[4]===study.points.length);await ready();
 const result=await p.evaluate(async()=>{
  const world=C.makeVolume(32,32,16);
  world.box(0,0,0,32,2,32,'stone');
  world.box(7,1,8,4,1,16,'lava');
  world.box(11,0,0,1,16,32,'stone');
  await C.prepareVolume(world.data);
  const origin=[177,57,-52],d={data:{world:world.data,origin},draft:{labels:[]},previewProfile:{environment:true},outputProfile:{environment:true}};
  const stand=(x,id)=>({at:[origin[0]+x,origin[1]+2,origin[2]+13.5],height:2,dim:'local',id});
  const a=stand(9.5,'near'),b=stand(12.5,'far');
  d.stands=[a,b];
  const sample=C.stageIrradiance(d,false),g1=sample(a),g2=sample(b);
  const cam={f:905,pos:[20,11,7],shift:[638,370],bank:11,pitch:22,yaw:-49,java:true};
  const read=(grid,x,y,z)=>{
   if(!grid)return [0,0];
   const point=C.projectPoint(cam,[x,y,z]),c={scale:1.3,sy:1.27,x:39,y:7};
   return C.gridSampler(grid,cam,c)(point.x*c.scale+c.x,point.y*c.sy+c.y,point.forward);
  };
  const near=read(g1,9.5,2.5,13.5),top=read(g1,9.5,4.5,13.5),far=read(g2,12.5,2.5,13.5);
  const t={dim:'local',height:2,id:'guards',points:Array.from({length:1600},(_,i)=>[...(i%2?a:b).at,0])};
  d.teams=[t];
  const v={teams:d.teams,teamLight:C.teamIrradiance(d,false)};
  const lit=C.memberIrradiance(v,t,1),dark=C.memberIrradiance(v,t,0);
  const cached=sample(a)===C.stageIrradiance(d,false)(a);
  const still=JSON.parse(JSON.stringify(v));
  d.previewProfile.environment=false;
  const separate=C.stageIrradiance(d,false)(a)===undefined&&C.teamIrradiance(d,false)===undefined&&C.stageIrradiance(d,true)(a)===g1&&!!C.teamIrradiance(d,true);
  return {near,top,far,lit,dark,cached,separate,length:still.teamLight.guards.length,valid:C.validTeamLight(still)&&C.validLightGrid(g1),
   invalid:[C.validLightGrid({...g1,step:0}),C.validLightGrid({...g1,values:g1.values.slice(0,-1)+'!'}),C.validTeamLight({...v,teamLight:{guards:'0'}})]};
 });
 console.log('Diffusion and shielding',result);
 assert(result.near[1]>.64&&result.top[1]<result.near[1]&&result.far[1]<1e-7&&result.far[0]>0);
 assert(result.lit[1]>.65&&result.dark[1]===0&&result.cached&&result.separate);
 assert(result.valid&&result.length===3200&&!result.invalid.some(Boolean));
 const painted=await p.evaluate(async()=>{
  const {cam,light,lamp}=f.frame,w=864,h=w*9/16;
  const draw=heat=>C.renderStands(f,C.rayImage(f.data.world,cam,w,{...light,captureDepth:true,groundHeat:heat}),cam,{...light,groundHeat:heat},lamp);
  const pixels=c=>c.getContext('2d').getImageData(0,0,w,h).data;
  const cold=pixels(draw(0)),full=draw(1),raw=pixels(full);
  const measure=(color,base)=>{
   let red=0,green=0,blue=0,total=0;
   for(let i=0;i<color.length;i+=4){
    const r=color[i]-base[i],g=color[i+1]-base[i+1],b=color[i+2]-base[i+2];
    if(r>2){red+=r;green+=g;blue+=b;total++}
   }
   return {total,red,green,blue};
  };
  const result={cpu:measure(raw,cold)};
  const runner=C.navigationGPU();
  await runner.prepare(f.data.world,cam,light);
  if(runner.available(f.data.world)){
   const render=async heat=>{
    const l={...light,groundHeat:heat,quick:true},plan=f.motionCast.plan(cam,l,lamp);
    const frame=await runner.render(f.data.world,cam,w,l,plan);
    if(!frame?.accelerated)return;
    const canvas=C.canvas(w,h);C.presentView(canvas,frame,true);return canvas;
   };
   const base=await render(0),stage=await render(1);
   if(base&&stage){
    const gpu=pixels(stage);result.gpu=measure(gpu,pixels(base));
   const compare=(a,b)=>{
    const zones={all:[0,0,w,h],sky:[344,2,500,50],magma:[470,261,558,334],blaze:[509,111,542,154],
     golem:[300,202,403,333],ghost:[399,62,448,103],crowd:[184,86,291,205],lava:[424,285,453,316]};
    const stats={};
    for(const [k,[x1,y1,x2,y2]] of Object.entries(zones)){
     const nn=(x2-x1)*(y2-y1),s=[0,0,0];let abs=0;
     for(let y=y1;y<y2;y++)for(let x=x1;x<x2;x++)for(let c=0;c<3;c++){
      const i=(x+y*w)*4+c,v=a[i]-b[i];s[c]+=v;abs+=Math.abs(v);
     }
     stats[k]=[...s,abs/3].map(s=>+(s/nn).toFixed(2));
    }
    return stats;
   };
   result.diff=compare(raw,gpu);
    const board=C.canvas(w,h*2),ctx=board.getContext('2d');
    ctx.drawImage(full,0,0);ctx.drawImage(stage,0,h);
    result.board=board.toDataURL();
   }
  }
  result.issue=runner.reason;runner.stop();return result;
 });
 if(painted.board&&folder)fs.writeFileSync(path.join(folder,'ridge-light.png'),Buffer.from(painted.board.split(',')[1],'base64'));
 delete painted.board;console.log('Warm surfaces',painted);
 if(process.env.ATH_REQUIRE_GPU)assert(painted.gpu,painted.issue);
 for(const a of [painted.cpu,painted.gpu].filter(Boolean))assert(a.total>400&&a.red>2*a.green&&a.green>a.blue);
 if(painted.diff){
  assert(painted.diff.all[3]<8&&painted.diff.sky[3]<3);
  for(const region of ['magma','blaze','golem','ghost','crowd'])assert(painted.diff[region][3]<16,region);
 }
 await ui.choose(p,'#world-output','1280');
 await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.view?.teams?.length&&document.getElementById('busy').hidden);
 if(folder)fs.writeFileSync(path.join(folder,'Ember-Ridge.zip'),zip.buffer);
 const capture=async(label)=>{
  const data=await p.evaluate(async()=>{
   const frame=s=>{
    const w=1280,canvas=C.canvas(w,720),plate=C.images.get(s.background.file);C.validateScene(s);C.drawCover(canvas,s,plate,w);
    return canvas.toDataURL();
   };
   const shot=frame(A.s),save=C.serialise(A.s,true);
   const check=await C.restore(save);await C.prepareActors(check);
   const reloaded=frame(check);
   // Check both long sample fields and malformed input at the project boundary.
   const v=check.background.view,t=v.teams[0],field=v.stage.find(a=>a.grid).grid;
   t.points.push(...t.points);
   v.teamLight[t.id]+=v.teamLight[t.id];C.validateScene(check);
   let rejected=0;
   v.teamLight[t.id]+='!';try{C.validateScene(check)}catch{rejected++}
   v.teamLight[t.id]=v.teamLight[t.id].slice(0,-1);field.values+='!';
   try{C.validateScene(check)}catch{rejected++}
   return {shot,save,equal:shot===reloaded,rejected};
  });
  console.log('PNG roundtrip identical?',data.equal);
  assert(data.equal&&data.rejected===2);
  if(!folder)return;
  const file=path.join(folder,label);
  fs.writeFileSync(file+'.png',Buffer.from(data.shot.split(',')[1],'base64'));fs.writeFileSync(file+'.athumb',JSON.stringify(data.save));
 };
 await capture('ember-ridge');
 console.log('PASS wall, crowd and multi-part local lighting, live GPU, world import and PNG round trip');
});
