/* Build a screen-only TrueType face from the editor's local bitmap sources.
   The texture pixels never enter themes, project files or the app bundle. */
(()=>{
'use strict';
const C=window.CoverStudio;
// An 80-unit em gives both ten-unit Minecraft text and sixteen-row Unifont
// integer grid coordinates. Keep the seven-pixel capital letters on the baseline.
function pixels(ch){
 if(ch<='\x7e'&&C.tex('font/ascii')){
  const {tile,width}=C.pixelGlyph(ch);
  const rgba=tile.getContext('2d').getImageData(0,0,8,8).data,rows=new Uint8Array(8);
  for(let i=0;i<64;i++)if(rgba[i*4+3]>64)rows[i>>3]|=128>>(i%8);
  if(ch===' '||rows.some(Boolean))return {bits:8,rows,step:8,top:56,advance:8*(width+1)};
 }
 const bitmap=C.bitmapRows(ch);
 if(bitmap)return {...bitmap,step:5,top:65,advance:5*bitmap.bits};
}
function words(...values){
 const v=new DataView(new ArrayBuffer(values.length*2));
 values.forEach((n,i)=>v.setUint16(i*2,n));
 return new Uint8Array(v.buffer);
}
function outline({bits,rows,step,top,advance}){
 // One clockwise rectangular contour per solid horizontal run. Coordinates
 // in a simple TrueType glyph are deltas, with all x values preceding y.
 const xx=[],yy=[];
 let left=advance,right=0,low=top,high=-16;
 for(let y=0;y<rows.length;y++){
  const filled=x=>x<bits&&(rows[y]&(1<<(bits-1-x)));
  for(let x=0;x<bits;){
   if(!filled(x)){x++;continue}
   const x0=x*step,y1=top-y*step;
   while(filled(x))x++;
   const x1=x*step,y0=y1-step;
   xx.push(x0,x1,x1,x0);yy.push(y1,y1,y0,y0);
   left=Math.min(left,x0);right=Math.max(right,x1);low=Math.min(low,y0);high=Math.max(high,y1);
  }
 }
 const count=xx.length/4;
 if(!count)return {data:new Uint8Array(),left:0};
 const data=new Uint8Array(12+22*count),view=new DataView(data.buffer);
 data.set(words(count,left,low,right,high));
 for(let i=0;i<count;i++)view.setUint16(10+i*2,4*i+3);
 const start=12+2*count;
 data.fill(1,start,start+xx.length); // on-curve points, no hinting instructions
 let offset=start+xx.length;
 for(const axis of [xx,yy]){
  let prev=0;
  for(const point of axis){view.setInt16(offset,point-prev);offset+=2;prev=point}
 }
 return {data,left};
}
function directorySize(count,unit){
 const power=Math.floor(Math.log2(count)),size=unit*(1<<power);
 return [count*unit,size,power,count*unit-size];
}
function characterMap(codes){
 // Windows Unicode BMP, format 4. Glyph zero is reserved for missing text.
 const ends=[...codes,65535],n=ends.length;
 return words(0,1,3,1,0,12,4,16+8*n,0,...directorySize(n,2),...ends,0,...ends,
  ...codes.map((code,i)=>i+1-code),1,...new Array(n).fill(0));
}
function names(){
 const entries=[],text=[];
 for(const [id,label] of [[1,'ATHPixelUI'],[2,'Regular'],[4,'ATHPixelUI Regular'],[6,'ATHPixelUI-Regular']]){
  entries.push(3,1,0x409,id,label.length*2,text.length*2);
  for(const ch of label)text.push(ch.charCodeAt(0));
 }
 return words(0,entries.length/6,6+2*entries.length,...entries,...text);
}
function assemble(tables){
 const tags=Object.keys(tables).sort(),n=tags.length,padded=length=>(length+3)&~3;
 let at=12+16*n;
 const bytes=new Uint8Array(at+tags.reduce((sum,k)=>sum+padded(tables[k].length),0));
 const view=new DataView(bytes.buffer);
 function sum(start,end){
  let value=0;
  for(let i=start;i<end;i+=4)value+=view.getUint32(i);
  return value;
 }
 const [,search,selector,shift]=directorySize(n,16);
 bytes.set(words(1,0,n,search,selector,shift));
 let correction;
 for(const [i,tag] of tags.entries()){
  const data=tables[tag],entry=12+16*i;
  for(let j=0;j<4;j++)bytes[entry+j]=tag.charCodeAt(j);
  bytes.set(data,at);
  if(tag==='head')correction=at+8;
  view.setUint32(entry+4,sum(at,at+data.length));
  view.setUint32(entry+8,at);view.setUint32(entry+12,data.length);
  at+=padded(data.length);
 }
 view.setUint32(correction,0xb1b0afba-sum(0,bytes.length));
 return bytes;
}
function build(){
 // Include the UI vocabulary once. Other scripts, emoji and unfamiliar
 // user names continue through the browser's normal font fallback.
 const labels=['：',...Object.keys(C.englishLabels),...Object.values(window.VanillaLabels||{}),
  ...C.poseCatalog.map(p=>p.name),...Object.values(C.mobs).map(m=>m[0]),...Object.values(C.particleInfo).map(p=>p.name)];
 const chars=new Set(labels.join('').match(/[\u3000-\u9fff\uff01-\uff60]/g));
 for(let i=32;i<=126;i++)chars.add(String.fromCharCode(i));
 const codes=[],shapes=[],metrics=[40,0],offsets=[0,0];
 let length=0;
 for(const ch of [...chars].sort()){
  const source=pixels(ch);
  if(!source)continue;
  const {data,left}=outline(source);
  codes.push(ch.charCodeAt(0));shapes.push(data);
  metrics.push(source.advance,left);length+=data.length;offsets.push(length);
  if(codes.length===8188)break; // Format 4 length = 16 + 8 * (codes.length + 1).
 }
 const count=codes.length+1,glyf=new Uint8Array(length),loca=new Uint8Array(offsets.length*4);
 const view=new DataView(loca.buffer);
 offsets.forEach((start,i)=>view.setUint32(4*i,start));
 shapes.forEach((shape,i)=>glyf.set(shape,offsets[i+1]));
 // Shared metrics: 80 units per em, 65 above the baseline, 15 below.
 // A 16x16 checkerboard has at most 128 runs, with four points per run.
 return assemble({
  head:words(1,0,1,0,0,0,0x5f0f,0x3cf5,3,80,0,0,0,0,0,0,0,0,0,-15,80,65,0,8,2,1,0),
  hhea:words(1,0,65,-15,0,80,0,0,80,1,0,0,0,0,0,0,0,count),
  maxp:words(1,0,count,512,128,0,0,1,0,0,0,0,0,0,0,0),
  'OS/2':words(0,44,400,5,0,52,52,0,12,52,52,0,36,4,20,0,0,0,0,0,0,
   0,1,0x0800,0,0,0,0,0,0x4154,0x484e,64,codes[0],codes.at(-1),65,-15,0,65,15),
  post:words(3,0,0,0,-8,4,0,0,0,0,0,0,0,0,0,0),
  name:names(),cmap:characterMap(codes),glyf,loca,hmtx:words(...metrics)
 });
}
let loading;
C.preparePixelUI=()=>{
 if(document.documentElement.dataset.uiType!=='pixel'||!C.pack||!window.FontFace)return;
 loading??=Promise.resolve().then(async()=>{
  const face=await new FontFace('ATHPixelUI',build(),{weight:'100 900'}).load();
  document.fonts.add(face);
 }).catch(()=>{/* Keep the interface usable with the system stack. */});
 return loading;
};
})();
