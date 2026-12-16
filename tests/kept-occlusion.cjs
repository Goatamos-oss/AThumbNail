'use strict';
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('');
 await p.locator('[data-action="begin-3d"]:visible').first().click();
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.frame?.pic&&!f.frame.live&&
  f.presented===f.seq&&!f.inFlight&&!f.loading});
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);await ready();
 await p.waitForFunction(()=>document.querySelector('#preview-backend').dataset.state!=='starting');await ready();
 const res=await p.evaluate(async()=>{
  const world=C.makeVolume(52,52,32),w=768,h=w*9/16;
  world.box(0,0,0,52,2,52,'stone');world.box(22,2,24,8,9,1,'brick');
  await C.prepareVolume(world.data);
  const d=f;d.data={...d.data,world:world.data,origin:[0,0,0]};
  const a=d.draft.actors[0];
  Object.assign(a,{pose:'calm',armor:C.armorSet('diamond'),right:'none',left:'none'});
  d.stands=[{id:a.id,heading:180,at:[26,2,34],height:4,raise:0,dim:'local'}];
  d.focus.mode='off';
  const lamp={...d.frame.lamp,source:'sun',shadowMode:'none',contrast:100,saturation:100,bloom:0,vignette:0};
  const cam={...d.frame.cam,pos:[26,4,2],pitch:0,yaw:0,bank:0,shift:[640,360],f:940};
  const opts=d.previewProfile;
  Object.assign(opts,{depth:true,cast:false,contact:false,distance:16,keepPeople:true});
  const lights=()=>C.renderLight(d,{...d.frame.light,style:'vanilla',shadow:0,haze:0,captureDepth:true},false,cam);
  const light=lights(),baseline=C.rayImage(world.data,cam,w,light);
  const center=pic=>C.pixelDepth(pic,w/2,h/2);
  const shot=(depth)=>{
   opts.depth=depth;
   const frame=C.renderStands(d,baseline,cam,light,lamp);
   return frame.getContext('2d').getImageData(w/2-10,h/2-10,20,20).data;
  };
  const diff=(a,b)=>a.filter((n,i)=>Math.abs(n-b[i])>16).length;
  const wall=shot(true),unmasked=shot(false);opts.depth=true;
  const result={far:light.far,wall:center(baseline),difference:diff(wall,unmasked)};
  opts.keepPeople=false;result.disabled=lights().far;d.objects[a.id]={keep:true};
  result.pin=lights().far;d.objects[a.id].editor=false;result.hidden=lights().far;
  d.objects[a.id].editor=true;
  const runner=C.navigationGPU();await runner.prepare(world.data,cam,light);
  async function render(){
   const l=lights(),plan=d.motionCast.plan(cam,l,lamp);
   const pic=await runner.render(world.data,cam,w,{...l,quick:true},plan);
   if(!pic?.accelerated)throw Error('Expected GPU pass '+runner.reason);
   const bitmap=C.canvas(w,h);C.presentView(bitmap,pic,true);
   return {pic,plan,patch:bitmap.getContext('2d').getImageData(w/2-10,h/2-10,20,20).data};
  }
  if(runner.available(world.data)){
   const {pic}=await render();result.gpu=center(pic);
   result.blocked=!C.pickAt(pic.boxes,640,360);
   // With the near wall outside the view, camera motion across the
   // instance cutoff must affect pixels and picking, not reload the mesh.
   cam.pos=[12,4,2];d.stands=[];
   const team=C.worldTeam('local');team.points=[[12,2,34,0,15,0]];team.height=4;d.teams=[team];
   const far=await render();
   cam.pos=[12,4,22];const near=await render();
   result.reused=near.plan.serial===far.plan.serial;
   cam.pos=[12,4,2];d.objects[team.id]={keep:true};
   const pin=await render();
   result.team=[far,near,pin].map(({pic})=>!!pic.teamHits?.at(640,360));
   result.memberPixels=diff(far.patch,pin.patch);
   result.teamFar=lights().far;
  }
  result.reason=runner.reason;runner.stop();return result;
 });
 console.log('Occluder and team distance',res);
 assert(res.far>=32&&res.wall>21&&res.wall<23&&res.difference>100);
 assert.equal(res.disabled,16);assert.equal(res.pin,res.far);assert.equal(res.hidden,16);
 if(process.env.ATH_REQUIRE_GPU)assert(res.gpu,res.reason);
 if(res.gpu){
  assert.equal(res.gpu,res.wall);assert(res.blocked&&res.reused);
  assert.deepEqual(res.team,[false,true,true]);assert(res.memberPixels>100&&res.teamFar>=32);
 }
});
