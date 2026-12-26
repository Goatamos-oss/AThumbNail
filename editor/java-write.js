// NBT & Anvil output, shared by every Java world export. No source member
// names or source offsets are reused when forming an output file.
(()=>{
'use strict';
const C=window.CoverStudio,ff=window.fflate,MiB=1048576;
const marker=Symbol('nbt'),typed=(id,value)=>({[marker]:id,value});
const type=v=>v?.[marker]||(v instanceof Uint8Array?7:v instanceof Int32Array?11:
 v instanceof DataView?12:Array.isArray(v)?9:typeof v==='string'?8:typeof v==='bigint'?4:
 typeof v==='boolean'?1:typeof v==='number'?3:10);
const B=v=>typed(1,Number(v)),S=v=>typed(2,Number(v)),F=v=>typed(5,Number(v)),
 D=v=>typed(6,Number(v)),L=(id,v)=>({[marker]:9,element:id,value:v});
function encode(root){
 // Java uses modified UTF-8 (NUL and surrogate pairs differ from UTF-8).
 let a=new Uint8Array(8192),v=new DataView(a.buffer),pos=0,budget=1500000;
 const take=n=>{
  const at=pos;pos+=n;
  if(pos>12*MiB||n<0)throw Error('导出区块超出安全范围');
  if(pos>a.length){
   const next=new Uint8Array(Math.max(a.length*2,pos));
   next.set(a);a=next;v=new DataView(a.buffer);
  }
  return at;
 };
 const byte=n=>{const i=take(1);a[i]=n};
 const int=n=>{const i=take(4);v.setInt32(i,n)};
 const text=s=>{
  const i=take(2);
  for(let j=0;j<s.length;j++){
   const u=s.charCodeAt(j);
   if(u>0&&u<128)byte(u);
   else if(u<2048){byte(192|u>>6);byte(128|u&63)}
   else{byte(224|u>>12);byte(128|u>>6&63);byte(128|u&63)}
  }
  if(pos-i-2>65535)throw Error('存档内文字过长');
  v.setUint16(i,pos-i-2);
 };
 const write=(value,id,depth)=>{
  if(--budget<0||depth>72)throw Error('导出的 NBT 结构过于复杂');
  const x=value?.[marker]?value.value:value;
  let offset;
  switch(id){
   case 1:byte(+x);break;
   case 2:offset=take(2);v.setInt16(offset,x);break;
   case 3:int(x);break;
   case 4:offset=take(8);v.setBigInt64(offset,BigInt(x));break;
   case 5:offset=take(4);v.setFloat32(offset,x);break;
   case 6:offset=take(8);v.setFloat64(offset,x);break;
   case 7:case 12:{
    int(id===12?x.byteLength/8:x.byteLength);
    offset=take(x.byteLength);a.set(new Uint8Array(x.buffer,x.byteOffset,x.byteLength),offset);
    break;
   }
   case 8:text(x);break;
   case 9:{
    const mode=value.element??(x.length?type(x[0]):0);
    byte(mode);int(x.length);
    for(const item of x)write(item,mode,depth+1);
    break;
   }
   case 10:
    for(const key of Object.keys(x)){
     const item=x[key];if(item==null)continue;
     const kind=type(item);byte(kind);text(key);write(item,kind,depth+1);
    }
    byte(0);break;
   case 11:int(x.length);for(const n of x)int(n);break;
   default:throw Error('无法写入 NBT 数据');
  }
 };
 byte(10);text('');write(root,10,0);
 return a.subarray(0,pos);
}
// Since 1.16 an index never straddles a 64-bit word. Keep the big-endian
// halves as unsigned 32-bit integers rather than constructing 4096 BigInts.
function pack(indices,count,bitsMin=4){
 if(count<2)return;
 const bits=Math.max(bitsMin,Math.ceil(Math.log2(count))),per=Math.floor(64/bits);
 const v=new DataView(new ArrayBuffer(8*Math.ceil(indices.length/per)));
 for(let i=0;i<indices.length;i++){
  const n=indices[i],offset=Math.floor(i/per)*8,shift=(i%per)*bits;
  if(n>=count)throw Error('区块调色板索引越界');
  if(shift<32){
   v.setUint32(offset+4,v.getUint32(offset+4)|(n<<shift));
   if(shift+bits>32)v.setUint32(offset,v.getUint32(offset)|(n>>>(32-shift)));
  }else v.setUint32(offset,v.getUint32(offset)|(n<<(shift-32)));
 }
 return v;
}
function region(){
 const header=new Uint8Array(8192),view=new DataView(header.buffer),pieces=[header];
 let sector=2;
 return {
  add(cx,cz,tag,stamp){
   const index=((cx&31)+32*(cz&31))*4;
   if(view.getUint32(index)!==0)throw Error('地图包含重复区块');
   const raw=ff.zlibSync(encode(tag),{level:3}),n=Math.ceil((raw.length+5)/4096);
   if(n>=256||sector+n>24576)throw Error('新版区域文件过大，请先裁剪地图');
   const part=new Uint8Array(n*4096);
   view.setUint32(index,sector*256+n);view.setUint32(index+4096,stamp);
   new DataView(part.buffer).setUint32(0,raw.length+1);part[4]=2;part.set(raw,5);
   pieces.push(part);sector+=n;
  },
  write(out,name){if(sector>2)out.add(name,pieces)}
 };
}
function archive(){
 const chunks=[],seen=new Set();
 let size=0,done=false,error;
 const zip=new ff.Zip((err,block,final)=>{
  if(err){error=err;return}
  size+=block.length;
  if(size>512*MiB)throw Error('转换结果超过 512 MiB，请先裁剪地图');
  chunks.push(block);done=final;
 });
 return {
  add(name,parts){
   if(!/^(?:level\.dat|(?:(?:DIM-?1\/)?(?:region|entities)\/r\.-?\d+\.-?\d+\.mca)|playerdata\/[a-f0-9-]{36}\.dat)$/.test(name)||seen.has(name))
    throw Error('导出世界的文件名无效或重复');
   if(seen.size>30000)throw Error('导出文件数量过多');
   seen.add(name);
   const file=new ff.ZipDeflate(name,{level:1});
   zip.add(file);
   // Group small sectors to keep the ZIP stream compact.
   let batch=new Uint8Array(131072),start=0;
   for(const part of parts){
    if(part.length+start>batch.length){
     if(start)file.push(batch.subarray(0,start),false);
     start=0;
    }
    if(part.length>batch.length)file.push(part,false);
    else{batch.set(part,start);start+=part.length}
   }
   file.push(batch.subarray(0,start),true);
   if(error)throw error;
  },
  finish(){
   zip.end();if(error)throw error;
   if(!done)throw Error('未完成世界打包');
   return new Blob(chunks,{type:'application/zip'});
  }
 };
}
C.javaWrite={encode,pack,region,archive,B,S,F,D,L};
})();
