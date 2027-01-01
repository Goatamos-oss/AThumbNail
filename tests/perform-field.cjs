'use strict';
const fs=require('node:fs'),path=require('node:path');
const save=(name,data)=>process.env.ATH_QA_DIR&&fs.writeFileSync(path.join(process.env.ATH_QA_DIR,name+'.png'),Buffer.from(data.split(',')[1],'base64'));
async function stage(p,scene,idle){
 await scene();
 const info=await p.evaluate(async()=>{
  const d=A.space,f=d.blocks.field,actor=d.draft.actors[0],p=d.stands.find(v=>v.id===actor.id);
  const [x,y0,z]=p.at.map(Math.floor),y=Math.ceil(p.at[1]+(p.raise||0))+2;
  const at=(dx,dy,dz)=>[x+dx,y+dy,z+dz],batch=[];
  for(let dx=-5;dx<=5;dx++)for(let dz=-3;dz<=7;dz++)for(let dy=-1;dy<6;dy++){
   const loc=at(dx,dy,dz);if(!f.within(loc))continue;
   const value=dy===-1?(dz===3?'polished_andesite':'oak_planks'):'air';
   if(f.lookup(loc)!==value)batch.push({at:loc,value});
  }
  const aim=at(0,1,3),below=at(0,0,3);
  batch.push({at:aim,value:'stone'},{at:below,value:'stone'});
  d.history.flush();
  d.blocks.commit(batch);await d.blocks.settle();
  Object.assign(p,{at:[x+.5,y,z+.5],height:1.84,raise:0,heading:0,tilt:0});delete p.on;delete p.pin;
  Object.assign(actor,{pitch:0,yaw:0,roll:0,rotation:0,pose:'calm'});delete actor.motionFrame;
  C.equipHand(actor,'right','none');C.equipHand(actor,'left','none');
  d.opt={at:[x+.5,y+1.08,z+1.9].map((v,i)=>v-d.data.origin[i]),angle:99,elevation:12,distance:4.6,side:0,shiftY:360,f:955,bank:0};
  d.staging.choose(p.id);d.history.flush();d.render();
  window.bFixture={x,y,z,aim,below,at,actor:actor.id};
  return {x,y,z,height:d.data.world.height,field:f.lookup(aim),dirs:C.blockStates.standard('lever'),lamp:C.blockStates.standard('redstone_lamp'),
   items:['block/lever','block/destroy_stage_3','item/lever','block/redstone_lamp'].map(k=>[k,!!C.tex(k),!!C.texSrc(k)])};
 });
 console.log('fixture',JSON.stringify(info));await idle();
}
module.exports={stage,save};
