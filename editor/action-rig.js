/* Convert authored player tracks to ordinary AThumbNail controls.
   All conversions take place in character space before the camera. */
(()=>{
'use strict';
const C=window.CoverStudio,K=C.clips,M=C.motion;
const {basis,mul,map,inv,plus,diff,times,round,angles}=M.math,zero=[0,0,0];
const clamp=(v,n)=>C.clamp(v,-n,n);
const limit=v=>v.map(x=>round(clamp(x,C.moveLimit)));
const back=[0,12,0];
const rot=([x=0,y=0,z=0]=[])=>[x,-y,-z];
const steps=['still','walk','run'];
const cycle={walk:1.33,run:.5,sneak:1.75};
const frameKeys=new Set(['id','at','step','phase','right','left','use']);
K.valid=d=>!!d&&typeof d==='object'&&!Array.isArray(d)&&Object.keys(d).every(k=>frameKeys.has(k))&&
 typeof d.id==='string'&&(d.id==='local'||!!C.poseChoices?.[d.id]?.clip&&Object.hasOwn(C.poseChoices,d.id))&&
 (d.use===undefined||d.use==='guard'||d.use==='bow')&&
 steps.includes(d.step)&&Number.isFinite(d.at)&&d.at>=0&&d.at<=600&&Number.isFinite(d.phase)&&d.phase>=0&&d.phase<=1&&
 ['right','left'].every(k=>!Object.hasOwn(d,k)||Array.isArray(d[k])&&d[k].length===6&&d[k].every(x=>Number.isFinite(x)&&Math.abs(x)<=36000));
K.use=d=>{
 const action=d.use||C.poseChoices?.[d.id]?.use||'idle',data=M.defaults(action);
 data.frame=M.frames(action);data.side='right';return data;
};
K.applyGrip=(a,side,h)=>{
 const v=a.clipFrame[side];if(!v)return;
 // An item channel is relative to the game's palm frame, before
 // the item's own display transform. Do not rotate about the blade tip.
 const palm=[[-1,0,0],[0,0,1],[0,1,0]],pivot=[0,-10,2],wrist=[0,-8.6,.35];
 const move=map(palm,[v[3],-v[4],v[5]]),m=mul(mul(palm,basis(v)),inv(palm));
 const point=diff(plus(wrist,[h.x,h.y,h.z]),pivot);
 const [x,y,z]=diff(plus(plus(pivot,move),map(m,point)),wrist).map(n=>round(clamp(n,16)));
 const [pitch,yaw,roll]=angles(mul(m,basis([h.pitch,h.yaw,h.roll])));
 Object.assign(h,{x,y,z,pitch,yaw,roll});
};
function overlay(p,time,step,phase){
 const pose=K.sample(p.clip,time);
 if(!p.layer)return pose;
 const move=step!=='still';
 const name=move?(p.sneak?'walking_sneak':step==='run'?'running':'walking'):(p.sneak?'idle_sneak':'idle_standing');
 const clip=C.poseChoices['spa-'+name].clip;
 const seconds=time/(p.rate||1);
 const t=move?(phase+seconds/(p.sneak?cycle.sneak:cycle[step]))%1*clip.length:seconds%clip.length;
 const base=K.sample(clip,t);
 for(const [bone,part] of Object.entries(pose)){
  const v=base[bone]??=[];part.forEach((n,i)=>v[i]=n);
 }
 return base;
}
function joints(){
 const angles={},offsets={},flex={};
 return {angles,offsets,flex,add(key,rotation,offset,amount=0){
  angles[key]=rotation;
  const delta=limit(offset);
  if(delta.some(Boolean))offsets[key]=delta;
  if(amount>0)flex[key]=round(Math.min(C.flexLimit,amount));
 }};
}
function tracks(j,pose,p,slim){
 // The Java player uses parallel pivots for the neck, torso and
 // shoulders. Our head and arms are children of the pelvis.
 const em=p.clip.type==='emc',root=pose.root||[],spin=em?[-(root[0]||0),root[1]||0,-(root[2]||0)]:rot(root);
 const world=basis(spin),center=[0,-.8,0];
 const move=em?[-16*(root[3]||0),16*(root[4]||0),-16*(root[5]||0)]:[root[3]||0,root[4]||0,-(root[5]||0)];
 const put=v=>plus(plus(center,move),map(world,diff(v,center)));
 const pos=(v=[],defaultPos=zero)=>em?[v[3]??defaultPos[0],-(v[4]??-defaultPos[1]),-(v[5]??-defaultPos[2])]:
  plus(defaultPos,[v[3]||0,v[4]||0,-(v[5]||0)]);
 const part=(k)=>mul(world,basis(rot(pose[k])));
 let chest=part('body');
 // An old Emotecraft 'torso' track is the whole player. Its separate
 // waist bend affects the upper half, not the thighs.
 if(em&&root[6])chest=mul(chest,basis([root[6],0,0]));
 const undo=inv(chest);
 const neck=put(plus(back,pos(pose.body)));
 const hip=diff(neck,map(chest,back));
 j.add('body',angles(chest),hip);
 // The pack intentionally leaves some directions to the game. Aim
 // along the outstretched bow arm only when there is no authored yaw.
 if(p.headPitch!==undefined&&pose.head?.[0]==null)(pose.head??=[])[0]=p.headPitch;
 if(p.use==='bow'&&pose.head?.[1]==null)(pose.head??=[])[1]=pose.ra?.[1]||0;
 const head=part('head');
 j.add('head',angles(mul(undo,head)),diff(map(undo,diff(put(plus(back,pos(pose.head))),hip)),back));
 for(const [k,s] of [['r',-1],['l',1]]){
  const arm=k+'a',leg=k+'l',sleeve=part(arm);
  const pivot=put(plus(back,pos(pose[arm],[s*5,-2,0])));
  const origin=plus(pivot,map(sleeve,[s*(slim?.5:1),0,0]));
  const shift=diff(map(undo,diff(origin,hip)),[s*(slim?5.5:6),10,0]);
  const knee=put(plus(back,pos(pose[leg],[s*1.9,-12,0])));
  j.add(arm,angles(mul(undo,sleeve)),shift,-(pose[arm]?.[6]||0));
  j.add(leg,angles(part(leg)),diff(knee,[s*2,0,0]),pose[leg]?.[6]||0);
 }
}
function mineImator(j,pose){
 // MI is Z-up. Limbs are local to the upper body, but the legs
 // follow the model root. Fold the spine into a rigid 12px torso
 // while maintaining the authored end pivots for head and shoulders.
 const axis=([x=0,y=0,z=0]=[])=>[x,-z,-y];
 const pos=([,,,x=0,y=0,z=0]=[])=>[x,z,y];
 const root=basis(axis(pose.root)),base=plus(diff(map(root,back),back),pos(pose.root));
 const body=pose.body||[],low=mul(root,basis(axis(body)));
 const bend=basis(axis(body.slice(6))),high=mul(low,bend);
 const mid=mul(low,basis(times(axis(body.slice(6)),.5))),undo=inv(mid);
 const hip=plus(base,map(root,pos(body)));
 j.add('body',angles(mid),hip);
 for(const [k,o] of [['head',back],['ra',[-6,10,0]],['la',[6,10,0]]]){
  const v=pose[k]||[],part=basis(axis(v)),hinge=[0,6,0];
  const end=plus(map(low,hinge),map(high,diff(plus(o,pos(v)),hinge)));
  j.add(k,angles(mul(undo,mul(high,part))),diff(map(undo,end),o),v[6]);
 }
 for(const [k,s] of [['rl',-2],['ll',2]]){
  const v=pose[k]||[],o=[s,0,0];
  j.add(k,angles(mul(root,basis(axis(v)))),plus(base,diff(map(root,plus(o,pos(v))),o)),v[6]);
 }
}
K.defaults=p=>({at:p.at??0,step:p.step||'still',phase:p.phase??0});
K.duration=(p,step)=>p.clip.length||(p.layer&&step!=='still'?(p.sneak?cycle.sneak:cycle[step]):0);
K.bake=(a,p,settings=K.defaults(p))=>{
 const {step,phase,at:time}={...K.defaults(p),...settings},at=C.clamp(time,0,K.duration(p,step));
 const j=joints(),pose=overlay(p,at,step,phase);
 if(p.clip.type==='mi')mineImator(j,pose);
 else tracks(j,pose,p,!!a.slim);
 const local=p.field==='local';
 const frame={id:local?'local':p.id,at,step,phase};
 if(p.use&&local)frame.use=p.use;
 for(const key of ['right','left'])if(pose[key]){
  const channel=Array.from({length:6},(_,i)=>round(clamp(pose[key][i]||0,36000)));
  if(p.clip.type==='emc')channel[4]*=-1;
  if(channel.some(Boolean))frame[key]=channel;
 }
 delete a.motionFrame;
 const base=p.recumbent?p.recumbent[0]<0?'on-back':'prone':'calm';
 Object.assign(a,{pose:local?base:p.id,angles:j.angles,offsets:j.offsets,clipFrame:frame,dying:false});
 if(Object.keys(j.flex).length)a.flex=j.flex;else delete a.flex;
 return a;
};
})();
