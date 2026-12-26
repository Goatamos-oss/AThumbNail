'use strict';
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('F056');
 const result=await p.evaluate(async()=>{
  const F=C.buildField,B=C.buildBrush,side=256,area=side*side,raw=C.makeVolume(side,side,18);
  const v=raw.data;
  v.canopy=new Uint16Array(area);v.blockLight=new Uint8Array(area*18);
  await C.prepareVolume(v);
  const base={world:v,origin:[-128,50,0],heights:new Uint16Array(area),top:new Uint16Array(area)};
  const check=(value,message)=>{if(!value)throw Error(message)};
  const f=F.field(base),stroke=B.gesture({at:[-128,50,0],axis:1,sign:1},{shape:'rect',action:'add',thickness:1});
  stroke.extend([127,50,255]);
  const {batch}=B.candidates(f,stroke,{block:'glass',cut:'full',action:'add'});
  const initial=f.apply(batch),stored=JSON.stringify(initial);
  check(f.size===65536&&initial.length===side&&F.valid(initial),'full floor');
  const plan=[];
  for(let y=0;y<16;y++)for(const [dim,x,,z,n,m] of initial)plan.push([dim,x,y+50,z,n,m]);
  check(F.valid(plan),'16 floors');
  f.reset(plan);
  check(f.size===1048576&&f.lookup([0,62,4])==='glass','run index');
  let refused=false;
  try{f.apply([{at:[0,68,5],value:'stone'}])}catch{refused=true}
  check(refused&&f.lookup([0,68,5])==='air'&&f.size===F.max,'atomic rejection');
  const changes=f.apply([{at:[-14,50,40],value:'stone'},{at:[35,50,40],value:'red_wool'},
   {at:[30,50,40],value:null},{at:[-14,50,40],value:'blue_wool'}]);
  check(f.size===1048575&&F.valid(changes)&&changes.length===plan.length+5,'split');
  const restored=f.apply([-14,30,35].map(x=>({at:[x,50,40],value:'glass'})));
  check(JSON.stringify(restored)===JSON.stringify(plan)&&stored===JSON.stringify(initial),'merge, undo isolation');
  const built=await F.bake(base,changes),W=built.world;
  check(W.canopy.every(h=>h===16)&&W.cells[f.index([30,50,40])]===0&&W.cells[f.index([-14,50,40])]===W.ids['mc:blue_wool'],'baked runs');
  const big=F.field(base,[['local',-400000,50,2,810000,'stone'],['minecraft:overworld',1,2,3,65536,'glass']]);
  const small=big.apply([{at:[-7,50,2],value:null}]);
  const crop=(await F.bake(base,small)).world;
  check(big.size===875535&&F.valid(small)&&small.length===3&&crop.cells.filter(Boolean).length===255,'world boundaries');
  // Seeded, overlapping drags including duplicates in the same operation.
  let seed=12345;
  const rnd=n=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)%n;
  const g=F.field(base),gold=new Map();
  for(let round=0;round<45;round++){
   const batch=Array.from({length:97},()=>{const at=[rnd(43)-20,50+rnd(3),rnd(5)];
    const value=['glass','air','stone','glass@lower',null,'stone'][rnd(6)];
    if(!value||value==='air')gold.delete(at.join());else gold.set(at.join(),value);
    return {at,value};
   });
   const rows=g.apply(batch);
   check(F.valid(rows)&&g.size===gold.size,'sparse size');
   const copy=F.field(base,rows);
   for(const [key,val] of gold)check(copy.lookup(key.split(',').map(Number))===val,'sparse replay');
  }
  const baseView={origin:[0,0,0],cam:{pos:[1,2,3],yaw:0,pitch:15,f:520,shift:[640,360]}};
  const stage=Array.from({length:152},(_,n)=>({id:'l'+n,dim:'local',at:[n,4,3],height:2,heading:180,cut:'full'}));
  check(C.validStage({...baseView,stage})&&!C.validStage({...baseView,stage:[...stage,{...stage[0],id:'extra'}]}),'stage ceilings');
  return [batch.length,restored.length,JSON.stringify(restored).length,crop.cells.filter(Boolean).length];
 });
 assert.deepEqual(result.slice(0,2),[65536,4096]);
 console.log('PASS large runs · cells per stroke, runs per million, stored bytes, clipped cells',result);
});
