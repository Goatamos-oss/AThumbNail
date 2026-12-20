/* Weather for the 2D canvas. Frames are deterministic in the same 1280 × 720
   coordinates as the actors. No emitter or simulation is stored in a project. */
(()=>{
'use strict';
const C=window.CoverStudio,{clamp}=C;
const styles={
 'vanilla-snow':['原版降雪','snow','#ffffff',105,0,0,0,108,96,13,18,44,0],
 'vanilla-rain':['原版下雨','rain','#8db5ff',104,0,0,0,106,89,9,35,38,0],
 'vanilla-thunder':['原版雷雨','rain','#94baff',143,0,0,0,110,91,15,62,37,87],
 flurry:['轻雪','snow','#e3f4ff',45,0,5,10,100,54,19,0,35,0],
 snow:['风雪','snow','#daefff',112,-22,20,25,116,87,40,23,52,0],
 whiteout:['暴风雪','snow','#cde9ff',184,-52,68,34,118,89,69,31,56,0],
 drizzle:['小雨','rain','#c2deee',59,-6,35,15,90,60,22,19,39,0],
 storm:['斜雨夜战','rain','#acceff',116,-31,73,26,112,82,25,74,50,0],
 thunder:['雷暴','rain','#ccd9ff',105,21,62,31,120,86,36,76,55,80],
 fog:['晨雾','fog','#edf5ff',74,0,0,0,115,70,65,0,40,0],
 embers:['余烬','ember','#ff9744',69,21,22,17,104,83,17,51,45,0],
 blossom:['落樱','petal','#ffb9ce',64,-26,6,31,118,93,13,11,52,0]
};
C.weatherStyles=Object.freeze(Object.fromEntries(Object.entries(styles).map(([id,a])=>[id,a[0]])));
C.weatherBounds=Object.freeze({density:[0,200],wind:[-85,85],trail:[0,100],soft:[0,100],size:[30,260],opacity:[0,100],
 haze:[0,100],night:[0,100],front:[0,100],flash:[0,100],frame:[0,119],seed:[1,65535],x:[0,1280],y:[0,720]});
C.newWeather2D=(preset='snow',extra={})=>{
 const [,kind,color,density,wind,trail,soft,size,opacity,haze,night,front,flash]=styles[preset];
 return {preset,kind,color,density,wind,trail,soft,size,opacity,haze,night,front,flash,frame:0,seed:1219,x:924,y:320,shelter:true,enabled:true,...extra};
};
C.validWeather2D=f=>f==null||typeof f==='object'&&!Array.isArray(f)&&typeof f.preset==='string'&&Object.hasOwn(styles,f.preset)&&
 f.kind===styles[f.preset][1]&&typeof f.color==='string'&&/^#[a-f0-9]{6}$/i.test(f.color)&&
 typeof f.enabled==='boolean'&&typeof f.shelter==='boolean'&&
 Object.entries(C.weatherBounds).every(([key,[lo,hi]])=>Number.isInteger(f[key])&&f[key]>=lo&&f[key]<=hi)&&
 Object.keys(f).every(k=>Object.hasOwn(C.weatherBounds,k)||['kind','preset','color','enabled','shelter'].includes(k));
function noise(seed){
 let x=seed|0;
 return ()=>((x=(Math.imul(x,1664525)+1013904223)|0)>>>0)/4294967296;
}
const wrap=(n,w)=>n-Math.floor(n/w)*w;
const alpha=(color,a)=>color+Math.round(clamp(a,0,1)*255).toString(16).padStart(2,'0');
function glow(g,x,y,rx,ry,color,power){
 if(!power)return;
 g.save();g.translate(x,y);g.scale(rx,ry);
 const ring=g.createRadialGradient(0,0,0,0,0,1);
 ring.addColorStop(0,alpha(color,power));ring.addColorStop(.46,alpha(color,power*.52));ring.addColorStop(1,color+'00');
 g.fillStyle=ring;g.fillRect(-1,-1,2,2);g.restore();
}
function fog(g,f,front){
 const a=f.haze*.01;
 if(!a)return;
 const color=C.mix(f.color,'#19243d',.0068*f.night);
 const drift=f.frame/120*Math.PI*2;
 const r=noise(f.seed+(front?687:9045));
 const level=front?.88:.56;
 const grad=g.createLinearGradient(0,0,0,720);
 grad.addColorStop(0,alpha(color,front?0:a*.22));
 grad.addColorStop(level,alpha(color,a*(front?.175:.53)));
 grad.addColorStop(1,alpha(color,a*(front?.076:.11)));
 g.fillStyle=grad;g.fillRect(0,0,1280,720);
 for(let i=0;i<(front?8:21);i++){
  const k=r(),z=i*.67+drift;
  const x=r()*1420-70+Math.sin(z)*54,y=720*level+(r()-.5)*(front?212:383)+Math.cos(z)*13;
  glow(g,x,y,180+210*k,32+74*k,color,a*(front?.14:.24));
 }
}
function lightning(g,f){
 if(f.flash===0)return;
 const r=noise(f.seed+5011),p=f.flash*.01,tilt=Math.sin(f.wind*Math.PI/180),color=C.mix(f.color,'#ddd5ff',.38);
 g.save();g.globalCompositeOperation='screen';
 glow(g,f.x,f.y,455,385,color,.61*p);
 if(f.preset.startsWith('vanilla-')){
  // A stepped, faceted bolt, with the origin fixed at the strike point.
  const step=f.y/8,vertices=[[f.x,f.y]];
  for(let i=1;i<=8;i++)vertices.push([vertices[i-1][0]+Math.round((r()-.5)*9)*9-tilt*step,f.y-i*step]);
  const paths=[vertices];
  for(const n of [4,6]){
   const branch=[vertices[n]],sign=n===4?1:-1;
   for(let i=1;i<4;i++)branch.push([branch[i-1][0]+sign*(21+Math.floor(r()*7)*11),branch[i-1][1]+step*(.5+r())]);
   paths.push(branch);
  }
  for(const [width,amount,ink] of [[24,.18,'#aaaaff'],[15,.32,'#c4c4ff'],[9,.7,'#d7dbff'],[4,1,'#ffffff']]){
   g.strokeStyle=ink;g.globalAlpha=amount*p;
   for(const v of paths){
    g.beginPath();g.lineJoin='bevel';g.lineWidth=width*(v===vertices?1:.5);
    for(const [x,y] of v)g.lineTo(x,y);
    g.stroke();
   }
  }
  g.restore();return;
 }
 const streak=(x0,y0,x1,y1,main)=>{
  const path=new Path2D();path.moveTo(x0,y0);
  const n=main?23:9,branches=[];
  for(let i=1;i<=n;i++){
   const t=i/n,s=Math.sin(t*Math.PI),zig=main?67:30;
   let x=x0+(x1-x0)*t+zig*(r()-.5)*s;
   const y=y0+(y1-y0)*t+(r()-.5)*12*s;
   path.lineTo(x,y);
   if(main&&i%5===1&&t<.89)branches.push([x,y,x+(r()<.5?-1:1)*(r()*95+64),y+r()*124+41]);
  }
  for(const b of branches)streak(...b,false);
  g.lineJoin='round';
  for(const [weight,opacity,clr] of [[23,.065,color],[10,.18,color],[4,.59,color],[1.8,1,'#ffffff']]){
   g.globalAlpha=opacity*p*(main?1:.6);g.strokeStyle=clr;g.lineWidth=weight*(main?1:.48);g.stroke(path);
  }
 };
 streak(f.x-tilt*f.y*.53,-10,f.x,f.y,true);g.restore();
}
// A tiny sprite sheet keeps hundreds of lens discs and rain trails out of
// the per-frame path builder. Near and distant samples use different optics.
const brushes=new Map();
function stamp(f,near){
 const key=[f.kind,f.color,f.soft,near].join('/');
 if(brushes.has(key))return brushes.get(key);
 const rain=f.kind==='rain',soft=f.soft*.01;
 const s=C.canvas(rain?28:80,rain?144:80),g=s.getContext('2d'),c=f.color;
 if(rain){
  const grad=g.createLinearGradient(0,0,0,144);
  grad.addColorStop(0,c+'00');grad.addColorStop(.45,alpha(c,.6));grad.addColorStop(.85,C.mix(c,'#ffffff',.46));grad.addColorStop(1,c+'00');
  g.fillStyle=grad;g.beginPath();g.moveTo(12,0);g.lineTo(21,125);g.lineTo(14,144);g.lineTo(7,125);g.fill();
  if(near)glow(g,14,103,12,41,c,.25);
 }else if(f.kind==='ember'){
  glow(g,40,40,40,40,c,.76);
  g.fillStyle=c;g.fillRect(28,24,24,32);g.fillStyle='#fff3bc';g.fillRect(32,26,12,17);
 }else if(f.kind==='petal'){
  g.fillStyle=c;g.beginPath();g.moveTo(8,22);g.quadraticCurveTo(65,3,66,59);g.quadraticCurveTo(37,66,8,22);g.fill();
  g.fillStyle=C.mix(c,'#fff7fa',.49);g.fillRect(24,22,25,12);g.fillRect(40,34,18,11);
 }else{
  const col=C.mix(c,'#ffffff',near?.44:.21);
  const radius=near?39:34,ring=g.createRadialGradient(40,40,0,40,40,radius);
  ring.addColorStop(0,col);ring.addColorStop(.79-.47*soft,col);
  ring.addColorStop(.91,alpha(c,.92-.69*soft));ring.addColorStop(1,c+'00');
  g.fillStyle=ring;g.fillRect(0,0,80,80);
 }
 if(soft>.02){
  const p=C.canvas(s.width,s.height),ctx=p.getContext('2d');
  ctx.filter='blur('+(soft*(rain?3:near?6:2.4))+'px)';ctx.drawImage(s,0,0);
  g.clearRect(0,0,s.width,s.height);g.drawImage(p,0,0);
 }
 if(brushes.size>=12)brushes.delete(brushes.keys().next().value);
 brushes.set(key,s);return s;
}
function scatter(g,f,band){
 const near=band===2,back=band===0,rain=f.kind==='rain',petal=f.kind==='petal',embers=f.kind==='ember';
 const r=noise(f.seed+band*971),img=stamp(f,near);
 const small=band===3;
 const count=Math.round((rain?[590,316,96,116]:petal?[130,58,22,18]:embers?[352,167,45,74]:[412,175,59,373])[band]*f.density*.01);
 const base=f.size*.01,dir=f.wind*Math.PI/180,trail=f.trail*.01;
 const frame=f.frame/120,fade=f.opacity*.01*(back?.65:near?.92:small?.76:1);
 const sign=embers?-1:1;
 g.save();g.globalCompositeOperation=rain||embers?'screen':'source-over';
 for(let i=0;i<count;i++){
  const u=r(),v=r(),z=r(),power=r(),sway=r(),spin=r(),offset=r();
  const distance=(rain?1.6:.44)*(.7+z*.56)*(back?.7:near?1.45:1)*frame;
  const shift=rain?0:Math.sin((offset+frame)*Math.PI*2)*(.8+z)*19;
  const x=wrap(u*1536+Math.sin(dir)*distance*1024+shift,1536)-128;
  const y=wrap(v*976+sign*Math.cos(dir)*distance*976,976)-128;
  const scale=base*(.5+z*z*1.41);
  let w=scale*(rain?[1.88,3.1,6.5,2.8]:[3.1,6.4,14.5,3.7])[band],h=w;
  if(rain)h=(.6+scale*.45)*([10,18,33,16][band]+[27,55,116,44][band]*trail);
  else if(petal){w*=1.55;h=w*(.32+.68*Math.abs(Math.cos((spin+frame)*Math.PI*2)))}
  else h+=trail*(back?6:near?22:small?6:12)*(.6+z);
  const margin=Math.max(h,w);
  if(x< -margin||x>1280+margin||y< -margin||y>720+margin)continue;
  g.globalAlpha=clamp(fade*(.37+power*.73)*(rain?.72:1)*(near?1-.4*z:1),0,1);
  const theta=petal?(spin+frame)*Math.PI*2:(embers?dir:-dir)+(sway-.5)*(rain?.039:.18);
  // A subpixel sprite rotated against a diagonal turns into a dashed
  // stair-step at thumbnail size. Integrate those thin streaks as paths.
  if(rain&&w*g.canvas.width/1280<5){
   const vx=Math.sin(theta)*h*.5,vy=Math.cos(theta)*h*.5;
   g.strokeStyle=f.color;g.lineWidth=Math.max(.58,w*.34);
   g.globalAlpha*=.59-.29*f.soft*.01;
   g.beginPath();g.moveTo(x+vx,y-vy);g.lineTo(x-vx,y+vy);g.stroke();
   continue;
  }
  g.save();g.translate(x,y);
  g.rotate(theta);
  g.drawImage(img,-w*.5,-h*.5,w,h);g.restore();
 }
 g.restore();
}
// The scene renderer samples the alpha channel of the pack's environment
// textures. Use the same masks here, at several distances from the lens.
// Cache just the current tint for each source, never a copy per frame.
const weatherTiles=new WeakMap();
function vanillaSheets(g,f,front){
 const src=C.tex('environment/'+f.kind);
 if(!src)return false;
 const rain=f.kind==='rain',ink=f.color;
 let stamp=weatherTiles.get(src);
 if(!stamp||stamp.ink!==ink){
  const image=C.canvas(src.width,src.height),ctx=image.getContext('2d');
  const rgba=ctx.createImageData(src.width,src.height),rgb=parseInt(ink.slice(1),16);
  for(let i=0;i<src.p.length;i+=4){
   rgba.data[i]=rgb>>>16;rgba.data[i+1]=rgb>>>8&255;rgba.data[i+2]=rgb&255;rgba.data[i+3]=src.p[i+3];
  }
  ctx.putImageData(rgba,0,0);
  stamp={image,ink};weatherTiles.set(src,stamp);
 }
 const t=f.frame/120,random=noise(f.seed+(front?7919:13));
 const pattern=g.createPattern(stamp.image,'repeat');
 if(!pattern)return false;
 const wind=f.wind*Math.PI/180;
 g.save();g.translate(640,360);g.rotate(-wind);
 g.fillStyle=pattern;
 for(let i=0;i<6;i++){
  const power=clamp(f.density*.03-i,0,1);
  if(!power)break;
  const px=(front?[4.6,7.1,3.5,5.8,3.1,8.2]:[2.3,3.3,1.8,2.6,4,1.6])[i]*f.size*.01;
  // Map a pack's HD tile to the same world size as a 64 by 256 tile.
  const w=px*64,h=px*256*(1+f.trail*.018);
  const x=(random()+(rain?0:.065*Math.sin(2*Math.PI*(t+random()))))*w;
  const y=wrap(random()+t*(rain?3:1),1)*h;
  const sx=w/src.width,sy=h/src.height;
  const alpha=power*f.opacity*.01*(front?.8:.55)*(rain?1.1:1);
  g.save();g.translate(x,y);g.scale(sx,sy);
  g.imageSmoothingEnabled=f.soft>0||px*g.canvas.width<1000;
  const passes=f.soft?[0,-1,1]:[0];
  for(const side of passes){
   g.save();g.translate(side*f.soft*.009*px/sx,side*f.soft*.004*px/sy);
   g.globalAlpha=alpha*(side?f.soft*.003:1-f.soft*.005);
   g.fillRect((-810-x)/sx,(-810-y)/sy,1620/sx,1620/sy);g.restore();
  }
  g.restore();
 }
 g.restore();return true;
}
function painting(g,f,front){
 if(!front&&f.night){
  const night=g.createLinearGradient(0,0,0,720);
  night.addColorStop(0,'#041025');night.addColorStop(.64,'#13243f');night.addColorStop(1,'#06112e');
  g.save();g.fillStyle=night;g.globalAlpha=f.night*.010;g.fillRect(0,0,1280,720);g.restore();
 }
 fog(g,f,front);
 if(!front)lightning(g,f);
 if(f.kind==='fog'||!f.density)return;
 if(f.preset.startsWith('vanilla-')&&vanillaSheets(g,f,front))return;
 if(front){scatter(g,f,3);scatter(g,f,2)}
 else{scatter(g,f,0);scatter(g,f,1)}
}
C.weatherHeads=(actors,anchors)=>actors.flatMap(a=>{
 const marks=anchors.get(a.id),head=marks?.face||marks?.head;
 return head&&!a.stageLabel?[{x:head[0],y:head[1],r:clamp(a.size*.161,18,420)}]:[];
});
// Masks are applied to the weather only. They cannot punch a transparent
// hole in an actor or change the contents of a source image.
const plates=[{},{}];
C.paintWeather2D=(g,f,front,heads=[])=>{
 if(!f?.enabled)return;
 const w=g.canvas.width,h=g.canvas.height;
 // The ambient tint covers the whole composition evenly. The face
 // safeguard only reduces foreground rain, fog and glints.
 if(front&&f.night){g.save();g.fillStyle=alpha('#122336',f.night*.0028);g.fillRect(0,0,1280,720);g.restore()}
 const amount=front?Math.min(1,f.front/50):Math.min(1,(100-f.front)/50);
 if(amount<=0&&front)return;
 const key=JSON.stringify([w,h,f,front&&f.shelter?heads:0,f.preset.startsWith('vanilla-')?C.pack?.key:0]),slot=plates[+front];
 let layer=slot.key===key?slot.layer:null;
 if(!layer){
  const keep=w<=1920;
  layer=keep&&slot.layer?.width===w&&slot.layer.height===h?slot.layer:C.canvas(w,h);
  slot.key=null;
  const c=layer.getContext('2d');c.save();c.clearRect(0,0,w,h);c.scale(w/1280,h/720);
  if(front&&f.flash)glow(c,f.x,f.y,330,330,f.color,.004*f.flash);
  painting(c,amount===1?f:{...f,density:f.density*amount,haze:f.haze*amount},front);
  if(front&&f.shelter){
   c.globalCompositeOperation='destination-out';
   for(const {x,y,r} of heads){
    const grad=c.createRadialGradient(x,y,r*.55,x,y,r*1.5);
    grad.addColorStop(0,'#000');grad.addColorStop(1,'#0000');c.fillStyle=grad;c.fillRect(x-r*1.5,y-r*1.5,r*3,r*3);
   }
  }
  c.restore();
  if(keep){slot.layer=layer;slot.key=key}
 }
 g.save();g.setTransform(1,0,0,1,0,0);g.drawImage(layer,0,0);g.restore();
};
})();
