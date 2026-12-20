/* A world already has exact block coverage in its saved depth map. For an
   imported flat image, store a few normalized sample positions instead of
   ever cutting holes in the user's photo. Samples move with pan and zoom. */
(()=>{
'use strict';
const C=window.CoverStudio;
const samples=new WeakMap(),planes=new WeakMap();
C.hasSky=b=>!!(b.liveDepth||b.depthFile||b.skyCut);
C.validSkyCut=d=>d&&Number.isInteger(d.tolerance)&&d.tolerance>=0&&d.tolerance<=100&&
 Array.isArray(d.points)&&d.points.length>=1&&d.points.length<=8&&
 d.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(t=>Number.isFinite(t)&&t>=0&&t<=1));
C.skyPoint=(b,bg,x,y)=>{
 const [left,top,w,h]=C.photoBox(bg,b);
 return [C.clamp((x-left)/w),C.clamp((y-top)/h)];
};
function sampled(bg,d){
 const key=JSON.stringify([d.tolerance,d.points]),old=samples.get(bg);
 if(old?.key===key)return old;
 const scale=Math.min(1,1600/Math.max(bg.width,bg.height));
 const w=Math.max(1,Math.round(bg.width*scale)),h=Math.max(1,Math.round(bg.height*scale));
 const c=C.canvas(w,h),g=c.getContext('2d',{willReadFrequently:true});
 g.drawImage(bg,0,0,w,h);
 const p=g.getImageData(0,0,w,h).data,land=new Uint8Array(w*h).fill(1);
 const visited=new Uint8Array(w*h),queue=new Int32Array(w*h);
 const radius=3*(d.tolerance*2.55)**2;
 // Region growing is seed-relative. A matching blue area below a mountain
 // is not sky simply because it is the same colour as the sampled sky.
 d.points.forEach(([x,y],i)=>{
  const seed=Math.min(w-1,Math.floor(x*w))+Math.min(h-1,Math.floor(y*h))*w;
  const j=seed*4,r=p[j],v=p[j+1],b=p[j+2],a=p[j+3];
  let n=0;
  function visit(index){
   if(visited[index]===i+1)return;
   visited[index]=i+1;
   const k=index*4;
   if((r-p[k])**2+(v-p[k+1])**2+(b-p[k+2])**2+(a-p[k+3])**2>radius)return;
   land[index]=0;queue[n++]=index;
  }
  visit(seed);
  for(let head=0;head<n;head++){
   const at=queue[head],col=at%w;
   if(col)visit(at-1);
   if(col+1<w)visit(at+1);
   if(at>=w)visit(at-w);
   if(at+w<land.length)visit(at+w);
  }
 });
 const mask={key,width:w,height:h,depth:land};
 samples.set(bg,mask);return mask;
}
C.skyLayer=(b,bg,width,height)=>{
 const world=C.stageDepth(b),map=world||(b.skyCut&&bg&&sampled(bg,b.skyCut));
 if(!map)return null;
 const box=C.photoBox(world?map:bg,b),key=[width,height,...box].join(':');
 const existing=planes.get(map);
 if(!b.liveDepth&&existing?.key===key)return existing;
 const [left,top,w,h]=box,scale=width/1280;
 const mx=map.width/w,my=map.height/h;
 const column=x=>Math.min(map.width-1,Math.max(0,Math.floor((x-left)*mx)));
 const row=y=>Math.min(map.height-1,Math.max(0,Math.floor((y-top)*my)))*map.width;
 const contains=(x,y)=>!(map.depth[column(x)+row(y)]>0);
 // Each band is a run of zero-depth pixels, including gaps through leaf
 // blocks. Keep the projection at integer output pixels to avoid seams.
 let sky,land;
 function build(stride=1){
  const cols=new Int32Array(width);
  for(let x=0;x<width;x+=stride)cols[x]=column((x+.5)/scale);
  const path=new Path2D();
  let count=0;
  for(let y=0;y<height;y+=stride){
   const base=row((y+.5)/scale);
   let start=-1;
   for(let x=0;x<width;x+=stride){
    if(!(map.depth[base+cols[x]]>0)){
     if(start<0)start=x;
    }else if(start>=0){
     path.rect(start,y,x-start,stride);start=-1;
     // Bound path memory even for a noisy checkerboard depth image.
     if(++count>100000)return build(stride*2);
    }
   }
   if(start>=0)path.rect(start,y,width-start,stride);
  }
  return path;
 }
 const clip=(g,part='sky')=>{
  sky??=build();
  if(part==='terrain'&&!land){
   land=new Path2D(sky);land.rect(0,0,width,height);
  }
  const m=g.getTransform();
  g.resetTransform();g.clip(part==='terrain'?land:sky,'evenodd');g.setTransform(m);
 };
 const plane={key,clip,contains};
 if(!b.liveDepth)planes.set(map,plane);
 return plane;
};
// A cave or a close-up wall also has a depth map. Do not auto-hide a
// new 7 × 3 board behind the surface if there is very little visible sky.
C.roomForBadges=(b,bg)=>{
 if(!bg||!C.hasSky(b))return false;
 const matte=C.skyLayer(b,bg,1280,720);
 if(!matte)return false;
 let n=0;
 for(const y of [54,218,382])for(let x=148;x<=1132;x+=164)
  if(matte.contains(x,y)&&++n>=5)return true;
 return false;
};
// Export just the selected background pass. This excludes the other pass,
// the free-standing characters and all stickers, even if they are visible.
C.skyPNG=(state,bg,part,width=state.renderWidth||1920)=>{
 const b=state.background,h=Math.round(width*9/16),mask=C.skyLayer(b,bg,width,h);
 if(!bg||!mask||!['sky','terrain'].includes(part))throw Error('请先标记天空或使用 3D 取景。');
 const output=C.canvas(width,h),g=output.getContext('2d');
 // Live frames may use putImageData, which ignores a pre-existing clip.
 g.save();g.scale(width/1280,width/1280);C.drawPhoto(g,bg,b,width/1280);g.restore();
 g.save();mask.clip(g,part==='sky'?'terrain':'sky');g.clearRect(0,0,width,h);g.restore();
 return C.platformCrop(output,state);
};
})();
