/* Persistent object rules are keyed by stable IDs. Isolation and the
   working view are local to this session and never baked into a shot. */
(()=>{
'use strict';
const C=window.CoverStudio;
const id=v=>typeof v==='string'&&v.length<=100&&v!=='__proto__'&&v!=='constructor'&&v!=='prototype';
const valid=(k,v)=>['editor','output','keep','locked'].includes(k)?typeof v==='boolean':
 k==='except'?Array.isArray(v)&&v.length<=17&&v.every(id):
 ['name','group'].includes(k)&&typeof v==='string'&&v.length<=48;
C.validSceneObjects=meta=>meta==null||typeof meta==='object'&&!Array.isArray(meta)&&Object.keys(meta).length<=192&&
 Object.entries(meta).every(([key,v])=>id(key)&&v&&typeof v==='object'&&!Array.isArray(v)&&Object.entries(v).every(([k,x])=>valid(k,x)));
C.objectRule=(d,id)=>d?.objects&&Object.hasOwn(d.objects,id)?d.objects[id]:{};
C.sceneLocked=(d,id)=>C.objectRule(d,id).locked===true;
C.sceneFlags=(d,save)=>{
 const editor=!d.delivery&&!save;
 let objects=d.objects;
 if(save&&objects){
  const ids=new Set([...d.stands,...d.teams].map(a=>a.id));
  objects=Object.fromEntries(Object.entries(objects).filter(([id])=>ids.has(id)));
 }
 return {
  objects:objects&&Object.keys(objects).length?objects:undefined,
  ...(editor?{working:true,solo:d.solo?.size?[...d.solo]:undefined}:!save?{outputID:d.outputID||''}:{})
 };
};
C.sceneVisible=(v,id)=>{
 const info=C.objectRule(v,id);
 if(v?.working)return info.editor!==false&&(!v.solo?.length||v.solo.includes(id));
 return info.output!==false&&!info.except?.includes(v?.outputID??v?.cameraRig?.active??'');
};
// Finite preview distance only affects props beyond the far plane. Keep
// all people by default. A camera always uses the complete captured world.
C.inStageRange=(v,id,at,height,human=false,raise=0)=>{
 const far=v.render?.distance;
 if(!v.working||!far||human&&v.render.keepPeople!==false||C.objectRule(v,id).keep)return true;
 const {cam,origin}=v;
 const p=C.projectPoint(cam,[at[0]-origin[0],at[1]+raise-origin[1],at[2]-origin[2]]);
 return p.forward<=far+height*(human?1.65:6);
};
C.stageIncluded=(v,a,p)=>!p||C.sceneVisible(v,p.id)&&C.inStageRange(v,p.id,p.at,p.height,!a.uid,p.raise||0);
})();
