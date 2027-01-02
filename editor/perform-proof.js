// Compose directly over a temporary ray-traced plate. No registered PNG,
// file handle, camera rewrite or editor snapshot is created for a proof.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform;
const t=(z,e)=>C.i18n?.english?e:z;
const key=a=>a.uid||a.id;
const layers=s=>[...s.actors,...s.labels];
const readable=a=>a.layerName||a.name||a.text||C.byLabel[a.id]?.name||a.id;
function moveGroups(s,stands){
 const index=C.layers.index(s),placed=new Set(stands.map(p=>p.id));
 const candidates=new Map(),unbound=new Map();
 for(const a of layers(s)){
  const id=key(a);
  if(placed.has(id)||a.bind||!a.visible||a.canvasLocked||index.hidden.has(id)||index.locked.has(id)||
    !Number.isFinite(a.x)||!Number.isFinite(a.y)||a.jointParts||a.mobRider)continue;
  unbound.set(id,a);
 }
 for(const [id,a] of unbound){
  // Only translate complete unlocked groups. A group containing an FX,
  // rider, world subject or attachment is edited on the main canvas.
  const group=index.parents(id).at(-1),name=group?index.groups.get(group).name:readable(a);
  const ids=group?index.leaves(group):[id];
  if(ids.some(k=>!unbound.has(k)))continue;
  const owner=group||id;
  if(!candidates.has(owner))candidates.set(owner,{id:owner,name,items:ids.map(k=>unbound.get(k))});
 }
 return [...candidates.values()];
}
const coords=items=>items.flatMap(g=>g.items.map(a=>({id:key(a),x:a.x,y:a.y})));
function changed(list,base){
 return list.filter((v,i)=>base[i]?.id!==v.id||base[i].x!==v.x||base[i].y!==v.y);
}
// The monitor and the full proof share the same layer list, placement,
 // visibility, tone and crop. Never change the editor's actual layers.
P.proofState=(viewport,scene,pic,cam,light,matched,fx,live=false)=>{
 const src=viewport.draft;
 const s=structuredClone({...src,background:undefined});
 const keep=a=>!viewport.newIDs?.includes(key(a))||viewport.stands.some(p=>p.id===key(a));
 s.actors=s.actors.filter(keep);s.labels=s.labels.filter(keep);
 C.layers.prune(s);
 const view=C.sceneDraft({...scene,draft:src,stands:viewport.stands,delivery:true},cam,light,!live);
 view.outputID=scene.outputID||'';
 s.background={...C.backdropDefaults(),...C.backdropTone(src.background),...viewport.reframe,kind:'scene',
  view,liveDepth:pic,inMotion:live,keptFeet:C.keepFeet(src,C.app.frame)};
 if(fx)s.lensFX=structuredClone(fx);else delete s.lensFX;
 Object.assign(s.light,C.finishGrade(scene),matched);
 C.applyStands(s);
 return s;
};
P.proofFrame=async(viewport,scene,pic,cam,light,matched,fx)=>{
 const s=P.proofState(viewport,scene,pic,cam,light,matched,fx),view=s.background.view;
 await C.prepareActors(s);
 let frame;
 const groups=moveGroups(s,view.stage),initial=coords(groups);
 const area=C.platformBounds(s),centers=new Map();
 function paint(fast=false){
  const width=fast?Math.min(608,pic.width):pic.width;
  const c=C.canvas(width,Math.round(width*9/16));
  frame=C.drawCover(c,s,pic,width,'',fast);
  centers.clear();
  for(const g of groups){
   const boxes=frame.boxes.filter(x=>g.items.some(i=>key(i)===x.uid));
   if(!boxes.length)continue;
   let l=Infinity,r=-Infinity,top=Infinity,b=-Infinity;
   for(const q of boxes){
    const a=(q.angle||0)*Math.PI/180,u=Math.abs(Math.cos(a)),v=Math.abs(Math.sin(a));
    const w=(q.w*u+q.h*v)*.5,h=(q.h*u+q.w*v)*.5;
    if(!Number.isFinite(q.x+q.y+w+h))continue;
    l=Math.min(l,q.x-w);r=Math.max(r,q.x+w);top=Math.min(top,q.y-h);b=Math.max(b,q.y+h);
   }
   if(l!==Infinity)centers.set(g.id,{x:l,y:top,w:r-l,h:b-top});
  }
  return C.platformCrop(c,s);
 }
 function pick(x,y){
  for(let i=frame.boxes.length-1;i>=0;i--){
   const q=frame.boxes[i],a=(q.angle||0)*Math.PI/180,u=Math.cos(a),v=Math.sin(a);
   const dx=x-q.x,dy=y-q.y;
   if(Math.abs(dx*u+dy*v)>q.w/2||Math.abs(dy*u-dx*v)>q.h/2)continue;
   const group=groups.find(g=>g.items.some(a=>key(a)===q.uid));
   if(group)return group.id;
  }
  return '';
 }
 function start(id){
  const group=groups.find(g=>g.id===id);if(!group)return null;
  const positions=coords([group]);
  return (x,y)=>{
   const limit=(id,v)=>C.clamp(v,Math.max(...positions.map(a=>-4096-a[id])),Math.min(...positions.map(a=>4096-a[id])));
   const dx=limit('x',Math.round(x)),dy=limit('y',Math.round(y));
   group.items.forEach((a,i)=>{a.x=positions[i].x+dx;a.y=positions[i].y+dy});
  };
 }
 const items=groups.flatMap(g=>g.items);
 const front=P.foregroundDraft(s,area,groups,()=>frame);
 const restore=pos=>{
  items.forEach((a,i)=>{a.x=pos[i].x;a.y=pos[i].y});
  front.restore(pos);
 };
 return {area,groups,paint,start,pick,centers,front,obstacles:()=>P.staticForeground(s,frame,view.stage),
  store:()=>coords(groups),restore,reset:()=>restore(initial),changes:()=>changed(coords(groups),initial)};
};
P.makeProof=({d,available,output,blocking,canEdit,dirty,draw})=>{
 let run=null;
 function interrupt(){
  const task=run;run=null;
  task?.compose?.stop();task?.reader.stop();
 }
 async function render(){
  interrupt();
  if(!canEdit())return;
  const task=run={reader:d.lensPreview()};
  try{
   const compose=await task.reader.frame({opt:output.opt,travel:0,look:{
    tune:d.tune,finish:d.finish,weather:d.weather,style:d.style,profile:d.profile,focus:output.focus}},1056);
   if(run!==task||!compose){compose?.stop?.();return}
   task.compose=compose;
   const layout=await compose.proof(output.lensFX);
   if(task!==run)return;
   const plate=await compose(output.lensFX,false);
   if(!plate||run!==task)return;
   return {layout,plate:C.platformCrop(plate,d.draft)};
  }finally{if(task===run)interrupt()}
 }
 function commit(updates,portrait=[]){
  if(!updates?.length||!canEdit())return false;
  const ids=new Set(portrait.map(key));
  const conflicts=()=>Error(t('图层已变化，请重新联看。','Layer state changed. Open the proof again.'));
  if(ids.size!==portrait.length||ids.size>8||layers(d.draft).some(a=>ids.has(key(a)))||
   portrait.some(a=>!updates.some(v=>v.id===key(a)&&a.x===v.x&&a.y===v.y)))throw conflicts();
  const copies=P.portraitHistory(d.draft,available,portrait);
  const changes=updates.filter(a=>!ids.has(a.id));
  const chosen=new Set(changes.map(a=>a.id));
  const allowed=moveGroups(d.draft,d.stands);
  const entries=allowed.filter(g=>g.items.some(a=>chosen.has(key(a))));
  if(chosen.size!==changes.length||coords(entries).length!==changes.length||
   !coords(entries).every(x=>chosen.has(x.id))||changes.some(p=>[p.x,p.y].some(v=>!Number.isFinite(v)||Math.abs(v)>4096)))
   throw Error(t('图层已变化，请重新联看。','Layer state changed. Open the proof again.'));
  const save=()=>({list:layers(d.draft).filter(x=>chosen.has(key(x))).map(a=>({id:key(a),x:a.x,y:a.y})),extras:copies.save()});
  const restore=({list,extras})=>{
   const writes=[];
   for(const {id,x,y} of list){
    const pool=d.draft.actors.some(a=>a.id===id)?d.draft.actors:d.draft.labels;
    const index=pool.findIndex(a=>key(a)===id);
    if(index<0||d.stands.some(p=>p.id===id))throw Error(t('图层已放入场景。','The layer is in 3D now.'));
    writes.push([pool,id,{...pool[index],x,y}]);
   }
   copies.restore(extras);
   for(const [pool,id,value] of writes)pool[pool.findIndex(a=>key(a)===id)]=value;
  };
  return blocking.edit('',()=>{restore({list:changes,extras:portrait});dirty();draw()},[],false,{save,restore});
 }
 return {render,commit,interrupt,get busy(){return !!run}};
};
})();
