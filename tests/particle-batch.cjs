'use strict';
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('');
 await p.locator('[data-action="begin-3d"]:visible').first().click();
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.frame?.pic&&!f.frame.live&&
  f.presented===f.seq&&!f.inFlight&&!f.loading});
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);await ready();
 for(const bank of [0,27]){
 const res=await p.evaluate(async bank=>{
  const d=f,cam={...f.frame.cam,pitch:0,yaw:0,shift:[640,360],pos:[24,8,10],bank},w=768,h=432;
  const snap=C.canvas(w,h);snap.depth=new Float32Array(w*h);
  const ctx=snap.getContext('2d');ctx.fillStyle='#0e1928';ctx.fillRect(0,0,w,h);
  const {light,lamp}=f.frame;
  d.draft.actors=[];d.draft.labels=[];d.stands=[];
  for(let n=0;n<24;n++){
   const label=C.labelLayer(n%2?'particle-crit':'particle-damage_indicator',
    {particleShape:'burst',particleFrame:n%2?4:6,particleDuration:n%2?7:14,particleSize:.18,
     particleCount:n%2?17:4,particleSpread:.83,particleSeed:110+n*3,particleLift:.25});
   d.draft.labels.push(label);
   d.stands.push({id:label.uid,dim:'local',height:1.7+n%3*.2,raise:0,heading:n%2?168:188,
    at:[24+n%4*.53-.8,8+(n%2)*.13,15+(n%3)*.17].map((v,i)=>v+d.data.origin[i])});
  }
  const verifyMesh=()=>{
   const nav=C.navigationCast(d),model=C.navigationModel,uid=d.draft.labels[7].uid;
   const first=nav.plan(cam,light,lamp);
   if(!first)throw Error('Failed to prime particle atlas');
   let builds=0;
   const m=C.labelLayer('mob-ender-dragon');C.defaultMobGround(m);
   d.draft.labels.unshift(m);
   d.stands.unshift({id:m.uid,dim:'local',height:2.5,heading:180,at:d.stands[3].at.slice()});
   C.navigationModel=a=>{builds++;return model(a)};
   try{
    const same=frame=>{
     C.navigationModel=model;
     const ref=C.navigationCast(d).plan(cam,light,lamp);
     const good=frame&&ref&&['vertices','pixels','instances'].every(k=>{
      const a=frame.data[k],b=ref.data[k];
      return a.length===b.length&&a.every((n,i)=>Math.abs(n-b[i])<.00025);
     })&&JSON.stringify(frame.data.groups)===JSON.stringify(ref.data.groups);
     if(!good)throw Error('Reused atlas differs from cold build');
    };
    same(nav.plan(cam,light,lamp));
    const pose=builds;
    builds=0;C.navigationModel=a=>{builds++;return model(a)};
    const burst=d.draft.labels.find(l=>l.uid===uid);
    burst.particleSeed++;
    same(nav.plan(cam,light,lamp));
    const hit=builds;
    burst.particleSeed--;
    return {pose,hit};
   }finally{
    C.navigationModel=model;d.draft.labels.shift();d.stands.shift();nav.reset();
   }
  };
  const meshStats=verifyMesh();
  const save=JSON.stringify([d.stands,d.draft.labels]);
  const normal=C.batchStageParticles,render=C.actorRender,mesh=C.particleMesh;
  let sprites=0,points=0,batched=0;
  C.actorRender=(a,...args)=>{if(a.motes)sprites++;if(a.moteBatch)batched+=a.moteBatch.length;return render(a,...args)};
  C.particleMesh=(a,rotate)=>{const m=mesh(a,rotate);if(a.moteBatch)points=m.faces.length;return m};
  const draw=live=>C.renderStands(d,snap,cam,light,lamp,live);
  const pixels=c=>c.getContext('2d').getImageData(0,0,w,h).data;
  const orig=pixels(draw(true)),sample={sprites,points,batched,meshStats};
  C.batchStageParticles=v=>v;sprites=0;
  const other=pixels(draw(true));sample.separate=sprites;
  const before=draw(false).toDataURL();
  C.batchStageParticles=normal;sprites=0;const after=draw(false).toDataURL();
  let lit=0,close=0,ref=0;
  for(let i=0;i<w*h;i++){
   if(other[i*4]>60)ref++;
   if(orig[i*4]<61)continue;
   lit++;
   if([0,1,-1,w,-w,w+1,w-1,-w+1,-w-1].some(j=>other[(i+j)*4]>60))close++;
  }
  return {...sample,lit,ref,match:close/lit,still:sprites,same:before===after,saved:save===JSON.stringify([d.stands,d.draft.labels])};
 },bank);
 console.log(bank,res);assert.deepEqual(res.meshStats,{pose:1,hit:1});assert.equal(res.sprites,1);assert.equal(res.separate,24);
 assert.equal(res.batched,24);assert.equal(res.still,24);assert(res.points>190);
 assert(res.same&&res.saved&&res.lit>100&&res.ref>100&&res.match>.92);
 }
});
