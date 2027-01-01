// Find a clear sight line without moving the subject, then fit the
// projected silhouette. All coordinates here are in world units, so a
// small platform crop, a jump, or a banked camera keep their margins.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform,E=C.performEngine;
const t=(z,e)=>C.i18n?.english?e:z,deg=Math.PI/180,{turn,delta,clamp}=E;
const shift=(a,b)=>a.map((x,i)=>x-b[i]);
const sum=(a,b)=>a.map((x,i)=>x+b[i]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function ray(f,eye,point){
 const [x,y,z]=shift(point,eye),len=Math.hypot(x,y,z);
 if(len<.25)return false;
 return f.safeDistance(eye,Math.atan2(-x,-z)/deg,Math.atan2(y,Math.hypot(x,z))/deg,len-.1)>=len-.101;
}
// A technically clear ray can still leave a blade across both eyes.
// Penalize segments projecting into the face, scaled by projected head size.
function blocked(cam,head,height,grips){
 const p=C.projectPoint(cam,head);
 const radius=height*cam.f*.137/p.forward;
 let score=0;
 for(const [start,end] of grips){
  const a=C.projectPoint(cam,start),b=C.projectPoint(cam,end);
  if(Math.min(a.forward,b.forward)>p.forward)continue;
  const u=b.x-a.x,v=b.y-a.y,f=clamp(((p.x-a.x)*u+(p.y-a.y)*v)/(u*u+v*v+.001),0,1);
  const dist=Math.hypot(p.x-a.x-f*u,p.y-a.y-f*v);
  score+=clamp(1-dist/(radius*1.24),0,1)*9;
 }
 return score;
}
function silhouette(pose){
 const {lo,hi,center}=pose;
 return [.52,.84,.24].map(k=>[center[0],lo[1]+(hi[1]-lo[1])*k,center[2]]);
}
P.clearShot=({d,draft,r,terrain,output,series=false,bank:slant})=>{
 const a=draft[r.bucket][r.slot],p=draft.stands[r.index],java=!!d.data.place;
 const crop=C.platformBounds(d.draft),f=terrain(),eye=output.opt;
 const boxes=[P.poseBox(a,p,java)];
 const b=a.exposureSet;
 if(series&&!b)throw Error(t('先在「道具 → 连拍残影」取样。','Use Props → Echo to sample a pose first.'));
 if(series)for(const row of P.exposureRows(b)){
  const pair=P.exposurePair(a,p,row,b.style,java);
  boxes.push(P.poseBox(pair.actor,pair.point,java));
 }
 const lo=[0,1,2].map(i=>Math.min(...boxes.map(v=>v.lo[i])));
 const hi=lo.map((_,i)=>Math.max(...boxes.map(v=>v.hi[i])));
 const center=lo.map((x,i)=>(x+hi[i])/2),stage=shift(center,d.data.origin);
 const focus=silhouette(boxes[0]),grips=[];
 if(!a.uid){
  const marks={cam:{java},origin:d.data.origin,dimension:p.dim,stage:[p]};
  const world=k=>C.stageAttachment(d.draft,marks,p.id,k);
  focus[1]=world('face')||sum(r.state.pos,[0,P.eyeHeight(a,r.state),0]);
  for(const side of ['right','left']){
   if(!a[side]||a[side]==='none')continue;
   const start=world(side),end=world(side+'Tip');
   if(start&&end)grips.push([start,end]);
  }
  focus[0]=sum(r.state.pos,[0,r.state.height*(r.state.crouch?.5:.61),0]);
 }
 const cloud=boxes.flatMap(q=>q.points.map(pt=>shift(pt,center)));
 const far=shift(boxes.at(-1).center,boxes[0].center),extent=Math.hypot(far[0],far[2]);
 const front=turn(r.state.heading+180);
 const side=turn(Math.atan2(-far[2],far[0])/deg);
 const along=turn(side+(Math.abs(delta(side,front))>90?180:0));
 const sideView=extent>.28&&series;
 const yaw=sideView?turn(along+clamp(delta(along,front)*.4,-24,24)):series?front:turn(eye.angle);
 const tilt=series?5:clamp(eye.elevation,-28,44),bank=slant??(series?(java?-7:7):clamp(eye.bank||0,-25,25));
 const cs=Math.cos(bank*deg),sn=Math.sin(bank*deg);
 const angles=series?[0,17,-17,39,-39,72,-72,114,-114,149,-149,180]:[0,10,-10,23,-23,44,-44,77,-77,120,-120,180];
 const pitches=[...new Set([tilt,22,-11,39])];
 const fill=series?.88:.82,w=crop.width,h=720;
 const nominal=series?810:clamp(eye.f||800,460,1450);
 let winner=null;
 const axes={...C.orbitCamera({at:center}),java};
 for(const dy of angles)for(const pitch of pitches){
  const angle=turn(yaw+dy);
  axes.yaw=angle;axes.pitch=pitch;
  const y=angle*deg,c=Math.cos(y),s=Math.sin(y),v=Math.sin(pitch*deg),u=Math.cos(pitch*deg),sign=java?-1:1;
  const right=[sign*c,0,-sign*s],up=[s*v,u,c*v],forward=[s*u,-v,c*u];
  let wish=.65;const pts=[];
  // Work in camera axes until a winning lens is chosen. No terrain
  // renders, worker launches or resolution-dependent masks during search.
  for(const point of cloud){
   const h=dot(right,point),v=dot(up,point),z=dot(forward,point);
   const x=h*cs+v*sn,b=v*cs-h*sn;
   wish=Math.max(wish,Math.max(Math.abs(x)*2/w,Math.abs(b)/360)*nominal/fill-z,.18-z);
   pts.push([x,b,z]);
  }
  const distance=f.safeDistance(center,angle,pitch,Math.min(wish,72));
  if(distance<.35)continue;
  const pos=center.map((v,i)=>v-distance*forward[i]);
  if(f.solid(pos[0],pos[1]-.1,pos[2],.1,.2))continue;
  let left=Infinity,rightmost=-Infinity,top=-Infinity,bottom=Infinity,bad=false;
  for(const [x,y,z] of pts){
   const n=z+distance;
   if(n<.095){bad=true;break}
   const q=x/n,t=y/n;
   if(q<left)left=q;if(q>rightmost)rightmost=q;
   if(t<bottom)bottom=t;if(t>top)top=t;
  }
  if(bad)continue;
  const lens=Math.min(w/(rightmost-left),h/(top-bottom))*fill;
  if(!(lens>152&&lens<=6500))continue;
  const shiftY=360+(top+bottom)*lens*.5,offset=crop.x+w*.5-640-(left+rightmost)*lens*.5;
  if(Math.abs(offset)>1050||shiftY< -1450||shiftY>1450)continue;
  const cam={...axes,pos,f:lens,shift:[640+offset,shiftY],bank};
  const centers=boxes.map(v=>C.projectPoint(cam,v.center));
  let separation=0;
  for(let i=1;i<centers.length;i++){
   const {x,y}=centers[i],b=centers[i-1];
   separation+=Math.min(1,Math.hypot(x-b.x,y-b.y)/Math.min(w*.2,174));
  }
  const penalty=Math.abs(dy)*(series?.022:.052)+Math.abs(pitch-tilt)*.06+Math.abs(Math.log(lens/nominal))*2;
  let score=separation*1.15-penalty;
  if(series)score+=Math.cos(delta(angle,front)*deg)*1.5;
  if(grips.length)score-=blocked(cam,focus[1],p.height,grips);
  if(winner&&score<=winner.score)continue;
  if(!ray(f,pos,focus[1]))continue;
  if(!ray(f,pos,focus[0]))score-=9;
  if(!ray(f,pos,focus[2]))score-=1;
  for(const b of boxes.slice(1))if(!ray(f,pos,b.center))score-=3;
  if(!winner||winner.score<score)winner={score,opt:{at:stage,distance,angle,elevation:pitch,bank,eye:false,fly:false,
   f:lens,side:offset,shiftY}};
 }
 if(!winner)throw Error(t('镜头前有遮挡。请挪出一点空间再试。','No clear line of sight. Try moving into the open.'));
 return winner.opt;
};
})();
