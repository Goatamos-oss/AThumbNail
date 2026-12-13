'use strict';
// Build the landing-page playground from the editor. Every figure includes
// its own contact shadow. Render past the canvas edge so a partly cropped
// player can move back into frame without revealing a straight cut.
const ids=['P001','S001','F017','T046'];
async function render(id){
 const C=window.CoverStudio;
 const original=C.template(id),width=1280,height=720;
 const [photo]=await Promise.all([C.loadBackdrop(original),C.prepareActors(original)]);
 if(C.vanilla.missing().length)throw Error('Missing Vanilla material');
 const result={id,layers:[],actors:[],files:{}};
 const path=file=>'studio/'+id+'/'+file+'.webp';
 function store(name,canvas,quality=.915){
  result.files[name]=canvas.toDataURL('image/webp',quality);
  return name;
 }
 const stage=C.canvas(width,height);
 const front=original.fx.filter(f=>!f.behind);
 const illumination=(s,on)=>{
  if(on)return;
  s.fx=[];
  Object.assign(s.light,{source:'sun',angle:45,elevation:60,contrast:100,saturation:95,bloom:0,
   vignette:0,tint:'#ffffff',fill:'#ffffff',specular:0,shadow:6,bounce:0,key:54,ambient:61});
  for(const a of s.actors){
   a.glint=false;a.rim=0;
   for(const hand of Object.values(a.hands))Object.assign(hand,{glint:false,halo:0});
  }
 };
 const order=[...original.actors].sort((a,b)=>a.y-b.y);
 // Keep the flare at the actual projected contact point. The template's
 // effect coordinates can be relative to two separately editable actors.
 const pair=original.fx.find(f=>f.visible&&f.bind&&f.pair);
 let anchors=null;
 if(pair){
  anchors=C.drawCover(stage,original,photo,width).anchors;
  result.tips=order.map(a=>{
   const p=anchors.get(a.id)?.[a.id===pair.bind?pair.anchor:pair.pairAnchor];
   if(!p)throw Error('Missing effect target '+a.id);
   return p.slice(0,2);
  });
 }
 const assigned=f=>order.reduce((p,q)=>Math.abs(p.x-f.x)<Math.abs(q.x-f.x)?p:q).id;
 for(const mask of [0,2,4,6]){
  const s=C.template(id);
  s.actors.forEach(a=>a.visible=false);
  s.army.show=!!(mask&2);
  if(!s.army.show)s.labels=s.labels.filter(l=>!l.id.startsWith('mob-'));
  // Item glows in the three-person shot must travel with the actors.
  s.fx=s.fx.filter(f=>id!=='T046'&&f.behind&&!f.bind);
  illumination(s,mask&4);
  C.drawCover(stage,s,photo,width);
  const key=id==='P001'?'layers/'+mask+'.webp':path(String(mask));
  result.layers[mask/2]=store(key,stage,.904);
 }
 for(const a of order){
  const art={id:a.id,pivot:[a.x,Math.min(a.y,710)],poses:[]};
  const pad=id==='P001'?305:54;
  for(const lit of [false,true]){
   const scene=C.template(id);
   for(const actor of scene.actors)actor.visible=actor.id===a.id;
   scene.army.show=false;scene.labels=[];
   scene.fx=scene.fx.filter(f=>!f.bind&&(id==='T046'||(pair&&!f.behind))&&assigned(f)===a.id);
   illumination(scene,lit);
   const grade={...scene.light};
   // The neutral background is transparent. Keep actor lighting, ledge
   // clipping and feet in the desktop renderer's original coordinate space.
   Object.assign(scene.light,{contrast:100,saturation:100,bloom:0,vignette:0,upperFade:0,lowerFade:0});
   const w=width+pad*2,h=height+pad*2,img=C.canvas(w,h);
   const g=img.getContext('2d',{willReadFrequently:true});
   g.translate(pad,pad);
   const frame=C.drawCover({width,height,getContext:()=>g},scene,C.canvas(width,height),width);
   g.resetTransform();C.gradeCover(g,w,h,grade);
   const box=frame.boxes.find(v=>v.uid===a.id);
   if(!box)throw Error('Missing player '+a.id);
   art.box=[box.x-box.w/2,box.y-box.h/2,box.w,box.h].map(Math.round);
   const pixels=g.getImageData(0,0,w,h).data;
   let x0=w,y0=h,x1=0,y1=0;
   for(let y=0;y<h;y++)for(let x=0,i=(y*w)*4+3;x<w;x++,i+=4){
    if(pixels[i]<3)continue;
    x0=Math.min(x,x0);y0=Math.min(y,y0);
    x1=Math.max(x,x1);y1=Math.max(y,y1);
   }
   if(x1<=x0||y1<=y0||pixels[3]>100)throw Error('Invalid transparent layer '+id);
   const sprite=C.canvas(x1-x0+1,y1-y0+1);
   sprite.getContext('2d').drawImage(img,-x0,-y0);
   const src=store(path(a.id+(lit?'-lit':'')),sprite,.956);
   art.poses.push({src,x:x0-pad,y:y0-pad});
  }
  result.actors.push(art);
 }
 if(id!=='T046'&&front.length){
  function overlay(name,behind){
   const veil=C.canvas(width,height),ctx=veil.getContext('2d');
   for(const f of original.fx)if(f.visible&&!!f.behind===behind&&(!pair||f.bind)){
    const fx=C.resolvedFx(f,anchors);
    if(!fx)throw Error('Missing preview effect anchor '+f.id);
    C.renderLayer(ctx,fx,fx.x,fx.y,1);
   }
   return store(path(name),veil,.946);
  }
  if(pair)result.backlight=overlay('backlight',true);
  result.veil=overlay('veil',false);
 }
 // Keep the first paint and the accessible non-canvas preview independent
 // from JavaScript. The full stills also provide a fallback on a weak link.
 if(id==='P001'){
  for(const mask of [1,3,5,7]){
   const s=C.template(id);s.army.show=!!(mask&2);
   illumination(s,mask&4);
   C.drawCover(stage,s,photo,width);
   store('layers/'+mask+'.webp',stage,.936);
  }
 }
 return result;
}
module.exports=async function(page,writeWebP,out){
 const scenes=[];
 for(const id of ids){
  const {files,...scene}=await page.evaluate(render,id);
  for(const [file,url] of Object.entries(files))writeWebP(file,url);
  scenes.push(scene);
  console.log(id,Object.keys(files).length,'rendered views and layers');
 }
 out('scenes.js','window.athScenes='+JSON.stringify(scenes)+';\n');
};
