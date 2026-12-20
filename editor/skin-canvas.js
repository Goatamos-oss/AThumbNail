/* Isolated paint surface for both actors and entities. The preview projects
   the editor mesh and keeps the source texel of every visible sample. */
(()=>{
'use strict';
const C=window.CoverStudio,clamp=C.clamp;
// Look for paired inner/outer eye contrast near the canonical fifth row.
// Uniform, abstract and face-covered skins keep the standard alignment.
function eyeLine(base){
 const unit=base.width/64;
 const sample=(x,y)=>{
  const k=(Math.floor((8.5+y)*unit)*base.width+Math.floor((8.5+x)*unit))*4;
  return base.p.subarray(k,k+4);
 };
 const contrast=(a,b)=>a[3]<128||b[3]<128?0:Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 let best=4,score=70;
 for(const y of [4,3,5]){
  const l=contrast(sample(1,y),sample(2,y)),r=contrast(sample(5,y),sample(6,y));
  const match=Math.min(l,r)-(y===4?0:25);
  if(match>score){score=match;best=y}
 }
 return best;
}
const bounds=q=>{
 const m=64/(q.atlas||64),[u,v,w,h]=q.uv.map(n=>n*m);
 return [Math.min(u,u+w),Math.min(v,v+h),Math.abs(w),Math.abs(h)];
};
function build(target,base,mob,shape){
 const a=mob?C.mobActor({...target,mobState:'idle',mobPose:'idle',mobBones:null,headTurn:0,headNod:0,phase:0,
  mobRoll:0,bodyPitch:0,mobShape:shape,riders:0}):{...C.blankActor('test','',target.skin),slim:target.slim,pose:'calm'};
 const {faces}=C.skinMesh({...a,pitch:0,yaw:0,roll:0,outer:true});
 const zones=new Map(),joints=new Set();
 for(const q of faces){
  if(q.jointKey)joints.add(q.jointKey);
  q.editable=q.src===base;
  if(!q.editable||q.repeat||q.name!=='front')continue;
  const k=mob?q.jointKey:q.head?'head':'body';
  if(!k||!mob&&!q.base)continue;
  const rect=bounds(q),prev=zones.get(k);
  if(!prev||rect[2]*rect[3]>prev[2]*prev[3])zones.set(k,rect);
 }
 const front=zones.get('head')||zones.get('body')||zones.values().next().value||[8,8,8,8];
 const box=front.map((n,i)=>clamp(n,i>1?.125:0,128));
 const line=mob?4:eyeLine(base);
 box[1]+=line-4;
 if(!mob&&line>4)box[3]-=line-4;
 return {faces,joints:[...joints],zones,box,line};
}
function drawModel(canvas,mesh,source,view){
 const W=canvas.width,H=canvas.height,g=canvas.getContext('2d');
 const out=g.createImageData(W,H),p=out.data;
 const z=new Float32Array(W*H).fill(-Infinity),pickZ=new Float32Array(W*H).fill(-Infinity);
 const hit=new Int32Array(W*H).fill(-1),part=new Int32Array(W*H).fill(-1);
 const yaw=view.yaw*Math.PI/180,pitch=view.pitch*Math.PI/180;
 const c=Math.cos(yaw),s=Math.sin(yaw),u=Math.cos(pitch),v=Math.sin(pitch);
 const spin=([x,y,z])=>[c*x+s*z,u*y-v*(c*z-s*x),v*y+u*(c*z-s*x)];
 const quads=[],list=mesh.faces;
 let lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];
 const frame=view.head&&list.some(q=>q.head||q.jointKey==='head');
 for(const [index,q] of list.entries()){
  if(!view.mob&&!q.base&&view.layer==='base')continue;
  const pts=[q.p,q.p1,q.p2,q.p3].map(spin);
  if(!frame||q.head||q.jointKey==='head'){
   for(const pt of pts)for(let d=0;d<2;d++){lo[d]=Math.min(lo[d],pt[d]);hi[d]=Math.max(hi[d],pt[d])}
  }
  const n=spin(q.n);
  if(n[2]<1e-6)continue;
  quads.push({q,index,pts,shade:clamp(.76+.22*n[2]+.22*n[1]-.14*n[0],.5,1.1)});
 }
 const sc=.83*view.zoom*Math.min(W/Math.max(.5,hi[0]-lo[0]),H/Math.max(.5,hi[1]-lo[1]));
 const proj=([x,y,z])=>[(x-(lo[0]+hi[0])/2)*sc+W/2,H/2-(y-(lo[1]+hi[1])/2)*sc,z];
 for(const {q,pts,index,shade} of quads){
  const [[x,y,Z],[x1,y1,z1],[x2,y2,z2],[x3,y3]]=pts.map(proj);
  const ax=x1-x,ay=y1-y,bx=x2-x,by=y2-y,det=ax*by-ay*bx;
  if(Math.abs(det)<1e-6)continue;
  const x0=Math.max(0,Math.floor(Math.min(x,x1,x2,x3))),X=Math.min(W,Math.ceil(Math.max(x,x1,x2,x3)));
  const y0=Math.max(0,Math.floor(Math.min(y,y1,y2,y3))),Y=Math.min(H,Math.ceil(Math.max(y,y1,y2,y3)));
  const tex=q.editable?source:q.src,[tx,ty,tw,th]=q.uv,m=q.repeat?1:tex.width/(q.atlas||64);
  const canPaint=q.editable&&(view.mob||view.layer==='outer'&&!q.base||view.layer==='base'&&q.base||view.layer==='both');
  for(let j=y0;j<Y;j++)for(let i=x0,k=j*W+i;i<X;i++,k++){
   const r=((i+.5-x)*by-(j+.5-y)*bx)/det,t=((j+.5-y)*ax-(i+.5-x)*ay)/det;
   if(r<0||r>=1||t<0||t>=1||q.triangle&&r+t>1)continue;
   const xx=Math.floor((tx+r*tw)*m),yy=Math.floor((ty+t*th)*m);
   if(xx<0||yy<0||xx>=tex.width||yy>=tex.height)continue;
   const depth=Z+r*(z1-Z)+t*(z2-Z);
   const key=yy*tex.width+xx,idx=key*4;
   const solid=tex.p[idx+3]>=104;
   if(depth>pickZ[k]&&(solid||canPaint&&view.layer==='outer')){
    hit[k]=canPaint?key:-1;part[k]=index;pickZ[k]=depth;
   }
   if(!solid||depth<=z[k])continue;
   z[k]=depth;
   for(let channel=0;channel<3;channel++)p[4*k+channel]=tex.p[idx+channel]*shade;
   p[4*k+3]=255;
  }
 }
 g.putImageData(out,0,0);
 return (x,y)=>{
  if(x<0||y<0||x>=W||y>=H)return null;
  const key=Math.floor(y)*W+Math.floor(x),q=list[part[key]];
  return !q?null:{index:hit[key],joint:q.jointKey,box:bounds(q),outer:!q.base};
 };
}
// The image stays at the source resolution. The viewport can show the
// entire UV sheet or an individual face without changing the data.
function sheet(canvas,surface,area,grid,cursor,mask){
 const w=canvas.width,h=canvas.height,g=canvas.getContext('2d');
 const [x,y,b,d]=area,mag=Math.min(w/b,h/d),u=(w-mag*b)*.5,v=(h-mag*d)*.5;
 g.clearRect(0,0,w,h);g.imageSmoothingEnabled=false;
 g.drawImage(surface.image,x,y,b,d,u,v,mag*b,mag*d);
 if(grid&&mag>=6){
  g.beginPath();
  for(let i=0;i<=b;i++){const a=Math.floor(i*mag+u)+.5;g.moveTo(a,v);g.lineTo(a,h-v)}
  for(let i=0;i<=d;i++){const a=Math.floor(i*mag+v)+.5;g.moveTo(u,a);g.lineTo(w-u,a)}
  g.strokeStyle='#131a204d';g.lineWidth=1;g.stroke();
 }
 if(mask){
  const [X,Y,B,D]=mask.map(n=>n*surface.width/64);
  g.save();g.beginPath();g.rect(u,v,mag*b,mag*d);g.clip();
  g.setLineDash([5,3]);g.strokeStyle='#90ebce';g.lineWidth=2;
  g.strokeRect(u+(X-x)*mag,v+(Y-y)*mag,B*mag,D*mag);g.restore();
 }
 if(cursor!=null&&cursor>=0){
  const col=cursor%surface.width-x,row=Math.floor(cursor/surface.width)-y;
  if(col>=0&&row>=0&&col<b&&row<d){
   const rect=[u+col*mag,v+row*mag,mag,mag];
   g.strokeStyle='#131822';g.lineWidth=4;g.strokeRect(...rect);
   g.strokeStyle='white';g.lineWidth=2;g.strokeRect(...rect);
  }
 }
 return (px,py)=>{
  const i=Math.floor((px-u)/mag),j=Math.floor((py-v)/mag);
  return i<0||j<0||i>=b||j>=d?-1:(j+y)*surface.width+i+x;
 };
}
function stroke(ink,base,settings,i,j=i){
 const w=base.width,h=base.height,words=new Uint32Array(ink.buffer);
 const {kind,mirror,area,color,weight}=settings;
 const [x,y,b,d]=area;
 const [r,g,blue]=C.rgb(color);
 const value=kind==='restore'?0:kind==='erase'?(1<<24)>>>0:(r|(g<<8)|(blue<<16)|(255<<24))>>>0;
 const mark=k=>{
  // Java player base faces are opaque. Erasing there reveals the original
  // skin. The hat and other overlays still support real transparency.
  if(kind==='erase'&&settings.player){
   const u=(k%w)*64/w,v=Math.floor(k/w)*64/w;
   if(v<16&&u<32||v>=16&&v<32&&u<56||v>=48&&u>=16&&u<48){
    words[k]=0;return;
   }
  }
  words[k]=value;
 };
 const stamp=k=>{
  mark(k);
  if(mirror)mark(k+2*x+b-1-2*(k%w));
 };
 const inside=(xx,yy)=>xx>=x&&xx<x+b&&yy>=y&&yy<y+d&&xx<w&&yy<h&&xx>=0&&yy>=0;
 if(kind==='fill'){
  if(!inside(i%w,Math.floor(i/w)))return;
  const raw=new Uint32Array(base.p.buffer,base.p.byteOffset,w*h);
  const colorAt=key=>words[key]?(words[key]>>>24===1?0:words[key]):raw[key],test=colorAt(i);
  const todo=[i],visited=new Uint8Array(w*h);
  visited[i]=1;
  const next=k=>{if(!visited[k]&&colorAt(k)===test){visited[k]=1;todo.push(k)}};
  while(todo.length){
   const k=todo.pop(),xx=k%w,yy=Math.floor(k/w);
   if(xx>x)next(k-1);if(xx<x+b-1)next(k+1);
   if(yy>y)next(k-w);if(yy<y+d-1)next(k+w);
  }
  for(let k=0;k<w*h;k++)if(visited[k])stamp(k);
  return;
 }
 const x0=i%w,y0=Math.floor(i/w),dx=j%w-x0,dy=Math.floor(j/w)-y0,n=Math.max(1,Math.abs(dx),Math.abs(dy));
 for(let step=0;step<=n;step++){
  const tx=x0+Math.round(dx*step/n),ty=y0+Math.round(dy*step/n);
  for(let xx=tx-weight+1;xx<tx+weight;xx++)for(let yy=ty-weight+1;yy<ty+weight;yy++){
   if(inside(xx,yy))stamp(yy*w+xx);
  }
 }
}
C.skinCanvas={build,drawModel,sheet,stroke,eyeLine};
})();
