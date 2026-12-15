/* Split-screen composition is resolution independent. All operations use
   the same boundary for drawing, clipping and picking through transparency. */
(() => {
'use strict';
const C=window.CoverStudio;
C.defaultDuel=()=>({enabled:true,paintBackground:true,cross:'none',style:'burst',left:'#ff2911',right:'#a529ff',line:'#0c0713',width:17,center:50,angle:15,tint:87,sparks:62});
C.checkDuel=(d,check,range,color)=>{
 if(d.cross!=null)check(['none','both','left','right'].includes(d.cross),'分屏遮挡参数无效');
 if(d.style!=null)check(Object.hasOwn(C.duelStyles,d.style),'分屏风格无效');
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
C.drawDuel=(g,d)=>{
 if(d.paintBackground===false)return;
 for(const side of ['left','right']){
  const left=side==='left',tint=d[side],amount=d.tint/100;
  const mid=left?d.center*6.4:640+d.center*6.4,bright=C.mix(tint,'#fff8ef',.54);
  g.save();C.clipLane(g,d,side);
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
