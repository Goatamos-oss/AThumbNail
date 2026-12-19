'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 const press=name=>p.locator('[data-action="'+name+'"]:visible').first().click({timeout:4500});
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.frame&&f.presented===f.seq&&f.frame.pic.width===f.quality.width(false)});
 const move=async(x,y)=>{const b=await p.locator('#worldview').boundingBox();await p.mouse.move(b.x+x*b.width,b.y+y*b.height)};
 const tap=async(x,y)=>{await move(x,y);await p.mouse.down();await p.mouse.up()};
 await open('');await press('begin-3d');await p.click('[data-action="choose-world"][data-val=orchard]');
 await p.waitForFunction(()=>A.space?.stands.length===1&&A.space.frame?.cam.distance<10);await ready();
 const faces=await p.evaluate(()=>{
  const origin=[114,-63,230],at=[3.5,4.5,5.5],v=C.makeVolume(9,10,10).data;
  v.cells[3+9*(5+10*4)]=1;
  const pos=[117.5,-59,235.5],base={id:'base',at:pos,height:2,heading:180,dim:'0',cut:'full'},next={...base,id:'new'};
  const hits=[],world=[],round=a=>a.map(n=>Math.round(n*1000)/1000);
  const pic={depth:[4.5],width:1,height:1};
  for(const [angle,elevation] of [[0,0],[180,0],[90,0],[-90,0],[0,90],[0,-90]]){
   const cam={...C.orbitCamera({angle,elevation,distance:5,at,shiftY:360}),java:true};
   const hit=C.blockNeighbour(cam,origin,640,360,base,next);
   hits.push(round(hit.at.map((v,i)=>v-pos[i])));
   const wh=C.worldNeighbour(pic,cam,{world:v,origin},640,360,next);
   world.push(wh&&round(wh.at.map((v,i)=>v-pos[i])));
  }
  const lower={...base,cut:'lower'},upper={...next,cut:'upper'};
  const overhead={...C.orbitCamera({angle:0,elevation:90,distance:5,at,shiftY:360}),java:true};
  const raised=C.blockNeighbour(overhead,origin,640,360,{...lower,raise:1.5},{...upper,raise:.5});
  return {hits,world,raised:round(raised.at),overlap:[
   C.occupiedCell(upper,[lower]),C.occupiedCell(upper,[base]),
   C.occupiedCell({...next,dim:'elsewhere'},[base]),
   C.occupiedCell({...next,at:[118.5,-59,235.5]},[base]),
   C.occupiedCell({...next,heading:45,at:[118.5,-59,235.5]},[base]),
   C.occupiedCell({...next,at:[117.5,-57,235.5]},[base])
  ]};
 });
 assert.deepEqual(faces.hits,[[0,0,-1],[0,0,1],[-1,0,0],[1,0,0],[0,1,0],[0,-1,0]]);
 assert.deepEqual(faces.world,faces.hits.map((v,i)=>i===4?null:v));
 assert.deepEqual(faces.raised,[117.5,-58,235.5]);
 assert.deepEqual(faces.overlap,[false,true,false,false,true,false]);
 await p.click('[data-shelf=block]');await p.click('#build-prop');await p.click('[data-add="block/stone"]');await p.waitForFunction(()=>f.draft.labels.length===1);
 await tap(.5,.8);await ready();

 await p.click('#stand-copy');await ready();
 const [x,y]=await p.evaluate(()=>{
  const p=f.stands[1],at=p.at.map((v,i)=>v-f.data.origin[i]);at[1]+=.55;const q=C.projectPoint(f.frame.cam,at);
  return [q.x/1280,q.y/720]});
 await move(x,y);await shot(p,'neighbour-preview');
 assert(await p.evaluate(()=>{
  const el=document.querySelector('#stand-markers');
  const data=el.getContext('2d').getImageData(0,0,el.width,el.height).data;
  let green=0,standing=0;
  for(let i=0;i<data.length;i+=4)if(data[i+3]>96){
   if(data[i]<158&&data[i+1]>230&&data[i+2]>193)green++;
   if(data[i]>210&&data[i+1]>230&&data[i+2]>245)standing++;
  }
  return !el.hidden&&green>25&&standing>25;
 }),'Missing adjacent block outline or existing block face');
 await tap(x,y);
 await ready();await shot(p,'neighbour-result');
 assert(await p.evaluate(()=>{
  const el=document.querySelector('#stand-markers');
  const data=el.getContext('2d').getImageData(0,0,el.width,el.height).data;
  let yellow=0;
  for(let i=0;i<data.length;i+=4)if(data[i+3]>96&&data[i]>225&&data[i+1]>170&&data[i+2]<196)yellow++;
  return yellow>25;
 }),'Missing active selection after placement');
 assert.equal(await p.evaluate(()=>f.stands.length),3);
 const [b1,b2]=await p.evaluate(()=>f.stands.slice(1));assert.deepEqual(b2.at,[b1.at[0],b1.at[1],b1.at[2]-1]);
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>f.stands.length===2);await ready();
 const before=await p.evaluate(async()=>{
  const block=f.stands[1]; block.raise=7;f.opt.at[1]+=7;
  f.opt.distance=4;f.opt.elevation=16;f.opt.at[1]-=.34;
  f.render();return block.at;
 });
 await ready();
 const here=await p.evaluate(()=>{
  const v=f.hitBoxes.find(t=>t.uid===f.stands[1].id);
  const foot=C.projectPoint(f.frame.cam,f.stands[1].at);
  if(!v||foot.y<720)throw Error('require airborne selection '+JSON.stringify({foot,v:!!v}));
  return [v.x/1280,v.y/720];
 });
 await shot(p,'float-before');
 await move(...here);await p.mouse.down();await move(here[0]+.21,here[1]);await p.mouse.up();await ready();await shot(p,'float-drag');
 const after=await p.evaluate(()=>f.stands);console.log('floating',before,after[1].at,after[0].at);assert.notDeepEqual(after[1].at,before);
 assert.equal(after[1].at[1],before[1]);assert.equal(after[1].raise,7);assert.equal(after[0].on,after[1].id);
 await p.keyboard.press('Control+z');await ready();assert.deepEqual(await p.evaluate(()=>f.stands[1].at),before);
 await move(...here);await p.mouse.down();await move(here[0]-.20,here[1]);await p.keyboard.press('Escape');await p.mouse.up();await ready();
 assert.deepEqual(await p.evaluate(()=>f.stands[1].at),before);console.log('air ok');
});
