/* Perspective mapping for editable inventory panels and pictures. Store four
   corners in percent of the unrotated source rectangle. The original label,
   slot list and image are never baked into the project. */
(()=>{
'use strict';
const C=window.CoverStudio;
const presets={
 left:[-50,-6,18,-50,50,41,-29,50],
 right:[-18,-50,50,-6,29,50,-50,41],
 floor:[-31,-45,31,-45,50,45,-50,45],
 above:[-50,-46,50,-46,30,46,-30,46],
 flat:[-50,-50,50,-50,50,50,-50,50]
};
const make=(id='left')=>({points:presets[id].slice(),tint:'#9cdfff',mix:17,glow:34,rim:12,sheen:24});
const allowed=d=>d.id==='file'||C.byLabel[d.id]?.type==='game-ui';
function convex(p){
 if(!Array.isArray(p)||p.length!==8||!p.every(x=>Number.isFinite(x)&&Math.abs(x)<=96))return false;
 for(let i=0;i<8;i+=2){
  const j=(i+2)%8,k=(i+4)%8;
  if((p[j]-p[i])*(p[k+1]-p[i+1])-(p[j+1]-p[i+1])*(p[k]-p[i])<72)return false;
 }
 return true;
}
function valid(o){
 if(!o||typeof o!=='object'||Array.isArray(o))return false;
 const keys=Object.keys(o).filter(k=>!['points','tint','mix','glow','rim','sheen'].includes(k));
 return keys.every(k=>['glass','diffuse','thickness'].includes(k)&&Number.isFinite(o[k])&&o[k]>=0&&o[k]<=100)&&convex(o.points)&&typeof o.tint==='string'&&/^#[0-9a-f]{6}$/i.test(o.tint)&&
  [o.mix,o.glow,o.rim,o.sheen].every(v=>Number.isFinite(v)&&v>=0&&v<=100);
}
// Invert the projective map of the unit square once per edit. Sampling via
// an affine triangle pair would leave bent grid lines through the middle.
function inverse([x0,y0,x1,y1,x2,y2,x3,y3]){
 const A=x1-x2,B=x3-x2,C=x0-x1+x2-x3,D=y1-y2,E=y3-y2,F=y0-y1+y2-y3;
 const det=A*E-B*D,g=(C*E-B*F)/det,h=(A*F-C*D)/det;
 const a=x1-x0+g*x1,b=x3-x0+h*x3,c=x0,d=y1-y0+g*y1,e=y3-y0+h*y3,f=y0;
 return [e-f*h,c*h-b,b*f-c*e,f*g-d,a-c*g,c*d-a*f,d*h-e*g,b*g-a*h,a*e-b*d];
}
function layout(d,w,h){
 const o=d.floatPanel;
 const p=o.points.map((v,i)=>v*(i%2?h:w)/100);
 const px=Math.max(1,...[0,2,4,6].map(i=>Math.abs(p[i]))),py=Math.max(1,...[1,3,5,7].map(i=>Math.abs(p[i])));
 return {p,w:2*px,h:2*py,sourceW:w,sourceH:h};
}
// Multiple high resolution local photos can outlive the canvas. Limit the
// temporary data independently of the lifetime of a user's source images.
function cache(limit){
 const entries=new Map();let total=0;
 return {
  get(src){
   const hit=entries.get(src);
   if(hit){entries.delete(src);entries.set(src,hit)}
   return hit?.value;
  },
  set(src,value,weight){
   total+=weight-(entries.get(src)?.weight||0);
   entries.delete(src);entries.set(src,{value,weight});
   while(total>limit&&entries.size>1){
    const first=entries.keys().next().value;
    total-=entries.get(first).weight;entries.delete(first);
   }
  }
 };
}
const sampleCache=cache(6200000),projected=cache(8000000);
function samples(image){
 const hit=sampleCache.get(image);if(hit)return hit;
 const r=Math.min(1,3072/Math.max(image.width,image.height),Math.sqrt(5184000/(image.width*image.height)));
 const w=Math.max(1,Math.round(r*image.width)),h=Math.max(1,Math.round(r*image.height));
 const tex={p:C.readPixels(image,w,h).p,width:w,height:h};
 sampleCache.set(image,tex,w*h);return tex;
}
function warp(image,box,o,scale,fast,sharp){
 const {p,w,h}=box;
 const k=Math.max(.01,scale)*(fast?.8:1.15);
 const limit=fast?1050:3800;
 const density=Math.min(k,limit/Math.max(w,h),Math.sqrt((fast?560000:7250000)/(w*h)));
 const W=Math.max(1,Math.round(w*density)),H=Math.max(1,Math.round(h*density));
 const key=JSON.stringify([W,H,p,o.mix,o.tint,o.sheen,sharp]);
 const last=projected.get(image);
 if(last?.key===key)return last.img;
 const {p:src,width:sw,height:sh}=samples(image);
 const canvas=C.canvas(W,H),ctx=canvas.getContext('2d'),out=ctx.createImageData(W,H),pixels=out.data;
 const xy=p.map((v,i)=>i%2?(v/h+.5)*H:(v/w+.5)*W);
 const [a,b,c,d,e,f,g,h1,j]=inverse(xy);
 const tint=C.rgb(o.tint),mix=o.mix/100,sheen=o.sheen/100;
 const edges=[];
 for(let i=0;i<8;i+=2){
  const t=(i+2)%8,dx=xy[t]-xy[i],dy=xy[t+1]-xy[i+1],len=Math.hypot(dx,dy);
  edges.push([-dy/len,dx/len,(dy*xy[i]-dx*xy[i+1])/len+.5]);
 }
 const [[a0,b0,c0],[a1,b1,c1],[a2,b2,c2],[a3,b3,c3]]=edges;
 for(let row=0;row<H;row++){
  const y=row+.5,Y0=b0*y+c0,Y1=b1*y+c1,Y2=b2*y+c2,Y3=b3*y+c3;
  for(let col=0;col<W;col++){
   const x=col+.5,coverage=Math.min(1,a0*x+Y0,a1*x+Y1,a2*x+Y2,a3*x+Y3);
   if(coverage<=0)continue;
   const sn=g*x+h1*y+j;
   if(Math.abs(sn)<1e-8)continue;
   const u=(a*x+b*y+c)/sn,v=(d*x+e*y+f)/sn;
   const s=Math.min(sw-1,Math.max(0,u*sw-.5)),t=Math.min(sh-1,Math.max(0,v*sh-.5));
   const X=sharp?Math.round(s):Math.floor(s),Y=sharp?Math.round(t):Math.floor(t);
   const fx=sharp?0:s-X,fy=sharp?0:t-Y;
   const m=4*(Y*sw+X),n=X===sw-1?m:m+4,r=Y===sh-1?m:m+4*sw,q=n+r-m;
   const l=(1-fx)*(1-fy)*src[m+3],k=fx*(1-fy)*src[n+3],z=(1-fx)*fy*src[r+3],wgt=fx*fy*src[q+3];
   const alpha=l+k+z+wgt;if(alpha<.5)continue;
   const i=(row*W+col)*4,light=sheen*(.12*Math.max(0,1-v)+.5*Math.max(0,1-Math.abs(u+.34*v-.38)*6));
   for(let ch=0;ch<3;ch++){
    const value=(src[m+ch]*l+src[n+ch]*k+src[r+ch]*z+src[q+ch]*wgt)/alpha;
    pixels[i+ch]=(value*(1-mix)+tint[ch]*mix)*(1-light)+255*light;
   }
   pixels[i+3]=coverage*alpha;
  }
 }
 ctx.putImageData(out,0,0);
 projected.set(image,{key,img:canvas},W*H);return canvas;
}

// Keep the transparent silhouette separate from the glow, so the transparent
// area of a skewed panel cannot make layers underneath impossible to select.
const silhouettes=new WeakMap();
function edge(img,color){
 const old=silhouettes.get(img);if(old?.color===color)return old.canvas;
 const canvas=C.canvas(img.width,img.height),g=canvas.getContext('2d');
 g.drawImage(img,0,0);g.globalCompositeOperation='source-in';g.fillStyle=color;
 g.fillRect(0,0,img.width,img.height);silhouettes.set(img,{color,canvas});return canvas;
}
function paint(g,d,image,w,h,scale,interactive,scene=g.canvas){
 const box=layout(d,w,h),o=d.floatPanel,W=box.w,H=box.h;
 const mapped=warp(image,box,o,scale,interactive,d.picture?.sampling==='pixel');
 const unit=Math.min(w,h)/100;
 g.save();
 g.imageSmoothingEnabled=true;
 if(o.glass||o.thickness||o.diffuse!=null){
  C.screens.finish(g,d,mapped,edge(mapped,o.tint),W,H,unit,scale,interactive,scene);
  g.restore();return {w:W,h:H,cutout:mapped,panel:box};
 }
 if(o.glow||o.rim){
  const ink=edge(mapped,o.tint);
  if(o.glow){
   g.save();g.shadowBlur=(3+o.glow*.09)*unit*scale;
   g.shadowColor=o.tint;g.globalAlpha*=o.glow*.01;
   g.drawImage(ink,-W/2,-H/2,W,H);g.restore();
  }
  if(o.rim){
   g.save();g.globalAlpha*=.85;
   const r=o.rim*.036*unit;
   for(let i=0;i<8;i++){
    const a=i*Math.PI*.25;
    g.drawImage(ink,Math.cos(a)*r-W/2,Math.sin(a)*r-H/2,W,H);
   }
   g.restore();
  }
 }
 if(d.picture)C.pictures.paint(g,d,mapped,W,H,scale);
 else g.drawImage(mapped,-W/2,-H/2,W,H);
 g.restore();return {w:W,h:H,cutout:mapped,panel:box};
}
function drag(d,start,i,box,dx,dy){
 const a=-d.angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 const x=(c*dx-s*dy)*(d.flip?-1:1),y=s*dx+c*dy-x*(d.slant||0);
 const q=start.slice();
 const snap=v=>C.clamp(Math.round(v*10)/10,-96,96);
 q[i]=snap(start[i]+100*x/box.sourceW);q[i+1]=snap(start[i+1]+100*y/box.sourceH);
 if(convex(q))d.floatPanel.points=q;
}
// In a world the lens supplies the perspective, and the canvas four-corner
// edit is retained when the user returns to a standalone 2D layer. Use the
// original slot raster here, including transparent icons and picture crops.
const surfaces=cache(4200000);
function panelTile(d){
 const image=C.labelImage(d,960);
 if(!image)return C.swatch('#a6d4e8');
 const o=d.floatPanel;
 const key=JSON.stringify([o?.tint,o?.mix,o?.sheen,o?.rim,o?.glow,o?.glass,d.picture?.sampling]);
 const old=surfaces.get(image);
 if(old?.key===key)return old.tex;
 const r=Math.min(960/Math.max(image.width,image.height),2);
 const w=Math.max(1,Math.round(image.width*r)),h=Math.max(1,Math.round(image.height*r));
 const dest=C.canvas(w,h),ctx=dest.getContext('2d');
 ctx.imageSmoothingEnabled=d.id==='file'&&d.picture?.sampling!=='pixel';
 ctx.drawImage(image,0,0,w,h);
 if(o){
  const unit=Math.min(w,h)/100;
  ctx.globalCompositeOperation='source-atop';
  ctx.fillStyle=o.tint;ctx.globalAlpha=o.mix/100;ctx.fillRect(0,0,w,h);
  const highlight=ctx.createLinearGradient(0,0,w*.9,h*.32);
  for(const [at,a] of [[0,.2],[.21,0],[.31,.67],[.46,0],[1,0]])highlight.addColorStop(at,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=highlight;ctx.globalAlpha=o.sheen*.01;ctx.fillRect(0,0,w,h);
  if(o.glow||o.rim){
   ctx.globalAlpha=1;ctx.strokeStyle=o.tint;
   ctx.shadowColor=o.tint+Math.round(o.glow*2.55).toString(16).padStart(2,'0');
   ctx.shadowBlur=(2+o.glow*.1)*unit;ctx.lineWidth=Math.max(1,o.rim*.08*unit);
   ctx.strokeRect(0,0,w,h);
  }
 }
 if(o?.glass){
  ctx.globalCompositeOperation='destination-in';ctx.globalAlpha=1-o.glass*.008;
  ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
 }
 // A small texture is enough for the fill. Geometry uses the logical
 // ratio, independent of texture downsampling and pixel rounding.
 const source=d.id==='file'&&C.pictureSource(d);
 const aspect=source?C.pictures.ratio(source,C.pictures.settings(d)):w/h;
 const tex={width:w,height:h,aspect,p:ctx.getImageData(0,0,w,h).data};
 surfaces.set(image,{key,tex},w*h);return tex;
}
C.isScenePanel=d=>!!d&&(d.id==='file'||!!d.gui&&C.byLabel[d.id]?.type==='game-ui');
C.floatPlanes={presets,allowed,make,valid,layout,paint,drag,inverse,panelTile};
})();
