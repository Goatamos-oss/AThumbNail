/* Split-screen composition is resolution independent. All operations use
   the same boundary for drawing, clipping and picking through transparency. */
(() => {
'use strict';
const C=window.CoverStudio;
C.defaultDuel=()=>({enabled:true,paintBackground:true,cross:'none',style:'burst',left:'#ff2911',right:'#a529ff',line:'#0c0713',width:17,center:50,angle:15,tint:87,sparks:62,haze:0});
C.checkDuel=(d,check,range,color)=>{
 if(d.cross!=null)check(['none','both','left','right'].includes(d.cross),'分屏遮挡参数无效');
 if(d.style!=null)check(Object.hasOwn(C.duelStyles,d.style),'分屏风格无效');
 if(d.haze!=null)check(range(d.haze,0,100),'分屏雾量无效');
 if(d.paintBackground!=null)check(typeof d.paintBackground==='boolean','分屏背景参数无效');
 check(typeof d.enabled==='boolean'&&[d.left,d.right,d.line].every(color),'请检查分屏颜色');
 for(const [k,l,h] of [['width',0,45],['center',20,80],['angle',-38,38],['tint',0,100],['sparks',0,100]])check(range(d[k],l,h),'分屏参数超出范围');
};
C.duelStyles={burst:'放射光束',embers:'熔焰与红雾',frost:'冰火风暴',storm:'闪电与赤霄',nebula:'金紫星云'};
C.seamX=(d,y)=>d.center*12.8+(360-y)*Math.tan(d.angle*Math.PI/180);
C.laneAt=(d,x,y)=>x<C.seamX(d,y)?'left':'right';
C.clipLane=(g,d,side)=>{
 const x=side==='left'?0:1280;
 g.beginPath();g.moveTo(x,0);g.lineTo(C.seamX(d,0),0);g.lineTo(C.seamX(d,720),720);g.lineTo(x,720);g.closePath();g.clip();
};
C.laneLight=(d,side,l,a)=>{
 const blend=d.tint/100,tint=d[side],src=C.lightFor(l,a);
 const color=C.rgb(tint);
 src.tint=src.tint.map((v,i)=>v+(color[i]-v)*.51*blend);
 src.fill=src.fill.map((v,i)=>v+(color[i]-v)*.72*blend);
 if(!src.point&&side==='right')src.dir[0]*=-1;
 return src;
};
function halo(g,x,y,r,color,opacity){
 const gradient=g.createRadialGradient(x,y,0,x,y,r);
 for(const [t,p] of [[0,1],[.31,.51],[.68,.115],[1,0]])gradient.addColorStop(t,color+Math.round(255*p*opacity).toString(16).padStart(2,'0'));
 g.fillStyle=gradient;g.fillRect(x-r,y-r,2*r,2*r);
}
function sparks(g,d,side,center,accent){
 const rnd=C.random(side==='left'?1891:804),tint=d[side];
 g.globalCompositeOperation='lighter';
 for(let j=0;j<Math.floor(d.sparks*1.64);j++){
  const x=center+(rnd()-.5)*900,y=rnd()*726,r=2+rnd()**4*17,sign=side==='left'?-1:1;
  g.globalAlpha=.18+.72*rnd();g.fillStyle=j%4?accent:'#fffbfa';
  if(j%9===3){
   // Motion streaks follow each half, independent of camera angle.
   g.beginPath();g.moveTo(x,y);g.lineTo(x-sign*r*2.5,y+r*4.2);g.lineTo(x+r*.62,y);g.fill();
  }else{
   if(r>8)halo(g,x,y,r*3,tint,.46);
   g.fillStyle=j%3?tint:accent;
   g.fillRect(x-r/2,y-r/2,r,r);
   if(j%5===1){g.fillRect(x-r*.16,y-r*1.38,r*.32,r*2.76);g.fillRect(x-r*1.38,y-r*.16,r*2.76,r*.32)}
  }
 }
}
// Two seeded density fields, independent of tint, viewport and render scale.
// A reframe only moves the field. Changing the palette only remaps its pixels.
const clouds=[],atmospheres=new Map(),fieldW=442,fieldH=396;
function field(left){
 const index=left?1:0;
 if(clouds[index])return clouds[index];
 const rnd=C.random(left?73291:6512);
 const grid=Float32Array.from({length:128*128},()=>rnd()-.5);
 function noise(x,y){
  const u=Math.floor(x),v=Math.floor(y),a=(v&127)<<7,b=((v+1)&127)<<7,w=u&127,z=(u+1)&127;
  x-=u;y-=v;x*=x*(3-2*x);y*=y*(3-2*y);
  return (grid[a+w]*(1-x)+grid[a+z]*x)*(1-y)+(grid[b+w]*(1-x)+grid[b+z]*x)*y;
 }
 const pixels=new Float32Array(fieldW*fieldH*3);
 for(let j=0,i=0;j<fieldH;j++)for(let k=0;k<fieldW;k++){
  const x=k*4/fieldW,y=j*4/fieldH;
  const dx=noise(x+13,y-10)+.38*noise(x*3,y*3),dy=noise(x-15,y)+.42*noise(x*3+6,y*3);
  const u=x+dx*.38,v=y+dy*.35;
  const cloud=noise(u,v)+.55*noise(u*2.13,v*2.13)+.27*noise(u*4.39,v*4.39);
  const dust=.16*noise(u*9,v*9)+.108*noise(u*19,v*19)+.068*noise(u*39,v*39)+.05*(rnd()-.5);
  pixels[i++]=cloud+noise(x*.7,y*.8)*.35;
  pixels[i++]=dy+.53*noise(u*2.3,v*2.3)+.23*noise(x*5,y*5);
  pixels[i++]=dust;
 }
 return clouds[index]=pixels;
}
function palette(style,left,color){
 const c=C.rgb(color),mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),scale=t=>c.map(v=>v*t);
 const dark=mix(scale(.1),[9,4,15],.46),fire=left&&(style==='embers'||style==='nebula');
 const white=fire?[255,240,176]:left?[255,212,189]:[232,242,255];
 const ice=style==='storm'||style==='frost';
 const hot=fire?mix(scale(1.52),[254,174,8],.5):left?mix(scale(1.43),[255,51,45],.46):
  style==='embers'?mix(scale(1.62),[255,137,136],.59):ice?mix(scale(1.76),[71,215,255],.63):mix(scale(2.24),[253,182,214],.76);
 const mid=style==='nebula'&&!left?mix(scale(1.27),[58,72,159],.48):scale(1.03);
 const knots=[dark,scale(.34),mid,hot,white,[255,255,255]],lut=new Uint8ClampedArray(256*3);
 for(let i=0;i<256;i++){
  const p=i*5/256,j=Math.floor(p);
  lut.set(mix(knots[j],knots[j+1],p-j),i*3);
 }
 return lut;
}
function smoke(style,left,color){
 const id=style+'|'+left+'|'+color;
 if(atmospheres.has(id))return atmospheres.get(id);
 const src=C.canvas(fieldW,fieldH),ctx=src.getContext('2d'),im=ctx.createImageData(fieldW,fieldH);
 const pixels=field(left),ramp=palette(style,left,color);
 for(let j=0,k=0,p=0;j<fieldH;j++)for(let i=0;i<fieldW;i++){
  const x=left?i/fieldW:1-i/fieldW,y=j/fieldH;
  const cloud=pixels[k++],flow=pixels[k++],grit=pixels[k++];
  const vein=y+.26*flow+.13*cloud, h=.39-x*.38;
  let level;
  if(style==='embers'){
   if(left){
    const spark=1/(1+900*(vein-.88+x*.08)**2);
    level=.416-.28*y+.042*x+.093*cloud+grit*.49+.24*spark;
   }else{
    level=.29-.14*y+.21*cloud+.09*flow+grit*.87+(.26-x*.14)*Math.max(0,1-Math.abs(vein-.39)*2.6);
   }
  }else if(style==='frost'){
   const line=vein-.81+.48*x;
   level=(left?.095:.12)+.29*(1-y)+.22*cloud+.14*flow+grit*.92+
    .119/(1+90*line*line)+.123/(1+740*(line+.034)**2)-h*.19;
  }else if(style==='storm'){
   const shore=y+.05*flow,glow=Math.max(0,1-Math.abs(shore-.68)*6);
   level=left?.46+.072*cloud+grit*.36-.34*y*y+.085*x:.304+.122*cloud+.105*flow+grit*.32+.06*glow-.22*y*y+.145*x;
   if(!left&&shore>.71)level=.10+glow*.18+(1-x)*.14+grit;
  }else{
   const band=vein-.12-x*.55,lane=1/(1+29*band*band);
   level=left?.087+.24*cloud+.16*flow+grit*.78+.12*lane+.061*(1-y)+x*.13:.037+.26*cloud+.14*flow+grit*1.24+.32*lane+.235*(1-y)+x*.049;
  }
  const a=Math.max(0,Math.min(255,Math.floor(level*255)))*3;
  im.data[p++]=ramp[a];im.data[p++]=ramp[a+1];im.data[p++]=ramp[a+2];im.data[p++]=255;
 }
 ctx.putImageData(im,0,0);
 if(atmospheres.size===8)atmospheres.delete(atmospheres.keys().next().value);
 atmospheres.set(id,src);
 return src;
}
function lightning(g,rnd,x,y,toX,toY,ink,weight,fork=true){
 function bolt(ax,ay,bx,by,d){
  if(d<4){g.lineTo(bx,by);return}
  const t=.35+rnd()*.3,mx=ax+(bx-ax)*t+(rnd()-.5)*d*.64,my=ay+(by-ay)*t+(rnd()-.5)*d*.39;
  bolt(ax,ay,mx,my,d*.54);bolt(mx,my,bx,by,d*.54);
 }
 g.beginPath();g.moveTo(x,y);bolt(x,y,toX,toY,Math.hypot(toX-x,toY-y)*.25);
 for(const [w,c] of [[19,ink+'1c'],[8,ink+'40'],[3,ink],[1.4,'#ffffff']]){
  g.lineWidth=w*weight;g.strokeStyle=c;g.stroke();
 }
 if(fork)lightning(g,rnd,x,y,toX+(rnd()-.5)*330,toY*.62,ink,weight*.54,false);
}
function weather(g,d,side,mid){
 const {style}=d,left=side==='left',a=C.seamX(d,0),b=C.seamX(d,720),tint=d[side];
 const start=left?0:Math.max(0,Math.min(a,b)),end=left?Math.min(1280,Math.max(a,b)):1280;
 g.globalAlpha=Math.min(1,d.tint/65);
 g.imageSmoothingEnabled=true;
 g.drawImage(smoke(style,left,tint),start,0,end-start,720);
 g.globalCompositeOperation='screen';g.lineJoin='round';
 const rnd=C.random(left?27471:8134),amount=d.tint*.01,amountSparks=d.sparks*.01;
 g.globalAlpha=amount*(style==='nebula'?.54:style==='storm'?.65:.77);
 halo(g,mid+(left?90:-90),279,342,tint,.85);
 halo(g,mid,604,394,tint,.37);
 if(style==='storm'&&!left){
  for(const sign of [-1,1])lightning(g,rnd,mid+sign*92,-11,mid+sign*326,297+rnd()*265,'#36bcff',.61);
  for(let j=0;j<46;j++){
   const x=start+rnd()*(end-start),y=495+226*rnd();
   g.fillStyle='#438aff66';g.fillRect(x,y,48*rnd()+7,rnd()*3);
  }
 }
 if(style==='embers'&&left){
  for(let i=0;i<5;i++){
   g.beginPath();g.moveTo(-47,610+rnd()*160);
   g.bezierCurveTo(137,745+rnd()*220,334,644+rnd()*45,702,563+82*rnd());
   g.strokeStyle='#ffac211f';g.lineWidth=2+19*rnd();g.stroke();
  }
 }
 const snow=style==='frost'&&!left,space=style==='nebula',color=snow?'#8cf7ff':left?'#ffc450':space?'#edc1ff':'#ffbba4';
 for(let i=0;i<Math.round(d.sparks*(space?10:5.4));i++){
  const x=start+rnd()*(end-start),y=720*rnd(),r=.45+(rnd()**5)*(snow?5:space?2.5:2.7);
  g.globalAlpha=(.15+rnd()*.85)*Math.min(1,amountSparks*3);
  if(r>2.5)halo(g,x,y,r*6,color,.34);
  g.fillStyle=color;g.fillRect(x,y,r,r);
  if(space&&i%13===2){g.fillRect(x-r*2,y,r*5,r*.5);g.fillRect(x,y-r*2,r*.5,r*5)}
  if(!space&&!snow&&i%8===1){
   g.beginPath();g.moveTo(x,y);g.lineTo(x+r,y);g.lineTo(x+4*r,y-7*r);g.fill();
  }
 }
}
C.drawDuel=(g,d)=>{
 if(d.paintBackground===false)return;
 for(const side of ['left','right']){
  const left=side==='left',tint=d[side],amount=d.tint/100;
  const mid=left?d.center*6.4:640+d.center*6.4,bright=C.mix(tint,'#fff8ef',.54);
  g.save();C.clipLane(g,d,side);
  if(d.style&&d.style!=='burst'&&Object.hasOwn(C.duelStyles,d.style)){
   weather(g,d,side,mid);g.restore();continue;
  }
  g.globalAlpha=amount;g.globalCompositeOperation='color';g.fillStyle=tint;g.fillRect(0,0,1280,720);
  g.globalCompositeOperation='source-over';
  const fog=g.createRadialGradient(mid,328,34,mid,328,552);
  fog.addColorStop(0,bright+'cc');fog.addColorStop(.47,tint+'b0');fog.addColorStop(.75,C.shade(tint,.58)+'aa');fog.addColorStop(1,C.shade(tint,.18)+'fd');
  g.fillStyle=fog;g.fillRect(0,0,1280,720);
  g.globalCompositeOperation='screen';
  halo(g,mid+(left?115:-115),308,345,tint,.98);
  halo(g,mid+(left?-205:205),355,264,bright,.68);
  const rnd=C.random(757+Number(left));
  for(let i=0;i<48;i++){
   const a=rnd()*Math.PI*2,x=Math.cos(a),y=Math.sin(a),start=130+rnd()*240,r=4+rnd()**2*58;
   g.fillStyle=i%3?tint:bright;g.globalAlpha=amount*(.08+rnd()*.21);
   g.beginPath();g.moveTo(mid+x*start,320+y*start);
   g.lineTo(mid+x*725-y*r,320+y*725+x*r);g.lineTo(mid+x*725+y*r,320+y*725-x*r);g.fill();
  }
  sparks(g,d,side,mid,bright);g.restore();
 }
};
// Feather the bottom of a split portrait. Keep the fog below the nameplates
// and out of transparent exports / the user's own background.
C.duelHaze=(g,d)=>{
 if(!d.haze||d.paintBackground===false)return;
 const weight=d.haze/100;
 for(const side of ['left','right']){
  const left=side==='left',red=d.style==='embers',storm=d.style==='storm';
  const color=d[side],ink=red&&left?C.mix(color,'#ffba22',.4):C.mix(color,'#270e28',storm?.62:.19);
  const level=red&&!left?1:storm&&left?.84:.47;
  const fade=g.createLinearGradient(0,733,0,448);
  fade.addColorStop(0,ink);fade.addColorStop(.41,ink+'ae');fade.addColorStop(.84,ink+'1a');fade.addColorStop(1,ink+'00');
  g.save();C.clipLane(g,d,side);g.globalAlpha=weight*level;g.fillStyle=fade;g.fillRect(0,448,1280,272);
  const rnd=C.random(623+Number(left));
  g.globalCompositeOperation='screen';g.globalAlpha=weight*(storm?.53:.84);
  for(let i=0;i<61;i++){
   const x=(left?0:640)+rnd()*640,y=649+110*rnd(),r=24+112*rnd();
   halo(g,x,y,r,color,.046+rnd()*.097);
  }
  g.restore();
 }
};
C.duelSeam=(g,d)=>{
 if(!d.width)return;
 g.save();g.lineWidth=d.width;g.strokeStyle=d.line;
 const seam=(width,tint,offset=0)=>{
  g.lineWidth=width;g.strokeStyle=tint;g.beginPath();g.moveTo(C.seamX(d,-32)+offset,-32);g.lineTo(C.seamX(d,752)+offset,752);g.stroke();
 };
 if(d.tint>0&&d.width>7){
  g.shadowBlur=d.width*.81;g.shadowColor=d.left;seam(d.width*.85,d.left,-d.width*.35);
  g.shadowColor=d.right;seam(d.width*.85,d.right,d.width*.35);
  g.shadowColor='transparent';
 }
 seam(d.width,d.line);g.restore();
};
})();
