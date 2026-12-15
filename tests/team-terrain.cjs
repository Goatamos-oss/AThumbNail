'use strict';
// The fixture includes a two-block wall, water, slab, gravel path,
// low overhang and a bridge with an accessible lower deck.
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('');
 const result=await p.evaluate(async()=>{
  const g=C.makeVolume(30,32,14),v=g.data;
  g.box(0,0,0,30,2,32,'mc:stone');
  g.box(7,2,0,1,3,8,'mc:stone');
  g.box(8,2,0,1,1,8,'mc:water');
  g.put(3,2,2,C.paletteMaterial('minecraft:stone_slab[type=bottom]'));
  g.box(4,2,2,1,1,1,'mc:stone');
  g.box(5,2,2,1,2,1,'mc:stone');
  g.box(3,3,5,2,1,2,'mc:stone');
  g.box(13,5,2,4,1,9,'mc:stone');
  await C.prepareVolume(v);
  const data={world:v,origin:[-10,64,-12]},f=C.teamTerrain(data),g1=C.worldTeam(),seed=[-8.5,66,-9.5];
  const probes=[[3,2,2],[4,2,2.5],[5,2,3],[7,2,2],[8,2,2],[3,5,2],[13,6,2],[13,6,6]]
   .map(([x,z,y])=>f(x-10,z-12,y+64));
  const path=C.planTeam(data,g1,[seed,[.5,66,-9.5]],{mode:'route'});
  const a=C.planTeam(data,g1,[seed],{mode:'brush',radius:3});
  const b=C.planTeam(data,g1,[seed,[15.5,66,16.5]],{mode:'rows'});
  const ring=C.planTeam(data,g1,[[6,66,5],[12,66,5]],{mode:'ring'});
  const again=C.planTeam(data,{...g1,points:a.points},[seed],{radius:3});
  const removed=C.planTeam(data,{...g1,points:a.points},[seed],{mode:'erase',radius:1});
  const list=[{...g1,points:b.points}];
  const valid=C.validWorldTeams(list);
  const changed=structuredClone(list);changed[0].points[1][0]=Infinity;
  return {probes,valid,invalid:C.validWorldTeams(changed),route:path.points.length,diversion:path.points.some(p=>p[2]>=-3.5),
   clear:!b.points.some(([x,y,z])=>(x===-2.5||x===-1.5)&&z< -4),
   reach:b.points.some(([x,y,z])=>x===-4.5&&y===68&&z===-9.5),
   brush:a.changed,repeat:again.changed,erased:removed.changed,rows:b.changed,ring:ring.changed,
   deterministic:JSON.stringify(a.points)===JSON.stringify(C.planTeam(data,g1,[seed],{radius:3}).points)};
 });
 console.log(result);
 assert.deepEqual(result.probes,[66.5,67,68,null,null,null,66,70]);
 assert(result.valid&&!result.invalid&&result.clear&&result.reach&&result.diversion&&result.deterministic);
 assert.equal(result.repeat,0);assert(result.erased>0&&result.brush>10&&result.rows>380&&result.ring>=28);
 console.log('PASS connected terrain, multi-level support, clearance, avoidance, stroke stability and file validation');
});
