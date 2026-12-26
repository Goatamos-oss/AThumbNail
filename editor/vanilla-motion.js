/* Sample one player's actions in model space. The timeline is a preview
   only. A project contains ordinary editable joint values, never a clock. */
(()=>{
'use strict';
const C=window.CoverStudio,M=C.motion={};
const {sin,cos,PI}=Math,deg=180/PI,rad=PI/180,wrap=x=>(x%360+540)%360-180;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v)),round=x=>Math.round(x*10000)/10000;
const axis=[[1,0,0],[0,1,0],[0,0,1]];
const plus=(v,w)=>v.map((x,i)=>x+w[i]),diff=(v,w)=>v.map((x,i)=>x-w[i]);
const times=(v,n)=>v.map(x=>x*n);
const map=(m,p)=>axis.map((_,i)=>m[0][i]*p[0]+m[1][i]*p[1]+m[2][i]*p[2]);
const mul=(a,b)=>b.map(v=>map(a,v)),inv=m=>axis.map((_,i)=>m.map(row=>row[i]));
function basis([x,y,z]){
 const a=cos(x*rad),b=sin(x*rad),c=cos(y*rad),d=sin(y*rad),e=cos(z*rad),f=sin(z*rad);
 return [[e*c,f*c,-d],[e*d*b-f*a,f*d*b+e*a,c*b],[e*d*a+f*b,f*d*a-e*b,c*a]];
}
const angles=([x,y,z])=>{
 const free=Math.abs(x[2])<.99999999;
 return [(free?Math.atan2(y[2],z[2]):Math.atan2(-z[1],y[1]))*deg,Math.asin(clamp(-x[2],-1,1))*deg,
  free?Math.atan2(x[1],x[0])*deg:0].map(round);
};
const java=([x,y,z])=>[x,-y,-z];
const other=k=>k==='right'?'left':'right';
M.other=other;
M.actions={
 idle:['待机',60,''],walk:['行走',16,''],run:['疾跑',10,''],
 strike:['挥砍',6,'diamond_sword'],mace:['挥重锤',6,'mace'],punch:['空手挥击',6,'none'],
 guard:['盾牌格挡',24,'shield'],mine:['挖掘',6,'diamond_pickaxe'],place:['放置方块',6,'grass_block'],
 eat:['进食',32,'golden_apple'],drink:['饮用',32,'potion'],bow:['拉弓',20,'bow'],charge:['装填弩',25,'crossbow'],
 aim:['举弩',24,'crossbow'],trident:['举起三叉戟',20,'trident'],scope:['望远镜',30,'spyglass'],
 horn:['吹响号角',32,'goat_horn'],brush:['刷扫',10,'brush']
};
const strikes=new Set(['mace','strike','mine','place','punch']);
const moving=new Set(['idle','walk','run']);
M.travel=key=>moving.has(key);
M.ticks=key=>M.actions[key][1];
M.frames=key=>M.ticks(key)*4;
M.defaults=(action='strike')=>({action,frame:strikes.has(action)?5:Math.round(M.frames(action)*.52),
 posture:'stand',motion:moving.has(action)?action:'idle',side:action==='guard'?'left':'right',
 phase:0,stride:100,lookX:action==='mine'?30:action==='place'?34:0,lookY:0,raise:false,crumbs:true});
const frameKeys=new Set([...Object.keys(M.defaults()),'level']);
M.valid=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&typeof v.action==='string'&&Object.hasOwn(M.actions,v.action)&&
 Object.keys(v).every(k=>frameKeys.has(k))&&(v.level===undefined||typeof v.level==='boolean')&&
 ['stand','crouch','prone'].includes(v.posture)&&moving.has(v.motion)&&['right','left'].includes(v.side)&&
 typeof v.raise==='boolean'&&typeof v.crumbs==='boolean'&&Number.isInteger(v.frame)&&v.frame>=0&&v.frame<=M.frames(v.action)&&
 [['phase',360],['stride',100],['lookX',85],['lookY',85]].every(([k,hi])=>Number.isFinite(v[k])&&v[k]>=(k.startsWith('look')?-hi:0)&&v[k]<=hi);
M.suggest=action=>{
 const name=M.actions[action][2];return name==='none'?'none':name&&C.poseItem(name);
};
// Both the library and the frame picker must agree about the active hand.
// Keep a compatible item (including the player's own sword or food), and
// swap instead of duplicating an item that's already in the other hand.
M.loadout=(initial,d,useCurrent=false)=>{
 const k=d.action,r=d.side,l=other(r),preferred=M.suggest(k),from=initial[r]||'none';
 const compatible=k==='strike'&&/_(?:sword|axe)$/.test(from)||k==='mine'&&/_(?:pickaxe|axe|shovel)$/.test(from)||
  k==='eat'&&/(?:apple|beef|bread|carrot|melon|potato|cookie|berries|chicken|porkchop|fish)/.test(from)||
  k==='drink'&&/(?:potion|bottle|bucket)/.test(from)||k==='place'&&from.startsWith('block/');
 const main=useCurrent||compatible||!preferred?from:preferred;
 const spare=!useCurrent&&main===initial[l]&&main!=='none'&&from!==main?from:initial[l]||'none';
 return {[r]:main,[l]:spare};
};
M.applyPreset=(a,d,equip=true)=>{
 if(!a.hands){
  Object.assign(a,M.skeleton(d,a));delete a.flex;delete a.clipFrame;delete a.motionFrame;
  return a;
 }
 if(equip){
  const kit=M.loadout(a,d);
  for(const side of ['right','left'])if(a[side]!==kit[side])C.equipHand(a,side,kit[side]);
 }
 return M.bake(a,d);
};
// Four samples per game tick, shared with the detailed frame picker.
M.timing=d=>({at:d.frame/80,step:d.motion==='idle'?'still':d.motion,phase:d.phase/360});
M.fromTiming=(d,state)=>({...d,frame:clamp(Math.round(state.at*80),0,M.frames(d.action)),
 motion:state.step==='still'?'idle':state.step,phase:Math.round(state.phase*360)});
M.timeline=d=>({
 layer:!M.travel(d.action),
 clip:{length:M.ticks(d.action)/20,fps:80,loop:true,repeat:0,times:Array.from({length:M.ticks(d.action)+1},(_,i)=>i/20)}
});
// A steady walk covers about .216 blocks per tick (limb amount = distance × 4).
M.walkScale=.864;
M.state=d=>{
 const step=moving.has(d.action)?d.action:d.motion,active=step!=='idle',age=d.frame/4;
 const period=step==='run'?10:16;
 const phase=d.phase*rad+(active?age*2*PI/period:0);
 const stride=active?d.stride*.01*(step==='run'?1:M.walkScale):0;
 return {step,age,phase,stride,t:d.frame/M.frames(d.action),walk:stride*cos(phase)};
};
// Attacks, tools and gestures have their own durations. Move the start
// of the gait forward at each wrap so a 6-tick swing cannot restart a
// 16-tick step halfway through. The captured phase stays editable.
M.cyclePhase=(d,base,loops)=>{
 const step=moving.has(d.action)?d.action:d.motion;
 if(!loops||step==='idle')return base;
 return (base+loops*M.ticks(d.action)*360/(step==='run'?10:16))%360;
};
// The game reports absolute rotations about the shoulder and neck. The
// editor uses the waist as the parent of both. Invert the parent frame
// once so an inclined torso does not add a second tilt to the head.
M.skeleton=(d,{right='none',left='none',slim=false}={})=>{
 const {action:k,side,posture,lookX,lookY}=d;
 const {t,age,walk,phase,step}=M.state(d);
 const crouch=posture==='crouch',prone=posture==='prone',hit=strikes.has(k),off=other(side);
 const s=side==='right'?1:-1;
 const nod=sin(age*.067)*.05*deg,breathe=(1+cos(age*.09))*.05*deg;
 const head=[prone?clamp(lookX-45,-90,30):lookX,lookY,0];
 const twist=hit?s*.2*deg*sin(2*PI*Math.sqrt(t)):0;
 const body=[crouch?.5*deg:0,twist,0];
 const leg=walk*1.4*deg;
 const legs=[[leg,.005*deg,.005*deg],[-leg,-.005*deg,-.005*deg]];
 const arms={};
 for(const [hand,sign,held] of [['right',1,right],['left',-1,left]]){
  const swing=-sign*walk*deg;
  arms[hand]=[held&&held!=='none'?swing*.5-18:swing,0,0];
 }
 const main=arms[side],support=arms[off];
 if(hit){
  const follow=sin(PI*t),arc=sin(PI*(1-(1-t)**4));
  arms.left[0]+=twist;support[1]+=twist;main[1]+=twist*3;
  main[0]-=1.2*deg*arc+.75*(.7*deg-head[0])*follow;
  main[2]-=.4*deg*follow;
 }else if(k==='guard'){
  main[0]=-54-s*walk*.5*deg+clamp(head[0],-90,25);
  main[1]=-s*30+clamp(head[1],-30,30);
 }else if(k==='bow'||k==='aim'){
  const bow=k==='bow';
  main[0]=head[0]-90+(bow?0:.1*deg);support[0]=head[0]-(bow?90:1.5*deg);
  main[1]=head[1]-s*(bow?.1:.3)*deg;support[1]=head[1]+s*(bow?.5:.6)*deg;
 }else if(k==='charge'){
  main[0]=-.970796327*deg;main[1]=-s*.8*deg;
  support[0]=main[0]-.6*t*deg;support[1]=s*(.4+.45*t)*deg;
 }else if(k==='trident'){
  main[0]=-180-s*walk*.5*deg;
  support[0]=s*walk*deg;
 }else if(k==='scope'){
  main[0]=clamp(head[0]-110-(crouch?15:0),-2.4*deg,3.3*deg);main[1]=head[1]-s*15;
 }else if(k==='horn'){
  main[0]=clamp(head[0],-1.2*deg,1.2*deg)-85;main[1]=head[1]-s*30;
 }else if(k==='brush')main[0]=-36-s*walk*.5*deg;
 const snack=k==='eat'||k==='drink';
 // Java uses the ordinary held-item pose for food. An explicitly optional
 // cover pose brings it to the mouth instead, without bending a block arm.
 if(snack&&d.raise){
  const lift=clamp(Math.min(t,1-t)*6,0,1),chew=Math.sin(t*PI*10);
  main[0]+=(-101+head[0]*.62+chew*4-main[0]-(crouch?15:0))*lift;
  main[1]=(head[1]*.65-s*28)*lift;
  head[0]+=lift*(k==='drink'?-14:8+chew*2);
 }
 for(const [hand,sign] of [['right',1],['left',-1]]){
  const arm=arms[hand];
  if(crouch)arm[0]+=.4*deg;
  if(hand===side&&k==='scope')continue;
  arm[0]+=sign*nod;arm[2]+=sign*breathe;
 }
 // Crawl is a body orientation and a locomotion layer. Leave the active
 // arm free if using an item. A plain crawl uses both swimming strokes.
 if(prone){
  const travel=phase*26/(PI*2),cycle=travel%26;
  const tilt=cycle<14?0:cycle<22?(cycle-14)*11.25:(26-cycle)*22.5;
  const sweep=cycle<14?180+1.870796327*deg*cycle*(cycle-65)/(14*51):cycle<22?72.8113+(cycle-14)*107.1887/8:180;
  if(moving.has(k)||hit){
   if(!hit||side!=='right'||!t)arms.right=[tilt,180,sweep];
   if(!hit||side!=='left'||!t)arms.left=[tilt,-180,-sweep];
  }
  legs[0][0]=.3*deg*cos(travel/3)*d.stride*.01;legs[1][0]=-legs[0][0];
  // In the game an extended arm or a large item can sink into a
  // one-block tunnel. This optional cover adjustment swings the same
  // hand around the shoulder instead. The local grip stays unchanged.
  if(d.level&&!moving.has(k)){
   const both=k==='bow'||k==='aim'||k==='charge',eat=snack&&d.raise;
   for(const [key,sign] of [['right',1],['left',-1]]){
    const lead=key===side,arm=arms[key];
    if(!lead&&!both){
     arms[key]=[-174+nod*sign,0,-sign*(10+5*Math.sin(phase))];
     continue;
    }
    const low=snack&&!eat;
    const sweep=hit?clamp((arm[0]+147)/154,0,1):0;
    const roll=(hit?12+sweep*81:low?34:both?(lead?3:22):k==='guard'?12:5);
    const reach=hit?175:low?165:k==='guard'?192:k==='trident'?209:177;
    arms[key]=[-reach+arm[0]*.055,clamp(arm[1]*.25,-15,15),-sign*roll];
   }
   head[0]=clamp(head[0]-17,-82,-52);
  }
 }
 const b=basis(java(body)),undo=inv(b);
 const neck=[0,crouch?8.8:12,crouch?4:0],hip=diff(neck,map(b,[0,12,0]));
 const offsets={},joints={body:java(body).map(round)};
 const offset=(key,p)=>{const v=p.map(round);if(v.some(Boolean))offsets[key]=v};
 offset('body',hip);
 offset('head',map(undo,[0,crouch?-1:0,0]));
 joints.head=angles(mul(undo,basis(java(head))));
 for(const [hand,sign,h] of [['right',1,'r'],['left',-1,'l']]){
  const arm=basis(java(arms[hand]));
  // Game pivots lie one pixel inside the classic sleeve (half on slim).
  const pivot=[-sign*5*cos(twist*rad),-2,-sign*5*sin(twist*rad)];
  const center=plus(pivot,map(arm,[-sign*(slim?.5:1),0,0]));
  offset(h+'a',diff(map(undo,center),[-sign*(slim?5.5:6),-2,0]));
  joints[h+'a']=angles(mul(undo,arm));
  joints[h+'l']=java(legs[sign>0?0:1]).map(round);offset(h+'l',[sign*.1,0,0]);
 }
 return {pose:prone?'prone':'calm',angles:joints,offsets};
};
M.bake=(a,d)=>{
 if(!M.valid(d))throw Error('动作帧无效');
 delete a.clipFrame;
 Object.assign(a,M.skeleton(d,a),{motionFrame:{...d},dying:false});
 delete a.flex;
 for(const hand of ['right','left']){
  a[hand==='right'?'raScale':'laScale']=100;
  const old=a.hands[hand],h=C.handSettings({...old,auto:true,armWidth:100,twist:0,profileWidth:100,
   depth:100,shieldHeight:100,facet:0,tip:0,crest:100});
  if(a[hand]==='item/mace')delete h.amethyst3d;
  a.hands[hand]=h;
  if(C.fitHand)C.fitHand(a,hand);
 }
 return a;
};
M.math={basis,angles,mul,inv,map,plus,diff,times,round,wrap};
})();
