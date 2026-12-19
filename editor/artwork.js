/* Same image-only handoff in the editor and the community. Only a drop,
   paste or file selection can open a file. No network or clipboard reads. */
(()=>{
'use strict';
const problem=code=>Object.assign(new Error(code),{code});
const maxBytes=1536*1024;
const asURI=blob=>new Promise((ok,no)=>{
 const reader=new FileReader();
 reader.onload=()=>ok(reader.result);
 reader.onerror=()=>no(problem('image'));
 reader.readAsDataURL(blob);
});
async function encode(source){
 const w=source.naturalWidth||source.width,h=source.naturalHeight||source.height;
 if(!w||!h||Math.min(w,h)<32)throw problem('image');
 if(w*h>50000000)throw problem('size');
 let scale=Math.min(1,1600/Math.max(w,h),Math.sqrt(1440000/(w*h)));
 const canvas=document.createElement('canvas');
 for(let i=0;i<8;i++){
  canvas.width=Math.floor(w*scale);canvas.height=Math.floor(h*scale);
  if(Math.min(canvas.width,canvas.height)<32)throw problem('image');
  const g=canvas.getContext('2d');
  g.imageSmoothingQuality='high';g.drawImage(source,0,0,canvas.width,canvas.height);
  const blob=await new Promise(ok=>canvas.toBlob(ok,'image/png'));
  if(!blob)throw problem('image');
  if(blob.size<=maxBytes)return {image:await asURI(blob),w:canvas.width,h:canvas.height,blob};
  scale*=Math.min(.9,Math.sqrt(maxBytes/blob.size)*.98);
 }
 throw problem('size');
}
async function fromFile(file){
 if(!file?.size)throw problem('image');
 if(file.size>32*1024*1024)throw problem('size');
 // Clipboard and Explorer transfers can have an empty MIME type. Inspect
 // the actual raster header before creating a URL, then decode and redraw it.
 const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
 const magic=String.fromCharCode(...bytes);
 const mime=magic.startsWith('\x89PNG\r\n\x1a\n')?'image/png':magic.startsWith('\xff\xd8\xff')?'image/jpeg':
  magic.startsWith('RIFF')&&magic.slice(8)==='WEBP'?'image/webp':'';
 if(!mime)throw problem('image');
 const data=file.slice(0,file.size,mime);
 if(typeof createImageBitmap==='function'){
  let bitmap;
  try{bitmap=await createImageBitmap(data)}catch{throw problem('image')}
  try{return await encode(bitmap)}finally{bitmap.close()}
 }
 const url=URL.createObjectURL(data),img=new Image();
 try{
  img.src=url;
  try{await img.decode()}catch{throw problem('image')}
  return await encode(img);
 }finally{URL.revokeObjectURL(url)}
}
function title(file){
 const plain=(file.name||'').split(/[/\\]/).pop().replace(/\.[^.]+$/,'').replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,'').trim();
 // Do not propose a machine-generated or personally identifying file name.
 if(!plain||plain.length>48||/@|\d{7}|[0-9a-f]{8}-[0-9a-f-]{15}/i.test(plain)||
  /^(?:image|screenshot|screen[ _-]?shot|微信图片|屏幕截图|截图|pasted|untitled|clipboard|img|dsc|未命名)(?:[\W\d_]|$)/i.test(plain))return '';
 return plain;
}
function bind(zone,accept,signal){
 const listen=(name,fn)=>document.addEventListener(name,fn,{signal,capture:true});
 let depth=0;
 const inside=()=>zone.isConnected&&![...document.querySelectorAll('dialog[open]')].some(d=>!d.contains(zone));
 const clear=()=>{depth=0;zone.classList.remove('is-dragging')};
 const drop=e=>inside()&&e.dataTransfer?.types.includes('Files');
 listen('dragenter',e=>{
  if(drop(e)){e.preventDefault();depth++;zone.classList.add('is-dragging')}
 });
 listen('dragover',e=>{
  if(drop(e)){e.preventDefault();e.dataTransfer.dropEffect='copy'}
 });
 listen('dragleave',()=>{if(--depth<=0)clear()});
 listen('drop',e=>{
  clear();if(!drop(e))return;
  e.preventDefault();e.stopPropagation();
  accept([...e.dataTransfer.files],'drop');
 });
 listen('paste',e=>{
  if(!inside())return;
  const files=Array.from(e.clipboardData?.files||[]).filter(f=>f.type.startsWith('image/')||!f.type);
  if(!files.length)return;
  e.preventDefault();e.stopPropagation();accept(files,'paste');
 });
 window.addEventListener('blur',clear,{signal});
}
window.ATHArtwork=Object.freeze({encode,fromFile,title,bind});
})();
