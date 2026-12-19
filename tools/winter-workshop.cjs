'use strict';
// Original, editable examples for a fresh workshop. Regenerate from the same
// workshop API as the user. Only static, validated ATW1 codes are published.
const fs=require('node:fs'),path=require('node:path');
const dest=process.env.ATH_EXAMPLE_OUTPUT||path.resolve(__dirname,'../site');
require('../tests/editor-page.cjs')(async({open,p})=>{
 await open('F001');
 const kit=await p.evaluate(async()=>{
  const W=C.workshop,results=[];
  const make=(size,paint)=>{
   const tile=C.canvas(size,size),g=tile.getContext('2d');
   const rect=(fill,...r)=>{g.fillStyle=fill;g.fillRect(...r)};
   paint(rect,g);return tile.toDataURL();
  };
  async function add(kind,name,data,bg,light){
   const q=W.create(kind,name,'',data),code=W.encode(q),obj=await W.preview(W.decode(code));
   const canvas=C.canvas(960,540),g=canvas.getContext('2d');
   const sky=g.createRadialGradient(480,274,8,480,270,530);
   sky.addColorStop(0,light);sky.addColorStop(1,bg);g.fillStyle=sky;g.fillRect(0,0,960,540);
   const block=kind==='block'||kind==='model';
   for(let n=0;n<156;n++){
    const x=Math.floor((n*327.13+Math.cos(n*4)*32)%960),y=Math.floor((n*17.33+220*Math.sin(n*3.73)+542)%540);
    const s=n%15===0?5:2;
    g.fillStyle=n%8===0?'#ffefacba':'#fff8ef4c';
    g.fillRect(x,y,s,s);
    if(n%15===0){g.fillRect(x+2,y-4,1,13);g.fillRect(x-4,y+2,13,1)}
   }
   if(block){
    g.save();g.translate(479,467);g.scale(1,.18);
    const spot=g.createRadialGradient(0,0,10,0,0,176);
    spot.addColorStop(0,'#040f26a0');spot.addColorStop(1,'#03091b00');
    g.fillStyle=spot;g.fillRect(-180,-180,360,360);g.restore();
   }
   const r=Math.min((kind==='text'?704:610)/obj.width,(block?392:404)/obj.height);
   const w=Math.round(obj.width*r),h=Math.round(obj.height*r);
   g.imageSmoothingEnabled=kind!=='item';
   g.shadowColor=kind==='item'?'#ffbd5d9c':'#00142a42';g.shadowBlur=kind==='item'?50:17;g.shadowOffsetY=kind==='item'?0:9;
   g.drawImage(obj,Math.round(480-w/2),Math.round((block?256:270)-h/2),w,h);
   results.push({kind,code,src:canvas.toDataURL('image/webp',.935)});
  }
  // Brass and glass: individual cuboids with independent atlas regions.
  const chips=['#392b31','#9f552e','#ffc653','#fff5c2','#3a7862','#e95430'];
  const bronze=make(16,r=>{chips.forEach((c,i)=>r(c,2*i,0,2,16))});
  const elements=[],box=(i,from,to)=>elements.push({from,to,faces:Object.fromEntries(
   ['up','down','north','east','south','west'].map(k=>[k,{texture:'#0',uv:[i*2,0,i*2+2,16]}]))});
  box(0,[3,0,3],[13,1,13]);box(2,[4,1,4],[12,2,12]);box(3,[4,2,4],[12,10,12]);
  for(const x of [3,11])for(const z of [3,11])box(1,[x,2,z],[x+2,10,z+2]);
  box(2,[3,10,3],[13,11,13]);box(4,[2,11,2],[14,12,14]);box(4,[4,12,4],[12,13,12]);box(1,[5,13,5],[11,14,11]);
  box(0,[6,14,7],[7,16,9]);box(0,[9,14,7],[10,16,9]);box(2,[6,15,7],[10,16,9]);
  await add('model','Winter Lantern',{png:bronze,cuboids:C.javaGeometry({textures:{'0':'solstice/brass'},elements})},'#062038','#367c79');
  const paper=make(16,r=>{
   r('#ac1e30',0,0,16,16);r('#c72834',1,1,14,14);r('#f34949',0,0,16,1);
   for(let i=2;i<16;i+=5)for(let j=2;j<16;j+=5)r('#e04240',i,j,2,2);
   for(const [color,w,start] of [['#902126',5,6],['#ffc34e',4,6],['#ffe28e',2,6]]){
    r(color,start,0,w,16);r(color,0,start,16,w);
   }
   r('#fff2b2',6,6,4,4);r('#ffbe36',7,7,3,3);
  });
  await add('block','Gift Box',{png:paper},'#142644','#388598');
  const star=make(24,r=>{
   const widths=[1,1,2,2,3,3,4,11,11,10,9,8,7,6,6,6,7,7,8,8,8,0];
   for(let y=0;y<widths.length;y++){
    const side=widths[y],middle=Math.max(0,y-16)*2;
    for(let x=-side;x<side;x++){
     const d=Math.abs(x+.5);if(d<middle)continue;
     const edge=d+1>side||d>widths[y+1]||y===7&&d>4||middle&&d<middle+1||y>15&&d<Math.max(y-15.5,0)*2;
     const color=edge?'#cb6817':d<1||Math.abs(y-10)<1?'#fffbd0':d+y<12?'#fff59c':x<0?'#ffcf4f':'#ffa623';
     r(color,x+12,y+1,1,1);
    }
   }
  });
  await add('item','North Star',{png:star},'#151638','#78444c');
  await add('text','Snow Type',C.labelLayer('font-ice',{text:'FROST',width:630,angle:-5,color:'#fffdf3',bottom:'#79deff',edge:'#092745',border:5,depth:11}),'#082641','#1a6790');
  const cast=C.blankActor('preview','Ari','ari');
  C.changePose(cast,'run',true);
  await add('pose','Trail Run',C.capturePose(cast,'Trail Run'),'#0b302d','#398872');
  const outfit=C.blankActor('preview','Noel','alex');
  outfit.right='item/golden_apple';outfit.yaw=336;outfit.left='block/snow_block';
  outfit.armor.boots='iron';
  const character=C.publicCharacter(C.captureCharacter(outfit,'Noel'));
  await add('character','Noel',character,'#46162a','#b84250');
  return results;
 });
 for(const {kind,code,src} of kit){
  for(const dir of ['art','projects'])fs.mkdirSync(path.join(dest,dir),{recursive:true});
  fs.writeFileSync(path.join(dest,'projects','sample-'+kind+'.atw'),code);
  fs.writeFileSync(path.join(dest,'art','sample-'+kind+'.webp'),Buffer.from(src.split(',')[1],'base64'));
  console.log(kind,code.length);
 }
});
