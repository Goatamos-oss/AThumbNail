/* Static Blender mesh import. Read SDNA and saved geometry only.
   Never evaluate drivers, scripts, linked libraries or modifiers. */
(()=>{
'use strict';
const C=window.CoverStudio,T=ATMesh;
// Read Blender SDNA descriptors rather than mapping the platform's C structs.
// Pointers in the file are keys into the block table only.
const utf8=new TextDecoder(),decode=b=>utf8.decode(b);
const good=(x,msg='Blender 数据不完整或格式不支持')=>{if(!x)throw Error(msg)};
function database(raw){
 const v=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),str=(i,l)=>decode(raw.subarray(i,i+l)).split('\0')[0];
 const header=str(0,20);
 good(header.startsWith('BLENDER'),'请选择 Blender 工程文件');
 const modern=header[7]==='1'&&header[8]==='7',wide=modern||header[7]==='-',le=modern||header[8]==='v';
 const n=wide?8:4;
 const u=(i)=>v.getUint32(i,le),h=i=>v.getUint16(i,le),f=i=>v.getFloat32(i,le),ptr=i=>wide?v.getBigUint64(i,le):BigInt(u(i));
 const records=[],dict=new Map();
 for(let a=modern?17:12;a+(modern?32:16+n)<=raw.length;){
  good(records.length<250000);
  const tag=str(a,4),len=modern?Number(v.getBigUint64(a+8,le)):u(a+4);
  const k=modern?a+16:a+8,addr=ptr(k),sdna=u(k+n),count=u(k+n+4),pos=k+n+8;
  good(pos+len<=raw.length);
  if(tag==='ENDB')break;
  const b={pos,tag,len,sdna,count,addr};records.push(b);if(addr)dict.set(addr,b);
  a=pos+len;
 }
 const dna=records.find(b=>b.tag==='DNA1');good(dna);
 let i=dna.pos;
 function mark(name){good(str(i,4)===name);i+=4}
 function count(){const l=u(i);i+=4;good(l<100000);return l}
 function names(tag){
  mark(tag);const t=[];
  for(let a=count();a--;){
   const j=raw.indexOf(0,i);good(j>=i&&j<dna.pos+dna.len);
   t.push(str(i,j-i));i=j+1;
  }
  i=(i+3)&~3;return t;
 }
 mark('SDNA');const keys=names('NAME'),types=names('TYPE');
 mark('TLEN');const sizes=types.map(()=>{i+=2;return h(i-2)});
 i=(i+3)&~3;mark('STRC');const schema=[],byType=new Map();
 for(let r=count();r--;){
  const t=h(i),fields=h(i+2);i+=4;
  const s={type:types[t],size:sizes[t],keys:Object.create(null)};let offset=0;
  for(let a=0;a<fields;a++){
   const code=h(i),name=keys[h(i+2)];i+=4;good(name);
   const multi=[...name.matchAll(/\[(\d+)\]/g)].reduce((a,m)=>a*Number(m[1]),1);
   const isPtr=name.includes('*'),len=(isPtr?n:sizes[code])*multi;
   const key=name.split('[')[0].replaceAll('*','');
   s.keys[key]={offset,type:types[code],isPtr,len};offset+=len;
  }
  schema.push(s);byType.set(s.type,s);
 }
 const at=(pos,type)=>({pos,s:byType.get(type)});
 const rec=(b,j=0)=>{if(!b)return null;const s=schema[b.sdna];good(s&&j>=0&&j<b.count&&s.size*(j+1)<=b.len);return {pos:b.pos+s.size*j,s}};
 const prop=(r,key)=>r?.s?.keys[key];
 const field=(r,key)=>{const d=prop(r,key);return d?at(r.pos+d.offset,d.type):null};
 const addr=(r,key)=>{const d=prop(r,key);return d?r.pos+d.offset:null};
 const ref=(r,key)=>{const p=addr(r,key);return p!=null?dict.get(ptr(p)):null};
 const num=(r,key,def=0)=>{const p=addr(r,key);if(p==null)return def;const d=prop(r,key);return d.len===1?raw[p]:d.len===2?h(p):u(p)};
 const text=(r,key)=>{const d=prop(r,key);return d?str(r.pos+d.offset,d.len):''};
 const floats=(p,l)=>Array.from({length:l},(_,i)=>f(p+i*4));
 const of=type=>records.filter(b=>schema[b.sdna]?.type===type);
 return {of,byType,rec,field,addr,ref,num,text,floats,ptr,u,h,f,n,str,dict,raw,at};
}
function inflate(raw){
 if(raw[0]===66)return raw;
 const chunks=[];let size=0;
 const add=a=>{size+=a.length;good(size<=160*1024*1024,'解压后 Blender 文件超过 160 MB');chunks.push(a)};
 const z=raw[0]===31&&raw[1]===139?new T.Gunzip(add):new T.Decompress(add);
 z.push(raw,true);
 const out=new Uint8Array(size);let i=0;
 for(const a of chunks){out.set(a,i);i+=a.length}
 return out;
}
C.readBlendMeshes=(input,emit,warnings)=>{
 const db=database(inflate(new Uint8Array(input)));
 const {of,ref,num,field,addr,rec,dict,ptr,floats,h,u,raw,text,n}=db;
 const cache=new Map();
 const label=r=>text(field(r,'id'),'name').slice(2);
 function material(b){
  if(cache.has(b))return cache.get(b);
  const mat=rec(b),name=label(mat)||'Material',p=addr(mat,'r');
  const color=p==null?'#bbbbbb':new T.Color(...floats(p,3)).getStyle();
  const out={name,color};
  cache.set(b,out);
  const tree=rec(ref(mat,'nodetree'));
  let node=rec(ref(field(tree,'nodes'),'first'));
  for(let i=0;node&&i<512;i++,node=rec(ref(node,'next'))){
   const image=ref(node,'id');if(image?.tag!=='IM')continue;
   const src=rec(image),item=rec(ref(field(src,'packedfiles'),'first'));
   out.filename=text(src,'filepath')||text(src,'name')||label(src);
   const packed=rec(ref(src,'packedfile')||ref(item,'packedfile')),data=ref(packed,'data'),size=num(packed,'size');
   if(data&&size>0&&size<=data.len&&size<=16777216){
    const start=data.pos,type=raw[start]===137?'image/png':raw[start]===255?'image/jpeg':db.str(start+8,4)==='WEBP'?'image/webp':'';
    if(type)out.file=new Blob([raw.subarray(start,start+size)],{type});
   }
   out.color='#ffffff';break;
  }
  return out;
 }
 function layers(mesh,...keys){
  const data=keys.map(x=>field(mesh,x)).find(Boolean);
  const array=ref(data,'layers'),list=[];
  if(array)for(let j=0;j<Math.min(1024,num(data,'totlayer'),array.count);j++){
   const l=rec(array,j),data=ref(l,'data');if(data)list.push({data,name:text(l,'name'),type:num(l,'type')});
  }
  return (name,type)=>list.find(x=>x.name===name)?.data||list.find(x=>x.type===type)?.data;
 }
 const idx=(block,i,stride)=>{good(block&&i>=0&&(i+1)*stride<=block.len);return block.pos+i*stride};
 const transform=obj=>{
  const offset=addr(obj,'obmat')??addr(obj,'object_to_world');
  if(offset!=null){const m=new T.Matrix4().fromArray(floats(offset,16));if(m.elements[15]===1)return m}
  const v=(key,def)=>addr(obj,key)==null?def:floats(addr(obj,key),3);
  const [x,y,z]=v('rot',[0,0,0]),sx=Math.sin(x),cx=Math.cos(x),sy=Math.sin(y),cy=Math.cos(y),sz=Math.sin(z),cz=Math.cos(z);
  const mat=new T.Matrix4().set(cz*cy,cz*sy*sx-sz*cx,cz*sy*cx+sz*sx,0,sz*cy,sz*sy*sx+cz*cx,sz*sy*cx-cz*sx,0,-sy,cy*sx,cy*cx,0,0,0,0,1);
  mat.scale(new T.Vector3(...v('size',v('scale',[1,1,1]))));mat.setPosition(...v('loc',[0,0,0]));return mat;
 };
 let budget=0;
 for(const b of of('Object')){
  const obj=rec(b),block=ref(obj,'data');
  if(num(obj,'type')!==1||block?.tag!=='ME'||num(obj,'visibility_flag')&4)continue;
  const mesh=rec(block),nv=num(mesh,'verts_num')||num(mesh,'totvert'),nf=num(mesh,'faces_num')||num(mesh,'totpoly'),nl=num(mesh,'corners_num')||num(mesh,'totloop');
  if(!nv||!nf)continue;
  budget+=nv+nf+nl;good(budget<2500000,'Blender 网格过大，请先简化');
  const verts=layers(mesh,'vert_data','vdata'),faces=layers(mesh,'face_data','pdata'),corners=layers(mesh,'corner_data','ldata');
  const pos=verts('position'),legacy=verts(null,0)||ref(mesh,'mvert');
  const loops=corners('.corner_vert'),oldLoops=corners(null,26)||ref(mesh,'mloop');
  const offsets=ref(mesh,'face_offset_indices')||ref(mesh,'poly_offset_indices'),poly=faces(null,25)||ref(mesh,'mpoly');
  const uv=corners('UVMap',16)||corners(null,49),indices=faces('material_index'),materials=ref(mesh,'mat');
  if(!(pos||legacy)||!(loops||oldLoops)||!(offsets||poly)){warnings.add('跳过未保存多边形的网格。');continue}
  const matrix=transform(obj),points=new Map();
  const corner=i=>{
   good(i<nl);
   const k=loops?u(idx(loops,i,4)):u(idx(oldLoops,i,8));good(k<nv);
   if(!points.has(k)){
    const pt=new T.Vector3(...floats(pos?idx(pos,k,12):idx(legacy,k,Math.floor(legacy.len/nv)),3)).applyMatrix4(matrix);
    points.set(k,[pt.x,pt.z,-pt.y]);
   }
   const t=uv?floats(idx(uv,i,Math.floor(uv.len/nl)),2):[.5,.5];
   return [points.get(k),[t[0],1-t[1]]];
  };
  for(let j=0;j<nf;j++){
   const polyStart=offsets?0:idx(poly,j,12);
   const start=offsets?u(idx(offsets,j,4)):u(polyStart),end=offsets?u(idx(offsets,j+1,4)):start+u(polyStart+4);
   good(start<=end&&end<=nl&&end-start<=4096);
   if(end-start<3)continue;
   const slot=indices?u(idx(indices,j,4)):offsets?0:h(polyStart+8);
   const m=material(materials&&(slot+1)*n<=materials.len?dict.get(ptr(materials.pos+slot*n)):null);
   const contour=Array.from({length:end-start},(_,k)=>corner(start+k));
   const send=(a,b,c)=>emit(m, [a,b,c].map(k=>contour[k][0]),[a,b,c].map(k=>contour[k][1]));
   if(contour.length===3){send(0,1,2);continue}
   const normal=new T.Vector3();
   const pts=contour.map(([p])=>new T.Vector3(...p));
   for(let k=0;k<pts.length;k++)normal.add(new T.Vector3().crossVectors(pts[k],pts[(k+1)%pts.length]));
   const axis=normal.toArray().map(Math.abs),i=axis.indexOf(Math.max(...axis));
   const flat=contour.map(([p])=>new T.Vector2(p[(i+1)%3],p[(i+2)%3]));
   for(const tri of T.ShapeUtils.triangulateShape(flat,[]))send(...tri);
  }
 }
 warnings.add('读取已保存的静态网格，未计算修改器、骨骼动画和程序材质。');
};
})();
