// Imports keep their original file ID. Shape, framing and colour are
// independent recipe fields, so a pan or a new preset never rewrites pixels.
(()=>{
'use strict';
const C=window.CoverStudio;
const ratios={source:'原图', '16:9':'16:9','4:3':'4:3','1:1':'1:1','3:4':'3:4','9:16':'9:16','21:9':'21:9',custom:'自定义'};
const blends={'source-over':'正常',multiply:'正片叠底',screen:'滤色',overlay:'叠加','soft-light':'柔光','hard-light':'强光',lighten:'变亮',darken:'变暗',difference:'差值'};
const defaults=Object.freeze({
 ratio:'source',aspect:100,zoom:100,panX:0,panY:0,fit:'cover',flipY:false,
 radius:0,border:0,ink:'#ffffff',shadow:0,shadowColor:'#080d18',soft:7,dx:0,dy:4,
 brightness:0,contrast:0,saturation:0,hue:0,blur:0,tint:0,tintColor:'#166ced',
 blend:'source-over',sampling:'auto'
});
const limits={
 aspect:[20,500],zoom:[100,600],panX:[-100,100],panY:[-100,100],radius:[0,50],border:[0,12],
 shadow:[0,100],soft:[0,30],dx:[-50,50],dy:[-50,50],brightness:[-100,100],contrast:[-100,150],
 saturation:[-100,200],hue:[-180,180],blur:[0,10],tint:[0,100]
};
const choices={ratio:ratios,fit:{cover:'裁切填满',contain:'完整显示'},blend:blends,sampling:{auto:'自动',smooth:'平滑',pixel:'像素'}};
const styles={
 card:['封面卡片',{radius:8,shadow:66,soft:6.5,dy:4.2,shadowColor:'#000000'}],
 clean:['白边相片',{radius:4,border:2.5,shadow:45,soft:6,dy:2.5}],
 glow:['霓虹灯框',{radius:6,border:1,ink:'#c7f7ff',shadow:98,shadowColor:'#2fcaff',soft:9,dy:0}],
 avatar:['圆形头像',{ratio:'1:1',radius:50,border:2.1,shadow:42,soft:5,dy:3}]
};
const frameKeys=['radius','border','ink','shadow','shadowColor','soft','dx','dy'];
const cropKeys=['ratio','aspect','zoom','panX','panY','fit'];
const gradeKeys=['brightness','contrast','saturation','hue','blur','tint','tintColor'];
const presets={original:['原色',{}],cold:['冰蓝',{tintColor:'#096cfa',tint:38,contrast:11,saturation:-24}],
 gold:['暖阳',{tintColor:'#ff903d',tint:16,brightness:5,contrast:14,saturation:12}],
 mono:['黑白',{saturation:-100,contrast:17}]};
function valid(p){
 if(!p||typeof p!=='object'||Array.isArray(p))return false;
 for(const [k,v] of Object.entries(p)){
  if(!Object.hasOwn(defaults,k))return false;
  if(Object.hasOwn(limits,k)){
   const [lo,hi]=limits[k];if(!Number.isFinite(v)||v<lo||v>hi)return false;
  }else if(Object.hasOwn(choices,k)){
   if(typeof v!=='string'||!Object.hasOwn(choices[k],v))return false;
  }else if(typeof defaults[k]==='boolean'){
   if(typeof v!=='boolean')return false;
  }else if(typeof v!=='string'||!/^#[a-f0-9]{6}$/i.test(v))return false;
 }
 return true;
}
const settings=d=>({...defaults,...d.picture});
function reset(p,keys){for(const k of keys)p[k]=defaults[k];return p}
function style(p,id){
 if(id==='reset')return reset(p,frameKeys);
 if(!Object.hasOwn(styles,id))return p;
 return Object.assign(reset(p,frameKeys),styles[id][1]);
}
function grade(p,id){return Object.hasOwn(presets,id)?Object.assign(reset(p,gradeKeys),presets[id][1]):p}
// Shareable solid swatches keep the source's logical pixel size. Avoid
// allocating e.g. 120 full-size canvases for a project of placeholders.
const swatches=new WeakMap(),sizes=new WeakMap();
C.validSwatch=p=>!!p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===3&&
 [p.w,p.h].every(n=>Number.isInteger(n)&&n>0&&n<=16384)&&p.w*p.h<=33554432&&
 typeof p.color==='string'&&/^#[0-9a-f]{6}$/i.test(p.color);
C.pictureSource=d=>{
 const p=d.placeholder;
 if(!C.validSwatch(p))return C.images.get(d.file);
 const key=[p.w,p.h,p.color].join();
 const prev=swatches.get(p);
 if(prev?.key===key)return prev.image;
 const s=Math.min(1,512/Math.max(p.w,p.h));
 const image=C.canvas(Math.max(1,Math.round(p.w*s)),Math.max(1,Math.round(p.h*s))),ctx=image.getContext('2d');
 ctx.fillStyle=p.color;ctx.fillRect(0,0,image.width,image.height);
 swatches.set(p,{key,image});sizes.set(image,{width:p.w,height:p.h});return image;
};
const original=im=>sizes.get(im)||im;
function ratio(im,p){
 if(p.ratio==='source')return original(im).width/original(im).height;
 if(p.ratio==='custom')return p.aspect/100;
 const [w,h]=p.ratio.split(':').map(Number);return w/h;
}
// Normalised pan reaches exactly the edge, independent of the original
// resolution. With contain, the same control moves the remaining margin.
function layout(im,p,w,h){
 im=original(im);
 const f=(p.fit==='contain'?Math.min:Math.max)(w/im.width,h/im.height)*p.zoom/100;
 const width=im.width*f,height=im.height*f;
 const rx=Math.abs(w-width)/2,ry=Math.abs(h-height)/2;
 const x=(w-width)/2+rx*p.panX/100,y=(h-height)/2+ry*p.panY/100;
 return {x,y,width,height,rx,ry};
}
function smooth(d,source){
 const choice=d.picture?.sampling;
 return choice==='smooth'||(choice!=='pixel'&&!d.pixelArt&&Math.max(source.width,source.height)>128);
}
function filter(p,short){
 const ops=[];
 if(p.brightness)ops.push('brightness('+(100+p.brightness)+'%)');
 if(p.contrast)ops.push('contrast('+(100+p.contrast)+'%)');
 if(p.saturation)ops.push('saturate('+(100+p.saturation)+'%)');
 if(p.hue)ops.push('hue-rotate('+p.hue+'deg)');
 if(p.blur)ops.push('blur('+Math.min(160,short*p.blur/100)+'px)');
 return ops.join(' ')||'none';
}
// The shadow stays outside this cache so changing its travel, a layer's
// opacity or the blend mode does not rerasterise the imported image.
const cache=new WeakMap();
function render(im,p,width,interpolate=true){
 const aspect=ratio(im,p);
 let w=Math.max(1,Math.ceil(width)),h=Math.max(1,Math.round(w/aspect));
 const scale=Math.min(1,6144/Math.max(w,h),Math.sqrt(10485760/(w*h)));
 w=Math.max(1,Math.round(w*scale));h=Math.max(1,Math.round(h*scale));
 const key=[w,h,interpolate,p.zoom,p.panX,p.panY,p.fit,p.flipY,p.radius,p.border,p.ink,...gradeKeys.map(k=>p[k])].join('|');
 const prior=cache.get(im);
 if(prior?.key===key)return prior.img;
 const c=C.canvas(w,h),g=c.getContext('2d'),short=Math.min(w,h);
 const area=new Path2D();
 if(p.radius)area.roundRect(0,0,w,h,p.radius*short/100);else area.rect(0,0,w,h);
 g.save();g.clip(area);g.save();
 const {x,y,width:dw,height:dh}=layout(im,p,w,h);
 g.imageSmoothingEnabled=interpolate;
 if(interpolate)g.imageSmoothingQuality='high';
 if(p.flipY){g.translate(0,h);g.scale(1,-1)}
 // Avoid a huge filtered intermediate when zooming into a panorama.
 const pad=Math.ceil(p.blur*short*.03)+1;
 const l=Math.max(-pad,x),t=Math.max(-pad,y),r=Math.min(w+pad,x+dw),b=Math.min(h+pad,y+dh);
 C.drawFiltered(g,filter(p,short),im,(l-x)*im.width/dw,(t-y)*im.height/dh,(r-l)*im.width/dw,(b-t)*im.height/dh,l,t,r-l,b-t);
 g.restore();
 if(p.tint){
  g.save();g.globalCompositeOperation='source-atop';g.fillStyle=p.tintColor;g.globalAlpha=p.tint/100;g.fillRect(0,0,w,h);g.restore();
 }
 if(p.border){
  g.lineWidth=2*p.border*short/100;g.strokeStyle=p.ink;g.lineJoin='round';g.stroke(area);
 }
 g.restore();cache.set(im,{key,img:c});return c;
}
// A replaced 3D screen keeps its physical frame. Crop the source into
// that frame, without resampling the file stored in the project.
function framed(d,p=settings(d)){
 const slot=d.panelSize;
 return slot&&p.ratio==='source'?{...p,ratio:'custom',aspect:100*slot[0]/slot[1]}:p;
}
function raster(d,width){
 const source=C.pictureSource(d);
 if(!source||!d.picture&&!d.panelSize)return source;
 const p=framed(d);
 if(![...cropKeys,...gradeKeys,'flipY','radius','border'].some(k=>p[k]!==defaults[k]))return source;
 return render(source,p,width,smooth(d,source));
}
function paint(g,d,im,w,h,k){
 const p=settings(d);
 g.imageSmoothingEnabled=smooth(d,C.pictureSource(d)||im);
 if(g.imageSmoothingEnabled)g.imageSmoothingQuality='high';
 if(p.blend!=='source-over')g.globalCompositeOperation=p.blend;
 if(p.shadow){
  const unit=Math.min(w,h)*k/100;
  g.shadowBlur=p.soft*unit;g.shadowOffsetX=p.dx*unit;g.shadowOffsetY=p.dy*unit;
  g.shadowColor=p.shadowColor+Math.round(p.shadow*2.55).toString(16).padStart(2,'0');
 }
 g.drawImage(im,-w/2,-h/2,w,h);
}
function padding(d,w,h){
 if(!d.picture?.shadow)return 0;
 const p=settings(d);
 return Math.ceil(Math.min(w,h)*(Math.max(Math.abs(p.dx),Math.abs(p.dy))+2.2*p.soft)/100)+3;
}
C.pictures={styles,presets,framed,defaults,limits,choices,cropKeys,gradeKeys,frameKeys,settings,valid,reset,style,grade,ratio,layout,smooth,render,raster,paint,padding};
})();
