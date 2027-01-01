(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform;
// A burst can contain 42 fragments. Reuse a single scratch surface for
// their premultiplied alpha, materializing individual canvases only if the
// editor subsequently needs them for a 2D cutout.
let scratch;
P.debrisTile=(raw,x,y,w,h,tint,alpha)=>{
 if(!scratch||scratch.canvas.width!==w||scratch.canvas.height!==h)scratch=C.canvas(w,h).getContext('2d');
 const g=scratch;
 g.clearRect(0,0,w,h);g.drawImage(raw.image,x,y,w,h,0,0,w,h);
 let image=g.getImageData(0,0,w,h);
 if(tint!=='#ffffff'||alpha<1){
  const p=image.data,rgb=C.rgb(tint);
  for(let j=0;j<p.length;j+=4)if(p[j+3]){
   for(let c=0;c<3;c++)p[j+c]*=rgb[c]/255;
   p[j+3]*=alpha;
  }
  g.putImageData(image,0,0);image=g.getImageData(0,0,w,h);
 }
 let canvas;
 return {p:image.data,width:w,height:h,sx:1,sy:h/w,get image(){
  if(!canvas){canvas=C.canvas(w,h);canvas.getContext('2d').putImageData(image,0,0)}
  return canvas;
 }};
};
// Hands are an overlay. Sample the pilot's cell, never the viewing camera.
// Hold the axes still relative to the wrist so merely aiming never incurs
// a new skin render for each mouse movement.
P.handLight=(d,q)=>{
 const light=d.frame?.light;
 if(light?.style!=='vanilla'||d.match===false||C.renderPrefs(d)?.environment===false)return;
 const actor=q.actor,p=q.state;
 const brightness=C.standLight(d.data,{at:p.pos,height:p.height});
 const cam={yaw:0,pitch:0,java:!!d.data.place};
 const stage=[{id:actor.id,brightness}];
 return C.localStageLight({...C.defaultLight,self:0,specular:0,occlusion:0}, {light,cam,stage},actor.id);
};
})();
