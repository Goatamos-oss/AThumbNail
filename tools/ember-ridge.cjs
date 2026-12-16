'use strict';
// A small static region for the editor's lighting and import tests.
const {encode}=require('./block-study.cjs');
function cliffs(){
 const blocks=new Map(),points=[],mobs=[];
 const set=(x,y,z,id)=>blocks.set(x+128*(z+y*128),id);
 const rand=(x,z,s)=>{const v=Math.sin(x*13.77+z*53.72+s)*1551.143;return v-Math.floor(v)};
 const rows=[
  [56,[-4,-3,3]],
  [59,[-9,-8,-6,-5,-4,2,4,5,6,8]],
  [63,[-14,-12,-11,-9,-8,-7,-5,-4,0,2,3,4,7,8,10,11,12]],
  [67,[-19,-18,-16,-15,-14,-12,-9,-8,-6,-4,-3,-2,0,1,3,4,5,7,10,11,12,14,16,17,18]],
  [72,[-23,-21,-18,-16,-14,-13,-11,-10,-9,-6,-5,-4,-2,0,1,2,4,5,6,9,10,13,14,17,18,21,22]]
 ];
 for(let z=51;z<=122;z++)for(let x=3;x<125;x++){
  const u=x-64,noise=rand(x,z,2);
  const peak=Math.sin(u*.39+z*.27)+Math.sin(x*.2-z*.13);
  let h=1;
  if(z>=56){
   const f=Math.max(0,u)*.45+Math.max(0,-u)*.24;
   const row=rows.filter(([v])=>z>=v).length-1;
   const rise=[0,1.1,3.4,5.7,8.6][row];
   const edge=(z-53)*1.6,side=Math.max(0,Math.abs(u)-edge*.66);
   h=Math.max(1,Math.min(15,Math.round(1.9+rise+f+side+peak*.58+noise*.74)));
  }
  const mark=rows.find(([a,b])=>a===z&&b.includes(u));
  let rock=noise<.09?'blackstone':noise<.46?'netherrack':'soul_soil';
  let cap=mark||rand(x,z,7)<.5?'magma_block':rock;
  if((z<=55&&Math.abs(u)<3)||(u===0&&z<66))cap='lava';
  if(z>=56&&z<66&&u===0)h=2+Math.floor((z-56)*.53);
  if(z>=77){
   h=Math.max(1,Math.min(16,Math.round(4+rand(x>>2,z>>2,9)*10+peak*3)));rock='basalt';cap=rock;
  }
  for(let i=1;i<h;i++)set(x,i,z,rock);
  set(x,h-1,z,cap);
  if(z>=56&&cap==='lava')set(x,h-2,z,cap);
  if(mark&&cap!=='lava')points.push([x+.5,64+h,z+.5]);
  if(z===56&&u===1)mobs.push(['mob-iron-golem',x+.5,64+h,z+.5,2.7,0]);
  if(z===56&&u===-2)mobs.push(['mob-magma',x+.5,64+h,z+.5,5.2,0]);
 }
 mobs.push(['mob-ghast',64.5,67,71,8,11.7],['mob-blaze',60.4,66,61,2.5,7]);
 const zip=encode({blocks,name:'Ember Ridge',nether:true,pitch:-17,position:[64,65.15,50],ground:'netherrack'});
 return {zip,points,mobs};
}
module.exports=cliffs;
