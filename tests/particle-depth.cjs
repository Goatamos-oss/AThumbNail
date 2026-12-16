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
  world.box(29,2,24,2,7,1,'brick');world.box(23,2,29,2,6,1,'brick');
  await C.prepareVolume(world.data);
  const d=f;d.data={...d.data,world:world.data,origin:[0,0,0]};
  const actor=d.draft.actors[0],beam=C.labelLayer('particle-sonic_boom',{particleFrame:10,particleLength:12,particleCount:10,particleSize:1.7,particleSpin:130});
  Object.assign(actor,{pose:'calm',armor:C.armorSet('iron'),right:'none',left:'none'});
  d.draft.labels=[beam];d.stands=[
   {id:actor.id,heading:180,at:[26,2,24],height:2.2,raise:0,dim:'local'},
   {id:beam.uid,heading:180,at:[20,2,26],height:2,raise:2,dim:'local'}];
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
  const cyan=(p,k)=>p[k*4+1]>155&&p[k*4+2]>155&&p[k*4]<129&&p[k*4]+80<p[k*4+1];
  const hits=p=>{const out=[];for(let i=0;i<w*h;i++)if(cyan(p,i))out.push(i);return out};
  const full=draw(),raw=frame(full),pixels=hits(raw),flat=hits(frame(draw({depth:false})));draw();
  const plan=d.motionCast.plan(cam,light,lamp);
  const board=C.canvas(w,h*2),g=board.getContext('2d');g.drawImage(full,0,0);
  const result={pixels:pixels.length,unmasked:flat.length};
  const runner=C.navigationGPU();await runner.prepare(world.data,cam,light);
  if(runner.available(world.data)&&plan){
   const pic=await runner.render(world.data,cam,w,{...light,quick:true},plan);
   if(pic?.accelerated){
    const canvas=C.canvas(w,h);C.presentView(canvas,pic,true);
    g.drawImage(canvas,0,h);result.gpu=true;
    const all=hits(frame(canvas));result.live=all.length;
    result.match=all.filter(i=>[0,1,-1,w,-w].some(n=>cyan(raw,i+n))).length/all.length;
    pic.boxes=plan.boxes;plan.pick(pic);
    const sample=all.filter((v,i)=>i%7===0);
    result.pick=sample.filter(i=>C.pickAt(pic.boxes,(i%w+.5)*1280/w,(Math.floor(i/w)+.5)*720/h)?.uid===beam.uid).length/sample.length;
   }
  }
  result.reason=runner.reason;runner.stop();return {...result,board:board.toDataURL()};
 });
 if(process.env.ATH_QA_DIR)require('node:fs').writeFileSync(require('node:path').join(process.env.ATH_QA_DIR,'sonic-stage.png'),Buffer.from(res.board.split(',')[1],'base64'));
 delete res.board;console.log(res);
 assert(res.pixels>500&&res.unmasked>res.pixels+100);
 if(process.env.ATH_REQUIRE_GPU)assert(res.gpu,res.reason);
 if(res.gpu)assert(res.match>.9&&res.pick>.9);
});
