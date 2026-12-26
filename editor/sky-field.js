/* Some Java exports and structure files contain geometry only. Estimate
   diffuse daylight once, outside the frame loop. Never change the actual
   light nibbles in a save. The same estimate lights actors and terrain. */
(()=>{
'use strict';
const C=window.CoverStudio;
// Light follows the placed state, including models imported from an older save.
// Keys are either the editor material or mc:name@shape@name,prop=value.
function blockEmission(key) {
 const name=key.split(/[@~]/,1)[0].replace(/^(?:minecraft|mc):/,'');
 const lit=key.includes('lit=true');
 const value=(property,fallback)=>{
  const found=key.match(new RegExp('(?:^|[,\\[])'+property+'=(\\d{1,2})(?:[,~\\]]|$)'));
  return found?Math.min(15,+found[1]):fallback;
 };
 if(key.includes('lit=false'))return 0;
 if(name==='light')return value('level',15);
 if(name==='redstone_lamp')return lit?15:0;
 if(name.endsWith('copper_bulb'))return !lit?0:name.includes('oxidized')?4:name.includes('weathered')?8:name.includes('exposed')?12:15;
 if(/^(?:furnace|smoker|blast_furnace)$/.test(name))return lit?13:0;
 if(name.endsWith('redstone_ore'))return lit?9:0;
 if(name.endsWith('candle')||name.endsWith('candle_cake'))return lit?3*Math.min(4,value('candles',1)):0;
 if(name==='sea_pickle')return key.includes('waterlogged=false')?0:3*Math.min(4,value('pickles',1))+3;
 if(name==='respawn_anchor')return [0,3,7,11,15][Math.min(4,value('charges',0))];
 if(name==='cave_vines'||name==='cave_vines_plant')return key.includes('berries=true')?14:0;
 if(/^redstone_(?:wall_)?torch$/.test(name)||name==='enchanting_table'||name==='ender_chest')return 7;
 if(/^soul_(?:fire|(?:wall_)?torch|campfire|lantern)$/.test(name)||name==='crying_obsidian')return 10;
 if(/^(?:(?:copper_)?(?:wall_)?torch|end_rod)$/.test(name))return 14;
 if(/^(?:lamp|fire|lava|lava_still|lava_cauldron|glowstone|shroomlight|campfire|jack_o_lantern|conduit|beacon|end_portal|end_gateway)$/.test(name)||
    /(?:^|_)(?:lantern|froglight)$/.test(name))return 15;
 if(name==='glow_lichen')return 7;
 if(name==='nether_portal')return 11;
 if(name==='magma'||name==='magma_block')return 3;
 return ({brown_mushroom:1,brewing_stand:1,end_portal_frame:1,dragon_egg:1,amethyst_cluster:5,
  large_amethyst_bud:4,medium_amethyst_bud:2,small_amethyst_bud:1,sculk_catalyst:6,firefly_bush:2})[name]||0;
}
C.blockEmission=blockEmission;
function lightMasks({palette,models,transparent,ids}){
 const emit=new Uint8Array(palette.length),solid=new Uint8Array(palette.length);
 for(const [key,id] of Object.entries(ids)){
  emit[id]=blockEmission(key);
  if(emit[id])continue;
  else if(id&&!transparent[id]&&(!models[id]||models[id]===5))solid[id]=1;
 }
 return {emit,solid};
}
// A changed solid also affects illumination behind it. Propagate changes
// from edited cells only, keeping the rest of a Java light map intact.
// The working copy is private until the edited volume is ready. Bit 4 is
// a temporary queue flag above the original 0..15 samples.
C.relightEdits=async(v,writes)=>{
 const {blockLight:light,cells,width:w,depth:d}=v,S=w*d;
 const {emit,solid}=lightMasks(v),adjacent=new Uint32Array(6);
 let pending=[],next=[],tick=performance.now(),steps=0;
 for(const [at,,n=1] of writes){
  for(let i=at;i<at+n;i++){
   const id=cells[i];
   if(!light[i]&&solid[id]&&!emit[id])continue;
   light[i]|=16;pending.push(i);
  }
 }
 while(pending.length){
  for(const i of pending){
   const id=cells[i],old=light[i]&15,x=i%w,z=Math.floor(i/w)%d;
   let n=0;
   if(x)adjacent[n++]=i-1;
   if(x+1<w)adjacent[n++]=i+1;
   if(z)adjacent[n++]=i-w;
   if(z+1<d)adjacent[n++]=i+w;
   if(i>=S)adjacent[n++]=i-S;
   if(i+S<cells.length)adjacent[n++]=i+S;
   let value=emit[id];
   if(!value&&!solid[id])for(let k=0;k<n;k++)value=Math.max(value,(light[adjacent[k]]&15)-1);
   light[i]=value;
   if(old!==value)for(let k=0;k<n;k++){
    const j=adjacent[k],prev=light[j];
    if(prev>=16||solid[cells[j]]||emit[cells[j]])continue;
    // Light travels one level per face. A dimming cell can only have
    // been supporting its immediate lower neighbour.
    if(prev+1<value||old>value&&prev>0&&prev+1===old){light[j]|=16;next.push(j)}
   }
   if(!(++steps&16383)&&performance.now()-tick>10){
    await new Promise(resolve=>setTimeout(resolve,0));tick=performance.now();
   }
  }
  pending.length=0;[pending,next]=[next,pending];
 }
};
// Structures and stripped-down ZIPs sometimes contain no BlockLight at all.
// Two opposing sweeps spread light through open cells around corners.
C.estimateBlockLight=async v=>{
 if(v.blockLight)return v.blockLight;
 const {cells,width:w,depth:d,height:h}=v,S=w*d;
 const {emit,solid}=lightMasks(v);
 if(!emit.some(Boolean))return null;
 let tick=performance.now(),lo=cells.length,hi=-1;
 const yieldFrame=async()=>{await new Promise(r=>setTimeout(r,0));tick=performance.now()};
 for(let i=0;i<cells.length;i++){
  if(emit[cells[i]]){if(i<lo)lo=i;hi=i}
  if(!(i&524287)&&performance.now()-tick>12)await yieldFrame();
 }
 if(hi<0)return null;
 lo=Math.max(0,Math.floor(lo/S)-14)*S;
 hi=Math.min(h,Math.floor(hi/S)+15)*S;
 const light=new Uint8Array(cells.length),passes=hi-lo>5000000?2:4;
 for(let pass=0;pass<passes;pass++){
  const step=pass%2?-1:1;
  let changed=false,index=step>0?lo:hi-1;
  for(let y=0;y<hi-lo;y+=S){
   for(let z=0;z<d;z++)for(let x=0;x<w;x++,index+=step){
    const id=cells[index];if(solid[id])continue;
    const value=emit[id]||Math.max(0,x?light[index-step]-1:0,z?light[index-step*w]-1:0,y?light[index-step*S]-1:0);
    if(value>light[index]){light[index]=value;changed=true}
   }
   if(performance.now()-tick>12)await yieldFrame();
  }
  if(!changed)break;
 }
 return light;
};
C.liveMasks=lightMasks;
C.liveSky=world=>{
 const {palette,ids,transparent,models,geometry}=world;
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
 return kind;
};
C.estimateSky=async world=>{
 const {width:w,depth:d,cells,ids,palette,canopy,models,transparent,geometry}=world;
 if(world.skyLight||!canopy)return null;
 const stride=w*d;
 let ceiling=0;
 for(const h of canopy)if(h>ceiling)ceiling=h;
 if(!ceiling)return null;
 const kind=C.liveSky(world);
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
