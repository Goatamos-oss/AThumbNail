// A static layer folder affects selection, visibility and editing, never
// a renderer pass. Grouping a light and a character must not flatten either.
(()=>{
'use strict';
const C=window.CoverStudio,key=o=>o.uid||o.id;
const MAX_DEPTH=8,MAX_GROUPS=160;
const objects=s=>[...(s.actors||[]),...(s.labels||[]),...(s.fx||[])];
function index(s){
 const groups=new Map(),parent=new Map(),hidden=new Set(),locked=new Set();
 for(const g of s.layerGroups||[]){
  groups.set(g.id,g);
  for(const v of g.items)parent.set(v,g.id);
 }
 function parents(id){
  const out=[];
  while(parent.has(id)&&out.length<MAX_DEPTH){id=parent.get(id);out.push(id)}
  return out;
 }
 function leaves(id){
  const out=[];
  const visit=(k,d)=>{
   const g=groups.get(k);
   if(!g)out.push(k);
   else if(d<MAX_DEPTH)for(const child of g.items)visit(child,d+1);
  };
  visit(id,0);return out;
 }
 for(const group of groups.values()){
  if(!group.hidden&&!group.locked)continue;
  for(const k of leaves(group.id)){
   if(group.hidden)hidden.add(k);
   if(group.locked)locked.add(k);
  }
 }
 return {groups,parent,parents,leaves,hidden,locked};
}
const title=v=>typeof v==='string'&&v.length>0&&v.length<=64&&v===v.trim()&&!/[<>\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(v);
function valid(s){
 const list=s.layerGroups,all=objects(s);
 for(const v of [...all,s.background,s.army]){
  if(v?.canvasLocked!=null&&typeof v.canvasLocked!=='boolean')return false;
  if(v?.layerName!=null&&!title(v.layerName))return false;
 }
 if(s.background?.layerHidden!=null&&typeof s.background.layerHidden!=='boolean')return false;
 if(list===undefined)return true;
 if(!Array.isArray(list)||list.length>MAX_GROUPS)return false;
 const ids=new Set(all.map(key)),owners=new Map();
 for(const g of list){
  if(!g||!title(g.name)||typeof g.id!=='string'||!/^lg-[\w-]{1,64}$/.test(g.id)||ids.has(g.id)||
     !Array.isArray(g.items)||g.items.length>MAX_GROUPS+all.length||
     g.locked!=null&&typeof g.locked!=='boolean'||g.hidden!=null&&typeof g.hidden!=='boolean'||
     Object.keys(g).some(k=>!['id','name','items','locked','hidden'].includes(k)))return false;
  ids.add(g.id);
 }
 for(const g of list)for(const k of g.items){
  if(!ids.has(k)||owners.has(k))return false;
  owners.set(k,g.id);
 }
 // Reject cycles, aliases and extreme nesting before any recursive walk.
 for(const g of list){
  let k=g.id,n=1;
  while(owners.has(k)){if(++n>MAX_DEPTH)return false;k=owners.get(k)}
 }
 return true;
}
function prune(s){
 if(s.labels?.some(d=>d.mobRider||d.jointParts)){
  const people=new Map(s.actors.map(a=>[a.id,a.id]));
  for(const d of s.labels){
   if(d.mobRider&&!people.has(d.mobRider))delete d.mobRider;
   if(d.jointParts?.some(([id])=>!people.has(id)))remapParts(d,people);
  }
 }
 if(!s.layerGroups)return;
 const ids=new Set(objects(s).map(key));
 for(const g of s.layerGroups)ids.add(g.id);
 let changed;
 do{
  changed=false;
  s.layerGroups=s.layerGroups.filter(g=>{
   const had=g.items.length;
   g.items=g.items.filter(k=>ids.has(k));
   if(had&&!g.items.length){ids.delete(g.id);changed=true;return false}
   return true;
  });
 }while(changed);
 if(!s.layerGroups.length)delete s.layerGroups;
}
// Copy a folder only with its complete contents. References to actors,
// particles and other folders are remapped to the fresh pasted IDs.
function capture(s,keys){
 if(!s.layerGroups?.length)return [];
 const model=index(s);
 return structuredClone(s.layerGroups.filter(g=>{
  const children=model.leaves(g.id);
  return children.length&&children.every(k=>keys.has(k));
 }));
}
function remap(list,ids,preserveLocks=false){
 const copies=structuredClone(list||[]);
 for(const g of copies)ids.set(g.id,'lg-'+C.uid());
 for(const g of copies){
  g.id=ids.get(g.id);
  g.items=g.items.map(k=>ids.get(k)).filter(Boolean);
  if(!preserveLocks)delete g.locked;
 }
 return copies;
}
// One byte per covered pixel is shared with interleaved titles. Bits 0–1
// identify title categories, bit 2 marks far limbs for automatic riding,
// and bits 3–6 identify the individual limb or held item for manual edits.
const joints=['body','head','ra','la','rl','ll','right','left'];
const jointTarget=d=>!!d&&!d.bind&&!d.floatPanel&&!d.occlusion&&
 !['platform','first-person'].includes(d.id)&&!C.isParticle(d)&&!C.interleavedTitle(d);
function remapParts(d,ids){
 if(!d.jointParts)return;
 const next=d.jointParts.filter(([id])=>ids.has(id)).map(([id,m])=>[ids.get(id),m]);
 if(next.length)d.jointParts=next;else delete d.jointParts;
}
function setDepth(a,index,level){
 const depths=a.jointDepth?.slice()||joints.map(()=>0);
 depths[index]=Math.min(8,Math.max(-8,Math.round(level)));
 if(depths.some(Boolean))a.jointDepth=depths;else delete a.jointDepth;
}
function setParts(d,id,bits){
 const rest=(d.jointParts||[]).filter(([owner])=>owner!==id);
 if(d.mobRider===id)delete d.mobRider;
 if(bits!=null)rest.push([id,bits]);
 if(rest.length)d.jointParts=rest;else delete d.jointParts;
}
function targets(d){
 return d.visible&&d.opacity&&(d.jointParts||d.mobRider)&&jointTarget(d)?
  [...(d.jointParts||[]),...(d.mobRider&&d.behind?[[d.mobRider,null]]:[])]:[];
}
C.jointLayers={joints,jointTarget,remapParts,setDepth,setParts,targets};
C.layers={objects,index,valid,prune,capture,remap,title,MAX_DEPTH,MAX_GROUPS};
// Visibility is inherited only while drawing. A folded or hidden parent
// never overwrites an individual eye flag, including on save and undo.
C.renderLayerState=s=>{
 if(!s.layerGroups?.some(g=>g.hidden))return s;
 const off=index(s).hidden;
 const hide=items=>items.map(v=>off.has(key(v))&&v.visible!==false?{...v,visible:false}:v);
 return {...s,actors:hide(s.actors),labels:hide(s.labels),fx:hide(s.fx)};
};
})();
