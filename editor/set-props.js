// Poseable set dressing. All colours come from the user's active pack. The
// lid and the clasp share one hinge, the two oars turn about the gunwales.
(()=>{
'use strict';
const C=window.CoverStudio;
C.chestKinds={normal:'普通箱子',trapped:'陷阱箱',ender:'末影箱',christmas:'圣诞箱子',copper:'铜箱子',copper_oxidized:'氧化的铜箱子'};
C.boatWoods={oak:'橡木',spruce:'云杉木',dark_oak:'深色橡木',cherry:'樱花木',bamboo:'竹板'};
C.isSetProp=d=>d?.id==='hinged-chest'||d?.id==='row-boat'||d?.id==='vault-core';
C.propTextures=Object.keys(C.chestKinds).map(k=>'entity/chest/'+k);
C.propDefaults={modelYaw:333,modelPitch:16,modelRoll:0,exposure:100};
C.propShape=d=>d.id==='vault-core'?{coreSize:d.coreSize,corePhase:d.corePhase,coreTint:d.coreTint,corePower:d.corePower,coreVines:d.coreVines}:
 d.id==='hinged-chest'?{chestKind:d.chestKind,lidOpen:d.lidOpen}:
 {boatWood:d.boatWood,paddleAngle:d.paddleAngle,paddleSpread:d.paddleSpread};
// A fixed frame for a given view. Opening a lid must not resize the base,
// nor can an oar that dips under the water drag the passenger with it.
C.propEnvelope=(shape,root)=>{
 const out=[Infinity,Infinity,-Infinity,-Infinity];
 const point=p=>{
  const q=root(p);
  for(let i=0;i<2;i++){
   out[i]=Math.min(out[i],q[i]-.05);
   out[2+i]=Math.max(out[2+i],q[i]+.05);
  }
 };
 if(Object.hasOwn(shape,'corePower')){
  for(const x of [-9.26,9.26])for(const y of [-.51,16.42])for(const z of [-8.58,8.58])point([x,y,z]);
 }else if(Object.hasOwn(shape,'lidOpen')){
  for(const s of [-1,1]){
   for(const y of [0,10])for(const z of [-7,7])point([7*s,y,z]);
   for(let a=0;a<=105;a+=3){
    const c=Math.cos(a*Math.PI/180),t=Math.sin(a*Math.PI/180);
    for(const [x,y,z] of [[7,0,0],[7,0,14],[7,5,14],[7,5,0],[1,-2,15],[1,2,15]]){
     point([s*x,9+c*y+t*z,-7-t*y+c*z]);
    }
   }
  }
 }else{
  // Each half has pontoon corners plus a 15-unit shaft and its blade.
  for(const s of [-1,1]){
   for(const y of [0,8])for(const z of [-14,14])point([10*s,y,z]);
   const [cx,cy]=[root([9*s,8,0])[0],root([9*s,8,0])[1]];
   const radius=15.3;
   out[0]=Math.min(out[0],cx-radius);out[2]=Math.max(out[2],cx+radius);
   out[1]=Math.min(out[1],cy-radius);out[3]=Math.max(out[3],cy+radius);
  }
 }
 return out;
};
// A relic has six real faces around one inset light source. Only the
// controls travel with a project, never an embedded image of a thumbnail.
const relics=new Map();
function relicTiles({coreTint,coreSize,corePhase,coreVines}){
 const key=[coreTint,coreSize,corePhase,coreVines].join('/');if(relics.has(key))return relics.get(key);
 const n=96,base=C.canvas(n,n),light=C.canvas(n,n),g=base.getContext('2d'),e=light.getContext('2d');
 const rng=C.random(331),shell=g.createImageData(n,n),lit=e.createImageData(n,n);
 const phase=corePhase*Math.PI/180,c=C.rgb(coreTint);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(x+y*n)*4,u=x-47.5,v=y-47.5,r=Math.hypot(u,v),a=Math.atan2(v,u);
  const bevel=Math.max(Math.abs(u),Math.abs(v)),scrape=Math.min(Math.abs(u-v),Math.abs(u+v));
  const grit=rng(),f=Math.cos(a*8)*6+grit*31;
  if(r>40){
   const bevelLight=bevel>=46?80:bevel>=44?172:r<41.2?27:r<43?154:scrape<1?42:109;
   const wet=coreVines&&(Math.cos(u*.16+v*.21+Math.sin(u*.37))+Math.sin(v*.41)+Math.cos((u-v)*.37)+grit>1.43);
   for(let j=0;j<3;j++)shell.data[i+j]=(bevelLight+f)*(wet?[.19,.46,.018][j]:[1,.959,.868][j]);
   shell.data[i+3]=255;
  }
  const fade=C.clamp(1-r/59),value=r*.27+.58*Math.sin(a*3-r*.3+phase)+grit*.83;
  const glint=Math.pow(Math.max(0,Math.cos(value*2-a*4-phase)),9);
  const rays=Math.pow(Math.max(0,Math.cos(a*13+Math.sin(value)*.58+phase)),14);
  const s=coreSize/100,diamond=Math.abs(Math.cos(phase)*u-Math.sin(phase)*v)+Math.abs(Math.sin(phase)*u+Math.cos(phase)*v);
  const inlay=diamond<14*s,star=grit>.978&&r<33;
  const glow=fade*(.07+.87*glint+.64*rays+.38*grit)+1.67*Math.exp(-r/(15*s));
  const white=star?.86:inlay?.48+fade*.61:Math.pow(fade,3.3)*.64+glint*.18;
  for(let j=0;j<3;j++)lit.data[i+j]=c[j]*glow+255*white;
  lit.data[i+3]=255;
 }
 g.putImageData(shell,0,0);e.putImageData(lit,0,0);
 if(coreVines){
  const leaf=C.random(4250);
  for(let i=0;i<13;i++){
   let x=i%2?leaf()*89:leaf()*7,y=i%2?0:leaf()*58;
   const steps=Math.ceil(9+leaf()*30);
   for(let q=0;q<steps;q++){
    const green=leaf();
    g.fillStyle=green<.24?'#122b0d':green<.74?'#3b6412':'#668c23';
    g.fillRect(Math.round(x),Math.round(y),1+(q%4===0?2:0),2);
    x+=leaf()*3-1.38;y+=1;
   }
  }
 }
 const pair=[C.readPixels(base),C.readPixels(light)];
 if(relics.size>=12)relics.delete(relics.keys().next().value);
 relics.set(key,pair);return pair;
}
function emitRelic({shape,root,box,fn}){
 const [outer,inner]=relicTiles(shape);
 box(root,[0,8,0],[16,16,16],outer,0,0,{repeat:true});
 box(root,[0,8,0],[15.35,15.35,15.35],inner,0,0,{repeat:true,luminous:shape.corePower});
 if(!shape.coreVines)return;
 const roll=C.random(865);
 for(const sx of [-1,1])for(const sz of [-1,1]){
  const edge=fn(0,0,-sx*12);
  for(let i=0;i<8;i++){
   const y=i*1.91,x=sx*(8.24+.27*Math.sin(i+.4*sz)),z=sz*(7.5+Math.cos(i*2.7)*.44);
   box(root,[x,y+.86,z],[.29,2.1,.32],C.swatch('#30510e'),0,0,{repeat:true});
   const f=p=>{const q=edge(p);return root([x+q[0],y+q[1],z+q[2]])};
   box(f,[sx*.22,.54,.05],[.79,.61+roll()*.95,.75],C.swatch(roll()>.42?'#41711b':'#5c8e27'),0,0,{repeat:true});
  }
 }
}
C.emitSetProp=({shape,root,box,fn})=>{
 if(Object.hasOwn(shape,'corePower'))return emitRelic({shape,root,box,fn});
 const wood=kind=>C.tex('block/'+kind+'_planks')||C.handBlock('block/'+kind+'_planks')?.[0]||C.tex('block/oak_planks');
 const plank=(at,m,size,src)=>box(at,m,size,src,0,0,{repeat:true});
 if(Object.hasOwn(shape,'lidOpen')){
  const art=C.tex('entity/chest/'+shape.chestKind)||C.tex('entity/chest/normal');
  const hinge=fn(-(shape.lidOpen||0));
  const lid=([x,y,z])=>{
   const [u,v,w]=hinge([x,y-9,z+7]);
   return root([u,v+9,w-7]);
  };
  // The selected entity pack keeps both halves of a single chest in
  // one 64 by 64 atlas. Negated V handles the inverted side strips.
  const part=(f,y,h,v)=>{
   if(!art){plank(f,[0,y,0],[14,h,14],wood('oak'));return}
   const side=x=>[x+14,v+h,-14,-h];
   box(f,[0,y,0],[14,h,14],art,0,0,{atlas:64,tiles:{front:side(42),back:side(14),
    right:side(0),left:side(28),top:[42,v,-14,-14],bottom:[28,v-14,-14,14]}});
  };
  part(root,5,10,33);part(lid,11.5,5,14);
  if(art)box(lid,[0,9,7.5],[2,4,1],art,0,0,{atlas:64,tiles:{front:[4,5,2,-4],back:[1,5,2,-4],
   right:[0,5,1,-4],left:[3,5,1,-4],top:[3,0,2,1],bottom:[1,0,2,1]}});
  else plank(lid,[0,9,7.5],[2,4,1],C.tex('block/iron_block')||wood('spruce'));
  return;
 }
 const timber=wood(shape.boatWood);
 // Preserve wood grain when the sides run the length of the hull.
 function boards(f,x,y,z,w,h,d){
  const u=[0,0,w,h],v=[0,0,d,h],t=[0,0,w,d];
  box(f,[x,y,z],[w,h,d],timber,0,0,{atlas:16,tiles:{front:u,back:u,left:v,right:v,top:t,bottom:t}});
 }
 for(const side of [-1,1]){
  // At the seated actor's depth, only the near gunwales and near oar can
  // hide a limb. Test each outward normal in view space, not screen X:
  // the same rule works after a half turn, a mirror, or a bank.
  const near=(x,z)=>!shape.gunwales||root([x,0,z])[2]>1e-7;
  if(!shape.gunwales){
   boards(root,0,1,side*6,16,2,12);
   boards(root,0,3,side*6,16,2,3);
  }
  if(near(0,side))boards(root,0,4.5,side*13,16,7,2);
  if(!near(side,0))continue;
  for(const z of [-7,7])boards(root,side*9,4.5,z,2,7,14);
  if(!shape.paddleSpread)continue;
  const swing=fn(0,side*(90-shape.paddleSpread),-side*shape.paddleAngle);
  const hinge=p=>{
   const [x,y,z]=swing(p);
   return root([x+9*side,y+8,z]);
  };
  boards(hinge,side*3,0,0,16,1.6,1.6);
  boards(hinge,side*12,0,0,6,1.5,4.5);
 }
};
})();
