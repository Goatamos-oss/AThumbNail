/* A screen lives on its own layer. Only the visible portion of the
   composited layers below it is sampled. Never store a blurred screenshot. */
(()=>{
'use strict';
const C=window.CoverStudio,P=C.floatPlanes;
const looks={
 foldLeft:['左翼屏','Left wing','A322',[-50,-50,50,-18,50,36,-50,50],'#fff5da',2,13,7,12,0,0,23,0],
 foldRight:['右翼屏','Right wing','A322',[-50,-18,50,-50,50,50,-50,36],'#d8fbff',2,13,7,12,0,0,23,0],
 blue:['冰蓝大屏','Blue display','A291',[-45,-50,50,-50,49,50,-50,50],'#a7f0ff',6,62,10,36,0,0,24,7],
 monitor:['暗室屏幕','Studio','A274',[-50,-50,50,-17,49,42,-50,50],'#ffcfa4',5,21,4,10,0,0,41,1],
 glass:['毛玻璃','Frosted','B167',[-50,-50,50,-50,50,50,-50,50],'#dcf0ff',8,3,8,14,25,12,8,12],
 cool:['雾蓝玻璃','Blue glass','B170',[-50,-47,50,-50,48,47,-48,50],'#5488ff',22,21,12,22,32,18,27,15]
};
const shapes=['foldLeft','flat','foldRight'];
function apply(d,id){
 if(id==='flat'||id==='plain'){
  if(!d.floatPanel||!P.allowed(d))return;
  if(id==='flat')d.floatPanel.points=P.presets.flat.slice();
  else {
   const {points}=d.floatPanel;
   d.floatPanel={points,tint:'#ffffff',mix:0,glow:0,rim:0,sheen:0,glass:0,diffuse:0,thickness:0};
   if(d.picture)d.picture.radius=0;
  }
  return;
 }
 if(!Object.hasOwn(looks,id)||!P.allowed(d))return;
 const [,,,points,tint,mix,glow,rim,sheen,glass,diffuse,thickness,radius]=looks[id];
 // Perspective and surface presets share a layer but edit different fields.
 const prev=d.floatPanel;
 if(shapes.includes(id)&&prev){
  prev.points=points.slice();
  return;
 }
 d.floatPanel={points:(prev?.points||(shapes.includes(id)?points:P.presets.flat)).slice(),tint,mix,glow,rim,sheen,glass,diffuse,thickness};
 if(d.id==='file'){
  d.picture={...C.pictures.settings(d),radius};
  // An empty pane has no artwork. Its fill controls opacity, not an image's alpha.
  if(d.placeholder&&!d.file&&glass){
   d.floatPanel.glass=100;
   d.floatPanel.mix=id==='cool'?48:40;
  }
 }
}
const surface=(g,img,w,h)=>g.drawImage(img,-w/2,-h/2,w,h);
// Make a local image of the visible output area plus a 3-sigma guard.
// The copy is in device space so the background stays put through rotation,
// mirroring, corner edits, window crops, nested masks and high-DPI exports.
function backdrop(g,scene,mapped,w,h,unit,o,fast){
 const m=g.getTransform(),{width:sw,height:sh}=scene;
 const hw=(Math.abs(m.a)*w+Math.abs(m.c)*h)*.5,hh=(Math.abs(m.b)*w+Math.abs(m.d)*h)*.5;
 const blur=Math.min(216,unit*Math.hypot(m.a,m.b)*(o.diffuse??48)*.085);
 const pad=2+Math.ceil(blur*3);
 const x=Math.floor(Math.max(0,m.e-hw-2)),y=Math.floor(Math.max(0,m.f-hh-2));
 const W=Math.ceil(Math.min(sw,m.e+hw+2))-x,H=Math.ceil(Math.min(sh,m.f+hh+2))-y;
 if(W<=0||H<=0)return;
 const cw=W+2*pad,ch=H+2*pad;
 const k=Math.min(1,blur?9/blur:1,Math.sqrt((fast?490000:3600000)/(cw*ch)),3960/Math.max(cw,ch));
 const rows=Math.max(1,Math.ceil(ch*k)),cols=Math.max(1,Math.ceil(cw*k)),kx=cols/cw,ky=rows/ch;
 const plate=C.canvas(cols,rows),p=plate.getContext('2d');
 const sx=Math.max(0,x-pad),sy=Math.max(0,y-pad),u=Math.min(sw,x+W+pad),v=Math.min(sh,y+H+pad);
 const ox=pad-x,oy=pad-y;
 // Extend the last texel beyond each window edge to avoid a dark fringe.
 const spans=(a,b,offset,n)=>{
  const r=[[a,b-a,a+offset,b-a]];
  if(a+offset>0)r.push([a,1,0,a+offset]);
  if(b+offset<n)r.push([b-1,1,b+offset,n-b-offset]);
  return r;
 };
 p.scale(kx,ky);p.imageSmoothingQuality=fast?'low':'high';
 for(const [a,aw,z,zw] of spans(sx,u,ox,cw))
  for(const [b,bh,t,th] of spans(sy,v,oy,ch))
   p.drawImage(scene,a,b,aw,bh,z,t,zw,th);
 const dest=C.canvas(cols,rows),q=dest.getContext('2d');
 C.drawFiltered(q,blur?'blur('+(blur*k)+'px)':'',plate,0,0);
 q.setTransform(m.a*kx,m.b*ky,m.c*kx,m.d*ky,(m.e+ox)*kx,(m.f+oy)*ky);
 if(o.mix){
  q.fillStyle=o.tint;q.globalAlpha=o.mix*.01;q.fillRect(-w/2,-h/2,w,h);q.globalAlpha=1;
 }
 if(o.sheen){
  const shine=q.createLinearGradient(-w*.5,-h*.5,w*.28,h*.25);
  for(const [p,a] of [[0,.86],[.36,.12],[.49,.6],[.515,.08],[.85,0],[1,.12]])shine.addColorStop(p,'rgba(255,255,255,'+a+')');
  q.globalAlpha=o.sheen*.01;q.fillStyle=shine;q.fillRect(-w/2,-h/2,w,h);q.globalAlpha=1;
 }
 q.globalCompositeOperation='destination-in';surface(q,mapped,w,h);
 g.save();g.resetTransform();g.drawImage(dest,pad*kx,pad*ky,W*kx,H*ky,x,y,W,H);g.restore();
}
// The bezel is hollow. Drawing a solid glowing silhouette under a sheet
// of glass would cover precisely the detail we want the user to see.
const surrounds=new WeakMap();
function bezel(img,ink,o){
 const key=[o.thickness,o.tint,o.glow,o.rim,o.glass>0].join('|');
 const previous=surrounds.get(img);if(previous?.key===key)return previous;
 const unit=Math.min(img.width,img.height)/100;
 const depth=(o.thickness||0)*unit*.106,blur=(1+o.glow*.096)*unit,r=o.rim*.031*unit;
 const pad=Math.ceil(2+r+Math.max(depth,o.glow?blur*1.7:0));
 const canvas=C.canvas(img.width+2*pad,img.height+2*pad),g=canvas.getContext('2d');
 const stamp=(dx,dy)=>g.drawImage(ink,dx+pad,dy+pad);
 if(o.glow){
  g.save();g.shadowColor=o.tint;g.shadowBlur=blur;g.globalAlpha=o.glow*.01;stamp(0,0);g.restore();
 }
 if(depth){
  g.save();
  const side=(o.points[3]-o.points[1])>0?1:-1;
  stamp(depth*.7*side,depth);
  for(let i=Math.min(16,Math.ceil(depth));i>0;i--){
   const t=depth*i/Math.min(16,Math.ceil(depth));stamp(t*.7*side,t);
  }
  g.globalCompositeOperation='source-atop';
  const face=g.createLinearGradient(0,0,canvas.width,canvas.height);
  for(const [p,c] of [[0,'#333849'],[.3,'#0d1024'],[.6,'#4d5567'],[.75,'#121523'],[1,'#050719']])face.addColorStop(p,c+'ce');
  g.fillStyle=face;g.fillRect(0,0,canvas.width,canvas.height);g.restore();
 }
 if(r){
  g.globalAlpha=.9;
  for(let i=0;i<8;i++){
   const a=i*Math.PI*.25;stamp(Math.cos(a)*r,Math.sin(a)*r);
  }
  g.globalAlpha=1;
 }
 g.globalCompositeOperation='destination-out';g.drawImage(img,pad,pad);
 const entry={key,canvas,pad};
 surrounds.set(img,entry);return entry;
}
function finish(g,d,mapped,ink,w,h,unit,scale,fast,scene){
 const o=d.floatPanel;
 if(o.glass)backdrop(g,scene,mapped,w,h,unit,o,fast);
 if(o.glow||o.rim||o.thickness){
  const {canvas,pad}=bezel(mapped,ink,o),x=pad*w/mapped.width,y=pad*h/mapped.height;
  g.drawImage(canvas,-w/2-x,-h/2-y,w+x*2,h+y*2);
 }
 if(o.glass===100)return;
 g.save();g.globalAlpha*=1-(o.glass||0)/100;
 if(d.picture)C.pictures.paint(g,d,mapped,w,h,scale);
 else surface(g,mapped,w,h);
 g.restore();
}
function fillSlot(o){
 if(o?.glass!==100)return;
 const blue=o.tint===looks.cool[4],look=blue?looks.cool:looks.glass;
 if(o.mix===(blue?48:40))o.mix=look[5];
 o.glass=look[9];
}
C.screens={looks,shapes,apply,finish,fillSlot};
})();
