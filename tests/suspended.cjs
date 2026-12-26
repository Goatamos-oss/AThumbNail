'use strict';
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('');
 const result=await p.evaluate(async()=>{
  const ids=Object.keys(C.mobs).filter(id=>!C.mobGroundDefault(id)&&id!=='mob-ender-dragon');
  const rows=[];
  for(const id of ids){
   const row=C.mobActor({id});
   if(!row)continue;
   const centers=new Map();
   let pivot,drift=0,moving=0,delta=0;
   for(const mobPose of Object.keys(C.mobMoves(id)))for(const phase of [0,7,25,42,60,75,88,100]){
    const actor=C.mobActor({id,mobPose,phase,headTurn:0,headNod:0,mobYaw:0,mobPitch:0});
    const m=C.navigationModel(actor),o=m.origin;
    if(!pivot)pivot=o;
    drift=Math.max(drift,Math.hypot(...o.map((x,i)=>x-pivot[i])));
    if(id!=='mob-phantom')continue;
    const rel=q=>q.map((x,i)=>x-o[i]);
    const points=m.faces.slice(0,6).flatMap(f=>[f.p,f.p1,f.p2,f.p3].map(rel));
    const c=[0,1,2].map(i=>points.reduce((v,p)=>v+p[i],0)/points.length);
    const low=Math.min(...m.faces.flatMap(f=>[f.p[1],f.p1[1],f.p2[1],f.p3[1]]));
    if(!centers.has(mobPose))centers.set(mobPose,{c,low});
    const old=centers.get(mobPose);
    delta=Math.max(delta,Math.hypot(...c.map((x,i)=>x-old.c[i])));
    moving=Math.max(moving,Math.abs(low-old.low));
   }
   rows.push([id,drift,delta,moving,pivot]);
  }
  return rows;
 });
 const overlays=await p.evaluate(()=>{
  const errors=[],orig=C.projectPoint;
  try{
   C.projectPoint=(_,v)=>v;
   for(const mobPose of ['stride','dash'])for(const yaw of [0,37,90,170]){
    let reference;
    for(const phase of [0,8,23,35,58,75,89,100]){
     const d={...C.mobDefaults,id:'mob-phantom',uid:'floating',mobPose,phase,headTurn:0,headNod:0,
      mobPitch:9,mobYaw:yaw,x:640,y:360,width:413,angle:0,flip:false};
     const sprite=C.mobSprite(d,328),point=C.mobScreenMarks(d).center;
     const stand={id:d.uid,at:[0,3,0],raise:2,height:1.8,heading:yaw,tilt:0};
     const ctx={cam:{java:true},origin:[0,0,0]};
     const point3=C.creaturePoints(d,ctx,stand).body;
     const parts=[sprite.w,sprite.h,...point,...point3];
     if(!reference)reference=parts;
     if(parts.some((v,i)=>!Number.isFinite(v)||Math.abs(v-reference[i])>1e-5))
      errors.push({mobPose,yaw,phase,parts,reference});
    }
   }
  }finally{C.projectPoint=orig}
  return errors;
 });
 assert.deepEqual(overlays.slice(0,2),[],'2D framing or 3D bone overlay drifted');
 console.log('PASS stable flight framing and joint handles at 64 phases and angles');
 const phantom=result.find(row=>row[0]==='mob-phantom');
 assert.ok(phantom&&phantom[3]>3,'wing motion still changes the low point');
 assert.ok(result.length>5,'missing flying species');
 for(const row of result)assert.ok(row[1]<1e-6&&row[2]<1e-6&&row[4].every(Number.isFinite),JSON.stringify(row));
 console.log('PASS fixed body anchors across '+result.length+' flying and swimming species',phantom);
});
