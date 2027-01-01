// Static stage: positions are feet in world coordinates. Fixed-rate
// stepping decouples controls from the variable-cost scene renderer.
((root,make)=>{
 const api=make();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.CoverStudio.performEngine=api;
})(globalThis,()=>{
'use strict';
const HZ=20,DT=1/HZ,EPS=.00001,RAD=Math.PI/180;
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const turn=a=>(a%360+360)%360,delta=(a,b)=>turn(b-a+180)-180;
const unit=(x,z)=>Math.max(1,Math.hypot(x,z));
const trim=v=>Math.abs(v)<.003?0:v;
const ice=new Set(['ice','packed_ice','frosted_ice']);
const sensitivity=percent=>1.2*(.2+.003*clamp(percent,0,250))**3;
// Rotated stage blocks are separate from the baked volume. Test both sets of
// separating axes so narrow slabs and raised glass support the actor's feet.
function terrain(data,stands=[],extend=true){
 const {world:v,origin:o}=data,{cells,width:w,height:h,depth:d}=v,area=w*d;
 const blocks=[];
 for(const p of stands){
  if(!p.cut||p.dim!==(data.place?.dim||'local'))continue;
  const r=p.height/4,a=p.heading*RAD,c=Math.cos(a),s=Math.sin(a),l=Math.abs(c)+Math.abs(s);
  const [x,y,z]=p.at,y0=y+(p.raise||0)+(p.cut==='upper'?r:0);
  blocks.push({c,s,l,r,x,z,y0,y1:y0+r*(p.cut==='full'?2:1),id:p.id});
 }
 const types=[],passable=new Set(['water','lava','bubble_column','cobweb','ladder','vine','scaffolding']);
 for(const [name,id] of Object.entries(v.ids||{})){
  types[id]=name.replace(/^(?:minecraft|mc):/,'').split(/[@~\[]/,1)[0];
 }
 function material(x,y,z){
  const i=Math.floor(x-o[0]),j=Math.floor(y-o[1]),k=Math.floor(z-o[2]);
  if(i<0||i>=w||j<0||j>=h||k<0||k>=d)return '';
  return types[cells[i+k*w+j*area]]||'';
 }
 // Visit solids that overlap the open floor footprint and vertical interval.
 // Volumes use x + width * (z + depth * y) even with negative world origins.
 function scan(x,z,r,low,high,hit){
  const l=x-o[0]-r+EPS,u=x-o[0]+r-EPS,b=z-o[2]-r+EPS,f=z-o[2]+r-EPS;
  const y0=Math.max(0,Math.floor(low-o[1])),y1=Math.min(h-1,Math.floor(high-o[1]));
  for(let k=Math.max(0,Math.floor(b));k<=Math.min(d-1,Math.floor(f));k++)
  for(let i=Math.max(0,Math.floor(l));i<=Math.min(w-1,Math.floor(u));i++)
  for(let j=y0;j<=y1;j++){
   const id=cells[i+w*k+j*area];
   if(!id||v.decals?.[id]||passable.has(types[id])||/^(?:lever|.*_button|.*_pressure_plate|redstone_wire|.*torch|tripwire)$/.test(types[id]))continue;
   const m=v.models?.[id],base=j+o[1];
   if(m===1||m===2)continue;
   if((m===3||m===4)&&v.geometry?.[id]?.length){
    for(const a of v.geometry[id]){
     if(i+a[0]>=u||i+a[3]<=l||k+a[2]>=f||k+a[5]<=b)continue;
     if(a[4]>a[1]&&hit(base+a[1],base+a[4],null))return true;
    }
   }else if(hit(base,base+1,null))return true;
  }
  if(extend&&v.plane&&(l<0||b<0||u>w||f>d)&&hit(-Infinity,v.plane.height+o[1],null))return true;
  for(const a of blocks){
   const dx=x-a.x,dz=z-a.z;
   if(Math.max(Math.abs(dx),Math.abs(dz))>=a.l*a.r+r-EPS||
      Math.max(Math.abs(a.c*dx-a.s*dz),Math.abs(a.s*dx+a.c*dz))>=a.r+a.l*r-EPS)continue;
   if(hit(a.y0,a.y1,a))return true;
  }
  return false;
 }
 function solid(x,y,z,r,height){
  return scan(x,z,r,y,y+height,(lo,hi)=>lo<y+height-EPS&&hi>y+EPS);
 }
 function floor(x,z,r,low,high){
  let level=-Infinity,base=null;
  scan(x,z,r,low-.001,high+.001,(_,hi,b)=>{
   if(hi>level&&hi<=high+EPS&&hi>=low-EPS){level=hi;base=b}
  });
  return level===-Infinity?null:{level,base};
 }
 function safeDistance(at,heading,pitch,wanted){
  const a=heading*RAD,e=pitch*RAD,step=.075,dx=-Math.sin(a)*Math.cos(e),dz=-Math.cos(a)*Math.cos(e),dy=Math.sin(e);
  for(let t=.15;t<wanted;t+=step){
   if(solid(at[0]+dx*t,at[1]+dy*t-.07,at[2]+dz*t,.07,.14))return Math.max(.12,t-step*1.8);
  }
  return wanted;
 }
 return {solid,floor,material,safeDistance,voidY:o[1]-3,sign:data.place?-1:1,
  bounds:[o[0],o[0]+w,o[2],o[2]+d],ceiling:o[1]+h+64};
}
function spawn(p,field,options={}){
 const {height}=p;
 const r=clamp(options.radius||.16*height,.085,1.6),pos=[p.at[0],p.at[1]+(p.raise||0),p.at[2]];
 const state={pos,heading:turn(p.heading),height,r,phase:0,stride:0,vx:0,vy:0,vz:0,jumpDelay:0,
  grounded:false,flying:!!options.flying,crouch:false,attack:-1,action:0,
  gaze:0,pitch:0,jump:false,anchor:pos.slice(),lost:false};
 state.grounded=!!field.floor(pos[0],pos[2],r,pos[1]-.014,pos[1]+EPS);
 state.embedded=field.solid(...pos,r,height);
 return state;
}
// Only a clear destination and an unobstructed lift are eligible for a step.
function slide(field,s,axis,amount,height){
 if(!amount)return;
 const p=s.pos,r=s.r,next=p.slice();next[axis]+=amount;
 if(!field.solid(...next,r,height)){
  if(s.crouch&&s.grounded&&!field.floor(next[0],next[2],r,p[1]-.61,p[1]+EPS))return;
  p[axis]=next[axis];return;
 }
 if(!s.grounded||s.flying)return;
 const ground=field.floor(next[0],next[2],r,p[1]+EPS,p[1]+.605);
 if(!ground||ground.level<=p[1]+EPS)return;
 next[1]=ground.level;
 if(!field.solid(p[0],p[1],p[2],r,height+next[1]-p[1])&&!field.solid(...next,r,height)){
  p[1]=next[1];p[axis]=next[axis];
 }
}
function look(s,sign,yaw,pitch,free=false){
 if(free)s.gaze=clamp(s.gaze+yaw,-85,85);
 else s.heading=turn(s.heading+sign*yaw);
 s.pitch=clamp(s.pitch+pitch,-90,90);
}
// The aim direction is also the forward direction, including a pose with a
// head turn. Imported Java worlds and local scenes use opposite x axes.
const aim=(s,sign)=>turn(s.heading+sign*s.gaze);
function tick(field,s,input={}){
 const {sign}=field,held=k=>Number(!!input[k]),p=s.pos,last=p.slice(),r=s.r;
 s.lost=false;
 look(s,sign,(input.turn||0)+8*(held('turnRight')-held('turnLeft')),
  (input.pitch||0)+4*(held('lookDown')-held('lookUp')),input.freeLook);
 const forward=held('forward')-held('back'),right=held('right')-held('left');
 s.crouch=!s.flying&&(!!input.crouch||s.crouch&&field.solid(...p,r,s.height));
 const run=!!input.run&&!s.crouch&&forward>0&&!s.blocked;
 const h=s.height*(s.crouch?5/6:1),floor=s.grounded&&!s.flying;
 const a=aim(s,sign)*RAD,sa=Math.sin(a),ca=Math.cos(a);
 // Adapted from PrismarineJS/prismarine-physics, commit 1667e81126
 // (MIT, third_party/prismarine-physics/LICENSE). Velocities are in
 // blocks/tick, with drag applied *after* travel, including the takeoff tick.
 const ground=field.material(p[0],p[1]-.2,p[2]);
 const feet=field.material(p[0],p[1]+EPS,p[2]);
 const body=field.material(p[0],p[1]+h*.6,p[2]);
 const water=feet==='water'||feet==='bubble_column',lava=feet==='lava';
 const immersed=!s.flying&&(water||lava),web=feet==='cobweb'||body==='cobweb';
 const climb=!s.flying&&(feet==='ladder'||feet==='vine'||feet==='scaffolding');
 s.vx=trim(s.vx);s.vz=trim(s.vz);
 if(s.flying){
  s.vy+=(held('jump')-held('crouch'))*Math.fround(.15);
  s.grounded=false;s.jumpDelay=0;
 }
 s.vy=trim(s.vy);
 if(!s.flying){
  if(!input.jump)s.jumpDelay=0;
  else if(s.jumpDelay>0)s.jumpDelay--;
  if(input.jump&&immersed)s.vy+=.04;
  else if(floor&&input.jump&&s.jumpDelay===0){
   s.vy=Math.fround(.42)*(ground==='honey_block'?.4:1);
   s.grounded=false;s.jumpDelay=10;
   if(run){s.vx+=sa*.2;s.vz+=ca*.2}
  }
 }
 s.jump=!!input.jump;
 const surface=ground==='blue_ice'?.989:ice.has(ground)?.98:ground==='slime_block'?.8:.6;
 const drag=immersed?(water?.8:.5):floor?surface*.91:.91;
 const accel=immersed?.02:floor?(run?.13:.1)*.1627714/(drag**3):
             s.flying?(input.run?.1:.05):(run?.026:.02);
 const intent=.98*(s.crouch?.3:1)*(input.guard&&!s.flying?.2:1);
 const gain=accel*intent/unit(forward*intent,right*intent);
 let dx=s.vx+gain*(sa*forward+sign*ca*right);
 let dz=s.vz+gain*(ca*forward-sign*sa*right);
 if(climb){
  dx=clamp(dx,-.15,.15);dz=clamp(dz,-.15,.15);
  s.vy=Math.max(s.vy,input.crouch?0:-.15);
 }
 if(web){dx*=.25;dz*=.25;s.vy*=.05}
 const descending=s.vy<0,fallSpeed=s.vy;
 const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz),Math.abs(s.vy))/.075));
 for(let i=0;i<steps;i++){
  slide(field,s,0,dx/steps,h);slide(field,s,2,dz/steps,h);
  const step=s.vy/steps;
  if(step<0){
   const below=field.floor(p[0],p[2],r,p[1]+step,p[1]+EPS);
   if(below){p[1]=below.level;s.vy=0;s.grounded=!s.flying;continue}
  }else if(step>0&&field.solid(p[0],p[1]+step,p[2],r,h)){
   s.vy=0;continue;
  }
  if(step>0&&p[1]>=field.ceiling){s.vy=0;continue}
  p[1]=step>0?Math.min(field.ceiling,p[1]+step):p[1]+step;
 }
 const clippedX=Math.abs(p[0]-last[0]-dx)>EPS,clippedZ=Math.abs(p[2]-last[2]-dz)>EPS;
 s.blocked=(clippedX&&Math.abs(dx)>Math.abs(dz)*.15)||(clippedZ&&Math.abs(dz)>Math.abs(dx)*.15);
 if(web)s.vy=0;
 if(!s.flying){
  const hit=field.floor(p[0],p[2],r,p[1]-.0001,p[1]+EPS);
  s.grounded=!!hit&&s.vy<=0;
  if(s.grounded){
   p[1]=hit.level;s.anchor=p.slice();
   const bounce=descending&&fallSpeed<-.13&&!input.crouch&&field.material(p[0],p[1]-.2,p[2])==='slime_block';
   s.vy=bounce?(-fallSpeed-.08)*Math.fround(.98):0;
  }
  if(immersed){
   s.vy=s.vy*drag-(water?.005:.02);
   if(s.blocked&&input.jump&&!field.solid(p[0],p[1]+.6,p[2],r,h))s.vy=.3;
  }else if(!s.grounded||climb){
   if(climb&&(input.jump||s.blocked))s.vy=.2;
   s.vy=Math.max(-3.92,(s.vy-.08)*Math.fround(.98));
  }
 }else{
  s.vy*=.6;
  if(descending&&s.vy===0&&input.crouch&&field.floor(p[0],p[2],r,p[1]-.015,p[1]+EPS)){
   s.flying=false;s.grounded=true;s.anchor=p.slice();
  }
 }
 const [x0,x1,z0,z1]=field.bounds;
 if(p[1]<field.voidY||p[0]<x0-32||p[0]>x1+32||p[2]<z0-32||p[2]>z1+32){
  s.pos=s.anchor.slice();s.vx=s.vy=s.vz=0;s.lost=true;s.grounded=!s.flying;
 }
 if(!s.lost){
  const under=field.material(p[0],p[1]-.2,p[2]);
  const extra=(under==='soul_sand'||under==='honey_block')&&!s.flying?.4:1;
  s.vx=clippedX||web?0:dx*drag*extra;
  s.vz=clippedZ||web?0:dz*drag*extra;
 }
 const travelled=s.lost?0:Math.hypot(p[0]-last[0],p[2]-last[2]);
 // Adapted from McHorse BBS Mod StubEntity, tick limb swing update
 // (Copyright 2025 McHorse, MIT, see third_party/bbs/LICENSE.md).
 // Apply damping to actual displacement, never to held keys against a wall.
 // Same phase as VoxelMC entity.animate / playerPose, in degrees. Reversing
 // direction or releasing sprint must not reset the cycle.
 const target=Math.min(travelled*4,1);
 s.stride+=(target-s.stride)*.4;
 if(s.stride<.002)s.stride=0;
 s.phase=turn(s.phase+s.stride*GAIT);
 s.age=(s.age||0)+1;
 s.run=!!run&&s.stride>.001;
 if(s.attack>=0&&++s.attack>=6){s.attack=-1;s.stroke='';s.swingSide='right'}
 if(input.attack&&(s.attack<0||input.stroke==='mine'&&s.attack>=3||input.stroke&&input.stroke!==s.stroke)){
  s.attack=0;s.stroke=input.stroke||'';s.swingSide=input.hand||'right';
 }
 s.action=held('guard');
 s.useTicks=s.action?(s.useTicks||0)+1:0;
 return s;
}
// Render between simulation ticks. Never integrate the position or velocity
// a second time, and wrap the phase by moving backwards from the live step.
const GAIT=.6662/RAD;
function sample(s,part){
 const a=clamp(part,0,1);
 return {...s,phase:turn(s.phase-(1-a)*s.stride*GAIT),part:a};
}
return {HZ,DT,GAIT,sample,sensitivity,clamp,turn,delta,terrain,spawn,aim,look,tick};
});
