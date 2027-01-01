/* Voxel sets for the split editor. Study references A222/A232, A27,
   B245/A237 and B252. The same block fields open in the 3D viewfinder. */
(() => {
'use strict';
const C=window.CoverStudio;
const sets={
 'pvp-ice':['冰窟 · 深蓝','cavern'],
 'pvp-ridge':['雪岭 · 逆光','summit'],
 'pvp-throne':['黑石厅 · 金光','throne'],
 'pvp-aisle':['拱廊 · 蓝紫','aisle']
};
C.duelScenes=Object.entries(sets).map(([id,[name]])=>({id,name,arena:true}));
for(const info of C.duelScenes)C.sceneById[info.id]=info;
C.arenaId=(style,side)=>{
 if(style==='glacier')return side==='left'?'':'pvp-ice';
 if(style==='hall')return side==='left'?'pvp-throne':'pvp-aisle';
 return Object.keys(sets).find(id=>sets[id][1]===style)||'';
};
const base=C.sceneBuilder;
C.sceneBuilder=id=>{
 if(!Object.hasOwn(sets,id))return base(id);
 const field=C.makeVolume(112,108,76);
 const opts=id==='pvp-ice'||id==='pvp-ridge'?ice(field,id==='pvp-ridge'):hall(field,id==='pvp-throne');
 return {world:field.data,cam:C.orbitCamera(opts.camera),focus:opts.camera.at,light:opts.light,arena:true};
};
function ice({put,box},ridge){
 const r=C.random(ridge?6713:9884),floor=9;
 const freeze='mc:packed_ice',blue='mc:blue_ice',frost='mc:snow_block';
 const rock=['mc:deepslate','mc:andesite','mc:stone'];
 const pick=a=>a[Math.floor(r()*a.length)];
 const wave=(x,z)=>Math.sin(x*.38-z*.16)+.45*Math.cos(x*.81+z*.45)+.4*Math.sin(x*.23+z*.84);
 // A diagonal rocky channel, broken shelves of packed ice and snow caps.
 for(let x=0;x<112;x++)for(let z=0;z<108;z++){
  const v=x-56+3*Math.sin(z*.1),side=Math.abs(v),k=wave(x,z);
  const wall=side-8.2+2*Math.cos(z*.145)+k,back=z-54;
  const ridgeLine=Math.max(.01,Math.min(1,Math.max(wall,back)*.063));
  const peak=10+5*Math.sin(x*.24+z*.07)+5*Math.cos(z*.21-x*.16)+k*2;
  const cliff=ridge?ridgeLine*(17+peak)+Math.max(0,back)*.21:Math.min(45,Math.max(0,wall-5)*(2.5+.4*k));
  const lift=Math.max(0,Math.floor(cliff+Math.max(0,wall+5)*.16+Math.max(0,k+.28)*(side>4?1:.23)));
  const y=Math.min(69,floor+lift),river=side<4+k&&z<62;
  box(x,0,z,1,y-1,1,ridge&&lift>4?pick(rock):r()<.76?blue:freeze);
  put(x,y-1,z,river?wave(x*.52,z*.47)>.54?freeze:blue:ridge||k>.94?frost:r()<.68?freeze:blue);
  if(!ridge&&wall>1&&wall<9&&r()<.012)put(x,y-1,z,'mc:sea_lantern');
  if(!ridge){
   const h=Math.floor(30+6*Math.sin(.22*z)+k*1.56-side*.38);
   if(z<48||side>11)box(x,h,z,1,46-h,1,r()<.82?blue:freeze);
  }
 }
 function spire(cx,z,span,height,down=false){
  const y=down?Math.floor(37+6*Math.sin(.22*z)-Math.abs(cx-56)*.3):floor-1;
  const lean=(r()-.5)*.21;
  for(let i=0;i<height;i++){
   const w=Math.max(.59,span*(1-i/height)**.81);
   const X=cx+Math.floor(i*lean);
   for(let a=-Math.ceil(w);a<=w;a++)for(let b=-Math.ceil(w);b<=w;b++){
    const d=Math.hypot(a*.96,b);
    if(d>w+.15*r())continue;
    const cap=i===height-1||d>span*(1-(i+1)/height)**.81+.03;
    let key=cap&&!down&&(ridge||r()<.72)?frost:(a+b<=0||i>height*.68)?freeze:blue;
    if(!ridge&&down&&i===height-1&&height>18)key='mc:blue_ice';
    put(X+a,y+i*(down?-1:1),z+b,key);
   }
  }
 }
 // Keep the foreground between the points empty for a player.
 for(const sign of [-1,1]){
  for(let n=0;n<42;n++){
   const z=13+Math.floor(r()*76),x=56+sign*Math.floor(7+r()*20);
   spire(x,z,1.6+r()*3.6,Math.floor((ridge?11:2)+r()*(ridge?32:11)));
  }
  for(let n=0;n<18;n++)spire(56+sign*Math.floor(4+r()*4),15+Math.floor(r()*24),.6+r(),Math.floor(1+r()*4));
 }
 if(!ridge)for(let n=0;n<125;n++){
  const z=Math.floor(8+r()*39),x=Math.floor(41+r()*31);
  spire(x,z,r()*2+.73,Math.floor(7+r()*11+Math.abs(x-56)*.55),true);
 }
 return {
  camera:{at:[56,ridge?16:14,35],angle:0,elevation:ridge?-6:-4,distance:27,f:ridge?554:542,shiftY:350},
  light:{sky:ridge?[44,102,149]:[7,22,83],air:ridge?[189,229,250]:[44,129,229],cloud:false,noDisc:true,
   light:ridge?[.68,.98,1.17]:[.3,.65,1.24],base:ridge?.41:.48,shadow:.78,soft:1,
   sun:[-.54,.70,.46],haze:ridge?1.41:1.19,exposure:ridge?1.03:1.06,
   focus:ridge?[711,170]:[647,348],glow:ridge?[58,53,49,229]:[12,42,102,205]}
 };
}
function hall({put,box},gold){
 const r=C.random(25807),y=9;
 const wall='mc:polished_blackstone_bricks',tile='mc:deepslate_tiles',edge='mc:polished_andesite',dark='mc:polished_blackstone';
 const trim=gold?'mc:chiseled_sandstone':'mc:chiseled_stone_bricks',post=gold?'mc:polished_basalt':'mc:polished_deepslate';
 const gem=gold?'mc:gold_block':'mc:oxidized_copper',lamp=gold?'mc:ochre_froglight':'mc:sea_lantern';
 const fabric=gold?'mc:red_concrete':'mc:purple_concrete';
 // All steps, columns and paving stones share one camera and depth buffer.
 box(0,0,0,112,y,108,tile);
 for(let x=0;x<112;x++)for(let z=0;z<65;z++){
  const a=x<56?55-x:x-56,s=z%7;
  const k=a===4||a===10?s===3?gem:edge:a===5||a===9?dark:a>4?wall:
   s===0?dark:((Math.floor(a/2)+Math.floor(z/2))%2?r()<.9?tile:post:wall);
  put(x,y-1,z,k);
 }
 box(27,y,53,58,42,3,wall);
 for(const side of [-1,1]){
  const block=(d,h,z,w,t,l,k)=>box(side<0?56-d-w:56+d,y+h,z,w,t,l,k);
  block(15,0,1,3,40,55,wall);
  for(let z=7;z<=51;z+=8){
   block(7,0,z,6,2,5,dark);block(7,2,z,6,1,5,edge);block(8,3,z,4,18,4,wall);
   block(7,4,z+1,1,14,2,post);block(8,3,z-1,1,15,1,post);block(11,3,z-1,1,15,1,post);
   for(const h of [3,16,19]){
    block(7,h,z-1,6,1,6,dark);block(7,h+1,z,5,1,4,h===19?edge:trim);
   }
   block(9,6,z-1,2,9,1,fabric);block(9,10,z-2,2,1,1,gem);
   block(7,5,z+1,1,3,2,gem);block(6,6,z+1,1,1,1,lamp);
   block(6,0,z+1,1,1,2,dark);block(6,1,z+1,1,1,1,lamp);
   for(let n=0;n<7;n++){
    const h=17+Math.floor(Math.sqrt((n+1)*7)*1.53);
    block(6-n,h,z,1,1,4,edge);block(6-n,h+1,z,1,3,4,wall);
    block(6-n,h+1,z-1,1,1,1,post);
   }
   block(13,2,z+5,1,17,2,lamp);
  }
  for(const d of [4,9,14]){
   block(d,0,49,2,29,4,post);block(d-1,0,48,4,3,5,trim);
   block(d,7,48,2,13,1,fabric);block(d,10,47,2,1,1,gem);
  }
 }
 box(37,40,0,38,2,53,tile);
 for(let step=0;step<6;step++){
  const w=10-step;
  box(56-w,y+step,32+step*2,w*2,1,21-step*2,step%2?edge:post);
  for(const x of [56-w,55+w])box(x,y+step,32+step*2,1,1,1,lamp);
 }
 for(let x=-4;x<4;x++){
  const h=23-Math.abs(x+.5)*2;
  box(x+56,y+6,51,1,h,2,x===-4||x===3?trim:gold?'mc:glowstone':'mc:amethyst_block');
  if(x===-1||x===0)box(x+56,y+8,50,1,h-4,1,gold?'lamp':'magic');
 }
 if(gold){
  box(53,y+6,43,6,1,5,trim);box(54,y+7,46,4,6,1,'mc:red_wool');
  for(const x of [53,58]){box(x,y+7,43,1,2,4,gem);box(x,y+7,46,1,8,1,trim)}
  box(54,y+13,46,4,1,1,gem);
 }
 return {
  camera:{at:[56,15.8,36],angle:0,elevation:-3,distance:26,f:gold?536:488,shiftY:361},
  light:{sky:[24,29,46],air:gold?[203,96,39]:[62,64,149],cloud:false,noDisc:true,haze:.69,base:.61,shadow:.67,
   light:gold?[1.32,.91,.6]:[.72,.85,1.32],sun:[-.38,.8,-.4],exposure:1.15,soft:1,
   focus:[640,296],glow:gold?[81,35,6,196]:[34,6,79,175]}
 };
}
// An interactive drag only redraws the crop. Share in-flight renders, bound
// allocations, and key by the active resource pack just like the viewfinder.
const cache=new Map(),busy=new Map(),key=id=>C.pack.key+'::'+id;
function warm(id){
 const k=key(id);
 if(cache.has(k))return Promise.resolve(cache.get(k));
 if(busy.has(k))return busy.get(k);
 const job=(async()=>{
  const scene=C.sceneBuilder(id);
  await C.prepareVolume(scene.world);
  if(k!==key(id))return;
  const renderer=C.makeRayWorker(2);
  try{
   const pic=await renderer.render(scene.world,scene.cam,1920,scene.light);
   if(!pic||k!==key(id))return;
   if(cache.size>=5)cache.delete(cache.keys().next().value);
   cache.set(k,pic);return pic;
  }finally{renderer.stop()}
 })().finally(()=>busy.delete(k));
 busy.set(k,job);return job;
}
C.paneStyle=(d,side)=>{
 const mode=d.panes?.[side]?.mode;
 return !mode||mode==='inherit'?d.style:mode;
};
C.warmArenas=async s=>{
 const d=s?.duel;
 if(!d?.enabled||d.paintBackground===false)return;
 const ids=new Set(C.splitSides(d).map(side=>C.arenaId(C.paneStyle(d,side),side)).filter(Boolean));
 await Promise.all([...ids].map(warm));
};
C.drawArena=(g,id,start,end,mid,tint,strength)=>{
 const img=cache.get(key(id));
 if(!img){
  if(!busy.has(key(id)))warm(id).then(()=>C.app?.redraw()).catch(e=>C.app?.warn(e));
  g.fillStyle=C.shade(tint,.23);g.fillRect(start,0,end-start,720);return;
 }
 const x=C.clamp(mid-640,end-1280,start);
 g.save();
 g.drawImage(img,x,0,1280,720);
 const grade=g.createLinearGradient(0,0,0,720);
 grade.addColorStop(0,'#00072147');grade.addColorStop(.36,'#070b2500');
 grade.addColorStop(.76,tint+'10');grade.addColorStop(1,'#08071764');
 g.fillStyle=grade;g.fillRect(start,0,end-start,720);
 g.globalCompositeOperation='screen';g.globalAlpha=strength*.0014;
 g.fillStyle=tint;g.fillRect(start,0,end-start,720);
 g.restore();
};
})();
