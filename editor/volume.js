/* Same block field for the bundled scenes and imported Java world regions.
   X points right, Y up, Z toward the horizon. Camera units are blocks. */
(() => {
'use strict';
const C=window.CoverStudio;
const mats={
 stone:'#777584',granite:'#a77465',diorite:'#ceccd1',marble:'#eae7e1',andesite:'#889098',slate:'#474956',brick:'#a74736',basalt:'#30303d',void:'#15141f',slab:'#999393',tuff:'#555d5e',
 grass:'#75ae46',pine:'#15534b',leaves:'#479437',willow:'#448e62',oak:'#80572e',plank:'#cd914c',wood:'#4f3427',dirt:'#775135',vine:'#718b2a',sand:'#ecc777',redstone:'#8d251f',
 water:'#368cca',snow:'#e1f7ff',ice:'#77d7fc',blue:'#2e459a',roof:'#1e6670',black:'#201d2b',lavender:'#8965b4',magenta:'#b047a8',red:'#c1383b',coral:'#f57867',pink:'#f9a3be',white:'#f2f2f2',yellow:'#f7c22f',blueice:'#4d8ad4',
 copper:'#cd6835',gold:'#ebaf32',amethyst:'#7546b4',purple:'#672692',nether:'#5a2534',magma:'#c13714',emerald:'#14a769',teal:'#10919a',lime:'#8fcd35',cyan:'#19c6df',quartz:'#f2ddc1',hay:'#ddb331',
 lamp:'#ffbf44',fire:'#fa6615',lava:'#fd5314',sun:'#fff5c9',light:'#ecfdff',gate:'#feffff',aqua:'#3deffc',magic:'#b657fa',rose:'#f62c5c',moss:'#486d35',cherry:'#e98aa8',glass:'#83cbd7',iron:'#b9bec6'
};
C.mats=mats;
C.makeVolume=(width=224,depth=240,height=112)=>{
 if([width,depth,height].some(k=>!Number.isInteger(k)||k<1)||width*height*depth>30000000)throw Error('选定的区域过大');
 const ids=Object.create(null),palette=[[0,0,0,0]];
 const cells=new Uint16Array(width*height*depth);
 const material=key=>{
  if(!key||key==='air')return 0;
  if(ids[key])return ids[key];
  const base=key.split('@')[0];
  const s=mats[base]||(/^#[\da-f]{6}$/i.test(key)?key:mats.stone);
  const emit=({lamp:1,fire:1,lava:1,magic:1,light:1,sun:1,gate:2,aqua:1,rose:1})[base]||(/(?:lantern|_light|glowstone|lava|froglight|shroomlight|portal|fire)$/.test(base)?1:0);
  if(palette.length>=65535)return ids.stone||1;
  ids[key]=palette.length;palette.push([...C.rgb(s),emit]);return ids[key];
 };
 for(const m in mats)material(m);
 const offset=(x,y,z)=>x+width*(z+y*depth);
 const inBox=(x,y,z)=>x>=0&&y>=0&&z>=0&&x<width&&y<height&&z<depth;
 const get=(x,y,z)=>inBox(x,y,z)?cells[offset(x,y,z)]:0;
 const put=(x,y,z,k)=>{
  x=Math.floor(x);y=Math.floor(y);z=Math.floor(z);
  if(inBox(x,y,z))cells[offset(x,y,z)]=typeof k==='number'?k:material(k);
 };
 const box=(x,y,z,w,h,d,key)=>{
  const id=typeof key==='number'?key:material(key);
  const x1=Math.min(width,Math.floor(x+w)),y1=Math.min(height,Math.floor(y+h)),z1=Math.min(depth,Math.floor(z+d));
  x=Math.max(0,Math.floor(x));y=Math.max(0,Math.floor(y));z=Math.max(0,Math.floor(z));
  if(x>=x1||z>=z1||y>=y1)return;
  for(let j=y;j<y1;j++)for(let k=z;k<z1;k++)cells.fill(id,offset(x,j,k),offset(x1,j,k));
 };
 const data={width,height,depth,cells,palette,ids};
 return {data,material,offset,get,put,box};
};
// Self contained so the same function can run in a worker on slower desktops.
function raycast(V,cam,w,h,lighting={}){
 const {width:X,depth:Z,height:Y,cells:B,palette:P,ids,tex=[]}=V;
 const stride=X*Z,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
 const [ox,oy,oz]=cam.pos,yaw=cam.yaw*Math.PI/180,pitch=cam.pitch*Math.PI/180;
 const ca=Math.cos(yaw),sa=Math.sin(yaw),st=Math.sin(pitch),ct=Math.cos(pitch);
 const [cx,cy]=cam.shift||[640,360],f=cam.f||775;
 const air=lighting.air||[215,231,255],sky=lighting.sky||[60,147,233],haze=lighting.haze??.36;
 const light=lighting.light||[1,.96,.9],ambient=lighting.base??.57,dir=lighting.sun||[-.53,.66,-.4];
 const cloud=lighting.cloud??true,night=lighting.night||false;
 const [sunX,sunY]=lighting.disc||[825,153],shadow=lighting.shadow??1,exposure=lighting.exposure??1;
 // In Java yaw zero looks south (+Z), with west (-X) on the right.
 const right=cam.java?-1:1;
 const sunForward=dir[0]*sa+dir[2]*ca,sunDepth=sunForward*ct-dir[1]*st;
 const screenSunX=cx+right*f*(dir[0]*ca-dir[2]*sa)/sunDepth;
 const screenSunY=cy-f*(dir[1]*ct+sunForward*st)/sunDepth;
 const [atX,atY]=lighting.focus||[900,192];
 const colors=new Uint8ClampedArray(w*h*4);
 const hash=(x,y,z)=>{
  let u=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,1732050807);
  u=Math.imul(u^(u>>>13),1274126177);return ((u^(u>>>16))>>>0)/4294967296;
 };
 const inBounds=(x,y,z)=>x>=0&&x<X&&y>=0&&y<Y&&z>=0&&z<Z;
 const model=V.models||new Uint8Array(P.length);
 const hit=(x,y,z)=>inBounds(x,y,z)&&!model[B[x+z*X+y*stride]]?B[x+z*X+y*stride]:0;
 // A conservative height bound for each 8x8 stack lets a sky ray skip
 // empty space. Entries are upper bounds, so caves and overhangs still use
 // exact per-block DDA once the ray approaches any solid surface.
 const wide=Math.ceil(X/8);
 if(V.canopy&&!V.cap){
  const cap=new Uint16Array(wide*Math.ceil(Z/8));
  let ceiling=0;
  for(let z=0;z<Z;z++)for(let x=0;x<X;x++){
   const n=(z>>3)*wide+(x>>3),value=V.canopy[z*X+x];
   if(value>cap[n])cap[n]=value;
   if(value>ceiling)ceiling=value;
  }
  V.cap=cap;V.ceiling=ceiling;
 }
 const cap=V.cap,ceiling=V.ceiling||Y;
 // Directional occlusion grid cached until the sun moves.
 const floor=lighting.quick&&V.canopy?Math.max(0,Math.min((oy|0)-24,Math.floor((V.floor||0)-4))):0;
 // Flying can change the quick-pass lower bound every frame. Keep the
 // computed layers and only fill additional depth when the camera descends.
 const shadowKey=dir.join('.'),reuse=V.sunMap&&V.sunKey===shadowKey;
 if(!reuse||floor<V.sunFloor){
  const a=V.sunMap||new Uint8Array(B.length),dx=dir[0]/Math.max(.15,dir[1]),dz=dir[2]/Math.max(.15,dir[1]);
  if(V.sunMap&&!reuse)a.fill(0);
  for(let y=reuse?Math.min(ceiling-2,V.sunFloor-1):ceiling-2;y>=floor;y--){
   const sx=Math.floor((y+1)*dx)-Math.floor(y*dx),sz=Math.floor((y+1)*dz)-Math.floor(y*dz);
   const next=stride+sz*X+sx;
   for(let z=Math.max(-sz,0);z<Math.min(Z,Z-sz);z++){
    const begin=y*stride+z*X;
    for(let j=begin+Math.max(-sx,0),end=begin+Math.min(X,X-sx);j<end;j++)a[j]=B[j+next]&&!model[B[j+next]]?244:a[j+next]>2?a[j+next]-2:0;
   }
  }
  V.sunMap=a;V.sunKey=shadowKey;V.sunFloor=floor;
 }
 const plane=cam.extend===false?null:V.plane;
 const sunMap=V.sunMap,oh=1280/w,ov=720/h,limit=X+Y+Z+6;
 for(let j=0;j<h;j++){
  const py=(j+.5)*ov,up=(cy-py)/f,dy=-st+ct*up||1e-9,fz=ct+st*up;
  for(let i=0;i<w;i++){
   const px=(i+.5)*oh,rr=right*(px-cx)/f,dx=sa*fz+ca*rr||1e-9,dz=ca*fz-sa*rr||1e-9;
   const k=(j*w+i)*4;
   const tx=(dx>0?0:X)-ox,ty=(dy>0?0:ceiling)-oy,tz=(dz>0?0:Z)-oz;
   const ux=tx/dx,uy=ty/dy,uz=tz/dz;
   let t=Math.max(0,ux,uy,uz)+1e-5;
   let x=Math.floor(ox+dx*t),y=Math.floor(oy+dy*t),z=Math.floor(oz+dz*t);
   const sx=dx>=0?1:-1,sy=dy>=0?1:-1,sz=dz>=0?1:-1;
   const vx=Math.abs(1/dx),vy=Math.abs(1/dy),vz=Math.abs(1/dz);
   let nx=(x+(sx===1?1:0)-ox)/dx,ny=(y+(sy===1?1:0)-oy)/dy,nz=(z+(sz===1?1:0)-oz)/dz;
   let id=0,axis=ux>=uy&&ux>=uz?0:uy>=uz?1:2,ptr=x+z*X+y*stride;
   let albedo=null,sample=0,leaf=0;
   for(let steps=0;steps<limit&&x>=0&&y>=0&&z>=0&&x<X&&y<ceiling&&z<Z;steps++){
    if(cap){
     const roof=cap[(z>>3)*wide+(x>>3)];
     if(y>roof+1){
      const tx=nx+vx*(sx>0?7-(x&7):x&7),tz=nz+vz*(sz>0?7-(z&7):z&7);
      const ty=sy<0?ny+vy*(y-roof):Infinity;
      if(tx<ty&&tx<tz){t=tx;axis=0}
      else if(ty<tz){t=ty;axis=1}
      else{t=tz;axis=2}
      x=Math.floor(ox+dx*(t+1e-7));y=Math.floor(oy+dy*(t+1e-7));z=Math.floor(oz+dz*(t+1e-7));
      ptr=x+z*X+y*stride;
      nx=(x+(sx>0?1:0)-ox)/dx;ny=(y+(sy>0?1:0)-oy)/dy;nz=(z+(sz>0?1:0)-oz)/dz;
      continue;
     }
    }
    id=B[ptr];
    if(id){
     const sides=tex[id],shape=model[id];
     let visible=true;
     if(shape===3){
      // Intersect sub-boxes within this DDA cell. Choose the nearest
      // front face, leaving gaps for the ray to continue into the next cell.
      const list=V.geometry[id],end=Math.min(nx,ny,nz)+1e-6;
      let near=end,normal=0;
      const px=x-ox,py=y-oy,pz=z-oz;
      for(let b=0;b<list.length;b++){
       const box=list[b],xa=(px+box[sx>0?0:3])/dx,xb=(px+box[sx>0?3:0])/dx;
       const ya=(py+box[sy>0?1:4])/dy,yb=(py+box[sy>0?4:1])/dy;
       const za=(pz+box[sz>0?2:5])/dz,zb=(pz+box[sz>0?5:2])/dz;
       const enter=Math.max(xa,ya,za);
       if(enter>=near||enter<t-2e-5||enter>Math.min(xb,yb,zb))continue;
       near=enter;normal=enter===xa?0:enter===ya?1:2;
      }
      visible=near<end;
      if(visible){t=near;axis=normal}
     }
     if(visible&&!sides)break;
     if(shape===1||shape===2){
      // Test each two-sided sheet inside THIS cell and choose the first
      // opaque texel. A transparent texel can still reveal the other sheet
      // or the ground behind the stem. Ground petals are one horizontal quad.
      const pic=sides[0],end=Math.min(nx,ny,nz)+1e-7;
      let nearest=end;
      for(let q=0;q<(shape===2?1:2);q++){
       const d=shape===2?(y+.035-oy)/dy:q?(x+z+1-ox-oz)/(dx+dz):(x-z-ox+oz)/(dx-dz);
       if(!(d>=t-1e-5&&d<nearest))continue;
       const u=shape===2?ox+dx*d-x:(ox+dx*d-x-.5)*1.23+.5;
       const v=shape===2?oz+dz*d-z:1-(oy+dy*d-y);
       if(u<0||u>=1||v<0||v>=1)continue;
       const p=((v*pic.h|0)*pic.w+(u*pic.w|0))*4;
       if(pic.p[p+3]<68)continue;
       nearest=d;sample=p;albedo=pic.p;
      }
      if(nearest<end){leaf=shape;t=nearest;axis=1;break}
     }else if(visible){
     const img=sides[axis===1?(sy<0?1:2):0];
     let u=axis===0?oz+dz*t-z:ox+dx*t-x;
     const v=axis===1?1-(oz+dz*t-z):1-(oy+dy*t-y);
     if((axis===0&&sx>0)||(axis===2&&sz<0))u=1-u;
     const p=(Math.min(img.h-1,Math.max(0,(v*img.h)|0))*img.w+Math.min(img.w-1,Math.max(0,(u*img.w)|0)))*4;
     if(img.p[p+3]>=68){albedo=img.p;sample=p;break}
     }
     id=0;
    }
    if(nx<ny&&nx<nz){axis=0;t=nx;nx+=vx;x+=sx;ptr+=sx}
    else if(ny<nz){axis=1;t=ny;ny+=vy;y+=sy;ptr+=sy*stride}
    else{axis=2;t=nz;nz+=vz;z+=sz;ptr+=sz*X}
   }
   if(plane&&dy<0&&oy>plane.height){
    const cross=(plane.height-oy)/dy;
    if(!id||cross<t-1e-4){
     const u=ox+dx*cross,v=oz+dz*cross;
     if(u<0||u>=X||v<0||v>=Z||!id){
      x=Math.floor(u);z=Math.floor(v);y=plane.height-1;axis=1;id=plane.id;t=cross;leaf=0;
      ptr=x+z*X+y*stride;
      const img=tex[id]?.[1];
      albedo=img?.p||null;
      sample=img?((Math.min(img.h-1,Math.floor((1-v+z)*img.h)))*img.w+Math.floor((u-x)*img.w))*4:0;
     }
    }
   }
   if(!id&&lighting.transparentSky)continue;
   let r,g,b,shine=0;
   if(id){
    const c=P[id],emit=c[3],xx=ox+dx*t-x,yy=oy+dy*t-y,zz=oz+dz*t-z;
    const u=axis===0?zz:xx,v=axis===1?zz:yy;
    const ax=axis===0?-sx:0,ay=leaf?0:axis===1?-sy:0,az=axis===2?-sz:0,increment=ax+ay*stride+az*X;
    const direct=leaf?clamp(dir[1]*.8+.16):clamp(ax*dir[0]+ay*dir[1]+az*dir[2]);
    const outside=ptr+increment,inside=inBounds(x+ax,y+ay,z+az);
    let sm=inside?sunMap[outside]/255:0;
    const un=u<.5?-1:1,vn=v<.5?-1:1;
    const ao1=axis===0?hit(x+ax,y,z+un):hit(x+un,y+ay,z+az);
    const ao2=axis===1?hit(x,y+ay,z+vn):hit(x+ax,y+vn,z+az);
    const du=Math.abs(u-.5),dv=Math.abs(v-.5);
    const ao=leaf?1:1-(ao1?du*.48:0)-(ao2?dv*.48:0);
    if(inside&&lighting.soft&&!lighting.quick&&x>0&&x<X-1&&y>0&&y<Y-1&&z>0&&z<Z-1){
     const a=outside+un*(axis===0?X:1),b=outside+vn*(axis===1?X:stride);
     sm+=(sunMap[a]/255-sm)*du*.82+(sunMap[b]/255-sm)*dv*.82;
    }
    sm=clamp(sm*shadow);
    let falloff=albedo?1:1+(hash(x,y,z)-.5)*.115;
    if(id===ids.water||id===ids.ice||id===ids.glass)falloff+=.19+Math.sin((x+z)*.66)*.12;
    let m=emit?1.16:falloff*ao*(ambient+(axis===1?.14:axis===0?-.025:.018)+direct*.69*(1-sm)-sm*(lighting.soft?.19:.09));
    if(emit===2)m=1.75;
    const lit=emit?0:1;
    const groundHaze=plane?Math.max(0,t-Math.max(X,Z,cam.distance||0)*1.6)*.019:0;
    let fog=clamp((1-Math.exp(-Math.max(0,t-7)*haze*.0085-groundHaze))*(emit?.34:1),0,plane?1:.87);
    if(V.edge&&haze>0&&t>12){
     const k=clamp((V.edge[x+z*X]-1)/V.fadeWidth),ease=k*k*(3-2*k);
     fog+=(1-fog)*(1-ease)*clamp((t-12)/17)*clamp(haze*4);
    }
    const base=albedo||c;
    r=base[sample]*m*(lit?light[0]:1)*(1-fog)+air[0]*fog;
    g=base[sample+1]*m*(lit?light[1]:1)*(1-fog)+air[1]*fog;
    b=base[sample+2]*m*(lit?light[2]:1)*(1-fog)+air[2]*fog;
    // Java stores block light in the air adjacent to each lit face. It
    // remains visible under a roof and with the sun below the horizon.
    if(inside&&V.blockLight&&!emit){
     const strength=V.blockLight[outside]/15;
     const warm=strength*strength*.98*ao*(1-fog)*(1-.45*direct*(1-sm));
     r+=base[sample]*warm;g+=base[sample+1]*warm*.72;b+=base[sample+2]*warm*.44;
    }
   }else{
    const high=clamp(dy*2.91+.14),a=(1-high)**1.7;
    r=sky[0]*(1-a)+air[0]*a;g=sky[1]*(1-a)+air[1]*a;b=sky[2]*(1-a)+air[2]*a;
    if(night&&hash(Math.floor(px/2.4),Math.floor(py/2.4),3)>.9974)shine=163;
    if(cloud&&dy>0){
     const uu=Math.floor(dx/dy*12),vv=Math.floor(dz/dy*12);
     const n=.48*hash(Math.floor(uu/9),Math.floor(vv/4),9)+.35*hash(Math.floor(uu/13),Math.floor(vv/11),6)+.17*hash(uu,vv,1);
     if(n>.635)shine+=clamp((n-.632)*6)*89*clamp(dy*8);
    }
    if(lighting.worldSun){
     if(sunDepth>.08&&!lighting.noDisc){
      const dx=(px-screenSunX)*sunDepth/f,dy=(py-screenSunY)*sunDepth/f;
      const halo=Math.exp(-(dx*dx+dy*dy)*17);
      shine+=(Math.max(Math.abs(dx),Math.abs(dy))<.055?210:0)+halo*(night?55:114);
     }
    }else{
     const sun=Math.hypot(px-sunX,py-sunY);
     shine+=(sun<45?212:0)+Math.exp(-(sun*sun)/37555)*119;
    }
   }
   if(lighting.glow){
    const [c0,c1,c2,spread]=lighting.glow;
    const p=Math.exp(-(((px-atX)/spread)**2+((py-atY)/spread)**2));
    r+=p*c0;g+=p*c1;b+=p*c2;
   }
   colors[k]=(r+shine)*exposure;colors[k+1]=(g+shine*.89)*exposure;colors[k+2]=(b+shine*.67)*exposure;colors[k+3]=255;
  }
 }
 return colors;
}
C.raycast=raycast;
C.rayImage=(V,cam,w=1280,lighting={})=>{
 const h=Math.round(w*9/16),el=C.canvas(w,h),g=el.getContext('2d');
 const p=raycast(V,cam,w,h,lighting);g.putImageData(new ImageData(p,w,h),0,0);return el;
};

// Serialized worker has no imports, network or filesystem access, including under file://.
C.makeRayWorker=()=>{
 let worker,seq=0,current=null,queued=null,active=false;
 const start=()=>{
  const js='const ray='+raycast.toString()+'; let world; onmessage=({data:m})=>{try{if(m.world)world=m.world;let p=ray(world,m.cam,m.w,m.h,m.lighting); postMessage({id:m.id,w:m.w,h:m.h,p},[p.buffer])}catch(e){postMessage({id:m.id,error:e.message})}}';
  const url=URL.createObjectURL(new Blob([js],{type:'text/javascript'}));
  worker=new Worker(url);URL.revokeObjectURL(url);
  worker.onmessage=({data:d})=>{
   const req=current;active=false;current=null;
   if(!req)return;
   if(d.error)req.reject(Error(d.error));
   else if(queued&&!req.stream)req.resolve(null);
   else{const a=C.canvas(d.w,d.h);a.getContext('2d').putImageData(new ImageData(d.p,d.w,d.h),0,0);req.resolve(a)}
   if(queued){const next=queued;queued=null;run(next)}
  };
  worker.onerror=()=>{const prev=current;worker.terminate();worker=null;active=false;current=null;if(prev)fallback(prev);if(queued){fallback(queued);queued=null}};
 };
 const fallback=r=>{try{r.resolve(C.rayImage(r.world,r.cam,r.w,r.lighting))}catch(e){r.reject(e)}};
 let last=null,lastPack=null;
 function run(r){
  try{
   if(!worker){start();last=null}
   current=r;active=true;
   const {id,w,world,lighting,cam}=r;
   worker.postMessage({id,w,h:Math.round(w*9/16),world:world===last&&lastPack===world.packKey?null:world,lighting,cam});last=world;lastPack=world.packKey;
  }catch{active=false;current=null;fallback(r)}
 }
 return {render:(world,cam,w,lighting,stream=false)=>new Promise((resolve,reject)=>{
  const r={id:++seq,world,cam,w,lighting,stream,resolve,reject};
  if(active){if(queued)queued.resolve(null);queued=r}else run(r);
 }),stop(){if(worker)worker.terminate();worker=null;active=false;last=null;if(current)current.resolve(null);if(queued)queued.resolve(null);current=queued=null}};
};
C.orbitCamera=({at,angle=0,elevation=16,distance=72,side=0,f=790,shiftY=340,extend=true})=>{
 const a=angle*Math.PI/180,b=elevation*Math.PI/180;
 return {pos:[at[0]-Math.sin(a)*Math.cos(b)*distance,at[1]+Math.sin(b)*distance,at[2]-Math.cos(a)*Math.cos(b)*distance],
  yaw:angle,pitch:elevation,f,shift:[640+side,shiftY],extend,distance};
};
})();
