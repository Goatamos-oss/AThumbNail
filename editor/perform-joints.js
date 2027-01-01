// Freeze edits are ordinary joint values on the same model. They never
// patch a shared pose, wear a different skin, or bake a 2D sprite.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform;
const t=(z,e)=>C.i18n?.english?e:z;
const delta=(a,b)=>a.map((n,i)=>n-b[i]),dot=(a,b)=>a.reduce((v,n,i)=>v+n*b[i],0);
const copy=structuredClone,round=v=>Math.round(v*100)/100;
P.sculptLayer=(a,mods)=>{
 if(!mods||!Object.keys(mods).length)return a;
 const out=a.uid?{...a,mobBones:{...a.mobBones}}:{...a,angles:{...a.angles},offsets:{...a.offsets}};
 for(const [k,v] of Object.entries(mods)){
  if(a.uid){
   if(v.rot)C.editMobBone(out,k,v.rot);
   if(v.offset)C.editMobBone(out,k,v.offset,true);
  }else{
   if(v.rot)out.angles[k]=v.rot.slice();
   if(v.offset)C.setJointOffset(out,k,v.offset);
   if(v.flex!=null)C.setFlex(out,k,v.flex);
   if(v.scale!==undefined&&(k==='ra'||k==='la'))out[k+'Scale']=v.scale;
   if(v.wrist&&(k==='ra'||k==='la')){
    const side=k==='ra'?'right':'left';
    out.hands={...out.hands,[side]:{...out.hands[side],...v.wrist}};
   }
   if(v.grip&&(k==='ra'||k==='la')){
    const side=k==='ra'?'right':'left',h=out.hands[side];
    if(out[side]===v.grip.item){
     const [pitch,yaw,roll]=C.wristRotation({...out,yaw:0,pitch:0,roll:0,mirror:false},side,v.grip.display);
     out.hands={...out.hands,[side]:{...h,auto:false,pitch,yaw,roll,scale:135}};
    }
   }
  }
 }
 return out;
};
const read=(a,k,offset=false)=>a.mob?C.mobBoneValues(a,k,offset):
 offset?C.jointOffset(a,k).slice():C.actorAngles(a)[k].slice();
P.makeJoints=({d,draft,current,available,output,blocking,stamp,draw})=>{
 let memo;
 const camera=()=>({...C.orbitCamera(output.opt),java:!!d.data.place});
 function frame(r=current()){
  const a=draft[r.bucket][r.slot],p=draft.stands[r.index];
  if(memo?.a===a&&memo.p===p&&memo.opt===output.opt)return memo;
  const base=C.navigationSubject(a,p);
  const rig={...base,yaw:0,pitch:0,roll:0};
  const {origin,anchors}=C.navigationModel(rig),cam=camera();
  const axes=C.stageBasis(p,cam.java),scale=p.height/32,at=delta(p.at,d.data.origin);
  at[1]+=p.raise||0;
  const project=xyz=>{
   const [x,y,z]=delta(xyz,origin);
   const point=at.map((n,i)=>n+scale*(x*axes[0][i]+y*axes[1][i]+z*axes[2][i]));
   const q=C.projectPoint(cam,point);
   return [q.x,q.y,q.forward];
  };
  const distance=C.projectPoint(cam,at).forward;
  const view={project,unit:cam.f*scale/Math.max(.1,distance)};
  const joints=C.poseRig(rig).joints;
  const parts=Object.entries(joints).filter(([k,b])=>b?.tip&&b.center&&(!rig.mob||C.validMobBones({[k]:[0,0,0]})))
   .map(([k,b])=>({k,b,center:project(b.center),tip:project(b.tip),elbow:b.hinge?project(b.hinge):null}));
  return memo={a,p,rig,parts,joints,cam,opt:output.opt,view,axes,scale,anchors};
 }
 function update(key,changes,kind){
  const r=current();
  if(!frame().parts.some(p=>p.k===key))return false;
  return blocking.edit(kind?'joint:'+r.p.id+':'+key+':'+kind:'',()=>{
   r.sculpt={...r.sculpt};
   if(changes===null)delete r.sculpt[key];
   else r.sculpt[key]={...r.sculpt[key],...changes};
   stamp(false,r);draw();
  });
 }
 function reset(key){
  const r=current();
  if(!r.sculpt)return;
  if(key)return update(key,null);
  return blocking.edit('',()=>{delete r.sculpt;stamp(false,r);draw()});
 }
 function values(key,shift=false){
  const {rig}=frame();
  return {triplet:read(rig,key,shift),bend:!rig.mob&&Object.hasOwn(C.flexJoints,key)?C.flexOf(rig)[key]||0:null};
 }
 function dial(key,channel,n,shift=false){
  const {rig}=frame();
  if(!Number.isFinite(n))return;
  if(channel==='bend'&&!rig.mob&&Object.hasOwn(C.flexJoints,key))return update(key,{flex:C.clamp(n,0,C.flexLimit)},channel);
  const i='xyz'.indexOf(channel);if(i<0)return;
  const v=read(rig,key,shift),limit=shift?(rig.mob?16:C.moveLimit):180;
  v[i]=round(C.clamp(n,-limit,limit));
  return update(key,shift?{offset:v}:{rot:v},(shift?'move:':'turn:')+channel);
 }
 function drag(key,shift=false){
  const f=frame(),b=f.joints[key],a=f.rig;
  if(!b)throw Error(t('请选择关节。','Select a joint first.'));
  const tip=f.view.project(b.tip);
  if(tip[2]<.04)throw Error(t('关节在镜头后方。','Joint is behind the lens.'));
  const local={...a,angles:copy(a.angles||{}),mobBones:copy(a.mobBones||{})};
  const start=read(local,key,true);
  return (dx,dy,snap=false)=>{
   if(!Number.isFinite(dx+dy)||current().p.id!==f.p.id)return;
   const x=tip[0]+dx,y=tip[1]+dy;
   if(shift){
    const from=C.unprojectPoint(f.cam,tip[0],tip[1],tip[2]);
    const to=C.unprojectPoint(f.cam,x,y,tip[2]);
    const world=delta(to,from);
    const model=f.axes.map(axis=>dot(axis,world)/f.scale);
    const limit=a.mob?16:C.moveLimit;
    const offset=b.basis.map((axis,i)=>{
     const v=start[i]+dot(axis,model);
     return C.clamp(snap?Math.round(v):round(v),-limit,limit);
    });
    return update(key,{offset},'offset');
   }
   const rot=C.poseViewport.reach(local,key,f.view,[x,y]);
   if(!rot.every(Number.isFinite))return;
   return update(key,{rot:rot.map(v=>snap?Math.round(v/15)*15:v)},'reach');
  };
 }
 // The end of a limb and another actor may be metres apart in depth.
 // Solve in the final camera plane, without moving the partner or the lens.
 function match(key,target,anchor,shift=false){
  const other=available.get(target);
  if(!other||other===current())throw Error(t('请先选择另一位角色。','Select another character.'));
  const f=frame(),part=f.parts.find(p=>p.k===key);
  if(!part)return;
  const view={stage:draft.stands,cam:f.cam,dimension:f.p.dim,origin:d.data.origin};
  const where=other.source.uid&&anchor==='center'?P.posedVolume(draft,other,f.cam.java).center:
   C.stageAttachment(draft,view,other.p.id,anchor);
  if(!where)throw Error(t('无法找到这个部位。','Anchor unavailable.'));
  const p=C.projectPoint(f.cam,delta(where,d.data.origin));
  if(p.forward<.08)throw Error(t('对方在镜头后方。','The partner is behind the camera.'));
  drag(key,shift)(p.x-part.tip[0],p.y-part.tip[1]);
  const end=frame().parts.find(v=>v.k===key).tip;
  return Math.hypot(p.x-end[0],p.y-end[1]);
 }
 // Solve all independent targets against the same frozen frame before
 // stamping once. Fixed bone lengths, wrist tweaks and bend survive.
 function reachTargets(pairs){
  if(!pairs.length)return false;
  const f=frame(),a=f.rig,r=current(),sculpt={...r.sculpt};
  let used=0;
  const local={...a,angles:copy(a.angles||{}),mobBones:copy(a.mobBones||{})};
  for(const {x,y,key} of pairs){
   if(!Number.isFinite(x+y)||!Object.hasOwn(f.joints,key)||!f.joints[key]?.tip)continue;
   if(!a.mob&&!['ra','la','rl','ll'].includes(key))continue;
   const tip=f.view.project(f.joints[key].tip);
   const rot=C.poseViewport.reach(local,key,f.view,[x,y]);
   if(!rot?.every(Number.isFinite))continue;
   const end=f.view.project(C.poseRig(local).joints[key].tip);
   if(end[2]<.06||Math.hypot(x-end[0],y-end[1])>=Math.hypot(x-tip[0],y-tip[1])-.01)continue;
   sculpt[key]={...sculpt[key],rot:rot.slice()};used++;
  }
  if(!used)return false;
  return blocking.edit('',()=>{r.sculpt=sculpt;stamp(false,r);draw()});
 }
 return {frame,reset,values,dial,drag,match,reachTargets};
};
})();
