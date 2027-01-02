// Resolve a held item into an editable still. A gesture can author a pose
// and particle layers. It never advances a target, a camera or a velocity.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform;
const t=(zh,en)=>C.i18n?.english?en:zh;
const potions=P.arrowTints={
 poison:['剧毒','Poison','#8ac83c','#c2fa57'],
 healing:['治疗','Healing','#ff3557','#ff9286'],
 harming:['伤害','Harming','#a53661','#ff7899'],
 slowness:['缓慢','Slowness','#6e91a9','#c3e2ef'],
 swiftness:['迅捷','Swiftness','#27bff8','#bafcff'],
 strength:['力量','Strength','#d83e26','#ff9948'],
 regeneration:['再生','Regeneration','#e048b3','#ffa2ea'],
 weakness:['虚弱','Weakness','#8d867c','#dbd2be'],
 invisibility:['隐身','Invisibility','#b0a5ca','#eceaff'],
 night_vision:['夜视','Night vision','#3657e8','#70b5ff'],
 leaping:['跳跃提升','Leaping','#57da58','#a4ff84'],
 fire_resistance:['抗火','Fire resistance','#ff8228','#ffd44f'],
 slow_falling:['缓降','Slow falling','#eac6a5','#fff5dc'],
 water_breathing:['水肺','Water breathing','#2666db','#5dcaf9']
};
const bow=k=>/^item\/(?:bow|crossbow)(?:_|$)/.test(k);
const sword=k=>/^item\/[a-z0-9_]+_sword$/.test(k);
const melee=id=>id==='wind_burst'||id==='sweeping_edge'||id==='fire_aspect';
const isArrow=id=>id==='flame'||Object.hasOwn(potions,id);
const sides=['right','left'];
const active=(a,side)=>a.hands?.[side]?.coverFx||'none';
P.handEffect=(a,side)=>{
 const k=a[side],v=active(a,side);
 return (k==='item/mace'&&v==='wind_burst'||k==='item/trident'&&v==='riptide'||k==='item/totem_of_undying'&&v==='totem'||bow(k)&&isArrow(v)||sword(k)&&(v==='sweeping_edge'||v==='fire_aspect'))?v:'none';
};
P.itemEffect=k=>{
 const label=t('附魔效果','Enchantment'),none=t('无','None');
 if(sword(k))return {label,options:{none,sweeping_edge:t('横扫之刃','Sweeping Edge'),fire_aspect:t('火焰附加','Fire Aspect')},
  hint:t('左键击中角色时定格','Click a character to freeze the hit')};
 if(k==='item/mace')return {label,options:{none,wind_burst:t('风爆','Wind Burst')},hint:t('左键击中角色时定格','Click a character to freeze the hit')};
 if(k==='item/trident')return {label,options:{none,riptide:t('激流','Riptide')},hint:t('右键原地定格','Right-click to freeze in place')};
 if(k==='item/totem_of_undying')return {label:t('图腾效果','Totem effect'),options:{none,totem:t('激活','Activate')},
  hint:t('右键定格，保留手中图腾','Right-click to freeze and keep the totem')};
 if(bow(k))return {label:t('箭矢','Arrow'),options:{none:t('普通箭','Arrow'),flame:t('火矢','Flame'),
  ...Object.fromEntries(Object.entries(potions).map(([id,[z,e]])=>[id,t(z+'之箭','Arrow of '+e)]))},
  hint:t('松开右键定格，落点可调','Release to freeze. Adjust the impact point.')};
};
P.tintHand=(hand,value)=>{
 if(melee(value)||value==='riptide'||value==='flame'){
  if(!hand.glint){hand.glint=true;hand.fxGlint=true}
 }else if(hand.fxGlint){hand.glint=false;delete hand.fxGlint}
};
P.bowEffect=(a,origin)=>{
 for(const side of [origin,...sides])if(sides.includes(side)&&bow(a[side]))return P.handEffect(a,side);
 return 'none';
};
P.makeEffects=({d,draft,current,world,volley,blocking,stamp,draw,moments,canEdit,terrain,markChanged})=>{
 const dim=d.blocks.field.dim,groups=new Map();
 // Only the current take's fresh layers are scrubbed. Store their original
 // frame numbers so moving the handle back is pixel exact, even when the
 // individual textures have different frame counts and stagger values.
 function frame(){
  const group=canEdit()&&groups.get(current());
  if(!group)return null;
  const layers=group.map(base=>draft.labels.find(l=>l.uid===base.uid));
  if(layers.some(l=>!l))return null;
  return {value:layers[0].particleFrame,max:group[0].particleDuration};
 }
 function scrub(n){
  const state=frame(),group=groups.get(current());
  if(!state||!Number.isFinite(n))return false;
  n=C.performEngine.clamp(Math.round(n),1,state.max);
  if(state.value===n)return false;
  const find=id=>draft.labels.findIndex(l=>l.uid===id);
  function set(value){
   const head=group[0],early=value<head.particleFrame;
   const delta=(value-head.particleFrame)/Math.max(1,early?head.particleFrame-1:head.particleDuration-head.particleFrame);
   for(const base of group){
    const i=find(base.uid),a=base.particleFrame;
    const step=a+Math.round(delta*(early?a-1:base.particleDuration-a));
    draft.labels[i]={...draft.labels[i],particleFrame:step};
   }
   markChanged();
  }
  return blocking.edit('fx:'+group[0].uid,()=>{set(n);draw()},[],false,
   {save:()=>draft.labels[find(group[0].uid)].particleFrame,restore:set});
 }
 function assign(side,value){
  const r=current(),base=r.equipped||r.source;
  if(!canEdit()||base.uid||!sides.includes(side)||!Object.hasOwn(P.itemEffect(base[side])?.options||{},value))return false;
  if(P.handEffect(base,side)===value)return false;
  const hand={...base.hands[side],coverFx:value};
  P.tintHand(hand,value);
  return blocking.edit('',()=>{
   moments.clear();
   r.equipped={...base,hands:{...base.hands,[side]:hand}};
   if(side===P.mainHand&&r.belt)r.belt.grips[r.belt.index]={...hand};
   stamp(false);draw();
  });
 }
 function detect(input){
  const r=current(),a=r.equipped||r.source;
  if(a.uid||(!input.attack&&!input.guard&&!r.state.action))return null;
  const used=input.guard||r.state.action?P.heldAction(a).side:null;
  for(const side of P.handOrder){
   if(!a.hands[side]?.coverFx)continue;
   const id=P.handEffect(a,side);
   if(id==='none')continue;
   if(melee(id)&&side===P.mainHand&&input.attack&&!input.guard){
    const h=world.aim(true,true);
    if(h?.mob&&!h.locked)return {r,side,id,hit:h};
   }
   if(side!==used)continue;
   if(input.guard&&(id==='riptide'||id==='totem'))return {r,side,id};
   if(!input.guard&&r.state.action&&isArrow(id))return {r,side,id};
  }
  return null;
 }
 function layer(id,at,heading,height,params){
  const a=C.labelLayer('particle-'+id,{particleFrame:6,particleDuration:16,particleSeed:5947,particleGravity:0,particleLift:0,...params});
  if(!C.particleValid(a))throw Error(t('无法添加粒子','Particle unavailable'));
  return {label:a,stand:{id:a.uid,at:at.slice(),height:C.performEngine.clamp(height,.2,16),dim,heading}};
 }
 function strike(hit,scale){
  const foot=hit.stand.at.slice(),point=hit.contact;
  foot[1]+=hit.stand.raise||0;
  const ground=terrain().floor(foot[0],foot[2],.19,foot[1]-.4,foot[1]+.12);
  const center=ground?[foot[0],ground.level+.26,foot[2]]:point;
  const layers=[
   layer('gust',center,0,scale,{particleShape:'cloud',particleSize:1.56,particleCount:9,particleSpread:2.9,
    particleFrame:8,particleDuration:20,particleStagger:54,particleGlow:0,particleSeed:897,particleTone:'raw'}),
   layer('small_gust',point,0,scale,{particleShape:'burst',particleSize:.56,particleCount:7,particleSpread:1.18,
    particleFrame:7,particleDuration:17,particleStagger:53,particleGlow:0,particleSeed:386,particleTone:'raw'})
  ];
  if(ground){
   const {base,level}=ground;
   const cell=[Math.floor(foot[0]),Math.floor(level-.08),Math.floor(foot[2])];
   const k=base?draft.labels.find(l=>l.uid===base.id)?.resource?.slice(6):d.blocks.field.lookup(cell);
   const block=C.blockStates.base(k||'air');
   if(block&&!['air','water','lava','void_air','cave_air'].includes(block)){
    const key=[block,block+'_side',block+'_top',block==='grass_block'?'dirt':'',
     block.replace(/_stairs$|_slab$|_fence$/,'_planks'),'stone'].find(k=>/^[a-z0-9_]{1,84}$/.test(k)&&C.tex('block/'+k));
    layers.push(layer('dust_pillar',[foot[0],level+.025,foot[2]],0,scale,{
     particleShape:'shockwave',particleSize:.096,particleCount:86,particleSpread:2.43,
     particleFrame:8,particleDuration:16,particleGlow:0,particleLift:.21,particleGravity:.22,
     particleTone:'raw',particleBlock:'block/'+(key||'stone'),particleSeed:1612}));
   }
  }
  return layers;
 }
 function swordHit(id,hit,scale){
  const at=hit.contact.slice();
  const common={particleShape:'burst',particleFrame:4,particleDuration:8,particleCount:16,
   particleSize:.16,particleSpread:.72,particleGravity:.16,particleStagger:45,particleGlow:0};
  if(id==='sweeping_edge')return [
   layer('sweep_attack',at,0,scale,{particleShape:'single',particleSize:1.94,particleFrame:2,
    particleDuration:4,particleGlow:0,particleTone:'raw'}),
   layer('enchanted_hit',at,0,scale,common)
  ];
  const foot=hit.stand.at.slice(),height=hit.stand.height;
  foot[1]+=hit.stand.raise||0;
  const anchor={particleFrom:hit.stand.id,particleAnchor:'feet'};
  return [
   layer('flame',foot,0,height,{...anchor,particleShape:'burn',particleTone:'raw',particleSize:.94,particleCount:4,
    particleSpread:.93,particleFrame:6,particleStagger:57,particleGlow:0}),
   layer('smoke',foot,0,height,{...anchor,particleShape:'column',particleSize:.24,particleLift:1.18,
    particleSpread:1.5,particleCount:10,particleFrame:7,particleStagger:85,particleGlow:0,particleFade:65}),
   layer('enchanted_hit',hit.contact,0,scale,{...common,particleCount:9})
  ];
 }
 function totem(r){
  const v={stage:draft.stands,cam:{java:!!d.data.place},dimension:dim,origin:d.data.origin};
  const at=C.stageAttachment(draft,v,r.p.id,'center')||P.posedVolume(draft,r,!!d.data.place).center;
  const shared={particleFrom:r.p.id,particleAnchor:'center',particleShape:'burst',particleGlow:0,particleGravity:.26,
   particleDuration:24,particleStagger:75,particleSize:.14,particleFade:20};
  return [
   layer('totem_of_undying',at,0,r.p.height,{...shared,particleCount:68,particleFrame:9,particleSpread:1.58,particleSeed:9341}),
   layer('totem_of_undying',at,0,r.p.height,{...shared,particleCount:34,particleFrame:7,particleSize:.11,particleSpread:.88,
    particleLift:.56,particleSeed:2293})
  ];
 }
 function water(r,bend){
  const heading=r.state.heading,scale=r.p.height;
  // A long trident can double the posed bounds. Pin the helix to the
  // player's torso instead, so changing the grip won't move the water.
  const v={stage:draft.stands,cam:{java:!!d.data.place},dimension:dim,origin:d.data.origin};
  const at=C.stageAttachment(draft,v,r.p.id,'center')||P.posedVolume(draft,r,!!d.data.place).center;
  const slope=(90-bend)*Math.PI/180;
  return [
   layer('splash',at,heading,scale,{particleShape:'vortex',particleFrom:r.p.id,particleAnchor:'center',particleCount:106,particleSize:.067,particleGlow:0,
    particleLength:2.38*Math.cos(slope),particleLift:2.38*Math.sin(slope),particleSpin:312,
    particleSpread:.477,particleFrame:10,particleFade:19,particleTone:'raw'}),
   layer('splash',at,heading,scale,{particleShape:'burst',particleFrom:r.p.id,particleAnchor:'center',particleSize:.125,particleCount:15,particleSpread:1.6,
    particleFrame:8,particleGlow:0,particleSeed:362,particleTone:'raw'})
  ];
 }
 function apply({r,side,id,hit}){
  if(!canEdit()||current()!==r||P.handEffect(r.equipped||r.source,side)!==id||id==='none')return false;
  if(d.solo?.size)throw Error(t('请先退出单独显示','Exit solo view first'));
  if(isArrow(id)){
   return volley.release({...volley.defaults,item:'arrow',origin:side,potion:id,step:100});
  }
  if(melee(id)&&(!hit?.mob||hit.locked))return false;
  const before=blocking.capture(r);
  let placed=[];
  function restore(next){
   const add=next.length-placed.length;
   if(draft.labels.length+add>120||draft.stands.length+add>C.stageCapacity)throw Error(t('场景已满，请先减少粒子','No room for more particles'));
   for(const pair of placed)world.unlink(pair.label.uid);
   for(const {label,stand} of next){
    draft.labels.push(label);draft.stands.push(stand);draft.newIDs.push(stand.id);
   }
   placed=next;
   if(placed.length)groups.set(r,placed.map(p=>p.label));
   else groups.delete(r);
   markChanged();
  }
  return blocking.edit('',()=>{
   const s=r.state,wind=id==='wind_burst',attack=melee(id),arm=side==='right'?'ra':'la',sign=arm==='ra'?1:-1;
   const bend=C.performEngine.clamp(73+s.pitch*.28,52,88);
   try{
    if(id==='totem'){
     // Display the face of the totem in player space, never billboard it to
     // the camera. Only pose the holding arm and retain the other joints.
     const actor={...(r.equipped||r.source),yaw:0,pitch:0,roll:0,mirror:false};
     P.playerPose(actor,s);
     const next={...r.sculpt,[arm]:{rot:[-65,sign*6,-sign*7],flex:0}};
     const [pitch,yaw,roll]=C.wristRotation(P.sculptLayer(actor,next),side,[-84,sign*12,-sign*5]);
     next[arm].wrist={auto:false,x:0,y:0,z:0,pitch,yaw,roll};
     r.sculpt=next;stamp(true,r);
     restore(totem(r));draw();return;
    }
    Object.assign(s,{override:wind?'mace':attack?'strike':'trident',strength:attack?78:76,swingSide:side,attack:-1,
     heading:C.performEngine.aim(s,terrain().sign),gaze:0,action:0,stroke:'',useTicks:0,part:undefined,autoEquip:false,
     stride:0,reach:0,run:false,jump:false,driving:false,momentum:false,vx:0,vy:0,vz:0});
    const aim=C.performEngine.clamp(s.pitch*.7,-48,53);
    r.sculpt=attack?{
     body:{rot:[14,sign*9,0],flex:0},head:{rot:[aim-12,-sign*9,0]},
     [arm]:{rot:[(wind?-104:-95)+aim,sign*(wind?12:17),0],flex:0}
    }:{
     body:{rot:[bend,sign*8,0],flex:0},head:{rot:[-62,0,sign*12]},
     [arm]:{rot:[-171,0,-6*sign],flex:0},[arm==='ra'?'la':'ra']:{rot:[10,0,sign*9],flex:0},
     rl:{rot:[bend-7,0,-3],flex:0},ll:{rot:[bend+5,0,3],flex:0}
    };
    // The motion preset fitted the original arm. Solve the final rigid
    // wrist in player space after bending, without stretching either arm.
    const actor={...(r.equipped||r.source),yaw:0,pitch:0,roll:0,mirror:false};
    P.playerPose(actor,s);
    const posed=P.sculptLayer(actor,r.sculpt);
    const direction=attack?[aim-(wind?16:24),sign*4,0]:[bend-79,sign*68,sign*54];
    const [pitch,yaw,roll]=C.wristRotation(posed,side,direction);
    r.sculpt[arm].wrist={auto:false,x:0,y:0,z:0,pitch,yaw,roll};
    stamp(true,r);
    restore(wind?strike(hit,r.p.height):attack?swordHit(id,hit,r.p.height):water(r,bend));
   }catch(e){blocking.restore(before);draw();throw e}
   draw();
  },[r],false,{save:()=>placed,restore});
 }
 return {assign,detect,apply,frame,scrub,seal:()=>groups.clear()};
};
})();
