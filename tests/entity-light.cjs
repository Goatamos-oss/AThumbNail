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
  world.box(0,0,0,52,2,52,'stone');world.box(28,1,20,6,1,15,'lava');
  world.box(30,2,24,1,7,1,'brick');world.box(23,2,29,1,6,1,'brick');
  await C.prepareVolume(world.data);
  const d=f;d.data={...d.data,world:world.data,origin:[0,0,0]};
  const actor=d.draft.actors[0],dragon=C.labelLayer('mob-ender-dragon');
  Object.assign(actor,{pose:'calm',armor:C.armorSet('iron'),right:'none',left:'none'});
  d.draft.labels=[dragon];d.stands=[
   {id:actor.id,heading:180,at:[26,2,24],height:2.2,raise:0,dim:'local'},
   {id:dragon.uid,heading:180,at:[26,2,26],height:2,raise:1.45,dim:'local'}];
  d.style='studio';d.focus.mode='off';
  const light={...d.frame.light,style:'studio',sun:[0,1,0],shadow:1,haze:.1,captureDepth:true},
   lamp={...d.frame.lamp,source:'sun',angle:0,elevation:90,shadowMode:'cast',shadow:88,ambient:55,key:67,contrast:100,saturation:100,bloom:0,vignette:0};
  const cam={...d.frame.cam,pos:[26,10,10],pitch:18,yaw:0,bank:0,shift:[640,360],f:940};
  const before=C.rayImage(world.data,cam,w,light);
  const draw=(profile={})=>{
   Object.assign(d.previewProfile,{environment:true,depth:true,cast:true,contact:true,fog:true},profile);
   return C.renderStands(d,before,cam,light,lamp);
  };
  const frame=x=>x.getContext('2d').getImageData(0,0,w,h).data;
  const diff=(a,b,x0=0,x1=w)=>{
   let n=0,r=0,g=0,bv=0;
   for(let y=0;y<h;y++)for(let i=(y*w+x0)*4;i<(y*w+x1)*4;i+=4){
    const dr=a[i]-b[i],dg=a[i+1]-b[i+1],db=a[i+2]-b[i+2];
    if(Math.abs(dr)+Math.abs(dg)+Math.abs(db)<5)continue;n++;r+=dr;g+=dg;bv+=db;
   }
   return {n,r,g,b:bv};
  };
  let over=0;const shade=C.receiveStageShadows;
  C.receiveStageShadows=(...p)=>over=Math.max(over,shade(...p)||0);
  const full=draw(),raw=frame(full),flat=frame(draw({depth:false})),ambient=frame(draw({environment:false})),noCast=frame(draw({cast:false})),noFog=frame(draw({fog:false}));
  const noContact=frame(draw({contact:false}));draw();
  const plan=d.motionCast.plan(cam,light,lamp);
  const board=C.canvas(w,h*2),g=board.getContext('2d');g.drawImage(full,0,0);
  let gpu=false;
  const runner=C.navigationGPU();await runner.prepare(world.data,cam,light);
  if(runner.available(world.data)&&plan){
   const pic=await runner.render(world.data,cam,w,{...light,quick:true},plan);
   if(pic?.accelerated){const canvas=C.canvas(w,h);C.presentView(canvas,pic,true);g.drawImage(canvas,0,h);gpu=true}
  }
  const issue=runner.reason;runner.stop();return {gpu,issue,over,occlusion:diff(flat,raw),warm:diff(raw,ambient),shadow:diff(raw,noCast),fog:diff(raw,noFog),contact:diff(raw,noContact),
   emit:plan?.appearance.embers?.length,board:board.toDataURL()};
 });
 if(process.env.ATH_QA_DIR)require('node:fs').writeFileSync(require('node:path').join(process.env.ATH_QA_DIR,'dragon-stage.png'),Buffer.from(res.board.split(',')[1],'base64'));
 delete res.board;console.log(res);
 assert(res.over>1200&&res.shadow.n>10000&&res.shadow.r<0&&res.contact.n>80);
 assert(res.warm.n>400&&res.warm.r>res.warm.g*2&&res.warm.g>res.warm.b&&res.emit>0);
 assert(res.occlusion.n>220&&res.fog.n>1000);
 if(process.env.ATH_REQUIRE_GPU)assert(res.gpu,res.issue);
});
