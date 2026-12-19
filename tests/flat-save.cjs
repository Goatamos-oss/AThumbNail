'use strict';
// A small Java archive created entirely inside the test page. No personal
// saves and no downloads. Optionally include the two other dimensions.
module.exports=function flatSave(realms=false){
 const t=new TextEncoder();
 const str=s=>[0,t.encode(s).length,...t.encode(s)];
 const num=(v,bytes)=>{const a=new Uint8Array(bytes);new DataView(a.buffer)[bytes===8?'setFloat64':'setFloat32'](0,v);return [...a]};
 const tag=(name,list)=>[...str(name),...list];
 const level=fflate.gzipSync(Uint8Array.from([10,0,0,10,...tag('Data',[
  10,...tag('Player',[9,...tag('Pos',[6,0,0,0,3,...num(248,8),...num(81,8),...num(248,8)]),
   9,...tag('Rotation',[5,0,0,0,2,...num(35,4),...num(13,4)]),0]),0]),0]));
 const nbt=Uint8Array.from([10,0,0,9,...str('sections'),10,0,0,0,1,1,...str('Y'),4,
  10,...str('block_states'),9,...str('palette'),10,0,0,0,1,8,...str('Name'),...str('minecraft:grass_block'),0,0,0,0]);
 const chunk=fflate.zlibSync(nbt);
 const buf=new Uint8Array(1026*4096),v=new DataView(buf.buffer);
 for(let j=0;j<1024;j++){
  const off=(j+2)*4096;
  v.setUint32(4*j,((j+2)<<8)|1);v.setUint32(off,chunk.length+1);buf[off+4]=2;buf.set(chunk,off+5);
 }
 const mca='r.0.0.mca',members={'World/region/r.0.0.mca':buf,'World/level.dat':level,'World/poi/r.0.0.mca':new Uint8Array(0)};
 if(realms){members['World/DIM-1/region/'+mca]=buf;members['World/DIM1/region/'+mca]=buf}
 const zip=n=>new File([fflate.zipSync(members,{level:n})],'World.zip');
 const region=new File([buf],mca);
 window.fixture={buf,mca,level,region,zip};

};
