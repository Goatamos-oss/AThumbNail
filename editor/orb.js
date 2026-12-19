/* An emissive layer in the 2D composite. The light is projected into each
   receiving rig before it is rasterized. The background stays editable. */
(()=>{
'use strict';
const C=window.CoverStudio,{clamp,mix}=C,TAU=Math.PI*2;
C.isOrb=f=>f?.id==='orb';
C.orbDefaults=Object.freeze({core:48,halo:78,arcs:64,rays:50,sparks:43,phase:12,flare:59,spill:86,reach:100});
C.orbPalette=['#a434ff','#23baff','#23ffab','#ffb624','#ff5712','#ff2a72'];
C.validOrb=f=>Object.keys(C.orbDefaults).every(key=>Number.isFinite(f[key])&&
 (key==='reach'?f[key]>=20&&f[key]<=180:f[key]>=0&&f[key]<=100));
C.orbFor=(a,frame,state)=>{
 const crop=C.platformBounds(state),mid=crop.x+crop.width*.5;
 if(!a?.visible||a.stageLabel)return C.fxLayer('orb',{x:mid,y:348});
 const width=clamp(Math.round(a.size*.73),164,740);
 const marks=frame?.anchors?.get(a.id)||C.planMarks(a,state.background?.keptFeet?.[a.id]);
 const candidates=['right','left'].filter(k=>marks[k]);
 if(!candidates.length)return C.fxLayer('orb',{bind:a.id,anchor:'center',x:0,y:0,width});
 const score=key=>{
  const [x,y]=marks[key],edge=Math.min(x-crop.x,crop.x+crop.width-x,y,720-y);
  const free=!a[key]||a[key]==='none',face=marks.face;
  const clear=face?Math.hypot(x-face[0],y-face[1]):a.size;
  return Math.min(edge,width*.16)+(free?.16:0)*width+Math.min(clear-width*.22,0)*2;
 };
 const anchor=candidates.sort((u,v)=>score(v)-score(u))[0];
 const [x,y]=marks[anchor],edge=Math.min(width*.12,crop.width*.25);
 const offset=(a,b,c)=>Math.round(clamp(a,b,c)-a);
 return C.fxLayer('orb',{bind:a.id,anchor,width,x:offset(x,crop.x+edge,crop.x+crop.width-edge),
  y:Math.round(clamp(y-width*.06,edge,720-edge)-y)});
};
C.orbSources=(state,actors)=>{
 const out=[],marks=new Map();
 for(const f of state.fx||[]){
  if(!C.isOrb(f)||!f.visible||!f.opacity||!f.spill)continue;
  for(const id of [f.bind,f.pair])if(id&&!marks.has(id)){
   const a=actors.find(a=>a.id===id&&!a.stageLabel);
   if(a)marks.set(id,C.planMarks(a,state.background.keptFeet?.[id]));
  }
  const pos=C.resolvedFx(f,marks);
  if(pos)out.push(pos);
 }
 return out;
};
C.orbLamp=(base,a,list,drop=0)=>{
 if(!list.length||a.motes||a.stageLabel||!a.size||base.albedoOnly)return base;
 const t=(a.rotation||0)*Math.PI/180,cs=Math.cos(t),sn=Math.sin(t),sc=32/a.size;
 const orbs=[];
 for(const f of list){
  if(f.lane&&a.lane&&f.lane!==a.lane)continue;
  const dx=f.x-a.x,dy=f.y-a.y;
  const x=(dx*cs+dy*sn)*sc,y=(dx*sn-dy*cs+drop)*sc;
  const radius=f.width*sc*.0062*f.reach;
  const distance=Math.hypot(x,y-16);
  // Discard receivers well outside the light volume. Far-away subjects
  // keep their original atlas key and do not need to be rasterized again.
  if(f.bind!==a.id&&distance>radius+(a.mob?142:44))continue;
  const tint=C.rgb(f.color),strength=f.spill*f.opacity*.0001;
  orbs.push({x,y,radius,tint,strength,back:!!f.behind,
   anchor:f.bind===a.id&&!f.pair?f.anchor:'',rank:strength/(1+distance/radius)});
 }
 return orbs.length?{...base,orbs:orbs.sort((a,b)=>b.rank-a.rank).slice(0,4)}:base;
};
const alpha=(c,n)=>c+Math.round(clamp(n)*255).toString(16).padStart(2,'0');
const white='#ffffff';
const flare=(g,x,y,w,h,color,power)=>{
 if(!power)return;
 g.save();g.translate(x,y);g.scale(w,h);
 const a=g.createRadialGradient(0,0,0,0,0,1);
 for(const [t,p] of [[0,1],[.16,.84],[.38,.41],[.68,.1],[1,0]])a.addColorStop(t,alpha(color,power*p));
 g.fillStyle=a;g.fillRect(-1,-1,2,2);g.restore();
};
C.paintOrb=(g,f)=>{
 const c=f.color,bloom=mix(c,white,.43),cool=mix(c,white,.82);
 const t=f.phase/100*TAU,rand=C.random(34219);
 const r=32+f.core*.96,energy=f.halo*.01;
 g.save();g.translate(500,500);
 flare(g,0,0,500,500,c,energy*.82);
 flare(g,0,0,2.44*r,2.44*r,c,energy*.58);
 g.globalCompositeOperation='lighter';
 // Soft radial shafts taper as they leave the core. Edges fade to zero at
 // the texture boundary, even on the largest setting.
 for(let i=0;i<58;i++){
  const a=rand()*TAU+t*(i%2?1:-1)*.24,d=rand()**2*238+196,rim=rand()**3*23+2;
  const power=(.04+.27*rand())*f.rays*.01;
  g.save();g.rotate(a);
  const ramp=g.createLinearGradient(0,0,d,0);
  ramp.addColorStop(0,alpha(c,power));ramp.addColorStop(.32,alpha(i%6?c:bloom,power*.74));ramp.addColorStop(1,c+'00');
  g.fillStyle=ramp;g.beginPath();g.moveTo(0,0);g.lineTo(d,-rim);g.lineTo(d,rim);g.fill();g.restore();
 }
 // One animated field controls each strand. Never start a new random path
 // on a slider step. The posable highlights are repeatable after reload.
 for(let i=0;i<10;i++){
  const phi=rand()*TAU,len=.82+rand()*3.3,offset=rand()*7;
  const radius=r*(1.07+rand()*.87),stroke=.9+rand()*3;
  const path=new Path2D();
  for(let j=0;j<=100;j++){
   const k=j*.01,a=phi+len*k+(i%2?1:-1)*t;
   const edge=k*(1-k)*4;
   const disp=(.08*Math.sin(5*a+offset+t)+.045*Math.cos(13*a-2*t-offset)+.013*Math.sin(31*a+offset))*edge;
   const distance=radius*(.74+.28*edge+disp);
   const x=Math.cos(a)*distance,y=Math.sin(a)*distance;
   if(!j)path.moveTo(x,y);else path.lineTo(x,y);
  }
  for(const [w,color,power] of [[5,c,.047],[2.2,c,.16],[1,bloom,.48]]){
   g.lineWidth=stroke*w;g.strokeStyle=alpha(color,f.arcs*.01*power);g.stroke(path);
  }
 }
 for(let i=0;i<Math.round(f.sparks*1.34);i++){
  const a=rand()*TAU+(i%2?-1:1)*t,d=r+48+rand()**1.29*248;
  const u=Math.cos(a)*d,v=Math.sin(a)*d,sz=2+rand()**2*8;
  flare(g,u,v,sz*3.6,sz*3.6,c,.58);g.save();g.translate(u,v);
  g.rotate(a);g.fillStyle=alpha(i%3?bloom:cool,.32+rand()*.68);
  g.fillRect(-sz*.5,-sz*.35,sz*(.86+rand()**3*2),sz*.7);g.restore();
 }
 // Soft inner shell, then the bright compact centre. Keep a saturated
 // annulus between them instead of blowing out the whole light.
 const sphere=g.createRadialGradient(-.19*r,-.27*r,0,0,0,r*1.05);
 for(const [p,col] of [[0,white],[.36,cool],[.64,alpha(bloom,.78)],[.84,alpha(c,.6)],[.94,alpha(cool,.92)],[1,c+'00']])sphere.addColorStop(p,col);
 g.fillStyle=sphere;g.beginPath();g.arc(0,0,1.08*r,0,TAU);g.fill();
 g.save();g.rotate(-.11+Math.sin(t)*.16);
 flare(g,0,0,489,24,c,f.flare*.0078);flare(g,0,0,376,5.4,cool,f.flare*.0091);
 flare(g,-r*.64,-r*.74,r*.68,8,white,.63);g.restore();
 g.restore();
};
})();
