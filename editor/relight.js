/* Local dodge / burn / tint. Store brush paths in the portrait's 32-unit
   coordinate system, never a copy of a texture or of the user's canvas. */
(()=>{
'use strict';
const C=window.CoverStudio;
const maxDabs=4096,maxStrokes=96,cache=new WeakMap();
const count=list=>list.reduce((n,s)=>n+s.points.length/2,0);
const valid=strokes=>{
 if(strokes==null)return true;
 const amount=x=>Number.isFinite(x)&&x>=0&&x<=100;
 return Array.isArray(strokes)&&strokes.length<=maxStrokes&&strokes.every(s=>s&&typeof s==='object'&&
  ['light','shade','tint','erase'].includes(s.mode)&&typeof s.color==='string'&&/^#[0-9a-f]{6}$/i.test(s.color)&&
  Number.isFinite(s.size)&&s.size>=.25&&s.size<=28&&amount(s.power)&&amount(s.soft)&&
  Array.isArray(s.points)&&s.points.length>=2&&s.points.length<=maxDabs*2&&s.points.length%2===0&&
  s.points.every(n=>Number.isFinite(n)&&Math.abs(n)<=512)&&
  Object.keys(s).every(k=>['mode','color','power','soft','size','points'].includes(k)))&&count(strokes)<=maxDabs;
};
function brush(g,pts,r,soft,scale){
 // One continuous path per stroke. Opacity is independent of how many
 // pointer events a mouse or stylus sends and never piles up at a corner.
 const path=new Path2D();
 path.moveTo(pts[0],pts[1]);
 for(let i=2;i<pts.length;i+=2)path.lineTo(pts[i],pts[i+1]);
 if(pts.length===2)path.lineTo(pts[0]+.001,pts[1]);
 const filter=soft&&r*soft>.38?'blur('+Math.min(128,r*soft*.32*scale)+'px)':'none';
 C.withFilter(g,filter,ctx=>{
  ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#fff';
  ctx.lineWidth=Math.max(.67,2*r*(1-soft*.39));ctx.stroke(path);
 });
}
function apply(source,stroke,original){
 const {w,h,sc,anchors}=source,pts=stroke.points;
 const r=stroke.size*.5*sc,pad=Math.ceil(2*r+2);
 let left=w,right=0,top=h,bottom=0;
 const xy=[];
 for(let i=0;i<pts.length;i+=2){
  const x=anchors.feet[0]+pts[i]*sc,y=anchors.feet[1]+pts[i+1]*sc;
  left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  xy.push(x,y);
 }
 left=Math.max(0,Math.floor(left)-pad);top=Math.max(0,Math.floor(top)-pad);
 const width=Math.min(w,Math.ceil(right)+pad)-left,height=Math.min(h,Math.ceil(bottom)+pad)-top;
 if(width<=0||height<=0||!stroke.power)return;
 // Bound scratch storage even when a long stroke crosses an entire 4K
 // portrait or a heavily zoomed model.
 const shrink=Math.min(1,1440/Math.max(width,height));
 const mask=C.canvas(width*shrink,height*shrink),g=mask.getContext('2d');
 g.scale(mask.width/width,mask.height/height);g.translate(-left,-top);
 brush(g,xy,r,stroke.soft*.01,shrink);
 const src=source.img.getContext('2d'),frame=src.getImageData(left,top,width,height),data=frame.data;
 const coverage=g.getImageData(0,0,mask.width,mask.height).data;
 const restore=stroke.mode==='erase'?original.getContext('2d').getImageData(left,top,width,height).data:null;
 const rgb=C.rgb(stroke.color),power=stroke.power/25500;
 for(let i=0;i<data.length;i+=4){
  if(!data[i+3])continue;
  const j=shrink===1?i:4*(Math.floor((i>>2)%width*mask.width/width)+
   Math.floor(Math.floor((i>>2)/width)*mask.height/height)*mask.width);
  if(!coverage[j+3])continue;
  const a=coverage[j+3]*power;
  const luma=.213*data[i]+.715*data[i+1]+.072*data[i+2];
  for(let k=0;k<3;k++){
   const v=data[i+k],c=rgb[k];
   const target=restore?restore[i+k]:stroke.mode==='light'?v+(255-v)*(c/255):
    stroke.mode==='shade'?v*(.07+.72*c/255):luma*(.28+.99*c/255)+.17*c;
   data[i+k]=v+(target-v)*a;
  }
 }
 src.putImageData(frame,left,top);
}
function paint(sprite,strokes){
 if(!strokes?.length)return sprite;
 const signature=JSON.stringify(strokes);
 const prev=cache.get(sprite);
 if(prev?.signature===signature)return prev.result;
 const img=C.canvas(sprite.w,sprite.h),result={...sprite,img};
 img.getContext('2d').drawImage(sprite.img,0,0);
 for(const stroke of strokes)apply(result,stroke,sprite.img);
 // A preview must never change the source portrait, its alpha map, a
 // depth sample or another layer using the same character.
 cache.set(sprite,{signature,result});return result;
}
const preview=(sprite,strokes,active)=>{
 const last=paint(sprite,strokes);
 if(!active)return last;
 const img=C.canvas(sprite.w,sprite.h),result={...sprite,img};
 img.getContext('2d').drawImage(last.img,0,0);
 apply(result,active,sprite.img);return result;
};
C.relight={valid,paint,preview,count,maxDabs,maxStrokes};
})();
