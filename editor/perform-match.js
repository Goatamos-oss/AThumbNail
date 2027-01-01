// Reframe static poses against hand-placed landmarks. All coordinates
// live in the 1280 x 720 uncropped output plane. The target pixels and
// bitmap are session-only and never become scene or project fields.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform;
const t=(z,e)=>C.i18n?.english?e:z,clamp=C.clamp;
const sq=x=>x*x,degrees=180/Math.PI,wrap=n=>((n+180)%360+360)%360-180;
const point=(p)=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
const bad=()=>Error(t('标记点靠得太近，换两个相距更远的位置。','Pick landmarks that are farther apart.'));
const mean=(list,key)=>list.reduce((s,p)=>s+p[key],0)/list.length;
P.plateFit=(camera,pairs,orbit=false,java=false)=>{
 if(!pairs.length||pairs.length>40||!pairs.every(a=>point(a.xyz)&&Number.isFinite(a.x+a.y)))throw bad();
 const start={...camera},n=pairs.length,first={...C.orbitCamera(start),java};
 const before=pairs.map(p=>C.projectPoint(first,p.xyz));
 if(before.some(q=>!(q.forward>.06)))throw Error(t('取景点在镜头后方，请先选择全身机位。','Choose Full framing first. A landmark is behind the lens.'));
 const x0=mean(pairs,'x'),y0=mean(pairs,'y');
 const goal=pairs.map(p=>[p.x-x0,p.y-y0]);
 const spread=goal.reduce((s,[x,y])=>s+x*x+y*y,0);
 if(n>1&&spread<32)throw bad();
 // For any orbit, eliminate image scale, roll and translation with a
 // 2D least-squares similarity fit. One mark translates the lens only.
 const solve=(opt)=>{
  const cam={...C.orbitCamera({...opt,f:1,side:-640,shiftY:0,bank:0}),java};
  const pts=pairs.map(p=>C.projectPoint(cam,p.xyz));
  if(pts.some(p=>p.forward<.07||!Number.isFinite(p.x+p.y)))return null;
  const cx=mean(pts,'x'),cy=mean(pts,'y');
  let d=0,s=0,c=0;
  for(let i=0;i<n;i++){
   const x=pts[i].x-cx,y=pts[i].y-cy,[u,v]=goal[i];
   d+=x*x+y*y;s+=x*v-y*u;c+=x*u+y*v;
  }
  if(n>1&&(d<1e-9||s*s+c*c<1e-12))return null;
  const f=n===1?camF:clamp(Math.hypot(c,s)/d,60,6500);
  const bank=n===1?first.bank||0:Math.atan2(s,c)*degrees;
  const a=f*Math.cos(bank/degrees),b=f*Math.sin(bank/degrees);
  const side=clamp(x0-640-a*cx+b*cy,-1100,1100),shiftY=clamp(y0-b*cx-a*cy,-1600,1600);
  let error=0;
  const residuals=[];
  for(let i=0;i<n;i++){
   const {x,y}=pts[i],u=640+side+x*a-y*b-pairs[i].x,v=shiftY+x*b+y*a-pairs[i].y;
   error+=sq(u)+sq(v);residuals.push(u,v);
  }
  return {opt:{...opt,f,bank,side,shiftY},error,rms:Math.sqrt(error/n),residuals};
 };
 const camF=first.f,plain=solve(start);
 if(!plain)throw bad();
 if(!orbit||n<3||plain.rms<.01)return plain;
 // Rotate around the cast instead of a distant terrain focus. Preserve
 // the original camera position in the zero-delta solution.
 const distance=mean(before,'forward');
 if(!(distance>.12&&distance<=160))return plain;
 const pivot=C.unprojectPoint(first,first.shift[0],first.shift[1],distance);
 const limits=[[ -75,75 ],[Math.max(-55,-88-first.pitch),Math.min(55,88-first.pitch)],
  n<4?[0,0]:[Math.max(Math.log(.15/distance),-1.0),Math.min(Math.log(160/distance),1.0)]];
 const candidate=v=>{
  const z=v.map((u,i)=>clamp(u,...limits[i]));
  const opt={...start,at:pivot,distance:distance*Math.exp(z[2]),angle:wrap(first.yaw+z[0]),elevation:first.pitch+z[1],eye:false,fly:false};
  delete opt.orbit;delete opt.borders;
  const res=solve(opt);
  if(!res)return null;
  // Prefer the near solution for flat or symmetric silhouettes.
  res.z=z;res.cost=res.error+.0002*(sq(z[0])+sq(z[1]))+.4*sq(z[2])+.00025*sq(wrap(res.opt.bank-(first.bank||0)));
  return res;
 };
 const improve=start=>{
  let cur=start;
  // Coordinate pattern search with a shrinking trust radius. Each trial
  // projects only the selected points, never renders a scene or reposes it.
  for(let step=16;step>.003;step*=.5){
   for(let rep=0;rep<5;rep++){
    let best=cur;
    const dz=n>3?step/43:0;
    for(const [x,y,z] of [[step,0,0],[0,step,0],[step,step,0],[step,-step,0],...(dz?[[0,0,dz],[step,0,dz],[step,0,-dz],[0,step,dz],[0,step,-dz]]:[])]){
     for(const sign of [-1,1]){
      const m=candidate([cur.z[0]+x*sign,cur.z[1]+y*sign,cur.z[2]+z*sign]);
      if(m&&m.cost<best.cost)best=m;
     }
    }
    if(best===cur)break;
    cur=best;
   }
  }
  return cur;
 };
 const seeds=[[0,0,0],[-38,0,0],[38,0,0],[0,-32,0],[0,32,0]];
 const opts=seeds.map(candidate).filter(Boolean).sort((a,b)=>a.cost-b.cost);
 if(!opts.length)return plain;
 const best=[improve(opts[0]),...(opts.length>1?[improve(opts[1])]:[])].sort((a,b)=>a.cost-b.cost)[0];
 return best.cost<plain.error?best:plain;
};
// Actor-local endpoint names, independent of whether a mirror or rear
// camera puts the right wrist on the left side of the reference.
P.plateLandmarks=(q,role=q.current)=>{
 const f=q.joints.frame(role),points=new Map();
 const pick=(key,label,xyz,limb=false)=>{
  if(!point(xyz)||xyz[2]<.06)return;
  points.set(key,{key,label,x:xyz[0],y:xyz[1],xyz:C.unprojectPoint(f.cam,...xyz),limb});
 };
 if(!f.rig.mob){
  for(const [key,z,e] of [['head','头中心','Head'],['body','胸口','Torso'],['ra','右手','R hand'],['la','左手','L hand'],['rl','右脚','R foot'],['ll','左脚','L foot']]){
   const p=f.parts.find(p=>p.k===key);
   if(p){
    const limb=key!=='head'&&key!=='body';
    // Bone centers are hinges. The head pivots at its neck and
    // the body at its belt. Interpolate in 3D before projection.
    const b=p.b,hi=key==='head'?f.anchors.head:b.tip;
    const center=limb?p.tip:f.view.project(b.center.map((n,i)=>n+(hi[i]-n)*(key==='head'?4/8.8:.64)));
    pick(key,t(z,e),center,limb);
   }
  }
  for(const [key,z,e] of [['rightTip','右道具尖','R tip'],['leftTip','左道具尖','L tip']]){
   if(point(f.anchors[key]))pick(key,t(z,e),f.view.project(f.anchors[key]));
  }
 }else{
  for(const p of f.parts.slice(0,32))pick(p.k,t(C.mobBoneTitle(p.k),p.k),p.tip,true);
 }
 return points;
};
})();
