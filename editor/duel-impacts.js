/* Effects studied from duel shots. Normalised local coordinates keep
   the shading, branch pattern and highlights stable from thumbnail to 4K. */
(()=>{
'use strict';
const C=window.CoverStudio,W=1000,H=562.5,T=Math.PI*2;
const all={
 'edge-violet':['剑刃涡流','Blade vortex','B75','#c03eff',760,'weapon',68,'旋流密度'],
 'edge-ice':['寒冰剑气','Ice blade','A88','#18eaff',760,'weapon',64,'冰屑密度'],
 'edge-gold':['金色回旋','Golden sweep','E58','#ff9619',760,'weapon',80,'火星密度'],
 'cross-flare':['交锋火花','Clash','E185','#ff881b',629,'clash',46,'火星密度'],
 'cross-arc':['电弧分叉','Forked arc','D89','#a132ff',760,'bridge',72,'电弧曲折'],
 'impact-square':['像素雷击','Pixel shock','E47','#228dff',797,'tip',58,'电流亮度'],
 'rush-lines':['冲击线','Convergence','E44','#ffd899',1280,'frame',71,'线条密度',true],
 'cave-ice':['冰窟垂挂','Icicles','A88','#71cfff',1280,'frame',64,'冰挂长度',true],
 'high-window':['窗隙天光','High window','E223','#ffbe6d',1280,'frame',67,'光束密度',true],
 'blue-veil':['底部漫反射','Blue diffusion','A291','#157aff',1280,'frame',52,'渐变高度']
};
C.impactStudies=all;
for(const [id,[name,en,ref,color,width,link,amount,,under]] of Object.entries(all)){
 const f={id,name,en,ref,refs:[ref],family:'duel',category:'对战光效',color,width,link,ratio:W/H,under:!!under,amount,opacity:link==='weapon'?78:link==='clash'?91:100,index:C.fx.length};
 C.fx.push(f);C.fxById[id]=f;
}
C.fxGroups.push('对战光效');
const alpha=(color,n)=>color+Math.round(255*C.clamp(n,0,1)).toString(16).padStart(2,'0');
function kit(g,d){
 const c=d.color,k=C.clamp(d.amount/100,0,1),r=C.random(81754),white='#fffefd',pale=C.mix(c,white,.62);
 const linear=(x,y,u,v,stops)=>{
  const a=g.createLinearGradient(x,y,u,v);
  for(const [t,color] of stops)a.addColorStop(t,color);
  return a;
 };
 const haze=(x,y,w,h,hue=c,a=1,angle=0)=>{
  g.save();g.translate(x,y);g.rotate(angle);g.scale(w,h);
  const grd=g.createRadialGradient(0,0,.002,0,0,1);
  for(const [pos,q] of [[0,1],[.13,.83],[.34,.47],[.63,.134],[.8,.037],[1,0]])grd.addColorStop(pos,alpha(hue,a*q));
  g.fillStyle=grd;g.fillRect(-1,-1,2,2);g.restore();
 };
 const shape=(coords,style)=>{
  g.beginPath();for(const [x,y] of coords)g.lineTo(x,y);
  g.closePath();g.fillStyle=style;g.fill();
 };
 function stroke(points,weight,hue,fade=1){
  if(!points.length||!weight)return;
  g.beginPath();for(const [x,y] of points)g.lineTo(x,y);
  g.lineWidth=weight;g.strokeStyle=typeof hue==='string'?alpha(hue,fade):hue;
  g.stroke();
 }
 function pulse(x,y,w,h,angle=0){
  haze(x,y,w*1.36,h*1.9,c,.62,angle);haze(x,y,w*.55,h,pale,.99,angle);
  g.save();g.translate(x,y);g.rotate(angle);
  const f=linear(-w,0,w,0,[[0,alpha(c,0)],[.38,pale],[.5,white],[.62,pale],[1,alpha(c,0)]]);
  shape([[-w,0],[-.1*w,-.052*h],[0,-.18*h],[.1*w,-.052*h],[w,0],[.08*w,.055*h],[0,.2*h],[-.08*w,.055*h]],f);
  g.restore();
 }
 function dust(x,y,a,len,t,color){
  const u=Math.cos(a),v=Math.sin(a),w=-v*t,h=u*t;
  shape([[x,y],[x+u*len*.83+w,y+v*len*.83+h],[x+u*len,y+v*len],[x+u*len*.47-w,y+v*len*.47-h]],color);
 }
 return {g,c,k,r,white,pale,linear,haze,shape,stroke,pulse,dust};
}
function blade(q,id){
 const {g,c,k,r,pale,white,linear,haze,stroke,pulse,dust}=q;
 const ice=id==='edge-ice',gold=id==='edge-gold';
 haze(504,285,455,142,c,.68);haze(538,284,398,45,pale,.37);
 // A transparent centre lets the pixels of the equipped item show through.
 const filament=linear(30,0,970,0,[[0,alpha(c,0)],[.18,c],[.58,pale],[.83,white],[1,alpha(c,0)]]);
 const strands=gold?27:ice?19:39;
 for(let i=0;i<strands;i++){
  const j=i/strands,phi=r()*T,phase=ice?.7+r()*.38:.415+r()*.29;
  const lift=gold?138:ice?74:58;
  const path=[];
  for(let n=0;n<=88;n++){
   const t=n/88,ang=t*T*phase+phi;
   let x=451+Math.sin(ang)*360+103*t+12*j,y=281+Math.cos(ang)*lift*(.46+.64*j);
   if(ice){x=96+811*t;y=280+(y-280)*(.8+t*.33)+(r()-.5)*12}
   if(gold){x=453+Math.sin(ang)*376+94*t;y+=48*Math.sin(ang*2+.5)}
   path.push([x,y+Math.sin(13*t+phi)*j*9]);
  }
  g.save();g.globalAlpha=.07+r()*.26;
  stroke(path,6+r()*7,c);g.globalAlpha=.14+r()*.48;
  stroke(path,.7+r()*2,filament);g.restore();
 }
 if(!ice){
  for(let j=0;j<5;j++){
   const path=[];
   for(let i=0;i<=96;i++){
    const t=i/96,a=t*4-1.6+j*.11;
    const x=478+386*Math.sin(a)+49*t,y=281+(gold?133:49)*Math.cos(a)*(1+j*.08);
    path.push([x,y+(gold?Math.sin(a*2)*49:Math.sin(4*t)*7)]);
   }
   stroke(path,j?1.6:5,filament);
  }
 }
 for(let i=0;i<225*k;i++){
  const x=48+r()*904,y=281+(r()-.5)*(ice?287:gold?409:240);
  const a=(r()-.5)*1.5+(ice?-1:0),size=r()**3;
  if(ice){
   g.save();g.translate(x,y);g.rotate(-.2+r()*.3);g.fillStyle=alpha(r()>.3?c:pale,.28+.7*r());
   const s=2+size*15;g.fillRect(-s*.5,-s*.5,s,s);g.restore();
  }else dust(x,y,a,3+size*24,1+size*1.4,alpha(r()>.3?pale:white,r()*.73));
  if(size>.7)haze(x,y,26,22,c,.49);
 }
 pulse(842,281,139,26,-.11);
}
function collision(q){
 const {c,k,r,pale,white,haze,pulse,dust}=q;
 haze(500,281,472,274,c,.57);haze(500,281,187,194,c,.95);
 for(let i=0;i<180*k;i++){
  const angle=r()*T,x=Math.cos(angle),y=Math.sin(angle),s=45+164*r()**1.8;
  const length=(.24+r()*.72)*(250-s)*.74;
  dust(500+x*s,281+y*s,angle,length,1+r()**3*3,alpha(r()>.37?pale:white,.34+r()*.54));
  if(i%5===0)haze(500+x*s,281+y*s,16,8,c,.81,angle);
 }
 pulse(500,281,327,73,-.05);pulse(500,281,196,53,1.81);pulse(500,281,132,31,-.82);
 haze(500,281,64,70,white,1);
}
function electricity(q,pixels){
 const {g,c,k,r,pale,white,haze,stroke,shape,pulse}=q;
 g.lineJoin=pixels?'miter':'round';g.lineCap=pixels?'square':'round';
 const x=500,y=281;
 haze(x,y,474,253,c,.51);
 function arc(a,b,u,v,steps,weight){
  const n=Math.hypot(u-a,v-b),dx=(u-a)/n,dy=(v-b)/n;
  let points=[[a,b],[u,v]];
  while(steps--){
   const next=[points[0]];
   for(let i=1;i<points.length;i++){
    const m=points[i-1],p=points[i],j=(r()-.5)*n*(.087+.48*k)/Math.pow(points.length-1,.74);
    next.push([(m[0]+p[0])/2-dy*j,(m[1]+p[1])/2+dx*j],p);
   }
   points=next;
  }
  if(pixels){
   const grid=9,stair=[];
   for(const [px,py] of points){
    const xx=Math.round(px/grid)*grid,yy=Math.round(py/grid)*grid;
    if(stair.length)stair.push([xx,stair.at(-1)[1]]);
    stair.push([xx,yy]);
   }
   points=stair;
  }
  for(const [w,col,opacity] of [[21,c,.044],[12,c,.11],[6,c,.22],[3,c,.51],[1.65,pale,.87],[1,white,.98]])
   stroke(points,w*weight,col,opacity);
  return points;
 }
 if(pixels){
  for(let i=0;i<7;i++){
   const a=i*T/7+.1,t=54+r()*32;
   arc(x+t*Math.cos(a),y+t*Math.sin(a),x+427*Math.cos(a),y+204*Math.sin(a),4,4+k*6);
  }
  const p=[];
  for(let i=0;i<16;i++){
   const a=i*T/16+.12,ray=i%2?43:(i%4?130:194);p.push([x+Math.cos(a)*ray,y+Math.sin(a)*ray]);
  }
  haze(x,y,241,247,c,.93);shape(p,white);
  for(let i=0;i<49;i++){
   const px=190+r()*637,py=24+r()*514,w=2+r()**2*10;
   g.fillStyle=alpha(pale,.18+r()*.72);g.fillRect(px,py,w,w);
  }
 }else{
  const spine=arc(41,281,959,281,6,4.1);
  for(const i of [7,16,24,29,39,52]){
   const [a,b]=spine[i];
   arc(a,b,a+(r()-.5)*212,b+(i%2?-1:1)*Math.min(147,i%2?b-12:542-b),4,1.45);
   pulse(a,b,25,9);
  }
 }
}
function rush(q){
 const {k,c,r,linear,shape}=q;
 for(let i=0;i<200*k;i++){
  const a=r()*T,u=Math.cos(a),v=Math.sin(a),reach=(.28+.64*r())*Math.min(Math.abs(500/u),Math.abs(281/v));
  const x=500+u*reach,y=281+v*reach,w=.4+r()**4*13;
  shape([[x,y],[500+u*700-v*w,281+v*700+u*w],[500+u*700+v*w,281+v*700-u*w]],
   linear(x,y,x+u*368,y+v*368,[[0,alpha(c,0)],[.52,alpha(c,.19+.52*r())],[1,c]]));
 }
}
function cold(q){
 const {g,c,pale,r,k,linear,haze}=q;
 g.fillStyle=linear(0,0,0,H*.4,[[0,alpha(c,.67)],[.72,alpha(c,.067)],[1,alpha(c,0)]]);
 g.fillRect(0,0,W,H*.4);
 for(let i=0;i<83;i++){
  const x=Math.floor(r()*140)*7,w=2+Math.floor(r()**1.6*6),h=2+Math.floor(r()**3*(6+39*k));
  const u=g.createLinearGradient(0,0,0,7*h);
  u.addColorStop(0,alpha(c,.38));u.addColorStop(.73,alpha(c,.29));u.addColorStop(1,alpha(pale,.47));
  for(let j=0;j<h;j++){
   const n=Math.max(1,Math.floor(w*Math.pow(1-j/h,.57)));
   g.fillStyle=u;g.fillRect(x,7*j,n*7,7);
   if(r()>.27){g.fillStyle=alpha(pale,.15+r()*.57);g.fillRect(x+3,7*j,2+r()*4,7)}
   if(r()>.68){g.fillStyle=alpha(c,.14+r()*.3);g.fillRect(x+7*(n-1),7*j,7,7)}
  }
  if(h>13)haze(x,7*h,26,56,c,.45);
 }
}
function atmosphere(q,bottom){
 const {g,c,r,k,pale,linear,haze,shape}=q;
 if(bottom){
  const start=H*(.88-k*.65);
  g.fillStyle=linear(0,start,0,H,[[0,alpha(c,0)],[.52,alpha(c,.22)],[1,alpha(c,.93)]]);
  g.fillRect(0,start,W,H-start);
  haze(534,H*1.08,679,173,c,.75);haze(790,H,301,66,pale,.35);return;
 }
 haze(500,183,265,408,c,.44);
 const ray=linear(0,0,0,H,[[0,alpha(c,.1)],[.33,alpha(pale,.32)],[.79,alpha(c,.16)],[1,alpha(c,0)]]);
 for(let i=0;i<42*k;i++){
  const u=500+(r()-.5)*120,v=500+(u-500)*4;
  const w=1+r()**3*6;g.save();g.globalAlpha=.1+r()*.31;
  shape([[u,0],[u+w,0],[v+w*6,H],[v,H]],ray);
  g.restore();
 }
 for(let i=0;i<245*k;i++){
  const x=500+(r()-.5)*793,y=32+r()*485;
  haze(x,y,1+r()*4,1+r()*3,pale,r()*.65);
 }
 haze(500,150,54,208,pale,.55);haze(500,504,204,37,c,.77);
}
C.paintImpact=(g,d)=>{
 const q=kit(g,d),id=d.id;
 g.lineJoin='round';g.lineCap='round';
 if(id.startsWith('edge-'))blade(q,id);
 else if(id==='cross-flare')collision(q);
 else if(id==='cross-arc'||id==='impact-square')electricity(q,id==='impact-square');
 else if(id==='rush-lines')rush(q);
 else if(id==='cave-ice')cold(q);
 else atmosphere(q,id==='blue-veil');
};
})();
