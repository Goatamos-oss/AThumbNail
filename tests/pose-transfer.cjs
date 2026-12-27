'use strict';
// Compare the angular transfer independently of world scale. The camera
// and boot position are fixed. Only image offset and uniform zoom are
// removed, so a collapsed stride or flipped weapon still costs pixels.
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('T028');
 const cases=[[300,580,4,0,2],[940,500,5,17,8],[1195,620,5,173,21,true],
  [85,534,7,-140,2,true],[628,586,4,22,6],[290,500,7,-37,-14,false,10]];
 const result=await p.evaluate(items=>{
  const tests=[];
  for(const [x,y,depth,angle,pitch,java=false,bank=0] of items){
   const c={...C.orbitCamera({at:[12,5,4],angle,elevation:pitch,bank,f:870,shiftY:366,distance:9}),java};
   const origin=[-152,71,322];
   for(const a of A.s.actors){
    const at=C.unprojectPoint(c,x,y,depth).map((v,i)=>v+origin[i]);
    const stand={id:a.id,height:1.84,at,raise:0,dim:'local',heading:C.stageHeading(c,a.yaw),tilt:a.pitch-c.pitch,poseAxes:[a.yaw,c.pitch]};
    const compare=()=>{
     const mm=C.navigationSubject(a,stand),{anchors,origin:o}=C.navigationModel(mm),axis=C.stageBasis(stand,java);
     const joints=C.poseRig({...mm,pitch:0,yaw:0,roll:0}).joints;
     const rows=C.poseFilm(a).points.map(({x,y,key})=>{
      const [k,h]=key.split('.'),v=h?joints[k][h]:anchors[k];
      const world=at.map((n,j)=>n-origin[j]+stand.height/32*axis.reduce((s,b,k)=>s+(v[k]-o[k])*b[j],0));
      const dot=C.projectPoint(c,world);
      return [x,y,dot.x,dot.y];
     });
     const [cx,cy,u,v]=rows[0].map((_,i)=>rows.reduce((s,a)=>s+a[i]/rows.length,0));
     const scale=rows.reduce((s,[x,y,X,Y])=>s+(x-cx)*(X-u)+(y-cy)*(Y-v),0)/
      rows.reduce((s,[x,y,X,Y])=>s+(X-u)**2+(Y-v)**2,0);
     return Math.sqrt(rows.reduce((n,[x,y,X,Y])=>n+(x-cx-scale*(X-u))**2+(y-cy-scale*(Y-v))**2,0)/rows.length);
    };
    const data=JSON.stringify(a),old=compare();
    C.placeFromLayer(a,stand,c,origin);
    tests.push([old,compare(),data===JSON.stringify(a),C.validStage({stage:[stand],cam:c,origin})]);
   }
  }
  return tests;
 },cases);
 assert.equal(result.length,12);
 for(const [old,now,intact,valid] of result){
  assert(now<=old+.02,[old,now]);assert(intact);assert(valid);
 }
 const sum=i=>result.reduce((v,r)=>v+r[i],0);
 assert(sum(1)<sum(0)*.68);
 await p.evaluate(()=>A.viewActions['scene-view']('orchard',null,{pane:'stage'}));
 const ready=()=>p.waitForFunction(()=>!!A.space?.frame&&!A.space.frame.live&&A.space.seq===A.space.presented);
 await ready();
 const box=await p.locator('#worldview').boundingBox();
 const click=(x,y)=>p.mouse.click(box.x+box.width*x,box.y+box.height*y);
 await click(.37,.79);await ready();
 const transfer=()=>p.evaluate(()=>{
  const d=A.space;
  return d.stands.map(k=>{
   const a=d.draft.actors.find(v=>v.id===k.id),test=structuredClone(k);
   Object.assign(test,{heading:0,tilt:0,poseAxes:null});
   C.placeFromLayer(a,test,d.frame.cam,d.data.origin);
   const eq=['heading','tilt','poseAxes'].every(v=>JSON.stringify(test[v])===JSON.stringify(k[v]));
   return [a.id,eq,k.heading,k.tilt,k.poseAxes];
  });
 });
 const before=await transfer();assert.equal(before.length,1);assert(before[0][1]);
 await p.evaluate(()=>{
  const d=A.space;
  A.clip=A.makePacket(d.draft,[d.draft.actors[1].id],[],'2d');
  A.$('worldview').focus();
 });
 await p.keyboard.press('Control+v');await ready();
 const after=await transfer();
 assert.equal(after.length,2);assert(after.every(r=>r[1]));
 const freeze=()=>p.evaluate(()=>A.space.stands.map(({at,heading,tilt,poseAxes})=>[at,heading,tilt,poseAxes]));
 const shot=await freeze();
 await p.evaluate(()=>{const d=A.space;d.opt.angle+=37;d.opt.elevation-=12;d.render()});await ready();
 assert.deepEqual(await freeze(),shot);
 console.log('2D origin, off-axis transfer, independent world pose, paste and orbit verified',sum(0),sum(1));
});
