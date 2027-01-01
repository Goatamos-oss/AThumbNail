// Three editable landscapes referenced by the freeze-frame examples.
(()=>{
'use strict';
const C=window.CoverStudio;
const build=C.sceneBuilder;
for(const [id,name,group,seed] of [['hedgerow','草坡决斗','自然',91],['lantern','月下哨塔','城堡',817],['coppergate','熔炉之门','城堡',217]]){
 C.sceneById[id]={id,name,group,kind:'take',seed};
}
C.sceneBuilder=(id,...args)=>{
 const info=C.sceneById[id];
 if(info?.kind!=='take')return build(id,...args);
 const {seed}=info;
 const {data,put,box}=C.makeVolume(192,192,94),r=C.random(seed);
 const pos=(n,a)=>n+Math.floor(r()*a);
 const p=(x,y,z,k)=>put(x+96,y,z,k);
 const b=(x,y,z,w,h,d,k)=>box(x+96,y,z,w,h,d,k);
 const beam=(x,y,z,h,k='mc:stripped_spruce_log')=>b(x,y,z,1,h,1,k);
 const tree=(x,y,z,w=4,h=9,leaf='leaves')=>{
  beam(x,y,z,h,'oak');
  for(let j=0;j<5;j++){
   const a=j===4?w-2:w-(j===3?1:0);
   for(let i=-a;i<=a;i++)for(let k=-a;k<=a;k++)
    if(i*i+k*k<(a+.38*r())**2&&(!(!i&&!k)||j>=3))p(x+i,y+h-3+j,z+k,leaf);
  }
 };
 const spire=(x,y,z,w,h,roof='roof',stone='mc:stone_bricks')=>{
  b(x-w,y,z-w,2*w+1,h,2*w+1,stone);
  for(let j=0;j<=h;j+=6){
   b(x-w-1,y+j,z-w-1,2*w+3,1,2*w+3,'slate');
   for(const sign of [-1,1])for(const dir of [-1,1]){
    const a=x+sign*w,c=z+dir*w;
    b(a,y+j,c,1,5,1,'andesite');
    if(j+5<h){
     b(x+dir,y+j+2,c,1,2,1,'lamp');
     b(a,y+j+2,z+dir,1,2,1,'lamp');
    }
   }
  }
  for(let i=w+2;i>0;i--)b(x-i,y+h+(w+2-i)*2,z-i,2*i+1,2,2*i+1,roof);
  beam(x,y+h+(w+2)*2,z,4,'mc:iron_block');
  b(x+1,y+h+(w+2)*2+2,z,4,2,1,'red');
 };
 const daylight={sky:[68,145,233],air:[222,236,255],haze:.25,light:[1,.99,.97],base:.77,sun:[-.53,.74,-.32]};
 const night={sky:[12,14,41],air:[57,69,107],light:[.74,.84,1.13],night:true,haze:.49,base:.53,sun:[.18,.55,.81]};
 const ground=(k='grass')=>{b(-96,0,0,192,11,192,'dirt');b(-96,11,0,192,1,192,k)};
 let cam,light=daylight;
 const lens=(x,y,z,pitch=0,yaw=0,f=730,cy=360)=>cam={pos:[96+x,y,z],f,yaw,pitch,shift:[640,cy]};
 if(id==='hedgerow'){
  ground();
  for(let x=-96;x<96;x++)for(let z=0;z<192;z++){
   const k=Math.max(0,z-(44))+Math.max(0,-x-5+z*.135),v=.16*k+.8*Math.sin(x*.35+z*.27);
   const y=12+Math.max(0,Math.floor(Math.min(17,v*(.86+.46*Math.sin(x*.08)))));
   if(y>12){b(x,11,z,1,y-12,1,'dirt');p(x,y-1,z,'grass')}
   if(z>18&&r()<(.12))p(x,y,z,r()<.94?'mc:short_grass':r()<.38?'mc:dandelion':'mc:poppy');
   if((z>70||x<-13&&z>19)&&r()<(.0035))
    tree(x,y,z,pos(2,4),pos(5,4),'leaves');
  }
  lens(.3,13.62,9,0,6,574,455);
 }else if(id==='coppergate'){
  ground('mc:deepslate_tiles');
  const left=20,front=65,roof=46;
  for(const x of [-left,left])b(x,12,0,2,roof-11,front+2,'slate');
  for(let x=-left;x<=left;x++){
   b(x,12,front,1,roof-11,3,'black');
   for(let y=12;y<=roof;y++)p(x,y,front-1,'mc:polished_blackstone_bricks');
  }
  b(-left,roof,0,left*2+2,2,front+1,'black');
  for(let z=3;z<front;z+=10){
   for(const x of [-left+2,left-2]){
    b(x,12,z,2,roof-11,2,'mc:nether_bricks');
    b(x-1,12,z-1,4,1,4,'basalt');
    b(x,roof-3,z,2,2,3,'gold');
    p(x<0?x+2:x-1,15,z,'fire');
   }
   b(-left+1,roof-1,z,left*2,1,2,'nether');
   b(-14,12,z,28,1,1,'mc:polished_blackstone_bricks');
   for(const x of [-6,6])b(x,11,z,1,1,8,'magma');
  }
  for(let x=-14;x<=14;x++){
   const t=Math.floor(Math.sqrt(14**2-x*x));
   b(x,12,front-3,1,12+t,2,'nether');
   if(Math.abs(x)<=8)b(x,12,front-4,1,9+t,1,'black');
   if(Math.abs(x)===9)b(x,12,front-5,1,21,1,'lava');
  }
  for(const x of [-4,4]){
   b(x-3,27,front-6,7,4,2,'basalt');b(x-2,28,front-7,5,2,1,'magma');b(x-1,28,front-8,3,2,1,'fire');
  }
  lens(0,14,16,-5,0,776,426);
  light={...night,base:.47,air:[138,41,44],haze:.62,light:[1.19,.77,.69]};
 }else if(id==='lantern'){
  ground('water');
  const tx=20,tz=70;
  for(let x=-96;x<96;x++)for(let z=9;z<192;z++){
   const d=Math.hypot(x-tx,z-tz),y=Math.min(24,Math.floor(21-.6*d+Math.sin(z*.33)+Math.sin(x*.45)));
   if(y<1)continue;
   b(x,12,z,1,y,1,'stone');p(x,12+y,z,'grass');
   if(d>13&&r()<.028)tree(x,13+y,z,pos(2,3),pos(4,5),'pine');
  }
  spire(tx,30,tz,4,18,'mc:calcite','mc:polished_blackstone_bricks');
  b(-27,12,0,31,20,23,'stone');b(-27,32,0,31,1,23,'grass');
  tree(-9,33,21,4,11,'pine');tree(-7,33,17,3,9,'leaves');
  lens(-3,34,10,-1,7,661,390);
  light={...night,light:[.89,.88,1.12],sky:[50,77,108],air:[140,166,192],haze:.39,base:.55};
 }
 if(!cam)throw Error('未知布景 '+id);
 return {world:data,cam,light};
};
})();
