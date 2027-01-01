/* Project the emitter, not a flattened image of the effect. Each sampled
   particle has an independent centre, perspective scale and depth. */
(()=>{
'use strict';
const C=window.CoverStudio,zero=[0,0,0];
const points=new Map();
const basis=(p,v)=>C.stageBasis(p,v.cam.java);
function attachment(s,v,id,name){
 const p=id&&v.stage.find(p=>p.id===id&&p.dim===v.dimension);
 if(!p)return;
 const owner=s.actors.find(a=>a.id===id)||s.labels.find(a=>a.uid===id);
 if(!owner||C.isParticle(owner))return;
 const foot=C.subjectPoint(v,id,0);
 if(!foot||name==='feet')return foot;
 const body=C.navigationSubject(owner.gazeTarget?C.lookMob(owner,v,p):owner,p);
 if(!body)return;
 if(body.mob)body.mobHandles=true;
 const key=C.pack?.key+'|'+C.rigGeneration()+'|'+C.actorKey(body,32,null);
 let hits=points.get(key);
 if(!hits){
  const {origin,anchors}=C.navigationModel(body);
  hits=Object.fromEntries(Object.entries(anchors).map(([k,pt])=>[k,pt.map((n,i)=>n-origin[i])]));
  if(points.size>=64)points.delete(points.keys().next().value);
  points.set(key,hits);
 }
 const joint=name==='center'?'body':name==='face'?'head':name.replace(/Tip$/,'')+'Arm';
 const hit=hits[name]||hits[name.replace(/Tip$/,'')]||hits[Object.keys(hits).find(k=>k.startsWith('joint:'+joint+':'))];
 if(!hit)return C.subjectPoint(v,id,name==='head'?.98:name==='face'?.86:.5);
 const axes=basis(p,v);
 return foot.map((n,i)=>n+(hit[0]*axes[0][i]+hit[1]*axes[1][i]+hit[2]*axes[2][i])*p.height/32);
}
C.stageAttachment=attachment;
// Derived placements never replace the manual stand. Detach restores it.
C.stageEmitter=(a,v,p,s)=>{
 if(a.mineHit?.prop){
  const base=v.stage.find(q=>q.id===a.mineHit.prop&&q.dim===v.dimension);
  if(base)p=C.blockDamage.follow(base,p);
 }
 const start=attachment(s,v,a.particleFrom,a.particleAnchor);
 const end=C.particleLine(a)&&attachment(s,v,a.particleTo,a.particleGoal);
 if(start)p={...p,at:start,raise:0};
 if(end){
  const delta=end.map((n,i)=>n-p.at[i]-(i===1?p.raise||0:0));
  if(Math.hypot(...delta)<256){
   p={...p,tilt:0};
   const vector=basis(p,v).map(row=>row.reduce((t,q,i)=>t+q*delta[i],0)*2/p.height);
   a={...a,particleVector:vector,modelRoll:0,angle:0,flip:false};
  }
 }
 return {a,p};
};
// Moving previews share a single depth surface for consecutive billboards.
// Keep each emitter and layer intact for picking at rest, history and PNGs.
C.batchStageParticles=cast=>{
 if(cast.length<3)return cast;
 const runs=[],queue=[];
 let count=0;
 function flush(){
  if(queue.length<3)runs.push(...queue);
  else{
   const first=queue[0];
   const moteBatch=queue.map(({motes,yaw,pitch,roll,sceneLens})=>({motes,yaw,pitch,roll,sceneLens}));
   runs.push({...first,moteBatch});
  }
  queue.length=0;count=0;
 }
 for(const actor of cast){
  const m=actor.motes;
  if(!m||m.mineHit||!actor.sceneLens||actor.stageAlpha!==100||m.angle||m.mask?.points?.length||
     m.depthBlur||m.relight?.length||actor.lane){
   flush();runs.push(actor);continue;
  }
  // Bound the size of a single worker job on dense scenes.
  if(count+m.particleCount>768||queue.length&&actor.rotation!==queue[0].rotation)flush();
  count+=m.particleCount;queue.push(actor);
 }
 flush();return runs;
};
// Work in the first emitter's view space. Depth, pixel rotation and size
// remain specific to each point, even when an emitter is behind an actor.
function appendBurst(a,rotate,root,faces){
 const d=a.motes,yaw=rotate(0,a.yaw),view=rotate(a.pitch,0,a.roll),sign=d.flip?-1:1,q=a.sceneLens;
 const dx=root?(q.horizontal-root.horizontal)/root.unit:0,dy=root?(q.vertical-root.vertical)/root.unit:0;
 const dz=root?(root.forward-q.forward)/root.unit:0,k=root?q.unit/root.unit:1;
 const walls=new Set();
 for(const {x,y,z,w,h,tile,turn,wall,front} of C.moteLayout(d)){
  if(wall){
   if(walls.has(wall))continue;
   walls.add(wall);
   const [p,p1,p2,p3]=wall.corners.map(([x,y,z])=>{
    const v=view(yaw([sign*x*16,y*16,z*16]));
    return [v[0]*k+dx,v[1]*k+dy,v[2]*k+dz];
   });
   const src=wall.tile;
   faces.push({p,p1,p2,p3,n:[0,0,1],mote:p,bb:true,luminous:true,
    src,atlas:src.width,uv:[0,0,src.width,src.height]});
   continue;
  }
  const m=view(yaw([sign*x*16,y*16,z*16])),c=Math.cos(turn),s=Math.sin(turn);
  if(root){m[0]=m[0]*k+dx;m[1]=m[1]*k+dy;m[2]=m[2]*k+dz}
  if(front)m[2]+=front*16*k;
  const corner=(u,v)=>[m[0]+(u*w*c-v*h*s)*8*k,m[1]+(v*h*c+u*w*s)*8*k,m[2]];
  faces.push({p:corner(-1,1),p1:corner(1,1),p2:corner(-1,-1),p3:corner(1,-1),
   n:[0,0,1],mote:m,src:tile,atlas:tile.width,uv:[0,0,tile.width,tile.height]});
 }
 return view;
}
C.particleMesh=(a,rotate)=>{
 const faces=[],all=[];
 let view=v=>v;
 if(a.moteBatch){
  for(const emitter of a.moteBatch)appendBurst(emitter,rotate,a.sceneLens,faces);
 }else view=appendBurst(a,rotate,null,faces);
 faces.sort((a,b)=>a.p[2]-b.p[2]);
 for(const face of faces)all.push(face.p,face.p1,face.p2,face.p3);
 if(!all.length)all.push(zero);
 const mesh={view,unview:v=>v,faces,all,low:0,soles:[[zero]],contacts:[{bottom:0}],axes:{},anchors:{center:zero}};
 return a.motes.mineHit?C.blockDamage.addFaces(mesh,a,rotate):mesh;
};
})();
