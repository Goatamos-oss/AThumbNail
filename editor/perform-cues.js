// Two-person stills. Measure both posed grips or the visible creature's
// bounds before choosing where the lead belongs. Leave the partner's mark,
// world blocks, camera and every unrelated cast member untouched.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform,E=C.performEngine;
const t=(z,e)=>C.i18n?.english?e:z,rad=Math.PI/180;
const plus=(a,b)=>a.map((n,i)=>n+b[i]),minus=(a,b)=>a.map((n,i)=>n-b[i]);
const mix=(a,b,k)=>a.map((n,i)=>n*(1-k)+b[i]*k);
const require=(ok,z,e)=>{if(!ok)throw Error(t(z,e))};
function grip(r,side,key){
 const src=r.equipped||r.source;
 if(src[side]===key)return;
 const a={...src,hands:structuredClone(src.hands)};
 C.equipHand(a,side,key);r.equipped=a;
 if(side===P.mainHand&&r.belt){
  const b=r.belt;
  b.items[b.index]=key;b.grips[b.index]={...a.hands[side]};
 }
}
const pose=(r,settings,mods)=>{
 const s=r.state;
 Object.assign(s,{gaze:0,pitch:0,stride:0,phase:0,attack:-1,part:undefined,action:0,
  strength:50,reach:0,inward:0,override:'',run:false,crouch:false,stroke:'',swingSide:'right',
  autoEquip:false,jump:false,driving:false,useTicks:0,momentum:false,vx:0,vy:0,vz:0},settings);
 r.sculpt=mods;
};
P.makeCues=({d,draft,current,available,terrain,output,world,blocking,stamp,draw,moments,markChanged,canEdit})=>{
 const dim=d.blocks.field.dim,java=!!d.data.place;
 const subject=r=>draft[r.bucket][r.slot];
 const anchor=(r,k)=>{
  const view={stage:draft.stands,cam:{...C.orbitCamera(output.opt),java},dimension:dim,origin:d.data.origin};
  return C.stageAttachment(draft,view,r.p.id,k);
 };
 const arm=(r,side)=>[anchor(r,side),anchor(r,side+'Tip')];
 const identity=()=>[...available.values()].map(r=>r.p.id);
 let pair=null,seq=0;
 function leave(){pair=null;seq++}
 function restore(row){
  const was=pair?.label,next=row?.label;
  if(next&&!was)require(draft.labels.length<120&&draft.stands.length<C.stageCapacity,'腾出一个粒子图层后再试。','Free one particle layer first.');
  if(was)world.unlink(was.uid);
  if(next){draft.labels.push(next);draft.stands.push(row.stand);draft.newIDs.push(next.uid)}
  pair=row;markChanged();
 }
 const extra={save:()=>pair,restore};
 function mark(at,kind,keep){
  if(!keep)return {at,kind};
  const give=kind==='pass';
  const label=C.labelLayer(give?'particle-happy_villager':'particle-crit',{particleShape:'burst',
   particleSize:give?.089:.138,particleSpread:give?.38:.65,particleCount:give?6:13,
   particleGlow:give?18:32,particleStagger:27,particleDuration:12,particleFrame:5,
   particleGravity:.16,particleLift:.12,particleSeed:1475});
  require(C.particleValid(label),'无法创建接触粒子。','Effect unavailable.');
  return {label,stand:{id:label.uid,at:at.slice(),height:2,heading:0,dim},at,kind};
 }
 function throwPose(r,item,side=P.mainHand){
  require(!r.source.uid,'出手姿势适用于玩家。','Release poses are for players.');
  const key='item/'+item,a=subject(r);
  const hand=a[side]===key?side:P.handOrder.find(k=>a[k]===key)||side;
  const k=hand==='right'?'ra':'la',other=k==='ra'?'la':'ra',sign=k==='ra'?1:-1;
  const s=r.state,pitch=E.clamp(s.pitch,-56,56);
  const heading=E.aim(s,terrain().sign);
  if(item.endsWith('arrow')){
   const bow=/bow/.test(a[side])?side:/bow/.test(a.left)?'left':/bow/.test(a.right)?'right':hand;
   if(!/bow/.test(a[bow]))grip(r,bow,'item/bow');
   pose(r,{heading,pitch,override:a[bow].startsWith('item/crossbow')?'aim':'bow',strength:0,swingSide:bow,stride:s.stride,run:s.run,phase:s.phase,crouch:s.crouch});
   stamp(true,r);
   return bow;
  }
  grip(r,hand,'none');
  const stance=s.stride?{stride:s.stride,phase:s.phase,run:s.run}:{stride:.47,phase:sign>0?272:92};
  pose(r,{...stance,heading,pitch,override:'punch',swingSide:hand,strength:27,crouch:s.crouch},{
   body:{rot:[s.crouch?23:8,sign*18,-sign*6]},
   head:{rot:[pitch-(s.crouch?23:8),-sign*17,sign*5]},
   [k]:{rot:[-103+pitch,-sign*11,-sign*8],flex:0},
   [other]:{rot:[33,-sign*11,sign*16],flex:8}
  });
  stamp(true,r);
  return hand;
 }
 function make(kind,main,other,{gear=true,particles=true,place=true}={}){
  const a=main,b=other,x=a.state.pos,z=b.state.pos;
  const field=terrain(),originHeight=x[1];
  require(a!==b&&a&&b,'请选择另一个角色。','Select a partner.');
  require(!a.source.uid,'请选择玩家扮演主角。','Choose a player for the lead.');
  const creature=!!b.source.uid,sword=kind==='clash',mace=kind==='mace',shield=kind==='shield',pass=kind==='pass';
  require(sword||mace||shield||pass||kind==='strike','动作不可用。','Action unavailable.');
  require(!creature||mace||kind==='strike','与生物对戏可使用挥击或重锤。','Use Strike or Smash with creatures.');
  if(gear){
   if(pass){grip(a,'right','item/diamond');grip(b,'left','none')}
   else{
    const swordFor=r=>{if(!/_sword$/.test((r.equipped||r.source).right))grip(r,'right','item/diamond_sword')};
    if(mace)grip(a,'right','item/mace');else swordFor(a);
    if(sword)swordFor(b);else if(shield)grip(b,'left','item/shield');
   }
  }
  const yaw=E.turn(Math.atan2(z[0]-x[0],z[2]-x[2])/rad);
  const step=field.sign;
  function setup(angle){
   const head={heading:E.turn(angle),pitch:0};
   const opposite={heading:E.turn(angle+180)};
   if(pass){
    pose(a,{...head,pitch:14},{ra:{rot:[-60,9,-5],flex:14,...(gear?{grip:{item:'item/diamond',display:[-90,-83,0]}}:{})},
     body:{rot:[7,5,1]},head:{rot:[12,-5,3]},rl:{rot:[13,0,-3]},ll:{rot:[-14,0,3]}});
    pose(b,{...opposite,pitch:13},{la:{rot:[-75,-12,4],flex:18},head:{rot:[13,0,-4]},
     ra:{rot:[14,5,-8]},ll:{rot:[10,0,3]},rl:{rot:[-15,0,-3]}});
   }else{
    pose(a,{...head,override:mace?'mace':'strike',strength:sword?60:mace?79:72,
     pitch:mace?25:creature?17:0,run:true,stride:mace?.86:.62,phase:mace?304:225});
    if(sword)pose(b,{...opposite,override:'strike',strength:65,stride:.5,run:true,phase:74});
    else if(shield)pose(b,{...opposite,override:'guard',strength:75,crouch:true,pitch:-9});
    else if(!creature)pose(b,{...opposite,pitch:-15},{body:{rot:[-14,-12,8]},head:{rot:[-9,6,-6]},
     ra:{rot:[-39,-16,-20]},la:{rot:[25,13,30]},rl:{rot:[-23,5,-4]},ll:{rot:[29,-7,2]}});
    else{b.state.heading=opposite.heading;b.state.pitch=-15;b.state.gaze=0}
   }
   stamp(true,a);stamp(true,b);
  }
  let blockRef,blockPoint,creatureRef,volume;
  function shieldFace(){
   if(blockRef===subject(b))return blockPoint;
   blockRef=subject(b);
   const side=blockRef.right==='item/shield'?'right':'left',p=draft.stands[b.index];
   const va=C.navigationSubject(blockRef,p),m=C.navigationModel(va);
   const basis=C.stageBasis(p,java);
   // The strap and rim rotate with the wrist. Pick the broad outer face
   // of the panel itself, between its centre and top edge.
   const panels=m.faces.filter(f=>f.shield&&f.hand===side).map(f=>{
    const pts=[f.p,f.p1,f.p2,f.p3],center=mix(mix(f.p,f.p3,.5),mix(f.p1,f.p2,.5),.5);
    const L=pts.map((v,i)=>Math.hypot(...minus(v,f.p))).sort((a,b)=>a-b);
    return {area:L[1]*L[2],center,pts,depth:Math.hypot(...minus(m.anchors[side],center))};
   }).sort((x,y)=>y.area-x.area).slice(0,2).sort((x,y)=>y.depth-x.depth);
   if(!panels.length)return blockPoint=anchor(b,side);
   const {center,pts}=panels[0],upper=pts.sort((x,y)=>y[1]-x[1]);
   const [x,y,z]=minus(mix(center,mix(upper[0],upper[1],.5),.32),m.origin);
   return blockPoint=p.at.map((n,i)=>n+(i===1?p.raise||0:0)+(basis[0][i]*x+basis[1][i]*y+basis[2][i]*z)*p.height/32);
  }
  function points(){
   const [hand,tip]=arm(a,'right');
   if(sword){
    const [h,k]=arm(b,'right');
    const y0=Math.max(hand[1],h[1]),y1=Math.min(tip[1],k[1]);
    const y=y0+(y1-y0)*.62;
    const atY=(l,r)=>mix(l,r,E.clamp((y-l[1])/(r[1]-l[1]||1),.35,.89));
    return [atY(hand,tip),atY(h,k)];
   }
   if(pass)return [mix(hand,tip,.32),anchor(b,'left')];
   if(shield)return [tip,shieldFace()];
   if(creature&&creatureRef!==subject(b)){
    creatureRef=subject(b);volume=P.posedVolume(draft,b,java);
   }
   const vol=volume,at=vol?vol.center:anchor(b,'center');
   const direction=b.state.heading*rad,margin=creature?Math.min(.36,b.state.height*.12):.16;
   const point=plus(at,[Math.sin(direction)*margin,mace?(creature?Math.max(.02,vol.hi[1]-at[1]-.07):.29):.095,Math.cos(direction)*margin]);
   return [mix(hand,tip,mace?.91:.84),point];
  }
  // Adjust the shoulder, not the feet. Two samples give a local
  // derivative of the contact height for this particular prop and pose.
  // Refine with the measured endpoint, including bent elbows and grips.
  function lower(delta){
   const base=C.actorAngles(subject(a)).ra;
   let error=delta,prev=0;
   const sample=rot=>{
    a.sculpt={...a.sculpt,ra:{...a.sculpt?.ra,rot}};
    stamp(true,a);
    const [l,r]=points();return l[1]-r[1];
   };
   let slope=-.016;
   for(let n=0;n<4&&Math.abs(error)>.008;n++){
    const v=E.clamp(prev-E.clamp(error/slope,-29,29),-60,66);
    if(Math.abs(v-prev)<.05)break;
    const next=sample([E.clamp(base[0]+v,-178,178),base[1],base[2]]);
    const rate=(next-error)/(v-prev);
    slope=rate<-.002?rate:-.016;
    prev=v;error=next;
   }
  }
  let result;
  for(const margin of (place?[0,18,-18,38,-38,68,-68,90,-90,150,180]:[0])){
   a.state.pos=x.slice();a.state.moved=true;setup(yaw+margin);
   const [from,target]=points();
   if(place){
    const next=plus(x,minus(target,from));
    const h=Math.max(z[1],originHeight);
    const foot=field.floor(next[0],next[2],a.state.r,h-3,h+1.05);
    if(!foot&&!a.state.flying)continue;
    const ground=foot?.level??originHeight;
    next[1]=ground+(mace?.52:0);
    a.state.pos=next;stamp(true,a);
    const error=from[1]+next[1]-x[1]-target[1];
    if(Math.abs(error)>.01)lower(error);
    const [l0,r0]=points();
    next[0]+=r0[0]-l0[0];next[2]+=r0[2]-l0[2];
    if(mace)next[1]=Math.max(ground+.26,next[1]+r0[1]-l0[1]);
    a.state.gaze=E.clamp(E.delta(a.state.heading,E.turn(Math.atan2(z[0]-next[0],z[2]-next[2])/rad))*step,-36,36);
    b.state.gaze=E.clamp(E.delta(b.state.heading,E.turn(Math.atan2(next[0]-z[0],next[2]-z[2])/rad))*step,-36,36);
    stamp(true,a);stamp(true,b);
    const [g1,g2]=points();
    if(Math.abs(g1[1]-g2[1])>.012)lower(g1[1]-g2[1]);
    const [i1,i2]=points();
    next[0]+=i2[0]-i1[0];next[2]+=i2[2]-i1[2];
    const len=Math.hypot(next[0]-z[0],next[2]-z[2]);
    if(len<.43||len>6)continue;
    if(!a.state.flying&&!mace&&!field.floor(next[0],next[2],a.state.r,ground-.022,ground+.022))continue;
    try{moments.check({...a.state,pos:next})}catch{continue}
    if([...available.values()].some(r=>r!==a&&r!==b&&
     Math.hypot(next[0]-r.state.pos[0],next[2]-r.state.pos[2])<a.state.r+r.state.r&&
     Math.abs(next[1]-r.state.pos[1])<Math.min(a.state.height,r.state.height)))continue;
    a.state.grounded=!a.state.flying&&!mace;
    stamp(true,a);
   }
   const [l,r]=points();
   const gap=Math.hypot(...minus(l,r));
   result=mark(mix(l,r,.5),kind,particles&&gap<.22);
   result.gap=gap;
   break;
  }
  require(result,'周围没有合适的站位。可关闭自动对位或换个方向。','No clear mark nearby. Disable auto-blocking or try another angle.');
  restore(result);draw();return result;
 }
 function perform(kind,id,opts={}){
  require(canEdit(),'先定格。','Freeze first.');
  const a=current(),b=available.get(id),request=++seq;
  require(b&&b!==a,'先选择搭档。','Select a partner.');
  const apply=()=>{
   if(request!==seq||!canEdit()||a!==current()||!identity().includes(id))return false;
   let value;
   blocking.edit('',()=>{
    const before=[a,b].map(blocking.capture);
    try{value=make(kind,a,b,opts)}
    catch(error){for(const item of before)blocking.restore(item);draw();throw error}
   },[a,b],false,extra);
   return value;
  };
  const items=opts.gear===false?[]:kind==='pass'?['item/diamond']:kind==='mace'?['item/mace']:
   ['item/diamond_sword',...(kind==='shield'?['item/shield']:[])];
  if(items.some(key=>!C.tex(key)))return C.prepareItems(items).then(apply);
  return apply();
 }
 return {perform,throwPose,leave,get pair(){return pair}};
};
})();
