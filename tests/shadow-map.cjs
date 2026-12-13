'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const C={};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../editor/shadow-map.js'),'utf8'),{window:{CoverStudio:C}});
const width=12,height=9,depth=12,box=[0,0,0,1,1,1];
const V={width,height,depth,cells:new Uint16Array(width*depth*height),palette:[0,1,2,3,4,5,6],models:[0,0,3,4,4,1,0],transparent:[0,0,0,0,0,0,4],
 geometry:[[],[box],[[0,0,0,1,.5,1]],[[0,.5,0,1,1,1]],[[0,0,0,1,.5,1],[0,.5,0,.5,1,1]]],packKey:'a'};
const put=(x,y,z,id)=>V.cells[x+width*(z+depth*y)]=id;
for(let z=0;z<depth;z++)for(let x=0;x<width;x++)put(x,0,z,1);
const scene=[[3,1,2,2],[3,1,5,3],[3,1,8,4],[8,1,2,1],[6,1,5,6],[6,1,8,5]];
for(const v of scene)put(...v);
const lit=[1,.25,0],cast=C.sunField(V,lit,5,height);
const floor=(x,z,soft=true)=>cast.sample(x,1,z,1,soft);
assert.equal(C.sunField(V,lit,5,height,true),cast);
assert.equal(C.sunField(V,[1,1,1],2,height,true),null);
assert.equal(floor(2.5,2.5),1,'bottom slab casts near the floor');
assert.equal(floor(.5,2.5),0,'bottom slab clears high rays');
assert.equal(floor(2.5,5.5),0,'gap below top slab passes sunlight');
assert.equal(floor(.5,5.5),1,'upper slab still casts further away');
assert.equal(floor(4.5,5.5),0,'transparent water');
assert.equal(floor(4.5,8.5),0,'plant cards');
assert.equal(cast.sample(3.5,1.5,2.5,1,true),0,'slab never shades its own top');
assert(cast.mist([.5,1.1,5.5],[1,0,0],1,20)<cast.mist([.5,1.1,2.5],[1,0,0],1,20));
const obstructions=scene.filter(s=>s[3]<5).flatMap(([x,y,z,k])=>V.geometry[k].map(m=>m.map((w,i)=>w+[x,y,z][i%3])));
const analytic=(x,z,dir)=>obstructions.some(m=>{
 const o=[x,1,z];let near=0,far=1e6;
 for(let i=0;i<3;i++){
  const n=(m[i]-o[i])/dir[i],f=(m[i+3]-o[i])/dir[i];
  near=Math.max(near,Math.min(n,f));far=Math.min(far,Math.max(n,f));
 }
 return near<=far;
});
// Integrate the exact intersections of the four neighbouring light rays
// at a filter boundary as a separate oracle for the transition pixels.
function penumbra(x,z,d){
 const mag=d.map(Math.abs),axis=mag.indexOf(Math.max(...mag)),u=(axis+1)%3,v=(axis+2)%3;
 const origin=[x,1,z],dimensions=[width,height,depth];
 const offset=i=>{
  const angle=d[i]/d[axis];
  const coordinate=16*(origin[i]-angle*origin[axis]+Math.max(0,angle*dimensions[axis]))-.5;
  return coordinate-Math.floor(coordinate);
 };
 const du=offset(u),dv=offset(v);let expected=0;
 for(const i of [0,1])for(const j of [0,1]){
  const move=[0,0,0];move[u]=(i-du)/16;move[v]=(j-dv)/16;
  const xx=x+move[0]-move[1]*d[0]/d[1],zz=z+move[2]-move[1]*d[2]/d[1];
  expected+=+analytic(xx,zz,d)*(i?du:1-du)*(j?dv:1-dv);
 }
 return expected;
}
let count=0,edges=0;
for(const light of [[.176,1,.291],[1,.32,.42],[.38,.21,1]]){
 for(const xsign of [-1,1])for(const zsign of [-1,1]){
  const d=[xsign*light[0],light[1],zsign*light[2]];
  const map=C.sunField(V,d,5,height);
  // One filtered tap can travel along the floor by the projected
  // shadow texel size divided by sin(elevation). Exclude that footprint.
  const slope=Math.max(...d.map(Math.abs))/d[1],radius=(1+slope)/16;
  for(let v=0;v<60;v++)for(let u=0;u<60;u++){
   const x=.125+.19*u,z=.125+.19*v;
   if(obstructions.some(m=>x>m[0]-.1&&x<m[3]+.1&&z>m[2]-.1&&z<m[5]+.1))continue;
   const group=[-radius,radius,0].flatMap(i=>[-radius,radius,0].map(j=>analytic(x+i,z+j,d)));
   const transition=group.some(q=>q!==group[0]);
   if(transition)edges++;
   const expected=transition?penumbra(x,z,d):Number(group[0]),value=map.sample(x,1,z,1,true);
   assert(Math.abs(value-expected)<.015,JSON.stringify({x,z,dir:d,value,expected}));count++;
  }
 }
}
const flat=C.sunField(V,[0,1,0],5,height);
assert.equal(flat.sample(3.25,1.5,8.5,1,false),1,'step above');
assert.equal(flat.sample(3.75,1.5,8.5,1,false),0,'step below');
assert.equal(flat.sample(3.25,2,8.5,1,false),0,'step top');
console.log('PASS '+count+' light-space samples ('+edges+' transitions), dominant axes and signs, half slabs, stair, light shafts and contact');
