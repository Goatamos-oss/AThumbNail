/* Still photography passes. The canvas, output camera and final export
   all use the same normalized film plane, before the platform crop. */
(()=>{
'use strict';
const C=window.CoverStudio,{clamp}=C,rad=Math.PI/180;
const limits={x:[0,1280],y:[0,720],strength:[0,100],radius:[0,100],feather:[0,100],angle:[-180,180],fringe:[0,100]};
C.newLensFX=source=>({mode:'spin',scope:'scene',x:640,y:360,strength:18,radius:32,feather:58,angle:0,fringe:0,...source});
C.validLensFX=s=>s==null||typeof s==='object'&&!Array.isArray(s)&&
 ['off','spin','zoom','pan','tilt'].includes(s.mode)&&['background','scene','frame'].includes(s.scope)&&
 Object.entries(limits).every(([k,[a,b]])=>Number.isFinite(s[k])&&s[k]>=a&&s[k]<=b)&&
 Object.keys(s).every(k=>Object.hasOwn(limits,k)||k==='mode'||k==='scope');
C.lensActive=s=>!!s&&!!(s.fringe||s.mode!=='off'&&s.strength);
// A dolly zoom translates the eye along its optical axis. Matching the
// change of forward depth with the change of focal length keeps the entire
// subject plane fixed, including off-axis subjects, lens shift and roll.
C.dollyZoom=(opt,depth,percent)=>{
 if(!Number.isFinite(depth)||depth<.1||depth>4096||!Number.isFinite(percent))throw Error('请先选择镜头前方的主体');
 const camera=C.orbitCamera(opt),next=structuredClone(opt);
 const f=clamp(camera.f*(1+clamp(percent,-80,240)/100),Math.min(camera.f,208),Math.max(camera.f,5890));
 const ratio=f/camera.f;
 if(!percent||ratio===1)return {opt:next,depth,ratio:1,travel:0};
 const axis=C.unprojectPoint(camera,camera.shift[0],camera.shift[1],1).map((n,i)=>n-camera.pos[i]);
 const travel=depth*(1-ratio);
 next.f=f;
 if(opt.fly||opt.eye||!opt.distance){
  next.at=camera.pos.map((n,i)=>n+travel*axis[i]);
  next.eye=false;next.fly=true;next.distance=0;next.orbit=depth*ratio;
  if(next.borders)next.at.forEach((n,i)=>{
   next.borders[2*i]=Math.min(next.borders[2*i],n);
   next.borders[2*i+1]=Math.max(next.borders[2*i+1],n);
  });
 }else{
  next.at=camera.pos.map((n,i)=>n+depth*axis[i]);
  next.distance=depth*ratio;
 }
 return {opt:next,depth:depth*ratio,ratio,travel};
};
function buffer(w,h){
 return C.canvas(w,h).getContext('2d',{willReadFrequently:true});
}
// Mirror only the edges a transformed frame can expose. This avoids black
// wedges or a forced crop when the rotation centre is close to a corner.
function reflected(g,src){
 const w=src.width,h=src.height,m=g.getTransform().inverse();
 const corners=[[0,0],[w,0],[w,h],[0,h]].map(([x,y])=>[m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f]);
 const i0=corners.some(p=>p[0]<0)?-1:0,i1=corners.some(p=>p[0]>w)?1:0;
 const j0=corners.some(p=>p[1]<0)?-1:0,j1=corners.some(p=>p[1]>h)?1:0;
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
  g.save();g.translate(i===1?2*w:0,j===1?2*h:0);g.scale(i?-1:1,j?-1:1);
  g.drawImage(src,0,0);g.restore();
 }
}
function exposure(src,opt,x,y,k,fast){
 const {mode,angle,strength}=opt,w=src.width,h=src.height;
 const distance=Math.hypot(Math.max(w-x,x),Math.max(h-y,y));
 const span=strength*({spin:.36*rad,pan:1.35*k,zoom:.0054})[mode];
 const travel=mode==='pan'?span:span*distance;
 const passes=clamp(Math.ceil(Math.log2(travel/(fast?2.8:1.1))),2,fast?6:11);
 const a=buffer(w,h),b=buffer(w,h),dx=Math.cos(angle*rad),dy=Math.sin(angle*rad);
 // Convolve pairs of adjacent shutter samples in log2(N) passes. Opposite
 // samples surround the original framing. Neither passes through zero zoom.
 for(let i=0;i<passes;i++){
  const g=i%2?b:a;
  g.resetTransform();g.clearRect(0,0,w,h);
  for(const sign of [-1,1]){
   const q=sign*span/(4<<i);
   g.resetTransform();g.globalAlpha=sign<0?1:.5;
   if(mode==='pan')g.translate(q*dx,q*dy);
   else{
    g.translate(x,y);
    if(mode==='spin')g.rotate(q);else g.scale(Math.exp(q),Math.exp(q));
    g.translate(-x,-y);
   }
   reflected(g,src);
  }
  src=g.canvas;
 }
 const last=passes%2?a:b;
 last.globalAlpha=1;last.resetTransform();
 return last;
}
function tilt(src,sigma){
 const w=src.width,h=src.height,r=Math.ceil(sigma*3);
 const padded=buffer(w+2*r,h+2*r),g=buffer(w,h);
 padded.translate(r,r);
 for(const j of [-1,0,1])for(const i of [-1,0,1]){
  padded.save();padded.translate(i===1?2*w:0,j===1?2*h:0);padded.scale(i?-1:1,j?-1:1);
  padded.drawImage(src,0,0);padded.restore();
 }
 g.filter='blur('+sigma+'px)';g.drawImage(padded.canvas,-r,-r);g.filter='none';
 return g;
}
function protect(g,fx,x,y,k){
 const r=fx.radius*3.6*k,fade=Math.max(1,fx.feather*4.2*k);
 if(!r&&!fx.feather)return;
 const band=fx.mode==='tilt',a=fx.angle*rad;
 const dx=-Math.sin(a)*(r+fade),dy=Math.cos(a)*(r+fade);
 const mask=band?g.createLinearGradient(x-dx,y-dy,x+dx,y+dy):g.createRadialGradient(x,y,r,x,y,r+fade);
 // Smooth both transitions out of the sharp region.
 for(let i=0;i<=12;i++){
  const t=i/12,color='rgba(0,0,0,'+(1-t*t*(3-2*t))+')';
  if(band){
   const q=(r+t*fade)/(2*(r+fade));mask.addColorStop(.5-q,color);mask.addColorStop(.5+q,color);
  }else mask.addColorStop(t,color);
 }
 g.save();g.globalCompositeOperation='destination-out';g.fillStyle=mask;
 g.fillRect(0,0,g.canvas.width,g.canvas.height);g.restore();
}
function fringe(g,w,h,x,y,amount){
 const src=g.getImageData(0,0,w,h),out=g.createImageData(w,h),p=src.data,d=out.data;
 const ratio=.00013*amount;
 // Keep luminance detail in the green channel and sample R/B on
 // opposite rays. Bilinear sampling makes even the first step visible.
 for(const ch of [0,2]){
  const step=ratio*(ch?-1:1);
  for(let j=0,k=0;j<h;j++){
   const row=clamp(j+(j-y)*step,0,h-1),v=Math.floor(row),f=row-v;
   const start=v*w*4+ch,end=Math.min(v+1,h-1)*w*4+ch;
   for(let i=0;i<w;i++,k+=4){
    const col=clamp(i+(i-x)*step,0,w-1),u=Math.floor(col),t=col-u;
    const l=u*4,r=Math.min(u+1,w-1)*4;
    d[k+ch]=((1-t)*p[start+l]+t*p[start+r])*(1-f)+((1-t)*p[end+l]+t*p[end+r])*f;
    if(!ch){d[k+1]=p[k+1];d[k+3]=p[k+3]}
   }
  }
 }
 g.putImageData(out,0,0);
}
C.lensPass=(g,opt,fast=false)=>{
 if(!C.lensActive(opt))return;
 const src=g.canvas,w=src.width,h=src.height,k=w/1280;
 const x=opt.x*k,y=opt.y*h/720;
 g.save();g.resetTransform();g.globalAlpha=1;g.filter='none';g.globalCompositeOperation='source-over';
 try{
  if(opt.mode!=='off'&&opt.strength){
   const result=opt.mode==='tilt'?tilt(src,opt.strength*.22*k):exposure(src,opt,x,y,k,fast);
   protect(result,opt,x,y,k);g.drawImage(result.canvas,0,0);
  }
  if(opt.fringe)fringe(g,w,h,x,y,opt.fringe);
 }finally{g.restore()}
};
})();
