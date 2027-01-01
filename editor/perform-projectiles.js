// Static shot construction. Sample air drag once at the editor's 20 Hz,
// intersect each segment, then retain only ordinary scene props and emitters.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform,E=C.performEngine,{turn,clamp}=E;
const t=(z,e)=>C.i18n?.english?e:z;
const diff=(a,b)=>a.map((n,i)=>n-b[i]),plus=(a,b)=>a.map((n,i)=>n+b[i]);
const scale=(a,k)=>a.map(v=>v*k),deg=Math.PI/180,length=a=>Math.hypot(...a);
const require=(ok,z,e)=>{if(!ok)throw Error(t(z,e))};
const data={
 arrow:[3,.05,1.65,'crit'],spectral_arrow:[3,.05,1.65,'end_rod'],
 trident:[2.5,.05,2.95,'electric_spark'],ender_pearl:[1.5,.03,1.1,'portal'],
 snowball:[1.5,.03,.97,'item_snowball'],egg:[1.5,.03,1,'poof'],
 wind_charge:[1.5,0,1.2,'small_gust'],fire_charge:[1.35,0,1.22,'flame']
};
const drag=.99;
const magnitude=n=>Number.isFinite(n)&&n>=0;
const unit=v=>scale(v,1/(length(v)||1));
const identity=()=>({uid:C.uid(),trail:C.uid(),flash:C.uid()});
function position(nodes,n){
 const i=nodes.findIndex(q=>q.distance>=n),end=nodes[i<0?nodes.length-1:Math.max(1,i)];
 const prev=nodes[end.index-1];
 const f=clamp((n-prev.distance)/(end.distance-prev.distance||1),0,1);
 return {at:plus(prev.at,scale(diff(end.at,prev.at),f)),axis:end.axis,time:prev.time+(end.time-prev.time)*f};
}
// Solve a low arc to a chosen subject using the same step law as the trace.
// Gravity is applied after translation. The first segment is straight.
function aimed(to,speed,g){
 const [x,y,z]=to,d=Math.hypot(x,z);
 if(!g||d<.01)return unit(to);
 let lift=0;
 for(let i=0;i<10;i++){
  const flat=d*speed/Math.hypot(d,y+lift),ratio=1-d*(1-drag)/flat;
  if(ratio<=0)break;
  const ticks=Math.log(ratio)/Math.log(drag);
  if(ticks>80)break;
  const count=Math.floor(ticks);
  const end=g*((count-(1-drag**count)/(1-drag))/(1-drag)+(ticks-count)*(1-drag**count)/(1-drag));
  if(!magnitude(end)||end>d+Math.abs(y)+1)break;
  lift=end;
 }
 return unit([x,y+lift,z]);
}
// Solve each discrete segment, including its fractional end. This matches
// gravity *after* movement and linear drag. An unreachable click must not
// silently land at a completely different point.
P.pickArc=(delta,speed,g)=>{
 let advance=0,fall=0,rate=1,descent=0;
 const [x,y,z]=delta;
 for(let n=0;n<80;n++){
  const gap=f=>Math.hypot(x,y+fall+f*descent,z)-(advance+rate*f)*speed;
  if(gap(1)<=1e-7){
   let lo=0,hi=1;
   for(let j=0;j<27;j++){
    const k=(hi+lo)/2;
    if(gap(k)>0)lo=k;else hi=k;
   }
   return {dir:unit([x,y+fall+descent*hi,z]),ticks:n+hi};
  }
  advance+=rate;fall+=descent;rate*=drag;descent=descent*drag+g;
 }
 return null;
};
P.traceVolley=({start,dir,speed,gravity,span,solid,body,ticks=80})=>{
 let axis=unit(dir),velocity=scale(axis,speed),pos=start,distance=0,hit;
 const nodes=[{at:start,distance:0,time:0,index:0}];
 for(let i=0;i<Math.min(ticks,80)&&distance<span-1e-5;i++){
  const rate=length(velocity);
  if(rate<1e-5)break;
  axis=unit(velocity);
  const len=Math.min(rate*Math.min(1,ticks-i),span-distance);
  const wall=solid(pos,axis,len);
  const actor=body(pos,axis,Math.min(len,wall?.t??Infinity));
  hit=actor||wall;
  const n=clamp(hit?.t??len,0,len);
  distance+=n;pos=plus(pos,scale(axis,n));
  nodes.push({at:pos,axis,distance,index:i+1,time:i+n/rate});
  if(hit)break;
  velocity=scale(velocity,drag);velocity[1]-=gravity;
 }
 return {nodes,distance,hit};
};
P.makeVolley=({d,draft,current,available,terrain,output,world,blocking,cues,canEdit,markChanged,draw})=>{
 const dim=d.blocks.field.dim,slots=new Map();
 const slot=()=>slots.get(current());
 let operation=0,stamp=0;
 const defaults={origin:'auto',target:'look',item:'auto',potion:'auto',speed:100,gravity:100,span:6,step:58,
  roll:58,scale:100,trail:true,sparks:true,collide:true,offsetX:0,offsetY:0,fan:1,spread:9,delay:0,plane:'view'};
 const choose=a=>{
  for(const side of ['right','left']){
   const k=a[side];
   if(C.flightItem(k))return k.slice(5);
   if(/^item\/(?:bow|crossbow)/.test(k))return 'arrow';
  }
  return 'ender_pearl';
 };
 const subjectHand=(r,side)=>draft[r.bucket][r.slot][side];
 function origin(r,o,cam){
  const s=r.state;
  const hand=o.origin==='auto'?r.source.uid?'face':C.flightItem(subjectHand(r,'left'))?'left':'right':o.origin;
  if(hand!=='eyes'&&(!r.source.uid||hand==='face')){
   const at=C.stageAttachment(draft,{stage:draft.stands,cam,dimension:dim,origin:d.data.origin},r.p.id,hand);
   if(at)return at;
  }
  return plus(s.pos,[0,P.eyeHeight(r.source,s)-.1,0]);
 }
 function pointAt(x,y,floating=false,depth){
  require(canEdit(),'请先定格。','Freeze first.');
  const cam={...C.orbitCamera(output.opt),java:!!d.data.place};
  const pos=plus(cam.pos,d.data.origin);
  const ray=unit(diff(C.unprojectPoint(cam,x,y,1),cam.pos));
  const start=plus(current().state.pos,[0,current().state.height*.65,0]);
  if(!floating){
   const far=Math.min(256,length(diff(start,pos))+48);
   const wall=world.shotRay()(pos,ray,far);
   const actor=P.shotCast({d,draft,current,output},pos,far)(pos,ray,wall?.t??far);
   const hit=actor||wall;
   if(hit&&hit.t>.1)return {at:plus(pos,scale(ray,hit.t)),surface:true};
  }
  // For sky shots intersect the camera plane through the thrower's upper
  // body, or a depth explicitly chosen with the focus control.
  const z=Number.isFinite(depth)?depth:C.projectPoint(cam,diff(start,d.data.origin)).forward;
  return {at:plus(C.unprojectPoint(cam,x,y,clamp(z,.4,256)),d.data.origin),surface:false};
 }
 function trace(r,a,item,o,cache){
  const cam={...C.orbitCamera(output.opt),java:!!d.data.place},s=r.state;
  const start=origin(r,o,cam),other=available.get(o.target);
  const yaw=E.aim(s,terrain().sign)*deg,pitch=s.pitch*deg;
  const [v,g]=data[item],speed=v*o.speed*.01,gravity=g*o.gravity*.01;
  let span=o.span,dir=[Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
  let ticks=80;
  if(o.target==='screen'){
   const at=o.point?.at;
   require(at?.length===3&&at.every(Number.isFinite),'请在画面中选择落点。','Pick a point in the frame first.');
   const delta=diff(at,start);
   require(length(delta)>.14&&length(delta)<=48,'落点需在出手位置的 0.14 至 48 格内。','Select a point 0.14–48 blocks from the hand.');
   const sample=P.pickArc(delta,speed,gravity);
   require(sample,'弹道够不到，试试加速或减小重力。','Out of reach. Try more speed or less gravity.');
   dir=sample.dir;ticks=sample.ticks+(o.point.surface&&o.collide ? .009 : 0);span=80;
  }else if(o.target==='lens'||(other&&other!==r)){
   const goal=other?(other.source.uid?P.posedVolume(draft,other,cam.java).center:plus(other.state.pos,[0,other.state.height*(other.state.crouch?.48:.6),0])):plus(cam.pos,d.data.origin);
   const delta=diff(goal,start);
   require(length(delta)>.14,'目标距离过近。','The target is too close.');
   dir=aimed(delta,speed,gravity);
   span=clamp(length(delta)+(other?other.state.height*.4:-.54),.4,48);
  }
  if(o.offsetX||o.offsetY||o.target!=='screen'){
   const heading=Math.atan2(dir[0],dir[2])+deg*o.offsetX;
   const elevation=clamp(Math.asin(clamp(dir[1],-1,1))-deg*o.offsetY,-1.56,1.56);
   dir=[Math.sin(heading)*Math.cos(elevation),Math.sin(elevation),Math.cos(heading)*Math.cos(elevation)];
  }
  if(o.branch){
   // In a side view horizontal bursts collapse together. Rotate in the
   // image plane by default, keeping the center path and muzzle unchanged.
   const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
   const roll=o.branch*deg,axis=unit(diff(plus(cam.pos,d.data.origin),start));
   let across=cross(dir,axis);
   if(length(across)<.01){
    const right=diff(C.unprojectPoint(cam,960,360,1),C.unprojectPoint(cam,640,360,1));
    across=cross(cross(dir,right),dir);
   }
   dir=unit(plus(scale(dir,Math.cos(roll)),scale(unit(across),Math.sin(roll))));
  }
  const skip=()=>null;
  if(o.collide&&!cache.body){
   cache.solid=world.shotRay();cache.body=P.shotCast({d,draft,current,output},start,span);
  }
  return P.traceVolley({start,dir,speed,gravity,span,ticks,solid:o.collide?cache.solid:skip,body:o.collide?cache.body:skip});
 }
 function build(r,config){
  const cache={},last=slots.get(r),main=one(r,config,last,cache);
  const count=[3,5,7].includes(Number(config.fan))?Number(config.fan):1;
  if(count>1){
   const o=main.config;
   main.extra=[];
   for(let i=1;i<count;i++){
    const rank=Math.ceil(i/2),angle=(i%2?-1:1)*rank*clamp(o.spread,1,30);
    const branch={...o,branch:o.plane==='view'?angle:0,offsetX:o.offsetX+(o.plane==='level'?angle:0),step:clamp(o.step-rank*o.delay,1,100)};
    const v=one(r,branch,last?.extra?.[i-1],cache);
    main.extra.push(v);main.layers.push(...v.layers);
   }
  }
  return main;
 }
 function one(r,config,prior,cache){
  const a=draft[r.bucket][r.slot];
  const o={...defaults,...config},item=o.item==='auto'?choose(a):o.item;
  require(Object.hasOwn(data,item)&&C.tex('item/'+item),'当前材质包里没有这个道具。','That item is unavailable in this pack.');
  const [,,base,particle]=data[item],height=clamp(base*o.scale*.01,.3,16);
  const arrow=o.potion==='auto'?P.bowEffect(a,o.origin):o.potion;
  const colors=item==='arrow'&&Object.hasOwn(P.arrowTints,arrow)?P.arrowTints[arrow]:null;
  const flame=item==='arrow'&&arrow==='flame',gust=item==='wind_charge';
  const tint=colors?{particleTone:'custom',particleColor:colors[2],particleEnd:colors[3],particleGlow:17,particleSize:.16}:flame?{particleGlow:29,particleSize:.22}:{};
  const ranged=item.endsWith('arrow')||item==='trident';
  const key=JSON.stringify([item,o.origin,o.target,o.point,o.branch,o.speed,o.gravity,o.span,o.offsetX,o.offsetY,o.collide]);
  const route=prior&&config.retrace!==true&&key===prior.key?prior.route:trace(r,a,item,o,cache);
  const {distance:range,hit,nodes}=route;
  require(range>.055,'出手位置被挡住了，换一个起点试试。','The release point is obstructed. Choose a different origin.');
  const atEnd=!!hit&&o.step>=100,ids=prior?.ids||identity();
  const half=height*(item==='trident' ? .391 : ranged ? .293 : .148);
  const distance=Math.max(.02,Math.min(range*o.step/100,hit?range-half:range));
  const {at,axis,time}=position(nodes,distance);
  const end=nodes.at(-1).at;
  const label=C.labelLayer('resource-icon',{uid:ids.uid,resource:'item/'+item,solid:true,modelRoll:item==='trident'?o.roll:0});
  if(colors)label.arrowTint=colors[2];
  const stand={id:ids.uid,at,dim,height,projectile:true,
   heading:turn(Math.atan2(axis[0],axis[2])/deg),tilt:ranged?-Math.asin(clamp(axis[1],-1,1))/deg:0};
  if(!ranged)stand.heading=C.lookAtCamera(C.orbitCamera(output.opt),d.data.origin,stand);
  const layers=[{label,stand}];
  function emitter(uid,kind,pos,props){
   const name=C.byLabel['particle-'+kind]?'particle-'+kind:'particle-crit';
   const label=C.labelLayer(name,{uid,particleSeed:3419,...props});
   require(C.particleValid(label),'粒子设置无效。','Invalid emitter settings.');
   layers.push({label,stand:{id:uid,at:pos.slice(),dim,heading:0,height:2}});
  }
  if(o.trail&&distance>.13){
   const n=Math.max(0,distance-9),release=position(nodes,n).at;
   const middle=position(nodes,(distance+n)/2).at;
   emitter(ids.trail,colors?'effect':flame?'flame':particle,release,{particleShape:'stream',particleFrame:1,particleDuration:15,particleSize:.12,
    particleSpread:colors?.26:.1,particleGravity:0,particleStagger:colors?42:26,particleLift:0,particleTo:ids.uid,particleGoal:'feet',
    particleFit:'fixed',particlePath:clamp(middle[1]-(release[1]+at[1])/2,-24,24),
    particleCount:clamp(Math.ceil((distance-n)*4.5),3,48),particleGlow:21,particleLength:clamp(distance-n,.1,64),...tint,
    ...gust?{particleSize:.38,particleCount:clamp(Math.ceil(distance*1.6),2,13),particleGlow:0,particleTone:'raw'}:{}});
  }
  if(atEnd&&o.sparks){
   emitter(ids.flash,colors?'entity_effect':flame?'flame':gust?'gust':ranged?'crit':particle,plus(end,scale(axis,-.14)),{particleShape:'burst',
    particleSpread:.54,particleCount:17,particleFrame:5,particleDuration:11,particleStagger:34,
    particleGravity:.12,particleSize:.17,particleLift:.13,particleGlow:15,...tint,
    ...gust?{particleSize:1.08,particleFrame:6,particleCount:8,particleSpread:1.65,particleGlow:0,particleTone:'raw'}:{},
    ...item==='ender_pearl'?{particleShape:'column',particleSize:.12,particleCount:32,particleSpread:1.62,particleStagger:91}:{}});
  }
  return {layers,ids,config:o,route,key,item,time,distance,at,stamp:++stamp};
 }
 function replace(r,v){
  const prev=slots.get(r),increase=(v?.layers.length||0)-(prev?.layers.length||0);
  require(draft.labels.length+increase<=120&&draft.stands.length+increase<=C.stageCapacity,
   '图层已满，请先减少粒子。','The scene is full. Reduce particles first.');
  for(const entry of prev?.layers||[]){
   if(!v?.layers.some(p=>p.label.uid===entry.label.uid))world.unlink(entry.label.uid);
  }
  for(const pair of v?.layers||[]){
   const id=pair.label.uid,index=draft.labels.findIndex(a=>a.uid===id);
   if(index<0){draft.labels.push(pair.label);draft.stands.push(pair.stand);draft.newIDs.push(id)}
   else{draft.labels[index]=pair.label;draft.stands[draft.stands.findIndex(a=>a.id===id)]=pair.stand}
  }
  if(v)slots.set(r,v);else slots.delete(r);
  markChanged();
 }
 function change(r,v,k=''){
  const extra={save:()=>slots.get(r),restore:row=>{operation++;replace(r,row)}};
  const ok=blocking.edit(k?'prop:'+r.p.id+':'+k:'',()=>{replace(r,v);draw()},[],false,extra);
  return ok&&v;
 }
 function place(config,k=''){
  require(canEdit(),'请先定格。','Freeze first.');
  require(!d.solo?.size,'请先退出单独显示。','Exit solo view first.');
  const r=current(),a=draft[r.bucket][r.slot],item=config.item==='auto'||!config.item?choose(a):config.item;
  const id=++operation;
  require(Object.hasOwn(data,item),'无法投出该道具。','Unknown prop.');
  const commit=()=>id===operation&&canEdit()&&current()===r&&change(r,build(r,{...config,retrace:!k}),k);
  if(C.tex('item/'+item))return commit();
  return C.prepareItems(['item/'+item],{held:false}).then(commit);
 }
 function release(config){
  require(canEdit(),'请先定格。','Freeze first.');
  require(!current().source.uid,'请先选择玩家。','Select a player.');
  const r=current(),a=draft[r.bucket][r.slot],item=config.item==='auto'?choose(a):config.item;
  require(Object.hasOwn(data,item),'请先选择道具。','Choose a prop.');
  const id=++operation;
  const commit=()=>{
   if(id!==operation||!canEdit()||current()!==r)return false;
   const before=blocking.capture(r);
   const extra={save:()=>slots.get(r),restore:row=>{operation++;replace(r,row)}};
   let v;
   blocking.edit('',()=>{
    try{
     const hand=cues.throwPose(r,item,config.origin==='left'?'left':'right');
     v=build(r,{...config,item,origin:hand,retrace:true});replace(r,v);
    }catch(error){blocking.restore(before);draw();throw error}
    draw();
   },[r],false,extra);
   return v;
  };
  const items=['item/'+item,...(item.endsWith('arrow')?['item/bow']:[])];
  return items.every(k=>C.tex(k))?commit():C.prepareItems(items).then(commit);
 }
 function remove(){operation++;if(slot())change(current(),null)}
 // A finished prop stays where it was, even after resuming or switching actors.
 function seal(){operation++;slots.clear()}
 return {place,release,remove,slot,seal,defaults,choose,pointAt,interrupt:()=>operation++};
};
})();
