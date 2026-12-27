/* Local 3D title renderer. Glyphs become an extruded silhouette including
   all counters (holes). Side walls are projected and depth-tested. The
   front surface is sampled through the inverse of the same pinhole lens. */
(()=>{
'use strict';
const C=window.CoverStudio,T=C.type3D={},rad=Math.PI/180;
const {clamp}=C;
T.tiles={
 plain:['纯色渐变','Gradient'],stone:['石头','Stone'],deepslate:['深板岩','Deepslate'],
 oak_planks:['橡木木板','Oak planks'],prismarine:['海晶石','Prismarine'],
 diamond_block:['钻石块','Diamond'],emerald_block:['绿宝石块','Emerald'],
 amethyst_block:['紫水晶块','Amethyst'],gold_block:['金块','Gold'],
 packed_ice:['浮冰','Packed ice'],magma:['岩浆块','Magma'],obsidian:['黑曜石','Obsidian']
};
T.presets={
 quarry:['方石','Quarry','#faf9ec','#a6a5a2','#171721','#504a50','stone',42],
 tide:['极冰','Glacier','#f2ffff','#35c7ec','#0c203e','#145c99','packed_ice',54],
 honey:['鎏金','Gold','#fff6a6','#ff8d12','#3c140a','#a13e0a','gold_block',44],
 mint:['翡翠','Mint','#daffae','#1ad78d','#0b2932','#08674a','emerald_block',47],
 blaze:['烈焰','Blaze','#ffcb51','#ff3227','#3a0b14','#a42b22','magma',22],
 dusk:['星紫','Dusk','#fff3ff','#b28aff','#240e40','#5a2d99','amethyst_block',45]
};
T.limits={yaw:[-68,68],pitch:[-65,65],bank:[-45,45],depth:[0,90],perspective:[0,100],azimuth:[-180,180],bevel:[0,9],mix:[0,100]};
T.valid=o=>!!o&&typeof o==='object'&&!Array.isArray(o)&&
 Object.keys(o).length===Object.keys(T.limits).length+1&&typeof o.tile==='string'&&Object.hasOwn(T.tiles,o.tile)&&
 Object.entries(T.limits).every(([k,[lo,hi]])=>Number.isFinite(o[k])&&o[k]>=lo&&o[k]<=hi);
T.paint=(d,k)=>{
 const [,,color,bottom,edge,sideColor,tile,mix]=T.presets[k];
 Object.assign(d,{color,bottom,edge,sideColor});
 Object.assign(d.title3d,{tile,mix});
 return d;
};
T.start=(text='')=>T.paint({...C.titleRecipe('brick',text),titleFont:'brick',border:4,drop:0,
 title3d:{yaw:-12,pitch:24,bank:0,depth:40,perspective:56,azimuth:-42,bevel:3}},'quarry');
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const lerp=(a,b,t)=>a+(b-a)*t;
// Pixel distance to the nearest opposite bit. Use an eight-neighbour
// transform so corners and gaps remain square for the block typeface.
function distance(alpha,w,h,solid){
 const a=new Uint16Array(alpha.length);
 for(let i=0;i<a.length;i++)a[i]=(alpha[i]===solid?0:65535);
 for(let y=1;y<h;y++)for(let i=y*w+1;i<(y+1)*w-1;i++)if(a[i])
  a[i]=Math.min(a[i],1+Math.min(a[i-1],a[i-w-1],a[i-w],a[i-w+1]));
 for(let y=h-2;y>=0;y--)for(let i=(y+1)*w-2;i>y*w;i--)if(a[i])
  a[i]=Math.min(a[i],1+Math.min(a[i+1],a[i+w+1],a[i+w],a[i+w-1]));
 return a;
}
// Cache one shape per tab. Dragging the lens or changing a colour never
// re-measures system fonts or rebuilds a letter contour.
let lastKey='',last;
function mesh(d){
 const key=JSON.stringify([d.text,d.titleFont,d.border]);
 if(last&&key===lastKey)return last;
 const shape=C.titleShape({...d,style:'brick',titleFont:d.titleFont==='auto'?'brick':d.titleFont});
 const aspect=shape.w/shape.h;
 const em=aspect<=20?112:aspect<=40?80:48;
 const k=em/shape.h,border=Math.round(clamp(d.border||0,0,16)*em*.01);
 const pad=border+Math.ceil(k*shape.weight)+3;
 const w=Math.min(7210,Math.ceil(k*shape.w)+pad*2),h=em+pad*2;
 const mask=C.canvas(w,h),g=mask.getContext('2d');
 g.translate(pad,pad);g.scale(k,k);
 if(shape.p)g.fill(shape.p);
 else{
  g.font=shape.font;g.lineJoin='round';g.lineWidth=shape.weight*2;
  if('letterSpacing' in g)g.letterSpacing=shape.tracking+'px';
  if(shape.weight>0)g.strokeText(shape.text,shape.left,shape.top);
  g.fillText(shape.text,shape.left,shape.top);
 }
 const data=g.getImageData(0,0,w,h).data,alpha=new Uint8Array(w*h);
 for(let i=0;i<alpha.length;i++)alpha[i]=+(data[4*i+3]>=116);
 const outer=distance(alpha,w,h,1),inside=distance(alpha,w,h,0);
 const walls=[];
 // Merge adjacent exposed cells, with the normal pointing away from ink.
 const run=(alongX,sign)=>{
  const count=alongX?h:w,span=alongX?w:h,step=alongX?w:1;
  for(let i=1;i<count-1;i++){
   let start=-1;
   for(let j=1;j<span;j++){
    const at=alongX?i*w+j:j*w+i;
    if(outer[at]<=border&&outer[at+step*sign]>border){
     if(start<0)start=j;
    }else if(start>=0){
     const u=i+(sign===1?1:0);
     walls.push(alongX?[start,u,j,u,0,sign]:[u,start,u,j,sign,0]);start=-1;
    }
   }
  }
 };
 run(true,-1);run(true,1);run(false,-1);run(false,1);
 lastKey=key;return last={em,w,h,pad,border,outer,inside,walls};
}
function lens(m,o){
 const yaw=o.yaw*rad,pitch=o.pitch*rad,bank=o.bank*rad;
 const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch);
 const roll=([x,y,z])=>[x*Math.cos(bank)-y*Math.sin(bank),x*Math.sin(bank)+y*Math.cos(bank),z];
 const u=roll([a,b*d,-b*c]),v=roll([0,c,d]),n=roll([b,-a*d,a*c]);
 const F=Math.max(m.w,m.h)*1.21/Math.max(.00001,o.perspective*.01);
 const depth=m.em*o.depth/100;
 const project=(x,y,z)=>{
  x-=m.w/2;y-=m.h/2;
  const k=F/(F-x*u[2]-y*v[2]-z*n[2]);
  return [(u[0]*x+v[0]*y+n[0]*z)*k,(u[1]*x+v[1]*y+n[1]*z)*k,k,z*k];
 };
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 const walls=[];
 for(const [x,y,endX,endY,nx,ny] of m.walls){
  const pts=[project(x,y,0),project(endX,endY,0),project(endX,endY,-depth),project(x,y,-depth)];
  for(const [sx,sy] of pts){
   left=Math.min(left,sx);right=Math.max(right,sx);top=Math.min(top,sy);bottom=Math.max(bottom,sy);
  }
  if(depth&&nx*(F*u[2]-x+m.w/2)+ny*(F*v[2]-y+m.h/2)>0)
   walls.push({pts,normal:nx?u.map(x=>x*nx):v.map(y=>y*ny)});
 }
 const margin=m.em*.02;
 return {left:left-margin,top:top-margin,w:right-left+2*margin,h:bottom-top+2*margin,u,v,n,F,depth,walls};
}
function tile(o){
 if(o.tile==='plain'||!o.mix)return;
 const src=C.tex('block/'+o.tile);if(!src?.width)return;
 const c=C.canvas(32,32),g=c.getContext('2d');g.imageSmoothingEnabled=false;
 g.drawImage(src.image,0,0,src.width,Math.min(src.width,src.height),0,0,32,32);
 return g.getImageData(0,0,32,32).data;
}
// Each edge is a convex quad. Interpolate reciprocal depth and z/w
// across the row so diagonal walls also get an even rear trim.
function sides(l,scale,width,height,pixels,edge,side,light){
 if(!l.walls.length)return;
 const zBuffer=new Float32Array(width*height);
 for(const {pts,normal} of l.walls){
  const lambert=normal.reduce((s,v,j)=>s+v*light[j],0);
  const shade=.8+lambert*.42;
  const points=pts.map(([x,y,k,z])=>[(x-l.left)*scale,(y-l.top)*scale,k,z]);
  const ys=points.map(p=>p[1]);
  const start=Math.max(0,Math.ceil(Math.min(...ys)-.5));
  const end=Math.min(height,Math.ceil(Math.max(...ys)-.5));
  for(let y=start;y<end;y++){
   let left=Infinity,right=-Infinity,lk,rk,lz,rz;
   for(let i=0;i<4;i++){
    const a=points[i],b=points[(i+1)%4];
    if((a[1]>y+.5)===(b[1]>y+.5))continue;
    const t=(y+.5-a[1])/(b[1]-a[1]);
    const x=lerp(a[0],b[0],t),k=lerp(a[2],b[2],t),z=lerp(a[3],b[3],t);
    if(x<left){left=x;lk=k;lz=z}
    if(x>right){right=x;rk=k;rz=z}
   }
   if(!(right>left))continue;
   const last=Math.min(width,Math.ceil(right-.5));
   for(let x=Math.max(0,Math.ceil(left-.5));x<last;x++){
    const t=(x+.5-left)/(right-left),k=lerp(lk,rk,t),p=y*width+x;
    if(k<zBuffer[p])continue;
    zBuffer[p]=k;
    const m=-lerp(lz,rz,t)/k/l.depth;
    const trim=m>.9||m<.057;
    const color=trim?edge:side;
    const gain=trim?.83:shade*(1.15-.42*m)+(m<.095?.22:0);
    for(let j=0;j<3;j++)pixels[4*p+j]=color[j]*gain;
    pixels[4*p+3]=255;
   }
  }
 }
}
function face(l,m,o,scale,width,height,pixels,edge,top,bt,light){
 const {u,v,n,F}=l,{em,w,h,pad,border,inside,outer}=m;
 const bevel=Math.round(o.bevel*.01*em),tileData=tile(o),mix=tileData?o.mix/100:0;
 const a=light[0]*u[0]+light[1]*u[1]+light[2]*u[2],b=light[0]*v[0]+light[1]*v[1]+light[2]*v[2];
 const gain=.95+.11*(light[0]*n[0]+light[1]*n[1]+light[2]*n[2]);
 const pf=F*n[2];
 for(let j=0;j<height;j++){
  const y=l.top+(j+.5)/scale;
  const den=pf-n[1]*y;
  for(let i=0;i<width;i++){
   const x=l.left+(i+.5)/scale;
   // Intersect each eye ray with the front, retaining subpixel UVs.
   if(den<=n[0]*x)continue;
   const t=pf/(den-n[0]*x),z=(1-t)*F;
   const r=t*(x*u[0]+y*u[1])+z*u[2]+w*.5;
   const s=t*(x*v[0]+y*v[1])+z*v[2]+h*.5;
   if(r<1||s<1||r>=w-1||s>=h-1)continue;
   const k=(s|0)*w+(r|0);
   if(outer[k]>border)continue;
   const dst=(j*width+i)*4;pixels[dst+3]=255;
   const lip=inside[k],kind=lip>0;
   const distance=kind?lip:border-outer[k]+1;
   let rim=0;
   if(distance<=bevel){
    const map=kind?inside:outer;
    const normal=(map[k-1]-map[k+1])*a+(map[k-w]-map[k+w])*b;
    rim=clamp(normal*(kind?.62:-.62),-1,1)*(1-.4*distance/bevel);
   }
   if(!kind){
    for(let c=0;c<3;c++)pixels[dst+c]=edge[c]*(1+.32*rim)+Math.max(0,rim)*18;
    continue;
   }
   const ty=clamp((s-pad)/em,0,1);
   const tx=((Math.floor(r*32/em)&31)+32*(Math.floor(s*32/em)&31))*4;
   for(let c=0;c<3;c++){
    let value=lerp(top[c],bt[c],ty);
    if(mix)value=lerp(value,tileData[tx+c]*(.58+.55*value/255),mix);
    pixels[dst+c]=value*gain*(1+Math.min(rim,0)*.36)+Math.max(0,rim)*(46+.24*(255-value));
   }
  }
 }
}
T.render=(d,width)=>{
 const o=d.title3d,m=mesh(d);
 if(!m.walls.length)return C.canvas(1,1);
 const l=lens(m,o),scale=Math.min(width/l.w,4096/l.h,Math.sqrt(5700000/(l.w*l.h)));
 const w=Math.max(1,Math.ceil(l.w*scale)),h=Math.max(1,Math.ceil(l.h*scale));
 const aa=w*h<670000?2:1,W=aa*w,H=aa*h;
 const c=C.canvas(W,H),ctx=c.getContext('2d'),img=ctx.createImageData(W,H);
 const angle=o.azimuth*rad,light=[Math.sin(angle)*.89,-Math.cos(angle)*.89,.45];
 const edge=rgb(d.edge||'#151622');
 sides(l,scale*aa,W,H,img.data,edge,rgb(d.sideColor||d.edge||'#333642'),light);
 face(l,m,o,scale*aa,W,H,img.data,edge,rgb(d.color),rgb(d.bottom||d.color),light);
 ctx.putImageData(img,0,0);
 if(aa===1)return c;
 const out=C.canvas(w,h);out.getContext('2d').drawImage(c,0,0,w,h);
 return out;
};
})();
