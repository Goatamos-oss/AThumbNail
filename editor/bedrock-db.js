/* A read-only LevelDB reader for Bedrock worlds. A scan builds a compact
   coordinate index. Only the requested camera window gets decoded to NBT.
   Format references: google/leveldb doc/{table_format,log_format}.md.
   No extraction, native libraries, accounts, scripts or network access. */
(()=>{
'use strict';
const C=window.CoverStudio,decoder=new TextDecoder(),MiB=1024*1024;
const check=(ok,msg='基岩版世界数据库损坏，请退出世界后重新导出')=>{if(!ok)throw Error(msg)};
const view=a=>new DataView(a.buffer,a.byteOffset,a.byteLength);
function take(r,n){
 const i=r.pos;r.pos+=n;check(Number.isSafeInteger(n)&&n>=0&&r.pos<=r.end);return i;
}
function variable(r){
 const b=r.bytes;let out=0;
 for(let value=1;value<=2**49;value*=128){
  const v=b[take(r,1)];out+=(v&127)*value;
  if(v<128){check(Number.isSafeInteger(out));return out}
 }
 check(false);
}
const cursor=(bytes,pos=0,end=bytes.length)=>({bytes,pos,end});
const field=r=>{const i=take(r,variable(r));return r.bytes.subarray(i,r.pos)};
const handle=r=>({offset:variable(r),size:variable(r)});
const crcTable=Uint32Array.from({length:256},(_,i)=>{
 for(let j=0;j<8;j++)i=i&1?(i>>>1)^0x82f63b78:i>>>1;
 return i;
});
function crc(bytes,start,end){
 let v=-1;
 for(let i=start;i<end;i++)v=(v>>>8)^crcTable[(v^bytes[i])&255];
 v=~v;return (((v>>>15)|(v<<17))+0xa282ead8)>>>0;
}
// Each logical write can span several physical 32 KiB log segments.
function* records(file){
 const v=view(file);let parts=[],len=0;
 for(let i=0;i+7<=file.length;){
  const left=32768-(i%32768);
  if(left<7){i+=left;continue}
  const size=v.getUint16(i+4,true),type=file[i+6],end=i+7+size;
  if(!size&&!type){i+=left;continue}
  check(size+7<=left&&end<=file.length&&type>=1&&type<=4);
  check(crc(file,i+6,end)===v.getUint32(i,true));
  const fragment=file.subarray(i+7,end);
  if(type===1){check(!parts.length);yield fragment}
  else{
   check(type===2?!parts.length:parts.length);
   parts.push(fragment);len+=size;check(len<=32*MiB);
   if(type===4){
    const out=new Uint8Array(len);let at=0;
    for(const p of parts){out.set(p,at);at+=p.length}
    yield out;parts=[];len=0;
   }
  }
  i=end;
 }
 check(!parts.length);
}
// Obsolete tables and old logs often coexist with CURRENT during compaction.
// Reading all of them can resurrect removed blocks and whole deleted chunks.
function manifest(bytes){
 let log=0,previous=0;
 const active=new Set();
 for(const rec of records(bytes)){
  const r=cursor(rec);
  while(r.pos<r.end){
   const tag=variable(r);
   if(tag===1)field(r);
   else if(tag===2)log=variable(r);
   else if(tag===3||tag===4)variable(r);
   else if(tag===5){variable(r);field(r)}
   else if(tag===6){variable(r);active.delete(variable(r))}
   else if(tag===7){variable(r);active.add(variable(r));variable(r);field(r);field(r)}
   else if(tag===9)previous=variable(r);
   else check(false,'暂不支持这种基岩版数据库清单');
  }
 }
 return {active,log,previous};
}
function snappy(src){
 const r=cursor(src),n=variable(r);check(n<=12*MiB);
 const out=new Uint8Array(n);let k=0;
 const uint=count=>{const start=take(r,count);let x=0;for(let j=count-1;j>=0;j--)x=x*256+src[start+j];return x};
 while(r.pos<r.end){
  const b=uint(1),type=b&3,size=b>>>2;
  if(type===0){
   const count=1+(size<60?size:uint(size-59));
   check(count<=n-k);
   out.set(src.subarray(take(r,count),r.pos),k);k+=count;
  }else{
   const count=type===1?4+(size&7):1+size;
   const offset=type===1?(b&224)*8+uint(1):uint(type===2?2:4);
   check(offset>0&&offset<=k&&count<=n-k);
   for(let j=0;j<count;j++,k++)out[k]=out[k-offset];
  }
 }
 check(k===n);return out;
}
function block(file,ref,inflate){
 const {offset:start,size}=ref,end=start+size;
 check(size<=12*MiB&&end<=file.length-5);
 check(crc(file,start,end+1)===view(file).getUint32(end+1,true));
 const packed=file.subarray(start,end),method=file[end];
 if(method===0)return packed;
 if(method===1)return snappy(packed);
 check(method===2||method===4,'不支持这个基岩版数据库压缩格式');
 return inflate(packed,method===2?2:0,12*MiB);
}
// Key prefixes are shared only within a restart group. Iterate in place;
// retain a block address and a value span, never a view into the whole file.
function entries(bytes,visit){
 const end=bytes.length;
 check(end>=4);
 const restarts=view(bytes).getUint32(end-4,true),r=cursor(bytes,0,end-4-restarts*4);
 check(r.end>=0&&restarts>0);
 let key=new Uint8Array(128),prev=0;
 while(r.pos<r.end){
  const same=variable(r),extra=variable(r),n=variable(r),length=same+extra;
  check(same<=prev&&length<=65536);
  if(key.length<length){const big=new Uint8Array(length);big.set(key);key=big}
  const start=take(r,extra);key.set(bytes.subarray(start,r.pos),same);
  visit(key.subarray(0,length),take(r,n),n);
  prev=length;
 }
}
function index(file,inflate){
 const v=view(file),end=file.length-48;
 check(end>=0&&v.getUint32(end+40,true)===0x8b80fb57&&v.getUint32(end+44,true)===0xdb477524);
 const foot=cursor(file,end,end+40);
 handle(foot);const root=handle(foot);
 const page=block(file,root,inflate),rows=[];
 entries(page,(_,i,n)=>{
  const ref=handle(cursor(page,i,i+n));
  check(ref.offset+ref.size+5<=end&&(!rows.length||rows.at(-1).offset+rows.at(-1).size+5<=ref.offset));
  rows.push(ref);
 });
 return rows;
}
function number64(v,at,internal=false){
 const n=v.getUint32(at,true),m=v.getUint32(at+4,true);
 const value=internal?m*16777216+(n>>>8):m*4294967296+n;
 check(Number.isSafeInteger(value));return value;
}
const dims=['minecraft:overworld','minecraft:the_nether','minecraft:the_end'];
const isPlayer=key=>key.length===13&&key[0]===126&&decoder.decode(key)==='~local_player';
const dbEntry=/(?:^|\/)db\/(?:\d+\.(?:ldb|sst|log)|current|manifest-\d+)$/i;
C.isBedrockEntry=name=>dbEntry.test(name);

C.readBedrockDB=async(files,{inflate,nbt,report,signal})=>{
 const groups=new Map();
 for(const entry of files){
  const m=dbEntry.exec(entry.name);if(!m)continue;
  const prefix=entry.name.slice(0,m.index);
  const key=entry.name.split('/').pop().toLowerCase();
  if(!groups.has(prefix))groups.set(prefix,new Map());
  const db=groups.get(prefix);
  check(!db.has(key),'压缩包中有重复的基岩版数据库文件');
  db.set(key,entry);
 }
 const levels=new Map(files.filter(f=>/(?:^|\/)level\.dat$/i.test(f.name)).map(f=>[f.name.replace(/\/?level\.dat$/i,''),f]));
 const [prefix,db]=Array.from(groups).sort(([a,x],[b,y])=>Number(levels.has(b))-Number(levels.has(a))||y.size-x.size)[0]||[];
 check(db,'找不到基岩版世界的 db 文件夹，请导出完整世界');
 const read=async(file,limit)=>{
  signal?.throwIfAborted();
  check(file&&file.size<=limit);
  const bytes=await file.read();signal?.throwIfAborted();return bytes;
 };
 let version=null;
 if(db.has('current')){
  const key=decoder.decode(await read(db.get('current'),4096)).trim().toLowerCase();
  check(/^manifest-\d+$/.test(key)&&db.has(key),'缺少基岩版世界的数据库清单，请重新导出完整世界');
  version=manifest(await read(db.get(key),16*MiB));
 }
 const tables=[],logs=[],live=new Set(version?.active);
 for(const [name,source] of db){
  const m=/^(\d+)\.(log|ldb|sst)$/.exec(name);
  if(!m||!source.size)continue;
  const n=Number(m[1]);
  if(m[2]==='log'){
   if(!version||n>=version.log||n===version.previous)logs.push(source);
  }else if(!version||live.delete(n))tables.push(source);
 }
 check(!live.size,'基岩版存档缺少部分区块文件，请保存并退出世界后重新打包');
 const chunks=new Map(),cache=new Map(),recent=new Map();
 let cached=0,held=0,player=null,count=0,inline=0;
 const load=async source=>{
  if(cache.has(source)){
   const found=cache.get(source);cache.delete(source);cache.set(source,found);return found;
  }
  const contents=await read(source,96*MiB);
  while(cache.size&&cached+contents.length>32*MiB){
   const first=cache.keys().next().value;cached-=cache.get(first).length;cache.delete(first);
  }
  cache.set(source,contents);cached+=contents.length;return contents;
 };
 const value=async span=>{
  if(span.inline)return span.inline;
  let decoded=recent.get(span.ref);
  if(!decoded){
   const table=await load(span.ref.source);
   decoded=block(table,span.ref,inflate);
   // Raw blocks alias their source file. Do not let a tiny block pin a table.
   if(decoded.buffer===table.buffer)decoded=decoded.slice();
   while(recent.size&&held+decoded.length>6*MiB){
    const first=recent.keys().next().value;held-=recent.get(first).length;recent.delete(first);
   }
   held+=decoded.length;recent.set(span.ref,decoded);
  }
  return decoded.subarray(span.start,span.start+span.length);
 };
 function record(key,seq,kind,ref,bytes,start,length){
  if(kind!==0&&kind!==1)return;
  const span=()=>{
   if(!kind)return {seq,deleted:true};
   if(ref)return {seq,ref,start,length};
   inline+=length;
   check(inline<=64*MiB,'基岩版存档日志过大，请重新保存世界后导出');
   return {seq,inline:bytes.slice(start,start+length)};
  };
  if(isPlayer(key)){
   if(!player||seq>=player.seq)player=span();
   return;
  }
  if(key.length!==10&&key.length!==14||key[key.length-2]!==0x2f)return;
  const v=view(key),x=v.getInt32(0,true),z=v.getInt32(4,true),y=v.getInt8(key.length-1);
  const dim=dims[key.length===10?0:v.getInt32(8,true)];
  if(!dim||Math.abs(x)>1875000||Math.abs(z)>1875000)return;
  const id=dim+'|'+x+','+z;
  let chunk=chunks.get(id);
  if(!chunk){
   check(chunks.size<200000,'基岩版世界范围过大，请导出较小的世界');
   chunks.set(id,chunk={x,z,dim,layers:new Map()});
  }
  const old=chunk.layers.get(y);
  if(old&&old.seq>seq)return;
  if(!old)check(++count<=1600000,'基岩版世界范围过大，请导出较小的世界');
  chunk.layers.set(y,span());
 }
 let tick=performance.now(),done=0;
 const total=tables.reduce((sum,file)=>sum+file.size,0)+logs.reduce((sum,file)=>sum+file.size,0);
 const pause=async part=>{
  const ratio=(done+part)/Math.max(1,total);
  report('正在索引基岩版区块 · '+Math.round(100*ratio)+'%',ratio);
  await new Promise(ok=>setTimeout(ok,0));signal?.throwIfAborted();tick=performance.now();
 };
 await pause(0);
 for(const source of tables){
  const data=await load(source);
  for(const ref of index(data,inflate)){
   ref.source=source;
   const bytes=block(data,ref,inflate);
   entries(bytes,(key,i,n)=>{
    if(![18,21,22].includes(key.length))return;
    const at=key.length-8;
    record(key.subarray(0,at),number64(view(key),at,true),key[at],ref,bytes,i,n);
   });
   if(performance.now()-tick>=14)await pause(ref.offset);
  }
  done+=source.size;
 }
 for(const source of logs){
  const data=await read(source,64*MiB);let part=0;
  for(const rec of records(data)){
   if(rec.length===0)continue;
   check(rec.length>=12);
   const v=view(rec),seq=number64(v,0),size=v.getUint32(8,true),r=cursor(rec,12);
   for(let i=0;i<size;i++){
    const kind=rec[take(r,1)];check(kind===1||kind===0);
    const key=field(r),n=kind===1?variable(r):0;
    record(key,seq+i,kind,null,rec,take(r,n),n);
    if(i%128===0&&performance.now()-tick>=14)await pause(part+r.pos);
   }
   check(r.pos===r.end);part+=rec.length;
  }
  done+=source.size;
 }
 const regions=new Map();
 for(const item of chunks.values()){
  for(const [k,span] of item.layers)if(span.deleted)item.layers.delete(k);
  if(!item.layers.size)continue;
  const dim=item.dim,x=Math.floor(item.x/32),z=Math.floor(item.z/32),id=dim+'|'+x+','+z;
  if(!regions.has(id))regions.set(id,{dim,x,z,prefix,modern:true,chunks:[]});
  const r=regions.get(id);
  item.offset=r.chunks.length;item.size=1;r.chunks.push(item);
  if(performance.now()-tick>=14)await pause(0);
 }
 check(regions.size,'基岩版世界没有可读取的地形，请使用非加密的新版世界');
 const metadata={};
 if(levels.has(prefix)){
  const data=await read(levels.get(prefix),12*MiB);
  check(data.length>=9&&data[8]===10&&view(data).getUint32(4,true)<=data.length-8,'基岩版 level.dat 不完整或已加密');
  const info=nbt(data,{pos:8});
  if(typeof info.LevelName==='string')metadata.LevelName=info.LevelName.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,80);
  metadata.SpawnX=info.SpawnX;metadata.SpawnZ=info.SpawnZ;
 }
 if(player&&!player.deleted){
  const data=await value(player);
  // A platform may store player data in a different revision. A missing
  // camera should never prevent using the terrain and spawn point.
  if(data.length&&data[0]===10){
   try{
    const p=nbt(data,{pos:0}),dim=dims[p.DimensionId??0];
    if(dim&&Array.isArray(p.Pos)&&p.Pos.length===3&&p.Pos.every(Number.isFinite)){
     // Bedrock writes the local player's eye. The shared player camera
     // adds standing eye height to a position expressed at the feet.
     const [x,y,z]=p.Pos;
     metadata.Player={Dimension:dim,Pos:[x,y-1.62,z],Rotation:Array.isArray(p.Rotation)?p.Rotation:[]};
    }
   }catch(e){signal?.throwIfAborted()}
  }
 }
 return {prefix,regions:Array.from(regions.values()),metadata,async parse(item,material){
  const parts=[];
  for(const [y,ref] of item.layers){
   signal?.throwIfAborted();
   const section=C.bedrockSection(await value(ref),y,material,nbt);
   if(section)parts.push(section);
  }
  return parts;
 }};
};
})();
