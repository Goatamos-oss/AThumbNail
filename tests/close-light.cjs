'use strict';
// Measure a sword's diagonal shadow against a white shirt at export scale.
// The blade has stepped texels, but each individual edge should be straight.
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('T005');
 const check=await p.evaluate(async()=>{
  const w=48,h=48,cut=new Uint8ClampedArray(w*h*4),depth=new Float32Array(w*h);
  for(let y=4;y<42;y++)for(let x=4;x<12+(y>>1);x++)cut.set([196,42,20,255],4*(y*w+x));
  const original=cut.slice();
  C.resolveRigEdges(cut,depth,w,h);
  const shallow=new Uint8ClampedArray(200*30*4);
  for(let y=10;y<23;y++)for(let x=8;x<185;x++){
   if(y>=10+Math.floor(x/46))shallow.set([31,171,120,255],4*(y*200+x));
  }
  C.resolveRigEdges(shallow,new Float32Array(6000),200,30);
  const blended=shallow.filter((v,i)=>i%4===3&&v&&v!==255).length;
  // Coincident faces at slanted depths should retain their original order.
  const flat={uv:[0,0,1,1],atlas:1,p:[1,1,1.18],p1:[46,1,2.77],p2:[1,45,2.18],p3:[46,45,3.77]};
  const color=new Uint8ClampedArray(w*h*4),z=new Float32Array(w*h);z.fill(-Infinity);
  for(const red of [100,200])C.drawRigFace({...flat,src:{width:1,p:new Uint8Array([red,22,9,255])}},color,z,w,h,p=>p,
   {...C.defaultLight,albedoOnly:true},null,C.blankActor(),0,null);
  const specks=color.filter((v,i)=>i%4===0&&v>150).length;
  const mob=C.mobSprite(C.labelLayer('mob-pig',{mobPitch:15,mobYaw:331}),286,C.defaultLight,'cast');
  const alpha=mob.img.getContext('2d').getImageData(0,0,mob.w,mob.h).data;
  const pigAA=alpha.filter((v,i)=>i%4===3&&v>0&&v<255).length;
  let mixed=0,tinted=false,straight=true;
  for(let i=0;i<cut.length;i+=4){
   if(cut[i+3]>0&&cut[i+3]<255){mixed++;tinted||=cut[i]!==196||cut[i+1]!==42||cut[i+2]!==20}
   if((i/4)%w<11&&cut[i+3]!==original[i+3])straight=false;
  }
  const d=C.emptyProject(false);
  Object.assign(d.light,{contrast:100,angle:-31,elevation:54,key:90,ambient:48,contact:68,self:85,shadow:64,bloom:0,occlusion:0,saturation:100,shadowSoft:4});
  const actor=Object.assign(C.blankActor(),{pose:'ready',yaw:19,pitch:-8,roll:-12,angles:{ra:[-46,26,-39],la:[-23,31,25]},
   skin:'flowtives',size:2110,x:710,y:1330,shadow:0,rim:0,right:'item/diamond_sword'});
  d.actors.push(actor);
  const b=C.canvas(1280,720),ctx=b.getContext('2d'),q=C.canvas(1280,720);
  ctx.fillStyle='#c7d2dd';ctx.fillRect(0,0,1280,720);
  C.drawCover(q,d,b,1280);
  const px=q.getContext('2d').getImageData(0,0,1280,720).data;
  const edge=[],red=(x,y)=>px[4*(1280*y+x)];
  for(let x=851;x<936;x++){
   let y=155;
   while(y<265&&red(x,y)>155)y++;
   edge.push(y+(red(x,y-1)-155)/Math.max(1,red(x,y-1)-red(x,y)));
  }
  const slope=edge[0]-edge.at(-1);
  const roughness=edge.slice(1).reduce((a,v,i)=>a+Math.abs(edge[i]-v),0)/slope;
  const lane=C.actorLane(),light={...C.defaultLight,skipProjection:true};
  let parity=false;
  try{
   const main=C.actorRender(actor,1000,light);
   C.resetRigCache();
   const worker=await C.actorRender(actor,1000,light,false,lane);
   parity=!lane.fallback&&main.img.toDataURL()===worker.img.toDataURL();
  }finally{lane.close()}
  return {mixed,tinted,straight,slope,roughness,parity,blended,specks,pigAA};
 });
 console.log(check);
 assert.ok(check.mixed>=20&&!check.tinted&&check.straight);
 assert.ok(check.blended>80&&check.pigAA>300);
 assert.equal(check.specks,0);
 assert.ok(check.slope>20&&check.slope<33&&check.roughness<1.12);
 assert.ok(check.parity);
 console.log('PASS diagonal coverage without dark fringes, straight cast edge and foreground/worker parity');
});
