// Pre-flattening Java terrain -> complete Java 1.21.6 chunks. Keep only
// boundary strips between passes. No relationship to the camera's crop.
(()=>{
'use strict';
const C=window.CoverStudio,{B,L,pack}=C.javaWrite,{check,chunkIndices,readChunk}=C.worldIO;
const {column,codeOf}=C.legacyBlocks,{block,biome,known,variable,tileName}=C.javaPalette;
const {num,list}=C.javaEntities;
const version=4422,over='minecraft:overworld',dx=[0,1,0,-1],dz=[-1,0,1,0];
const key=(x,z)=>x+','+z;
const air={Name:'minecraft:air'},empty={palette:[air]};
const mixed='仅支持 1.13 之前的 Java 存档。检测到新版或混合区块，请使用原始旧存档。';
function index(bytes,r){
 check(bytes.length>=8192&&bytes.length%4096===0,'区域文件不完整');
 const header=new DataView(bytes.buffer,bytes.byteOffset,8192);
 const chunks=chunkIndices(bytes,r.x,r.z);
 const used=new Uint8Array(bytes.length/4096);
 let count=0;
 for(let j=0;j<1024;j++)if(header.getUint32(j*4))count++;
 check(count===chunks.length,'区块索引无效');
 for(const c of chunks){
  check(c.offset+c.size<=bytes.length,'区块超出文件边界');
  for(let j=c.offset/4096;j<(c.offset+c.size)/4096;j++){
   check(!used[j],'区块数据发生重叠');used[j]=1;
  }
 }
 return chunks;
}
function read(bytes,c,full){
 const tag=readChunk(bytes,c,full),root=tag.Level||tag;
 check(!(tag.DataVersion>1343||root.DataVersion>1343||root.sections||root.Status),mixed);
 check(root.xPos===c.x&&root.zPos===c.z,'区块位置与索引不一致，请先修复旧存档');
 const values=root.Blocks?column(root):root.Sections;
 check(Array.isArray(values)&&values.length<=16,'无法识别旧区块格式');
 const sections=new Array(16);
 for(const s of values){
  check(!s.Palette&&!s.BlockStates&&!s.block_states,mixed);
  check(Number.isInteger(s.Y)&&s.Y>=0&&s.Y<16&&!sections[s.Y],'区块高度重复或超出 0–255');
  check(s.Blocks instanceof Uint8Array&&s.Blocks.length===4096,'旧方块数组已损坏');
  for(const src of [s.Add,s.Data])if(src!=null)check(src instanceof Uint8Array&&src.length===2048,'旧方块附加数据已损坏');
  sections[s.Y]=s;
 }
 return {root,sections};
}
function boundary(input,budget){
 const result=[];
 input.sections.forEach((s,y)=>{
  let edge;
  for(let h=0;h<16;h++)for(let a=0;a<16;a++){
   for(let side=0;side<4;side++){
    const i=(h<<8)+(side===0?a:side===1?(a<<4)+15:side===2?240+a:a<<4);
    const code=codeOf(s,i);
    if(!(code>>>4))continue;
    if(!edge){
     check((budget.bytes+=2048)<=128*1048576,'地图边界缓存超过 128 MiB，请先裁剪存档');
     edge=result[y]=new Uint16Array(1024);
    }
    edge[(side<<8)+(h<<4)+a]=code;
   }
  }
 });
 return result;
}
function biomes(root,dim){
 const palette=[],row=new Uint8Array(64),ids=new Map();
 for(let j=0;j<16;j++){
  const counts=new Map();
  let winner,top=0;
  for(let dz=0;dz<4;dz++)for(let dx=0;dx<4;dx++){
   const at=((j&3)<<2)+dx+(((j&12)+dz)<<4);
   const b=biome(root.Biomes?.[at],dim),n=(counts.get(b)||0)+1;
   counts.set(b,n);if(n>top){top=n;winner=b}
  }
  if(!ids.has(winner)){ids.set(winner,palette.length);palette.push(winner)}
  for(let h=0;h<4;h++)row[j+16*h]=ids.get(winner);
 }
 return {palette,data:pack(row,palette.length,1)};
}
function convert(input,c,dim,edges,stats,model){
 const {root,sections}=input;
 const minY=dim===over?-4:0,endY=dim===over?20:16;
 const neighbours=dx.map((x,j)=>edges.get(key(c.x+x,c.z+dz[j])));
 const result=[],tiles=[],tileMap=new Map(),regionBiome=biomes(root,dim);
 const local=(x,y,z)=>(y<<8)|((z&15)<<4)|(x&15);
 for(const t of list(root.TileEntities)){
  if(!Number.isInteger(t?.x)||!Number.isInteger(t.y)||!Number.isInteger(t.z)||
     (t.x>>4)!==c.x||(t.z>>4)!==c.z||t.y<0||t.y>=256){stats.details++;continue}
  tileMap.set(local(t.x,t.y,t.z),t);
 }
 let at=0,sy=0;
 const near=d=>{
  const x=at&15,z=(at>>4)&15,h=at>>8;
  if(d>=4){
   const y=(sy<<4)+h+(d===4?-1:1),plane=sections[y>>4];
   return plane?codeOf(plane,((y&15)<<8)|(at&255)):0;
  }
  const nx=x+dx[d],nz=z+dz[d];
  if(nx>=0&&nx<16&&nz>=0&&nz<16)return codeOf(sections[sy],(h<<8)+(nz<<4)+nx);
  const edge=neighbours[d]?.[sy];
  return edge?edge[(((d+2)&3)<<8)+(h<<4)+(d&1?z:x)]:0;
 };
 for(sy=minY;sy<endY;sy++){
  const section={Y:B(sy),biomes:regionBiome,block_states:empty};
  result.push(section);
  const s=sections[sy];if(!s)continue;
  const palette=[air],cells=new Uint16Array(4096),lookup=new Map();
  let airCount=0;
  for(at=0;at<4096;at++){
   const code=codeOf(s,at),id=code>>>4;
   if(!id){airCount++;continue}
   stats.blocks++;
   if(!known(id))stats.unknownBlocks++;
   const pos=(sy<<12)+at,t=tileMap.get(pos);
   if(t)tileMap.delete(pos);
   if(tileName[id])tiles.push(model.tile(id,t,c.x*16+(at&15),pos>>>8,c.z*16+((at>>4)&15)));
   else if(t&&id!==25&&id!==140)stats.details++;
   let token=code,entry;
   if(variable(id)){entry=block(code,near,t);token=JSON.stringify(entry)}
   let v=lookup.get(token);
   if(v==null){v=palette.length;lookup.set(token,v);palette.push(entry||block(code,near,t))}
   cells[at]=v;
  }
  if(!airCount){
   palette.shift();
   for(let j=0;j<4096;j++)cells[j]--;
  }
  if(palette.length>1||!airCount)section.block_states={palette,data:pack(cells,palette.length)};
 }
 stats.details+=tileMap.size;
 const ents=[];
 for(const src of list(root.Entities)){
  const next=model.person(src);
  if(next)ents.push(next);else stats.unknownEntities++;
 }
 const blockTicks=[],fluidTicks=[];
 for(const t of list(root.TileTicks)){
  if(!Number.isInteger(t?.x)||!Number.isInteger(t.y)||!Number.isInteger(t.z)||
    (t.x>>4)!==c.x||(t.z>>4)!==c.z||t.y<0||t.y>=256){stats.details++;continue}
  const s=sections[t.y>>4];if(!s)continue;
  const code=codeOf(s,local(t.x,t.y,t.z)&4095),id=code>>>4;
  if(!id||!known(id))continue;
  const i=block(code,()=>0,null).Name;
  (id>=8&&id<=11?fluidTicks:blockTicks).push({i,x:t.x,y:t.y,z:t.z,t:num(t.t),p:num(t.p,-3,3)});
 }
 return {
  terrain:{DataVersion:version,xPos:c.x,yPos:minY,zPos:c.z,LastUpdate:0n,
   InhabitedTime:typeof root.InhabitedTime==='bigint'?root.InhabitedTime:0n,
   Status:'minecraft:full',isLightOn:false,sections:L(10,result),block_entities:L(10,tiles),
   block_ticks:L(10,blockTicks),fluid_ticks:L(10,fluidTicks),PostProcessing:L(9,[]),
   structures:{starts:{},References:{}}},
  entities:ents.length?{DataVersion:version,Position:Int32Array.of(c.x,c.z),Entities:L(10,ents)}:null
 };
}
C.javaChunks={index,read,boundary,convert,key,version,over,mixed};
})();
