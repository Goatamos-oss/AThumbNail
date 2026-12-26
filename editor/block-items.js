// A placed block and its hand item are different meshes in the same pack.
// Reuse the editor's inventory loader (including UVs, part rotations and
// sprite contours) for both the first-person camera and saved cast members.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.blockItems={},S=C.blockStates;
const path=key=>key?.startsWith('block/')?key.slice(6):'';
const prepared=new WeakMap();
const cache=pack=>{
 if(!prepared.has(pack))prepared.set(pack,new Map());
 return prepared.get(pack);
};
const alias={redstone_wire:'item/redstone',water:'item/water_bucket',lava:'item/lava_bucket',
 torch:'item/torch',soul_torch:'item/soul_torch',redstone_torch:'item/redstone_torch'};
const utility=key=>S.available(path(key))&&!S.technical(path(key))&&!C.handBlock(key)&&!key.endsWith('torch');
P.blockKey=name=>alias[name]||'block/'+name;
P.mesh=key=>prepared.get(C.pack)?.get(key);
P.image=key=>P.mesh(key)?.sprite?.image;
async function warm(key){
 if(!utility(key))return;
 const pack=C.pack,tasks=cache(pack),name=path(key);
 if(tasks.has(key))return;
 const entry=C.headCatalog().has(key)?key:'item/'+name;
 await C.prepareHeadItems([entry]);
 if(pack!==C.pack)return;
 const loaded=C.headModel({key:entry});
 if(loaded){tasks.set(key,loaded);return}
 // Some variants only have a placed model. Use the actual resource pack
 // icon as a small extruded cutout when no in-hand mesh exists.
 const tile=C.canvas(32,32);
 await C.buildThumb(tile.getContext('2d'),name);
 if(pack!==C.pack)return;
 const sprite=C.readPixels(tile);
 if(sprite.p.some((v,i)=>i%4===3&&v))tasks.set(key,{sprite});
}
P.prepare=async keys=>Promise.all([...new Set(keys)].filter(k=>typeof k==='string'&&utility(k)).map(warm));
P.held=({key,side,style,at,add,box,fn,addFace,s,handed})=>{
 const model=P.mesh(key);
 if(!model||model.sprite)return false;
 const turn=fn(12,handed*31,0);
 const hand=p=>at(add([0,.55*s,3.15*s],turn(p)));
 const h=C.headSettings(key,false);
 h.scale=60*s;
 const face=(f,a,b,c,tex,uv,n,o)=>addFace(f,a,b,c,tex,uv,n,{...o,...style,headItem:false,hand:side});
 C.emitHeadItem({a:{headItem:h},model,head:hand,box,addFace:face,fn,add,preview:true});
 return true;
};
})();
