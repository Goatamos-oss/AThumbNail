// Keep the same model, mask, glow and photo controls on engines where
// assigning CanvasRenderingContext2D.filter silently does nothing.
(()=>{
'use strict';
const C=window.CoverStudio;
function canFilter(){
 const g=C.canvas(3,1).getContext('2d');
 if(!('filter' in g))return false;
 g.filter='brightness(0%)';g.fillStyle='#fff';g.fillRect(0,0,1,1);
 const p=g.getImageData(0,0,1,1).data;
 return p[0]===0&&p[3]===255;
}
const native=canFilter();
C.nativeCanvasFilter=native;

// Each of three passes has variance sigma²/3. Weight the two fractional
// edge samples so a small sigma does not jump to the next whole pixel.
// Accumulate with transparent padding, even where the source is clipped.
function box(src,dst,count,n,row,stride,r,t){
 const k=1/(2*r+1+2*t),rr=stride*r,outer=rr+stride;
 for(let y=0;y<count;y++)for(let c=0;c<4;c++){
  const start=y*row+c,end=start+n*stride;
  let sum=0;
  for(let j=start;j<end&&j<=start+rr;j+=stride)sum+=src[j];
  for(let i=start;i<end;i+=stride){
   const left=i-outer>=start?src[i-outer]:0,right=i+outer<end?src[i+outer]:0;
   dst[i]=(sum+t*(left+right))*k;
   sum+=right-(i-rr>=start?src[i-rr]:0);
  }
 }
}
function blur(p,w,h,sigma){
 if(sigma<.16)return;
 const v=sigma*sigma/3,r=Math.floor((Math.sqrt(1+12*v)-1)/2);
 const t=(v-r*(r+1)/3)*(2*r+1)/(2*((r+1)*(r+1)-v));
 const tmp=new Uint8ClampedArray(p.length);
 for(let i=0;i<p.length;i+=4){
  const a=p[i+3]/255;
  p[i]*=a;p[i+1]*=a;p[i+2]*=a;
 }
 for(let j=0;j<3;j++){
  box(p,tmp,h,w,4*w,4,r,t);
  box(tmp,p,w,h,4,4*w,r,t);
 }
 for(let i=0;i<p.length;i+=4)if(p[i+3]){
  const a=255/p[i+3];
  p[i]*=a;p[i+1]*=a;p[i+2]*=a;
 }
}
function adjust(p,kind,value){
 if(kind==='brightness'||kind==='contrast'){
  if(value===1)return;
  const offset=kind==='contrast'?(1-value)*127.5:0;
  for(let i=0;i<p.length;i+=4){
   p[i]=value*p[i]+offset;p[i+1]=value*p[i+1]+offset;p[i+2]=value*p[i+2]+offset;
  }
 }else if(kind==='saturate'){
  if(value===1)return;
  for(let i=0;i<p.length;i+=4){
   const grey=(1-value)*(.213*p[i]+.715*p[i+1]+.072*p[i+2]);
   p[i]=grey+value*p[i];p[i+1]=grey+value*p[i+1];p[i+2]=grey+value*p[i+2];
  }
 }else if(kind==='hue-rotate'){
  const angle=value*Math.PI/180,co=Math.cos(angle),s=Math.sin(angle);
  const m=[
   .213+.787*co-.213*s,.715-.715*co-.715*s,.072-.072*co+.928*s,
   .213-.213*co+.143*s,.715+.285*co+.14*s,.072-.072*co-.283*s,
   .213-.213*co-.787*s,.715-.715*co+.715*s,.072+.928*co+.072*s
  ];
  for(let i=0;i<p.length;i+=4){
   const a=p[i],b=p[i+1],c=p[i+2];
   p[i]=m[0]*a+m[1]*b+m[2]*c;p[i+1]=m[3]*a+m[4]*b+m[5]*c;p[i+2]=m[6]*a+m[7]*b+m[8]*c;
  }
 }
}
function region(m,w,h,b,pad){
 if(!b)return [0,0,w,h];
 const [x,y,a,d]=b;
 const u=m.a*x+m.c*y+m.e,v=m.b*x+m.d*y+m.f;
 return [Math.max(-pad,Math.floor(u+Math.min(0,m.a*a)+Math.min(0,m.c*d))-pad),
  Math.max(-pad,Math.floor(v+Math.min(0,m.b*a)+Math.min(0,m.d*d))-pad),
  Math.min(w+pad,Math.ceil(u+Math.max(0,m.a*a)+Math.max(0,m.c*d))+pad),
  Math.min(h+pad,Math.ceil(v+Math.max(0,m.b*a)+Math.max(0,m.d*d))+pad)];
}
// Give the filter only the source. Apply the destination clip, blend,
// alpha and layer shadow exactly once when the result is put back.
function fallback(g,css,draw,bounds){
 const ops=Array.from(css.matchAll(/([a-z-]+)\((-?[\d.e+-]+)(%|px|deg)?\)/g),
   ([,name,num,unit])=>[name,Number(num)/(unit==='%'?100:1)]);
 const sigma=ops.find(([n])=>n==='blur')?.[1]||0,mat=g.getTransform(),pad=Math.ceil(sigma*3);
 const [l,t,r,b]=region(mat,g.canvas.width,g.canvas.height,bounds,pad);
 if(r<=l||b<=t)return;
 const w=r-l,h=b-t;
 // Limit temporary allocations for 4K exports. Reduce broad blurs first.
 const ratio=Math.min(1,6144/Math.max(w,h),Math.sqrt((sigma>=1?4194304:11534336)/(w*h)),16/(sigma||1));
 const tmp=C.canvas(w*ratio,h*ratio),ctx=tmp.getContext('2d');
 const sx=tmp.width/w,sy=tmp.height/h;
 ctx.setTransform(mat.a*sx,mat.b*sy,mat.c*sx,mat.d*sy,(mat.e-l)*sx,(mat.f-t)*sy);
 ctx.imageSmoothingEnabled=g.imageSmoothingEnabled;
 ctx.imageSmoothingQuality=g.imageSmoothingQuality;
 draw(ctx);
 const im=ctx.getImageData(0,0,tmp.width,tmp.height);
 for(const [op,val] of ops){
  if(op==='blur')blur(im.data,im.width,im.height,val*ratio);
  else adjust(im.data,op,val);
 }
 ctx.putImageData(im,0,0);
 g.save();g.resetTransform();g.imageSmoothingEnabled=true;g.drawImage(tmp,l,t,w,h);g.restore();
 tmp.width=tmp.height=1;
}
// Call with a callback for vector paths, or drawFiltered for an image.
C.withFilter=(g,css,draw,bounds)=>{
 if(!css||css==='none')return draw(g);
 if(!native)return fallback(g,css,draw,bounds);
 const old=g.filter;
 g.filter=css;
 try{return draw(g)}finally{g.filter=old}
};
C.drawFiltered=(g,css,src,...args)=>{
 if(!css||css==='none'){g.drawImage(src,...args);return}
 const bounds=args.length>2?args.slice(-4):[...args,src.width,src.height];
 C.withFilter(g,css,c=>c.drawImage(src,...args),bounds);
};
})();
