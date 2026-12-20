'use strict';
// Minimal independently encoded LevelDB files. No copy of a player's world
// or game assets is required in the repo or on the test machine.
const {zipSync,deflateSync,zlibSync}=require('../editor/vendor/fflate-0.8.2.js');
const b=(...args)=>Buffer.from(args),cat=(...args)=>Buffer.concat(args);
function num(n,size=4){const buf=Buffer.alloc(size);buf.writeUIntLE(n>>>0,0,Math.min(4,size));return buf}
function variable(v){
 const bytes=[];
 while(v>=128){bytes.push(128|(v&127));v>>>=7}
 return b(...bytes,v);
}
const field=s=>cat(variable(s.length),s);
const utf=s=>cat(num(Buffer.byteLength(s),2),Buffer.from(s));
const tag=(t,name,data)=>cat(b(t),utf(name),data);
const compound=(...tags)=>cat(b(10,0,0),...tags,b(0));
const list=(key,arr)=>{
 const data=Buffer.alloc(arr.length*4);
 arr.forEach((value,i)=>data.writeFloatLE(value,i*4));
 return tag(9,key,cat(b(5),num(arr.length),data));
};
const block=(name,...states)=>compound(tag(8,'name',utf('minecraft:'+name)),tag(10,'states',cat(...states,b(0))),tag(3,'version',num(18168865)));
const cell=(x,y,z)=>256*x+z*16+y;
const storage=(width,palette,points=[])=>{
 if(!width)return cat(b(0),palette[0]);
 const count=Math.floor(32/width),data=Buffer.alloc(4*Math.ceil(4096/count));
 for(const [x,y,z,v] of points){
  const i=cell(x,y,z),offset=4*Math.floor(i/count);
  data.writeUInt32LE((data.readUInt32LE(offset)|(v<<(i%count)*width))>>>0,offset);
 }
 return cat(b(width*2),data,num(palette.length),...palette);
};
const layer=(revision,y,...layers)=>cat(revision===1?b(1):revision===8?b(8,layers.length):b(9,layers.length,y),...layers);
const uniform=(name,y,revision=9)=>layer(revision,y,storage(0,[block(name)]));
const section=(x,y,z,dim=0)=>cat(num(x),num(z),dim?num(dim):b(),b(47,y));
function checksum(bytes){
 let c=0xffffffff;
 for(const v of bytes){
  c^=v;
  for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0x82f63b78:0);
 }
 c=~c;
 return num((c>>>15|c<<17)+0xa282ead8);
}
function journal(record){
 const parts=[];
 for(let start=0;start<record.length;start+=32761){
  const part=record.subarray(start,start+32761),end=start+part.length===record.length;
  const type=b(start?(end?4:3):(end?1:2));
  parts.push(checksum(cat(type,part)),num(part.length,2),type,part);
 }
 return cat(...parts);
}
const batch=(seq,rows)=>journal(cat(num(seq,8),num(rows.length),...rows.map(([k,v])=>v?cat(b(1),field(k),field(v)):cat(b(0),field(k)))));
const internal=(key,seq)=>cat(key,num(seq*256+1,8));
function page(rows,codec=0){
 let prev=b();
 const entries=rows.map(([k,v])=>{
  let common=0;
  while(common<k.length&&common<prev.length&&prev[common]===k[common])common++;
  prev=k;
  return cat(variable(common),variable(k.length-common),variable(v.length),k.subarray(common),v);
 });
 const raw=cat(...entries,num(0),num(1));
 let data=raw;
 if(codec===4)data=deflateSync(raw);
 if(codec===2)data=zlibSync(raw);
 if(codec===1)data=cat(variable(raw.length),b(244),num(raw.length-1,2),raw);
 const content=cat(data,b(codec));
 return cat(content,checksum(content));
}
function table(records,codec){
 const first=page(records,codec),meta=page([]);
 const ref=(size,start=0)=>cat(variable(start),variable(size-5));
 const map=page([[records.at(-1)[0],ref(first.length)]]);
 const foot=Buffer.alloc(40);
 cat(ref(meta.length,first.length),ref(map.length,first.length+meta.length)).copy(foot);
 return cat(first,meta,map,foot,Buffer.from('57fb808b247547db','hex'));
}
module.exports=({prefix='',codec=4,damage='',logsOnly=false}={})=>{
 const level=compound(tag(8,'LevelName',utf('群山 · 基岩')),tag(3,'SpawnX',num(-20)),tag(3,'SpawnZ',num(7)));
 const player=compound(list('Pos',[-18.5,-46.38,7.5]),list('Rotation',[12,23]),tag(3,'DimensionId',num(0)));
 const files={[prefix+'level.dat']:cat(num(10),num(level.length),level)};
 const base=prefix+'db/',data=[];
 for(let dim=0;dim<3;dim++){
  const y=[-4,3,4][dim];
  const terrain=uniform(['grass_block','netherrack','end_stone'][dim],y,[9,8,1][dim]);
  for(let x=-4;x<=1;x++)for(let z=-2;z<=3;z++)data.push([section(x,y,z,dim),terrain]);
 }
 const marker=section(-2,-3,0),removed=section(-3,-3,0);
 data.push([marker,uniform('stone',-3)],[removed,uniform('gold_block',-3)]);
 const special=layer(9,-3,storage(3,[
   block('air'),block('diamond_block'),block('oak_slab',tag(8,'minecraft:vertical_half',utf('top'))),
   block('oak_stairs',tag(3,'weirdo_direction',num(2)),tag(1,'upside_down_bit',b(1)))
  ],[[12,0,13,1],[9,0,14,2],[5,0,6,3]]),
  storage(1,[block('air'),block('water')],[[9,0,14,1],[3,0,5,1]]));
 const changes=[[Buffer.from('~local_player'),player],[marker,special],[removed],[Buffer.from('opaque'),Buffer.alloc(67000,5)]];
 if(!logsOnly){
  const rows=data.map(([k,v],i)=>[internal(k,i+1),v]).sort((a,b)=>Buffer.compare(a[0],b[0]));
  const ldb=table(rows,codec);
  files[base+'000001.ldb']=ldb;
  files[base+'000002.ldb']=Buffer.from('unused table');
  files[base+'000002.log']=Buffer.from('abandoned log');
  files[base+'CURRENT']=Buffer.from('MANIFEST-000004\n');
  files[base+'MANIFEST-000004']=journal(cat(b(2,3,7,0,1),variable(ldb.length),field(rows[0][0]),field(rows.at(-1)[0])));
  if(damage==='table')ldb[13]^=1;
  if(damage==='manifest')delete files[base+'MANIFEST-000004'];
 }
 const log=batch(500,logsOnly?[...data,...changes]:changes);
 if(damage==='log')log[33004]^=1;
 files[base+'000003.log']=log;
 if(damage==='level')files[prefix+'level.dat'][8]=0;
 return Buffer.from(zipSync(files,{level:prefix?6:0}));
};
