'use strict';
// A support point is not a frustum test. The fourth camera is already
// beyond the dragon's torso, looking at only one of its wings.
require('./editor-page.cjs')(async({p,open,assert})=>{
await open('');
 await p.locator('[data-action="begin-3d"]:visible').first().click();
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.frame?.pic&&!f.frame.live&&
  f.presented===f.seq&&!f.inFlight&&!f.loading});
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);await ready();
await p.waitForFunction(()=>document.querySelector('#preview-backend').dataset.state!=='starting');await ready();const res=await p.evaluate(async()=>{
 const d=f,{light,lamp}=f.frame,stand=f.stands[0],actor=d.draft.actors[0],origin=d.data.origin,w=512,h=288;
 const dragon=C.labelLayer('mob-ender-dragon');
 const {faces,origin:center}=C.navigationModel(C.navigationSubject(dragon));
 const nodes=faces.flatMap(v=>[v.p,v.p1,v.p2,v.p3]);
 const dims=center.map((v,i)=>[Math.min(...nodes.map(n=>n[i]))-v,Math.max(...nodes.map(n=>n[i]))-v]);
 const montage=C.canvas(w*2,h*5),g=montage.getContext('2d');
 const collect=[];
 for(const [i,[model,x,y,z]] of [[actor,0,1.57,.62],[actor,.2,1.54,.4],[dragon,-6,3.2,3],[dragon,-5.3,3.15,-.12],[dragon,0,1,13]].entries()){
  d.stands=[{...stand,id:C.subjectId(model),height:2,heading:180,at:[128,80,22],raise:0}];
  d.draft.actors=[actor];d.draft.labels=[dragon];
  const c={...d.frame.cam,yaw:0,pitch:0,bank:0,pos:[128-x,80+y,22-z].map((v,i)=>v-origin[i]),f:900,shift:[640,360]};
  const flat=C.canvas(w,h);flat.depth=new Float32Array(w*h);
  flat.getContext('2d').fillStyle='#ff00ff';flat.getContext('2d').fillRect(0,0,w,h);
  const out=C.renderStands(d,flat,c,light,lamp),plan=d.motionCast.plan(c,light,lamp);
  g.drawImage(out,0,h*i);
  const v=C.sceneDraft(d,c,light);
  let gpu=false,hit=0,agreement=0,total=0;
  const pixels=out.getContext('2d').getImageData(0,0,w,h).data;
  const solid=i=>pixels[i]<215||pixels[i+1]>73||pixels[i+2]<215;
  let drawn=0;
  for(let i=0;i<pixels.length;i+=4)if(solid(i))drawn++;
  if(d.preview.active&&plan){
   const pic=await d.preview.render(d.data.world,c,w,{...light,quick:true,captureDepth:true},plan);
   if(pic?.accelerated){const dst=C.canvas(w,h);C.presentView(dst,pic,true);g.drawImage(dst,w,h*i);gpu=true;
    for(let j=1;j<h;j+=6)for(let k=1;k<w;k+=6){
     const x=(k+.5)*1280/w,y=(j+.5)*720/h;
     const found=C.pickAt(pic.boxes,x,y)?.uid===d.stands[0].id;
     if(found)hit++;
     const painted=solid((j*w+k)*4);
     if(found||painted)total++;
     if(found&&painted)agreement++;
    }
   }
  }
  const q=C.stageProjection({...C.backdropDefaults(),view:v},v.stage[0],model);
  collect.push({i,gpu,boxes:plan?.boxes.length,hidden:q.hidden,forward:q.sceneLens.forward,drawn,hit,overlap:agreement/(total||1)});
 }
 return {gpu:d.preview.active,display:document.querySelector("#preview-backend").dataset.state,dims,collect,url:montage.toDataURL()};
});
if(process.env.ATH_QA_DIR)require('fs').writeFileSync(process.env.ATH_QA_DIR+'/near.png',Buffer.from(res.url.split(',')[1],'base64'));
 console.log('Clipping',JSON.stringify(res.collect));
 assert(res.collect[3].forward<0);
 for(const v of res.collect){
  assert(v.drawn>3000&&!v.hidden&&v.boxes===1);
  if(process.env.ATH_REQUIRE_GPU==='1')assert(v.gpu);
  if(v.gpu){assert(v.hit>50);assert(v.overlap>.95)}
 }
});
