// Immutable hit snapshots. A shot stores ordinary editable layers, never a
// running simulation. Colour is a property of the existing subject.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform,E=C.performEngine;
const t=(cn,en)=>C.i18n?.english?en:cn;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// Intersect the actual posed geometry. Testing the full stand-sized box
// would steal clicks above a pig, and would miss a dragon's wings.
function triangle(o,r,a,b,c){
 const e=sub(b,a),f=sub(c,a),n=cross(r,f),den=dot(e,n);
 if(Math.abs(den)<1e-8)return Infinity;
 const v=sub(o,a),u=dot(v,n)/den;if(u<-.00001||u>1.00001)return Infinity;
 const q=cross(v,e),w=dot(r,q)/den;if(w<-.00001||u+w>1.00001)return Infinity;
 const k=dot(f,q)/den;return k>.025?k:Infinity;
}
function meshFor(m,p){
 const a=C.navigationSubject(m,p);
 if(!a)return;
 const shape=C.navigationModel(a),lo=[Infinity,Infinity,Infinity],hi=lo.map(()=>-Infinity);
 for(const f of shape.faces)for(const point of [f.p,f.p1,f.p2,f.p3]){
  for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],point[i]);hi[i]=Math.max(hi[i],point[i])}
 }
 return {shape,lo,hi};
}
function intersect({shape,lo,hi},p,eye,ray,limit,java){
 const axes=C.stageBasis(p,java),scale=32/p.height,offset=sub(eye,p.at);offset[1]-=p.raise||0;
 const o=axes.map((axis,i)=>dot(axis,offset)*scale+shape.origin[i]),r=axes.map(axis=>dot(axis,ray)*scale);
 let min=.025,max=limit;
 for(let k=0;k<3;k++){
  if(Math.abs(r[k])<1e-8){if(o[k]<lo[k]||o[k]>hi[k])return;continue}
  const a=(lo[k]-o[k])/r[k],b=(hi[k]-o[k])/r[k];
  min=Math.max(min,Math.min(a,b));max=Math.min(max,Math.max(a,b));
  if(max<min)return;
 }
 let hit=Infinity;
 for(const f of shape.faces)hit=Math.min(hit,triangle(o,r,f.p,f.p1,f.p2),triangle(o,r,f.p1,f.p2,f.p3));
 if(hit<limit-1e-5)return hit;
}
// Prepare only nearby actors once per trajectory. Use the exact mesh, so
// an arrow can slip through a stride or hit the tip of a raised shield.
P.shotCast=({d,draft,current,output},pos,span)=>{
 const subjects=new Map(C.stageSubjects(draft).map(a=>[C.subjectId(a),a]));
 const visibility=output?{objects:d.objects,outputID:output.outputID}:{objects:d.objects,working:true,solo:d.solo?.size?[...d.solo]:undefined};
 const bodies=[];
 for(const p of draft.stands){
  if(p.id===current().p.id||p.dim!==d.blocks.field.dim||Math.hypot(...sub(p.at,pos))>span+p.height*5+Math.abs(p.raise||0))continue;
  const a=subjects.get(p.id);
  if(!a?.visible||(!a.uid&&a.attackable===false)||a.uid&&!Object.hasOwn(C.mobs,a.id)||!C.sceneVisible(visibility,p.id))continue;
  const mesh=meshFor(a,p);
  if(mesh)bodies.push({mesh,p,name:C.sceneTitle(d,a)});
 }
 return (eye,ray,limit)=>{
  let found;
  for(const {mesh,p,name} of bodies){
   const t=intersect(mesh,p,eye,ray,limit,!!d.data.place);
   if(t!=null){limit=t;found={t,id:p.id,name}}
  }
  return found;
 };
};
P.makeHits=({d,draft,current,unlink,reindex,changed,alert})=>{
 const rows=[],targets=new Map(),cache=new WeakMap();
 const dim=d.blocks.field.dim;
 let force=false,serial=0;
 const fits=()=>draft.labels.length<120&&draft.stands.length<C.stageCapacity;
 function target(vector,limit,players=true){
  let hit;
  if(!players&&!draft.labels.length)return;
  const cast=new Map(draft.labels.filter(l=>l.visible&&Object.hasOwn(C.mobs,l.id)).map(l=>[l.uid,l]));
  if(players)for(const a of draft.actors)if(a.visible&&a.attackable!==false)cast.set(C.subjectId(a),a);
  if(!cast.size)return;
  const hidden={objects:d.objects,working:true,solo:d.solo?.size?[...d.solo]:undefined};
  for(const p of draft.stands){
   const mob=cast.get(p.id);
   if(!mob||p.dim!==dim||current().p.id===p.id||!C.sceneVisible(hidden,p.id))continue;
   if(players&&Math.hypot(...sub(p.at,vector.pos))>limit+5*p.height+Math.abs(p.raise||0))continue;
   let entry=cache.get(mob);
   if(!entry||entry.p!==p){
    const mesh=meshFor(mob,p);if(!mesh)continue;
    entry={mesh,p};cache.set(mob,entry);
   }
   const k=intersect(entry.mesh,p,vector.pos,vector.ray,limit,!!d.data.place);
   if(k==null)continue;
   limit=k;
   hit={mob,stand:p,key:'mob:'+p.id,t:k,vector,contact:vector.pos.map((v,i)=>v+vector.ray[i]*k),
    name:C.sceneTitle(d,mob),locked:C.sceneLocked(d,p.id)};
  }
  return hit;
 }
 function particle(h,critical,n){
  const p=h.stand,pos=h.contact.slice(),dir=h.vector.ray;
  const label=C.labelLayer(critical?'particle-crit':'particle-damage_indicator');
  const seed=(4721+Math.floor(pos[0]*571+pos[1]*331+pos[2]*283)+n*911)%10000;
  const size=E.clamp(p.height,.72,2.4);
  if(critical){
   Object.assign(label,{particleShape:'burst',particleCount:17,particleSize:.17,particleSpread:.92,
    particleDuration:7,particleFrame:4,particleStagger:33,particleLift:.22,particleGravity:.26});
  }else{
   Object.assign(label,{particleShape:'burst',particleCount:4,particleSize:.22,particleSpread:.58,
    particleDuration:14,particleFrame:6,particleStagger:38,particleLift:.58,particleGravity:.12});
  }
  label.particleSeed=Math.abs(seed);
  if(!C.particleValid(label))throw Error('Invalid hit layer');
  // Centre the marks just outside the actual surface. They stay in world
  // coordinates even if the subject or the output camera is moved later.
  const at=pos.map((v,i)=>v-dir[i]*.115);
  if(!critical)at[1]+=.175;
  const stand={id:label.uid,at,dim,heading:180,height:E.clamp(1.34+size*.45,1.6,2.4)};
  return {stand,label,on:false};
 }
 function layer(row,key,on){
  const pair=row[key];if(!pair||on===pair.on)return;
  if(on){
   if(!fits()){alert(t('图层已满，取消勾选一项特效后再试。','Free an effect layer first.'));return}
   draft.labels.push(pair.label);draft.stands.push(pair.stand);draft.newIDs.push(pair.label.uid);
   changed();
  }else unlink(pair.label.uid);
  pair.on=on;
 }
 function tint(id,value){
  const src=targets.get(id);
  if(!src||src.red===value)return;
  src.red=value;
  const list=src.player?draft.actors:draft.labels;
  const i=list.findIndex(a=>C.subjectId(a)===id);
  if(i<0)return;
  list[i]=decorate(list[i]);
  changed();
 }
 function decorate(a){
  const src=targets.get(C.subjectId(a));
  if(!src)return a;
  // Player tint is part of the actor, not a mob label. Unchecking a hit
  // restores the author's exact original frame without changing their pose.
  if(!src.red)return {...a,...src.before};
  return src.player?{...a,hurt:true,hurtFrame:0,hurtStrength:Math.max(58,src.before.hurtStrength||0)}:
   {...a,mobState:'hurt',mobTint:Math.max(58,src.before.mobTint||0)};
 }
 function strike(h,input){
  if(h.locked){alert(t('目标已锁定。','Subject is locked.'));return}
  const s=current().state,id=C.subjectId(h.mob),player=!h.mob.uid;
  if(id===current().p.id||player&&h.mob.attackable===false)return;
  const crit=force||(!s.grounded&&!s.flying&&s.vy<0&&!s.run);
  if(!targets.has(id)){
   const {hurt,hurtFrame,hurtStrength,mobState,mobTint}=h.mob;
   targets.set(id,{player,before:player?{hurt,hurtFrame,hurtStrength}:{mobState,mobTint},red:false});
  }
  saved=null;
  const no=++serial;
  const row={id,name:h.name,no,critical:crit,crit:particle(h,true,no),damage:particle(h,false,no)};
  tint(id,true);input.attack=true;
  if(crit)layer(row,'crit',true);
  layer(row,'damage',true);
  // With no spare capacity, the red pose is still usable. Do not grow
  // a queue of invisible attacks from a held mouse button.
  if(row.crit.on||row.damage.on||!rows.some(e=>e.id===id))rows.push(row);
 }
 function toggle(index,part,on){
  const row=rows[index];if(!row)return;
  if(part==='red')tint(row.id,!!on);
  else if(part==='crit'||part==='damage')layer(row,part,!!on);
 }
 // Let the author thin overlapping bursts without losing any of the
 // sampled hits. A second press restores the exact prior selection.
 let saved;
 function thin(){
  // Apply a whole filter as one mutation. Removing individual entries and
  // re-indexing after every unchecked box stalls on large casts. Appending
  // the old entries on restore would also reverse coincident billboards.
  const rank=ids=>new Map(ids.map((id,i)=>[id,i]));
  const last=new Set(),changes=[],removed=new Set();
  let delta=0;
  for(let i=rows.length-1;i>=0;i--){
   const r=rows[i];
   for(const k of ['crit','damage']){
    const pair=r[k],on=saved?saved.flags[i][k]:pair.on&&!last.has(r.id);
    if(on===pair.on)continue;
    changes.push({pair,on});
    if(on)delta++;else{removed.add(pair.label.uid);delta--}
   }
   if(r.crit.on||r.damage.on)last.add(r.id);
  }
  if(draft.labels.length+delta>120||draft.stands.length+delta>C.stageCapacity){
   alert(t('图层已满，先腾出空间再恢复。','Free some layers before restoring.'));return;
  }
  const original=saved;
  if(!original)saved={flags:rows.map(r=>({crit:r.crit.on,damage:r.damage.on})),
   labels:rank(draft.labels.map(r=>r.uid)),stands:rank(draft.stands.map(p=>p.id)),newIDs:rank(draft.newIDs)};
  function update(list,key,field,create){
   const next=list.filter(v=>!removed.has(key(v)));
   for(const {pair,on} of changes)if(on)next.push(create(pair));
   if(original){
    const order=original[field],index=v=>order.get(key(v))??Infinity;
    next.sort((a,b)=>index(a)-index(b));
   }
   list.splice(0,list.length,...next);
  }
  for(const {pair,on} of changes)pair.on=on;
  update(draft.labels,r=>r.uid,'labels',p=>p.label);
  update(draft.stands,p=>p.id,'stands',p=>p.stand);
  update(draft.newIDs,id=>id,'newIDs',p=>p.label.uid);
  for(const id of removed)delete d.objects[id];
  if(original)saved=null;
  reindex();changed();
 }
 return {rows,targets,strike,target,toggle,decorate,thin,get thinned(){return !!saved},
  get force(){return force},set force(value){force=!!value}};
};
})();
