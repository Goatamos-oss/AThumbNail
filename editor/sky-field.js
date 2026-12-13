/* Some Java exports and structure files contain geometry only. Estimate
   diffuse daylight once, outside the frame loop. Never change the actual
   light nibbles in a save. The same estimate lights actors and terrain. */
(()=>{
'use strict';
const C=window.CoverStudio;
C.estimateSky=async world=>{
 const {width:w,depth:d,cells,ids,palette,canopy,models,transparent,geometry}=world;
 if(world.skyLight||!canopy)return null;
 const stride=w*d;
 let ceiling=0;
 for(const h of canopy)if(h>ceiling)ceiling=h;
 if(!ceiling)return null;
 const kind=new Uint8Array(palette.length);
 for(const [key,id] of Object.entries(ids)){
  const code=key.split('@')[0];
  // Stop direct sky at leaves and water but allow light through them.
  // A pane, plant or open doorway must not shade the entire column.
  if(/(?:_leaves|^leaves|^pine|^willow|^cherry)$/.test(code)||transparent[id]>=3||world.water?.levels[id])kind[id]=1;
  else if(transparent[id])continue;
  else if(!models[id]||models[id]===5)kind[id]=2;
  else if(models[id]>=3&&geometry[id]?.some(b=>b[0]<=0&&b[2]<=0&&b[3]>=1&&b[5]>=1&&b[4]-b[1]>.12))kind[id]=1;
 }
 // Temporary encoding is zero for a solid and 1..16 for open space.
 // Above the highest occupied layer the whole world is sunlit.
 const size=ceiling*stride,level=new Uint8Array(size).fill(16);
 let tick=performance.now();
 const yieldFrame=async()=>{
  await new Promise(resolve=>setTimeout(resolve,0));tick=performance.now();
 };
 let shaded=0;
 for(let k=0;k<stride;k++){
  let sky=16;
  for(let i=k+(canopy[k]-1)*stride;i>=0;i-=stride){
   const type=kind[cells[i]];
   if(type===2){level[i]=0;sky=1;continue}
   if(type===1||sky<16){
    if(sky>1)sky--;
    level[i]=sky;shaded++;
   }
  }
  if(!(k&1023)&&performance.now()-tick>10)await yieldFrame();
 }
 if(!shaded)return null;
 // Light enters from open sides. Opposing sweeps avoid the large queue
 // needed by a voxel flood fill. Bound work for very large imports.
 const passes=size>5000000?2:4;
 for(let n=0;n<passes;n++){
  const step=n&1?-1:1,first=step===1?0:size-1;
  let changed=false;
  for(let k=0,index=first;k<size;k+=stride){
   for(let z=0;z<d;z++)for(let x=0;x<w;x++,index+=step){
    const value=level[index];if(!value||value>=15)continue;
    const high=Math.max(x?level[index-step]:0,z?level[index-step*w]:0,k?level[index-step*stride]:0);
    if(high>value+1){level[index]=high-1;changed=true}
   }
   if(performance.now()-tick>10)await yieldFrame();
  }
  if(!changed&&n>0)break;
 }
 const field=new Uint8Array(Math.ceil(size/2));
 for(let i=0;i<size;i+=2){
  field[i>>1]=Math.max(0,level[i]-1)|Math.max(0,(level[i+1]??16)-1)<<4;
  if(!(i&524287)&&performance.now()-tick>10)await yieldFrame();
 }
 return field;
};
})();
