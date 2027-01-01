// Screen-space negative space for still covers. Translate the lens, never
// the foreground or actor. No mutation of world positions or the 2D stack.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform,{clamp}=C.performEngine;
P.staticForeground=(s,frame,stands)=>{
 const fixed=new Set(stands.map(p=>p.id));
 const ids=new Set([...s.actors,...s.labels].filter(a=>!a.bind&&a.visible).map(a=>a.uid||a.id));
 const seen=new Set(),boxes=[];
 for(const b of frame.boxes){
  if(fixed.has(b.uid)||!ids.has(b.uid)||!Number.isFinite(b.x+b.y+b.w+b.h))continue;
  const c=Math.abs(Math.cos((b.angle||0)*Math.PI/180)),sn=Math.sqrt(Math.max(0,1-c*c));
  const w=(Math.abs(b.w)*c+Math.abs(b.h)*sn)*.5,h=(Math.abs(b.h)*c+Math.abs(b.w)*sn)*.5;
  // Full-bleed pictures, weather, vignettes and framing effects aren't titles.
  if(w<5||h<4||w>510&&h>274)continue;
  const id=[b.uid,b.x,b.y,w,h].join(':');if(seen.has(id))continue;
  seen.add(id);boxes.push({l:b.x-w,r:b.x+w,t:b.y-h,b:b.y+h});
 }
 return boxes;
};
// The supplied silhouette is already projected with any camera roll, game
// handedness and crop. Test a coarse grid, then refine around the best fit.
P.solveSpace=(opt,area,points,boxes)=>{
 if(!points.length||!boxes.length)return opt;
 let best=Infinity,solution=opt,dx=0,dy=0,zoom=1;
 const x0=(opt.side||0)+640,y0=opt.shiftY??340;
 points=points.map(p=>({...p,u:p.x-x0,v:p.y-y0}));
 const probe=(x,y,k)=>{
  const side=x+x0-640,vertical=y+y0;
  if(Math.abs(side)>1080||Math.abs(vertical)>1550||k*opt.f<60)return;
  let cost=2.5*(x*x/(area.width*area.width)+y*y/(720*720))+(1-k)*2.5;
  for(const p of points){
   const u=x0+x+k*p.u,v=y0+y+k*p.v,w=p.w*k,h=p.h*k;
   const edge=Math.max(0,area.x+10-u+w,u+w-area.x-area.width+10,10-v+h,v+h-710);
   let overlap=Math.min(1,edge/Math.max(w,h,6))*2.5;
   for(const b of boxes){
    const sx=Math.min(b.r+13-u+w,u+w-b.l+13);
    if(sx<=0)continue;
    const sy=Math.min(b.b+13-v+h,v+h-b.t+13);
    if(sy>0)overlap=Math.max(overlap,Math.min(1,sx/(w*1.35),sy/(h*1.35)));
   }
   cost+=overlap*p.weight;
   if(cost>=best)return;
  }
  best=cost;dx=x;dy=y;zoom=k;
  solution=!x&&!y&&k===1?opt:{...opt,side,shiftY:vertical,f:opt.f*k};
 };
 probe(0,0,1);
 if(!best)return opt;
 for(const f of [1,.93,.84,.73])for(let i=-14;i<=14;i++)for(let j=-9;j<=9;j++)probe(i*area.width/25,j*30,f);
 const x=dx,y=dy,k=zoom;
 for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++)probe(x+i*area.width/125,y+j*6,k);
 return solution;
};
P.roomForLayers=({d,draft,opt,output,roles,boxes})=>{
 if(!boxes?.length)return opt;
 const area=C.platformBounds(d.draft),cam={...C.orbitCamera(opt),java:!!d.data.place};
 const marks={cam,origin:d.data.origin,dimension:d.blocks.field.dim,stage:draft.stands};
 const points=[];
 for(const r of new Set(roles)){
  if(!r||!C.sceneVisible({objects:d.objects,outputID:output.outputID},r.p.id))continue;
  const p=draft.stands[r.index],a=draft[r.bucket][r.slot];
  const body=P.posedVolume(draft,r,cam.java);
  const project=at=>C.projectPoint(cam,at.map((v,i)=>v-d.data.origin[i]));
  function add(at,mass,w,h){
   if(!at)return;
   const q=project(at);
   if(q.forward<.09||q.x<area.x-20||q.x>area.x+area.width+20||q.y<0||q.y>720)return;
   const scale=clamp(cam.f*(a.uid?body.height:p.height)/q.forward,36,Math.min(area.width*2,1700));
   points.push({x:q.x,y:q.y,w:scale*w,h:scale*h,weight:mass});
  }
  const joint=k=>C.stageAttachment(draft,marks,p.id,k);
  add(!a.uid&&joint('face')||body.center,10,.151,.164);
  if(!a.uid){
   const eye=joint('face');
   if(eye){
    // Include the crown, even in a rolled or overhead view where the
    // projected face lies almost an entire head below the top silhouette.
    const top=body.points.map(project).filter(v=>v.forward>.08).sort((u,v)=>u.y-v.y)[0];
    const focus=project(eye);
    if(top&&Math.abs(top.x-focus.x)<300&&top.y> -118&&top.y<550)
     points.push({x:top.x,y:top.y,w:28,h:22,weight:2});
   }
  }
  add(body.center,3,.12,.14);
  if(!a.uid){
   for(const side of ['left','right'])if(a[side]&&a[side]!=='none')add(joint(side+'Tip'),1.2,.055,.055);
  }
  // Only protect the lower edge in full length shots.
  const floor=project([body.center[0],body.lo[1],body.center[2]]);
  if(floor.y<700&&floor.y>245)add([body.center[0],body.lo[1],body.center[2]],1,.06,.02);
 }
 return P.solveSpace(opt,area,points,boxes);
};
})();
