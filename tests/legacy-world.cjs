'use strict';
// All inputs are generated in memory. Do not include a player's archive or
// contact a skin service to test block entity handling.
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('F056');
 const results=await p.evaluate(async()=>{
  const str=s=>[0,s.length,...new TextEncoder().encode(s)],int=n=>[n>>>24,n>>>16&255,n>>>8&255,n&255];
  const plane=(key,b)=>[7,...str(key),...int(b.length),...b];
  const zip=(members)=>new File([fflate.zipSync(members,{level:1})],'floating.zip');
  const region=parts=>{
   const bytes=new Uint8Array((parts.length+2)*4096),buf=new DataView(bytes.buffer);
   for(const [i,[x,z,nbt]] of parts.entries()){
    const offset=(i+2)*4096,packed=fflate.zlibSync(Uint8Array.from(nbt));
    if(packed.length>4091)throw Error('fixture exceeded a sector');
    buf.setUint32((x+z*32)*4,((i+2)<<8)+1);buf.setUint32(offset,packed.length+1);
    bytes[offset+4]=2;bytes.set(packed,offset+5);
   }
   return bytes;
  };
  function numeric(cx,cz,old=false,bad=false){
   const size=old?32768:4096;
   const ids=new Uint8Array(size),meta=new Uint8Array(size/2),sky=new Uint8Array(size/2).fill(255),lit=new Uint8Array(size/2);
   const nib=(b,i,n)=>b[i>>1]=b[i>>1]&~(15<<(i%2*4))|n<<(i%2*4);
   const put=(x,y,z,id,m=0,day=15,lamp=0)=>{
    const i=old?(x<<11)|(z<<7)|y:x+z*16+(y&15)*256;
    ids[i]=id;nib(meta,i,m);nib(sky,i,day);nib(lit,i,lamp);
   };
   const arr=[10,0,0,10,...str('Level'),3,...str('xPos'),...int(cx),3,...str('zPos'),...int(cz)];
   if(!old)arr.push(9,...str('TileEntities'),10,...int(1),
    3,...str('x'),...int(9),3,...str('y'),...int(69),3,...str('z'),...int(1),
    1,...str('SkullType'),3,8,...str('Owner'),...str('never-fetch-this'),0,
    9,...str('Sections'),10,...int(1),1,...str('Y'),4);
   if(!cx&&!cz){
    put(0,68,2,44,0,7,12);put(1,68,2,44,8,2,1);put(2,68,2,35,14);
    put(9,69,1,144,1);put(10,69,1,144,3);put(7,69,1,166);
    put(3,68,3,95,12);put(4,68,3,20);put(5,68,3,102);put(6,68,3,18,13);
    put(15,70,4,53,0);put(15,66,4,85);put(15,67,4,160,4);
   }else if(cx===1&&!cz){put(0,70,4,53,3);put(0,66,4,85);put(0,67,4,160,4)}
   else if(cz===5){for(let x=0;x<16;x++)put(x,68,15,1)}
   arr.push(...plane('Blocks',bad?ids.subarray(1):ids),...plane('Data',meta),
    ...plane('SkyLight',sky),...plane('BlockLight',lit));
   if(!old)arr.push(0);
   return [...arr,0,0];
  }
  const a=numeric(0,0),r=region([[0,0,a],[1,0,numeric(1,0)]]);
  const test=async(entries)=>{
   const source=await C.openWorld([zip(entries)]);
   const sample=await source.sample(8,8,()=>{},{radius:4}),v=sample.world;
   await C.prepareVolume(v);
   const [ox,oy,oz]=sample.origin,index=(x,y,z)=>x-ox+v.width*(z-oz+v.depth*(y-oy));
   const mat=Object.fromEntries(Object.entries(v.ids).map(([k,n])=>[n,k]));
   const get=(...pt)=>mat[v.cells[index(...pt)]];
   const l=index(0,68,2),u=index(1,68,2),h=index(9,69,1);
   const top=(x,z,y=76)=>{
    const cam={pos:[x-ox+.5,y-oy,z-oz+.5],f:540,shift:[640,360],yaw:0,pitch:90,java:true};
    const depth=new Float32Array(1);C.raycast(v,cam,1,1,{style:'vanilla'},depth);
    const frame={width:1,height:1,depth};
    return [C.sceneSupport(frame,cam,sample,640,360)?.at,C.teamSurface(frame,cam,sample,640,360,[],1.8)];
   };
   return {tops:[top(0,2),top(1,2),top(3,3),top(4,3),top(5,3)],head:v.geometry[v.cells[h]]?.[0]?.slice(0,6),types:[get(9,69,1),get(10,69,1)],
    light:[v.skyLight[l>>1],v.blockLight[l],v.blockLight[u]],barrier:v.cells[index(7,69,1)],
    wool:get(2,68,2),stair:get(15,70,4),fence:get(15,66,4),pane:get(15,67,4),leaves:get(5,68,3),chunks:sample.chunks,failed:sample.failed};
  };
  const mca='region/r.0.0.mca',mcr='region/r.0.0.mcr',old=region([[0,0,numeric(0,0,true)]]);
  const anvil=await test({[mcr]:old,[mca]:r}),mcRegion=await test({[mcr]:old});
  const damaged=region([[0,0,numeric(0,0,false,true)]]);
  let rejected=false;try{await (await C.openWorld([zip({[mca]:damaged})])).sample()}catch(e){rejected=e.message.includes('数字方块')}
  const parts=[];
  for(let z=0;z<14;z++)for(let x=0;x<14;x++)parts.push([x,z,numeric(x,z)]);
  const s=await C.openWorld([zip({[mca]:region(parts)})]);
  const fixed=await s.sample(8,8),auto=await s.sample(8,8,()=>{},{auto:true});
  const view=C.islandView(auto),cam=C.orbitCamera(view),v=auto.world;
  const visible=[0,126].map(x=>C.projectPoint(cam,[x+.5-auto.origin[0],68-auto.origin[1],95-auto.origin[2]]))
   .every(q=>q.forward>0&&q.x>0&&q.x<1280&&q.y>0&&q.y<720);
  const s1={Y:0,Blocks:new Uint8Array(4096),Data:new Uint8Array(2048),Add:new Uint8Array(2048)};
  s1.Blocks[0]=20;s1.Blocks[1]=20;s1.Add[0]=16;
  const sec=C.legacyBlocks.reader(x=>x.Name).section(s1);
  return {anvil,mcRegion,rejected,fixed:fixed.radius,auto:auto.radius,reused:auto.reused,visible,
   extended:[sec.table[sec.data[0]],sec.table[sec.data[1]]]};
 });
 for(const d of [results.anvil,results.mcRegion]){
  assert.equal(d.failed,0);
  assert.deepEqual(d.light,[0x27,12,1]);
  assert.equal(d.barrier,0);
  assert.match(d.wool,/red_wool/);
  assert.deepEqual(d.head,[.25,0,.25,.75,.5,.75]);
  for(const [i,t] of d.tops.entries()){
   assert.deepEqual(t[0],[[.5,68.5,2.5],[1.5,69,2.5],[3.5,69,3.5],[4.5,69,3.5],[5.5,69,3.5]][i]);
   assert.deepEqual(t[0],t[1]);
  }
  assert.match(d.leaves,/pane[08]@/);
 }
 assert.equal(results.anvil.chunks,2);
 assert.match(results.anvil.types[0],/brown_terracotta@head/);
 assert.match(results.anvil.types[1],/quartz@headwall2/);
 assert.match(results.anvil.stair,/outer_left/);
 assert.match(results.anvil.pane,/east=true/);
 assert.match(results.anvil.fence,/east=true/);
 assert.equal(results.mcRegion.chunks,1);
 assert.ok(results.rejected);
 assert.deepEqual(results.extended,['glass','stone']);
 assert.deepEqual([results.fixed,results.auto,results.reused,results.visible],[6,8,36,true]);
 console.log('PASS legacy Java numeric Anvil, McRegion, light nibbles, glass support, seams, automatic island range, coverage, safe framing and cache');
});
