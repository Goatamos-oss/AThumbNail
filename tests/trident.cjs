'use strict';
const fs=require('node:fs'),path=require('node:path');
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('');
 const result=await p.evaluate(async()=>{
  await C.prepareItems(['item/trident','item/shield']);
  const M=C.motion,items=[],stats=[];
  const page=C.canvas(1120,628),g=page.getContext('2d');
  g.fillStyle='#1b242f';g.fillRect(0,0,page.width,page.height);
  function frame(col,row,label,draw){
   g.save();g.translate(col*280,row*314);
   g.fillStyle='#314456';g.fillRect(2,2,276,310);
   g.fillStyle='#def';g.font='bold 14px sans-serif';g.fillText(label,16,22);
   g.beginPath();g.rect(2,27,276,284);g.clip();
   draw();g.restore();
  }
  for(const [i,side] of ['right','left'].entries()){
   for(const [j,action] of ['idle','trident'].entries()){
    const a=C.blankActor('hero','Main','steve');
    Object.assign(a,{yaw:0,pitch:0,roll:0,pose:'calm',right:'none',left:'none'});
    C.equipHand(a,side,'item/trident');
    const d={...M.defaults(action),side,frame:45};
    d.frame=Math.min(M.frames(action),d.frame);M.applyPreset(a,d,false);
    const {basis,mul}=M.math,h=a.hands[side],arm=side==='right'?'ra':'la';
    const dir=mul(mul(mul(basis(a.angles.body),basis(a.angles[arm])),basis([h.pitch,h.yaw,h.roll])),basis([84,side==='right'?-68:68,0]))[1];
    items.push([side,action,...dir.map(k=>+k.toFixed(3))]);
    frame(2*i+j,0,side+' · '+action,()=>{
     const f=C.actorRender({...a,yaw:side==='right'?76:-76},410);
     const w=f.img.width,h=f.img.height,k=Math.min(267/w,268/h);
     g.drawImage(f.img,140-w*k/2,166-h*k/2,w*k,h*k);
    });
    frame(2*i+j,1,side+' · '+action+' / low angle',()=>{
     const f=C.actorRender({...a,yaw:side==='right'?36:-36,pitch:-22},480);
     const w=f.img.width,h=f.img.height,k=Math.min(267/w,268/h);
     g.drawImage(f.img,140-w*k/2,166-h*k/2,w*k,h*k);
    });
   }
  }
  let worst=0,n=0;
  for(const side of ['left','right'])for(const posture of ['stand','crouch','prone'])for(const motion of ['idle','walk','run'])
   for(const frame of [0,13,48,79])for(const [lookX,lookY] of [[0,0],[-41,26],[72,-34]]){
    const a=C.blankActor('t','T','steve');
    Object.assign(a,{yaw:0,pitch:0,roll:0,pose:'calm',right:'none',left:'none'});
    C.equipHand(a,side,'item/trident');
    M.applyPreset(a,{...M.defaults('trident'),side,frame,posture,motion,lookX,lookY},false);
    const {basis,mul}=M.math,h=a.hands[side],arm=basis(a.angles[side==='right'?'ra':'la']);
    if(Math.hypot(h.x,h.y,h.z)>1e-6)throw Error('shaft outside palm');
    const head=basis(a.angles.head)[2];
    const fork=mul(mul(arm,basis([h.pitch,h.yaw,h.roll])),basis([84,side==='right'?-68:68,0]))[1];
    worst=Math.max(worst,Math.hypot(...head.map((x,k)=>x-fork[k])));n++;
   }
  return {items,image:page.toDataURL(),worst,n};
 });
 if(process.env.ATH_QA_DIR)fs.writeFileSync(path.join(process.env.ATH_QA_DIR,'trident.png'),Buffer.from(result.image.split(',')[1],'base64'));
 for(const row of result.items)assert.ok(row[4]>.9,row.join(' '));
 assert.equal(result.n,216);assert.ok(result.worst<.00001,'aim '+result.worst);
 console.log('PASS fork orientation follows gaze on both sides',result.n,result.worst,result.items);
});
