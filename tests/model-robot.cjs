'use strict';
// A small articulated prop with overlapping faces and a nested hand.
module.exports=p=>p.evaluate(async()=>{
  const pic=C.canvas(16,16),ctx=pic.getContext('2d');
  ['#3fa8ad','#fcad48','#303868','#ffe39e'].forEach((color,i)=>{ctx.fillStyle=color;ctx.fillRect(0,i*4,16,4)});
  const cube=(uuid,from,to,c)=>({uuid,from,to,origin:from,
   faces:Object.fromEntries(['north','south','east','west','up','down'].map(k=>[k,{texture:0,uv:[0,c*4,16,c*4+4]}]))});
  const elements=[
   cube('body',[-4,4,-3],[4,13,3],0),cube('foot',[-6,0,-4],[6,4,4],2),
   cube('head',[-4,13,-4],[4,19,4],1),cube('visor',[-3,15,-4.4],[3,17,4.4],2),
   cube('upper',[4,7,-2],[8,13,2],1),cube('claw',[4,2,-2],[8,7,2],3),
   cube('other',[-8,5,-2],[-4,13,2],1)];
  window.rawModel=JSON.stringify({meta:{format_version:'4.9'},resolution:{width:16,height:16},
   textures:[{uuid:'tex',id:'0',source:pic.toDataURL(),name:'metal.png'}],elements,
   outliner:[{uuid:'trunk',name:'躯干',origin:[0,0,0],children:['body','foot',
    {uuid:'s',name:'右肩',origin:[6,12,0],children:['upper',{uuid:'w',name:'手爪',origin:[6,7,0],children:['claw']}]},
    {uuid:'neck',name:'头颈',origin:[0,13,0],children:['head','visor']},
    {uuid:'l',name:'左肩',origin:[-6,12,0],children:['other']}]}]});
  const pack=await C.readBlockbench(new File([rawModel],'robot.bbmodel'));
  const asset=C.blockbenchAsset(pack),file=await C.registerImage(asset.image.toDataURL(),'item');
  const a=C.labelLayer('atlas-model',{file,cuboids:asset.cuboids,name:'巡逻机器人',modelYaw:0,modelPitch:0});
  f.staging.addLayer(a);
 });
