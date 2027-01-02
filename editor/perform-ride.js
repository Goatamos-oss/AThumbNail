// Seat constraints last only within Direct. Apply bakes ordinary stands and
// posed limbs so a project can travel back to any compatible offline editor.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform,E=C.performEngine;
const t=(z,e)=>C.i18n?.english?e:z,rad=Math.PI/180;
const family=r=>r?.source.uid&&(r.source.id==='mob-pig'?'pig':C.mobFamily[r.source.id]);
const fits=r=>['horse','llama','camel','pig','strider'].includes(family(r));
const styleKeys=['saddle','charge','archer','backshot'];
const plus=(a,b)=>a.map((v,i)=>v+b[i]);
const shift=(base,axis,k)=>base.map((v,i)=>v+k*axis[i]);
const origin=(p)=>plus(p.at,[0,p.raise||0,0]);
// Use the same parent basis and order as the mesh, including authored body
// rotations. Local offsets are model pixels, seat trims are world sixteenths.
function vector(j,[x,y,z]){
 const [ax,ay,az]=j.rotation.map(n=>n*rad);
 const v=y*Math.cos(ax)-z*Math.sin(ax),w=y*Math.sin(ax)+z*Math.cos(ax);
 const u=x*Math.cos(ay)+w*Math.sin(ay);
 const q=[u*Math.cos(az)-v*Math.sin(az),u*Math.sin(az)+v*Math.cos(az),w*Math.cos(ay)-x*Math.sin(ay)];
 return j.basis[0].map((_,i)=>q.reduce((v,n,k)=>v+n*j.basis[k][i],0));
}
function saddle(actor,p,type){
 const a={...C.navigationSubject(actor,p),yaw:0,pitch:0,roll:0};
 const rig=C.poseRig(a),bone=type==='strider'?'head':'torso',j=rig.joints[bone];
 if(!j)throw Error(t('这个模型没有可用的骑乘骨骼。','No saddle bone on this rig.'));
 const {origin:base}=C.navigationModel(a);
 const [o,v,width]=({
  horse:[[0,5,8],[0,0,1],5],pig:[[0,0,-4],[0,1,0],5],llama:[[0,0,-5],[0,1,0],6],
  camel:[[0,17,.5],[0,0,1],5.5],strider:[[0,6,0],[0,0,1],8]
 })[type];
 const scale=a.mobShape?.[bone]||[100,100,100];
 return {center:plus(j.center,vector(j,o.map((n,i)=>n*scale[i]/100))).map((v,i)=>(v-base[i])*p.height/32),
  forward:vector(j,v),width:width*p.height/32*scale[0]/100};
}
function gear(r,key){
 const a=r.equipped||r.source;
 if(!key||a[P.mainHand]===key)return;
 const next={...a,hands:structuredClone(a.hands)};
 C.equipHand(next,P.mainHand,key);r.equipped=next;
 if(r.belt){
  const b=r.belt;b.items[b.index]=key;b.grips[b.index]={...next.hands[P.mainHand]};
 }
}
P.makeRide=({d,draft,current,available,terrain,blocking,stamp,draw,markChanged,canEdit})=>{
 let link=null;
 const cache=new Map(),roots=new WeakMap();
 const subject=r=>draft[r.bucket][r.slot];
 const options=id=>{
  const a=current(),b=available.get(id);
  const pair=fits(a)&&b&&!b.source.uid?[a,b]:!a.source.uid&&fits(b)?[b,a]:null;
  if(!pair)return null;
  const [mount,rider]=pair;
  return {mount,rider,active:mount===link?.mount&&rider===link?.rider};
 };
 function sample(mount){
  const a=subject(mount),p=draft.stands[mount.index];
  const key=JSON.stringify([a.id,p.height,p.tilt,p.poseAxes,a.mobPose,a.phase,a.bodyPitch,a.mobRoll,a.mobBones,a.mobShape,
   a.headNod,a.headTurn,a.mobState,a.mobLook,a.mirror]);
  if(!cache.has(key)){
   if(cache.size>=160)cache.delete(cache.keys().next().value);
   cache.set(key,saddle(a,p,family(mount)));
  }
  return cache.get(key);
 }
 function root(r){
  const actor=subject(r);
  if(!roots.has(actor)){
   const rig=C.navigationSubject(actor,draft.stands[r.index]);
   roots.set(actor,C.navigationModel(rig).origin.map(v=>v*r.state.height/32));
  }
  return roots.get(actor);
 }
 function contact(mount,seat){
  const point=sample(mount),p=draft.stands[mount.index],axes=C.stageBasis(p,!!d.data.place);
  const local=shift(point.center,point.forward,seat.forward/16);
  return local.reduce((a,v,i)=>shift(a,axes[i],v),plus(origin(p),[0,seat.lift/16,0]));
 }
 function align(){
  if(!link)return;
  const {mount,rider,seat}=link,ms=mount.state,s=rider.state;
  const p=draft.stands[rider.index],heading=ms.heading;
  const at=contact(mount,seat);
  const axes=C.stageBasis({heading},!!d.data.place);
  s.pos=root(rider).reduce((a,v,i)=>shift(a,axes[i],v),at);
  s.moved=true;s.heading=heading;s.momentum=s.driving=s.grounded=false;
  const stand={...p};
  P.standAnchor(stand,terrain(),s);
  draft.stands[rider.index]=stand;rider.edited=true;
 }
 function after(r){
  if(!link)return;
  if(r===link.mount)align();
  else if(r===link.rider){
   const p=r.state,expected=origin(link.stand);
   if(expected.some((v,i)=>Math.abs(v-p.pos[i])>1e-5))link=null;
   else if(Math.abs(E.delta(link.mount.state.heading,p.heading))>.05||!r.sculpt?.rl||!r.sculpt?.ll)link=null;
   else align();
  }
  if(link)link={...link,stand:draft.stands[link.rider.index]};
 }
 function perform(style,id,replace=true){
  if(!canEdit()||!styleKeys.includes(style))return false;
  const match=options(id);if(!match)return false;
  const {mount,rider:r,active}=match,back=style==='backshot',bow=back||style==='archer',sword=style==='charge';
  const seat=active?{...link.seat}:{lift:0,forward:0,turn:0};
  const width=sample(mount).width*32/r.state.height;
  const spread=E.clamp(1.1+(width-5)*.65,.6,4.3);
  const legs=sign=>({rot:[-52,sign*30,sign*34],offset:[sign*spread,.28,0],flex:57});
  const base={rl:legs(-1),ll:legs(1)};
  seat.turn=back?-70:bow?24:sword?8:0;
  const arms=bow?{body:{rot:[-4,seat.turn,0]}}:sword?{body:{rot:[15,8,1]},head:{rot:[-18,-10,-3]},ra:{rot:[-91,17,-7],flex:6},la:{rot:[-24,-9,9],flex:28}}:
   {body:{rot:[11,0,0]},head:{rot:[-11,0,0]},ra:{rot:[-23,9,-3],flex:29},la:{rot:[-23,-9,3],flex:29}};
  return blocking.edit('',()=>{
   link=null;
   const swordKey=/_sword$/.test((r.equipped||r.source)[P.mainHand])?null:'item/diamond_sword';
   if(replace)gear(r,bow?'item/bow':sword?swordKey:null);
   r.sculpt={...base,...arms};
   const s=r.state;
   Object.assign(s,{phase:0,gaze:back?66:bow?-16:0,pitch:bow?-5:0,override:bow?'bow':'',strength:100,attack:-1,
    stroke:'',action:0,swingSide:P.mainHand,useTicks:0,part:undefined,crouch:false,reach:0,inward:0,jump:false,flying:false,
    run:false,autoEquip:false,stride:0,vx:0,vy:0,vz:0,momentum:false,driving:false,moved:true,heading:mount.state.heading});
   stamp(true,r);
   link={mount,rider:r,seat,style};
   after(mount);markChanged();draw();
  },[mount,r]);
 }
 function adjust(key,value){
  if(!canEdit()||!link||!Number.isFinite(value)||!['turn','lift','forward'].includes(key))return false;
  const {mount,rider}=link,range=key==='turn'?180:8;
  return blocking.edit('seat-'+key,()=>{
   link={...link,seat:{...link.seat,[key]:E.clamp(value,-range,range)}};
   if(key==='turn'){
    const body=rider.sculpt?.body||{};
    const rot=C.actorAngles(subject(rider)).body.slice();rot[1]=link.seat.turn;
    rider.sculpt={...rider.sculpt,body:{...body,rot}};stamp(false,rider);
   }else after(mount);
   markChanged();draw();
  },[mount,rider]);
 }
 function split(){
  if(!canEdit()||!link)return false;
  return blocking.edit('',()=>{link=null;markChanged();draw()},[link.mount,link.rider]);
 }
 function frame(){
  if(!canEdit()||!link)return false;
  const {mount,rider,style}=link;
  const target=current()===rider?mount.p.id:rider.p.id;
  const [yaw,bank,pitch]=({charge:[231,9,2],archer:[127,5,3],backshot:[243,9,2],saddle:[236,0,6]})[style];
  return blocking.choose(blocking.propose('pair',target,0,{absolute:true,balance:true,
   yaw:E.turn(mount.state.heading+yaw),pitch,bank,fov:38}));
 }
 return {options,perform,after,adjust,frame,split,contact,sample,root,
  get active(){return link},get passenger(){return link?.mount===current()?link.rider.p.id:null},
  clear(r){if(link&&(r===link.mount||r===link.rider))link=null},
  restore(value){link=value},
  expand(roles){return link&&roles.includes(link.mount)&&!roles.includes(link.rider)?[...roles,link.rider]:roles}
 };
};
})();
