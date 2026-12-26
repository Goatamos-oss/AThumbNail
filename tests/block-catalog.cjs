'use strict';
// Verify the version-specific catalog against actual pack blockstate keys,
// including hidden technical blocks and geometry supplied by the renderer.
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('');
 for(const [version,count] of [['26.2',1193],['1.21.11',1163],['26.3',1283]]){
  const r=await p.evaluate(async v=>{
   const rules=await C.vanilla.prepareModels(v);
   if(C.pack.version!==v)await C.selectPack(v);
   const F=C.buildField,S=C.blockStates,names=F.materials(),off=new Set(['air','void_air','cave_air','item_frame','glow_item_frame']);
   const namesInPack=[...rules.states.keys()].filter(n=>!off.has(n));
   const missing=namesInPack.filter(k=>!names.includes(k)),extra=names.filter(k=>!rules.states.has(k));
   const W={width:48,height:1,depth:32,palette:[[0,0,0,0]],ids:Object.create(null),cells:new Uint16Array(1536)};
   let checks=0;
   const test=(n,o)=>{
    const k=S.encode(n,o),row=S.parse(k);
    if(!row||!F.goodMaterial(k)||!S.hasShape(n,row.props))throw Error('Invalid decoded block '+k);
    if(S.hasShape(n,o)&&JSON.stringify(row.props)!==JSON.stringify(o))throw Error('Lost property '+k);
    if(S.invisible(n)||n==='water'||n==='bubble_column')return;
    const parts=C.compileBlock(rules,S.descriptor(n,row.props));
    if(!parts?.length||parts.length>72)throw Error('Incomplete model '+k);
    for(const b of parts){
     if(!b.box.every(Number.isFinite)||b.matrix&&!b.matrix.every(Number.isFinite))throw Error('Bad transform '+k);
     for(const f of b.sides)if(f){
      if(!C.texSrc(C.blockTileKey(f.name)))throw Error('Missing '+f.name+' for '+k);
      if(![f.us,f.uo,f.vs,f.vo].every(Number.isFinite))throw Error('Invalid UV '+k);
     }
    }
    checks++;
   };
   for(const [i,n] of names.entries()){
    const p=S.standard(n);
    test(n,p);W.cells[i]=C.volumeId(W,S.material(n,p));
    for(const [key,domain] of Object.entries(S.fields(n)))for(const val of domain)test(n,{...p,[key]:val});
    const data=rules.states.get(n),definition=typeof data==='string'?JSON.parse(data):data;
    for(const variant of Object.keys(definition.variants||{}))if(variant){
     test(n,{...p,...Object.fromEntries(variant.split(',').map(pair=>pair.split('=')))});
    }
   }
   await C.prepareVolume(W);
   const hidden=names.filter((_,i)=>!W.geometry[W.cells[i]]?.length&&!W.tex[W.cells[i]]?.length);
   const info=n=>{
    const id=W.cells[names.indexOf(n)],faces=W.regions[id].flat().filter(Boolean);
    return [W.geometry[id].length,W.transforms[id]?.filter(Boolean).length||0,[...new Set(faces.map(f=>f.name))].sort(),
     faces.some(f=>f.image.p.some((a,i)=>i%4===3&&a===0))];
   };
   for(const [facing,offset] of Object.entries(S.directions)){
    const a=C.compileBlock(rules,'sticky_piston,extended=true,facing='+facing);
    const b=C.compileBlock(rules,'piston_head,facing='+facing+',short=false,type=sticky');
    const axis=offset.findIndex(Boolean),sign=offset[axis],world=[];
    for(const [i,parts] of [a,b].entries())for(const part of parts){
     const box=part.box;
     world.push([box[axis]+sign*i,box[axis+3]+sign*i]);
    }
    world.sort((a,b)=>a[0]-b[0]);
    if(world.length!==4||world[0][0]!==Math.min(0,sign)||world.at(-1)[1]!==Math.max(1,1+sign)||
       world.some(([a,b],i)=>a>=b||i&&Math.abs(a-world[i-1][1])>1e-6))throw Error('Misaligned piston '+facing);
   }
   return {missing,extra,hidden:hidden.sort(),total:new Set(names).size,checks,web:info('cobweb'),lever:info('lever')};
  },version);
  assert.deepEqual(r.missing,[]);assert.deepEqual(r.extra,[]);assert.equal(r.total,count);
  assert.deepEqual(r.hidden,['barrier','light','structure_void']);
  assert.deepEqual(r.web,[2,2,['cobweb'],true]);assert.deepEqual(r.lever,[2,1,['cobblestone','lever'],true]);
  console.log(version,r.total,'block IDs,',r.checks,'model checks, transparent web, lever and six extended piston directions');
 }
});
