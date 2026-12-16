/* Local light in block space. Cache the world once; camera motion only
   transforms the handful of relevant lights into eye space. Coalesce
   connected patches so a lava lake does not allocate a light per voxel. */
(()=>{
'use strict';
const C=window.CoverStudio;
const buckets=new WeakMap();
const strength=key=>{
 const k=key.replace(/^(?:block\/|minecraft:)/,'').split(/[@\[]/)[0];
 if(/^(?:lava|lava_still|lava_flow|fire|campfire|magma_block|light|lamp)$/.test(k))return 1;
 if(/^(?:torch|wall_torch|glowstone|jack_o_lantern|lantern|shroomlight|ochre_froglight|redstone_torch)$/.test(k))return .68;
 return 0;
};
function collect(world){
 if(buckets.has(world))return buckets.get(world);
 const {width:w,height:h,depth:d,cells,ids}=world;
 const emit=new Map(Object.entries(ids||{}).map(([name,i])=>[i,strength(name)]).filter(a=>a[1]));
 const bins=new Map();
 if(emit.size&&cells){
  const power=new Float32Array(Math.max(...emit.keys())+1);
  for(const [i,amount] of emit)power[i]=amount;
  const stride=w*d;
  for(let i=0;i<cells.length;i++){
   const value=power[cells[i]];if(!value)continue;
   // A cell surrounded by the same material cannot directly illuminate
   // an exterior surface. Keep the top and all exposed sides.
   const x=i%w,z=(i%stride-x)/w,y=Math.floor(i/stride);
   if(x&&z&&y&&x<w-1&&z<d-1&&y<h-1&&power[cells[i-1]]&&power[cells[i+1]]&&power[cells[i+w]]&&
      power[cells[i-w]]&&power[cells[i+stride]]&&power[cells[i-stride]])continue;
   const bin=(x>>4)+256*(z>>4)+65536*(y>>4);
   let block=bins.get(bin);if(!block){block=new Map();bins.set(bin,block)}
   const key=(x>>2)+1024*(z>>2)+1048576*(y>>2);
   let q=block.get(key);if(!q){q=[0,0,0,0,0];block.set(key,q)}
   q[0]+=x+.5;q[1]+=y+.6;q[2]+=z+.5;q[3]+=value;q[4]++;
  }
 }
 for(const [bin,points] of bins){
  bins.set(bin,[...points.values()].map(([x,y,z,t,n])=>[x/n,y/n,z/n,t/n*Math.min(1.7,1+Math.log(n)*.18)]));
 }
 buckets.set(world,bins);return bins;
}
// Cache nearby candidates on a stand. Do not rescan the world when the
// editor eye, output camera or an object's pose changes.
const choices=new WeakMap();
function nearby(p,bins,origin,radius){
 if(!bins.size)return [];
 const x=p.at[0]-origin[0],y=p.at[1]+(p.raise||0)+p.height*.65-origin[1],z=p.at[2]-origin[2];
 const prior=choices.get(p);
 if(prior&&prior.bins===bins&&prior.x===x&&prior.y===y&&prior.z===z&&prior.radius===radius)return prior.list;
 const list=[];
 for(let j=Math.max(0,(y-radius)>>4);j<=((y+radius)>>4);j++)
 for(let k=Math.max(0,(z-radius)>>4);k<=((z+radius)>>4);k++)
 for(let i=Math.max(0,(x-radius)>>4);i<=((x+radius)>>4);i++){
  const block=bins.get(i+256*k+65536*j);if(!block)continue;
  for(const q of block){
   const dist=(q[0]-x)**2+(q[1]-y)**2+(q[2]-z)**2;
   if(dist<=radius*radius)list.push([dist/q[3],q]);
  }
 }
 list.sort((a,b)=>a[0]-b[0]);if(list.length>8)list.length=8;
 choices.set(p,{bins,x,y,z,radius,list});return list;
}
C.localEmitters=(d,save)=>{
 const {world,origin}=d.data;
 if(!world||!d.stands?.length||C.renderPrefs(d,save)?.environment===false)return;
 const bins=collect(world),labels=d.draft?.labels||[];
 const sources=new Map(),flags=C.sceneFlags(d,save);
 // A captured frame uses the shot's exclusions even if the editor sees
 // the prop. sceneFlags omits transient fields from the persisted view.
 if(save)flags.outputID=d.outputID??d.cameras?.active()??'';
 for(const p of d.stands){
  if(p.dim!==C.sceneDimension(d.data)||!C.sceneVisible(flags,p.id))continue;
  const a=labels.find(a=>a.uid===p.id);
  const intensity=a&&a.visible&&a.resource&&strength(a.resource);
  if(intensity){
   const q=p.at.map((v,i)=>v-origin[i]);q[1]+=(p.raise||0)+p.height*.25;
   sources.set(q,-intensity);q.push(intensity);continue;
  }
  if(a&&!Object.hasOwn(C.mobs,a.id)||!bins.size)continue;
  const large=a?.id==='mob-ender-dragon',radius=Math.min(52,large?9+5*p.height:8+p.height*1.2);
  for(const [score,q] of nearby(p,bins,origin,radius))sources.set(q,Math.min(score,sources.get(q)??Infinity));
 }
 if(!sources.size)return;
 return [...sources].sort((a,b)=>a[1]-b[1]).slice(0,8).map(([q])=>q.map(v=>+v.toFixed(4)));
};
C.eyeLights=v=>{
 if(v.match===false||v.render?.environment===false||!v.embers?.length)return;
 return v.embers.map(q=>{
  const p=C.projectPoint(v.cam,q);
  return [p.horizontal,p.vertical,-p.forward,q[3]];
 });
};
})();
