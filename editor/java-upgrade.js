// Local-only legacy Java map converter. Keep the source File immutable.
// Pass one validates every location and caches chunk borders. Pass two
// writes one Anvil region at a time, never an in-memory world-sized volume.
(()=>{
'use strict';
const C=window.CoverStudio,{check,nbt,inflate,regionEntry}=C.worldIO;
const {archive,region,encode}=C.javaWrite,{gzipSync}=window.fflate;
const {factory}=C.javaEntities,terrain=C.javaChunks;
const paths={'minecraft:overworld':'','minecraft:the_nether':'DIM-1/','minecraft:the_end':'DIM1/'};
const max=1048576;
// fflate's raw stream decoder does not compare ZIP CRCs. For conversion
// verify every source member before accepting it as part of a playable copy.
const crcTable=Uint32Array.from({length:256},(_,i)=>{
 for(let k=0;k<8;k++)i=(i>>>1)^((i&1)?0xedb88320:0);
 return i;
});
async function readMember(entry){
 const data=await entry.read();
 let crc=-1;
 for(let i=0;i<data.length;i++)crc=(crc>>>8)^crcTable[(crc^data[i])&255];
 check(((~crc)>>>0)===entry.crc,'存档 ZIP 校验失败，请重新打包原世界');
 return data;
}
const asTag=async file=>{
 check(file.size<=12*max,'世界信息文件超过 12 MiB');
 const data=await readMember(file);
 return nbt(data[0]===31?inflate(data,1,12*max):data,null,true);
};
const gzip=(out,path,tag)=>out.add(path,[gzipSync(encode(tag),{level:4})]);
async function upgradeJava(file,options={},onProgress=()=>{},signal){
 signal?.throwIfAborted();
 check(file?.size&&file.size<=2*1024*max,'请选择 2 GiB 以内的旧 Java 世界 ZIP');
 const update=(step,ratio,done=0,total=0)=>onProgress({step,ratio,done,total});
 let tick=performance.now();
 const pause=async()=>{
  signal?.throwIfAborted();
  if(performance.now()-tick>25){await new Promise(r=>setTimeout(r,0));tick=performance.now();signal?.throwIfAborted()}
 };
 update('read',0);
 const files=await C.zipEntries(file,null,signal);
 for(const e of files)e.name=e.name.replace(/^(?:\.\/|\/)+/,'');
 const levels=files.filter(e=>/(?:^|\/)level\.dat$/i.test(e.name));
 check(levels.length===1,'ZIP 中需要唯一的 Java 版世界和 level.dat');
 const prefix=levels[0].name.replace(/\/?level\.dat$/i,'');
 const regions=files.map(regionEntry).filter(Boolean);
 check(regions.length>0,'请打包完整的 Java 世界，包含 region 文件夹和 level.dat');
 const stats={chunks:0,regions:0,dimensions:[],blocks:0,tiles:0,entities:0,items:0,players:0,commands:0,
  unknownBlocks:0,unknownEntities:0,unknownItems:0,textures:0,profiles:0,details:0,version:'1.21.6'};
 const present=new Map(),budget={bytes:0};
 const data=(await asTag(levels[0])).Data;
 check(data&&typeof data==='object','level.dat 中没有 Java 世界数据');
 check(!(data.DataVersion>1343||data.Version?.Id>1343||data.WorldGenSettings),terrain.mixed);
 const model=factory(stats);
 let bytes=0;
 for(const r of regions){
  check(!r.modern&&r.prefix===prefix&&Object.hasOwn(paths,r.dim),'发现多个世界或自定义维度，请仅打包一个原版旧世界');
  check(Math.abs(r.x)<=58594&&Math.abs(r.z)<=58594,'区域超出世界边界');
  check((bytes+=r.size)<=3*1024*max&&regions.length<=12000,'待转换的区域过大，请先裁剪世界');
  if(!present.has(r.dim))present.set(r.dim,new Map());
 }
 check(present.has(terrain.over),'找不到主世界的地形');
 stats.dimensions=[...present.keys()];
 const out=archive(),stamp=Math.floor(Date.now()/1000);
 for(let pass=0;pass<2;pass++){
  let count=0;
  for(const [j,r] of regions.entries()){
   signal?.throwIfAborted();
   const stage=pass?'write':'check';
   const report=f=>update(stage,pass ? .35+.62*count/stats.chunks : .02+.33*(j+f)/regions.length,
    pass?count:j,pass?stats.chunks:regions.length);
   report(0);
   const buf=pass?await r.read():await readMember(r),edges=present.get(r.dim);
   const list=terrain.index(buf,r);
   if(!list.length)continue;
   const map=pass&&region(),mobs=pass&&region();
   for(const [i,c] of list.entries()){
    try{
     const input=terrain.read(buf,c,!!pass);
     if(!pass){
      const k=terrain.key(c.x,c.z);
      check(!edges.has(k),'存在重复区块，可能同时包含 .mcr 与 .mca');
      check(++stats.chunks<=65536,'一次最多转换 65,536 个区块，请先裁剪世界');
      edges.set(k,terrain.boundary(input,budget));
     }else{
      const {terrain:tag,entities}=terrain.convert(input,c,r.dim,edges,stats,model);
      map.add(c.x,c.z,tag,stamp);
      if(entities)mobs.add(c.x,c.z,entities,stamp);
     }
    }catch(err){throw Error(r.dim+' ('+c.x+', '+c.z+') · '+err.message)}
    count++;
    if((i&15)===15){report((i+1)/list.length);await pause()}
   }
   if(pass){
    const name='r.'+r.x+'.'+r.z+'.mca';
    map.write(out,paths[r.dim]+'region/'+name);
    mobs.write(out,paths[r.dim]+'entities/'+name);
    stats.regions++;
   }
   await pause();
  }
  check(present.get(terrain.over).size>0,'主世界没有有效区块');
 }
 present.clear();update('finish',.97);
 gzip(out,'level.dat',C.javaLevel(data,options,stats,model));
 if(options.players!==false)for(const entry of files){
  if(!entry.name.startsWith(prefix?prefix+'/':''))continue;
  const match=entry.name.slice(prefix?prefix.length+1:0).match(/^playerdata\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\.dat$/i);
  if(!match)continue;
  await pause();
  check(stats.players<4096,'玩家数据数量超出限制');
  const player=await asTag(entry);
  check(!(player.DataVersion>1343),terrain.mixed);
  const result=model.person(player,true);
  if(result){gzip(out,'playerdata/'+match[1].toLowerCase()+'.dat',{...result,DataVersion:terrain.version});stats.players++}
  else stats.details++;
 }
 signal?.throwIfAborted();
 const blob=out.finish();
 stats.size=blob.size;update('done',1);
 return {blob,stats};
}
C.upgradeJava=upgradeJava;
})();
