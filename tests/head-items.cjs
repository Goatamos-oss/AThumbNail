'use strict';
// Real client resources. Check each catalog entry, including those without
// a texture of the same name, on an actual player and not just on its card.
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('F001');
 const report=await p.evaluate(async()=>{
  const results={};
  const bare=Object.assign(C.blankActor(),{unit:true,pitch:14,roll:0,yaw:34,pose:'calm',
   angles:{head:[0,0,0],body:[0,0,0]},outer:false});
  const render=a=>C.actorRender(a,106,{...C.defaultLight,self:0,skipProjection:true},false,null,false);
  const changes=(base,r)=>{
   const dx=r.projection.l-base.projection.l,dy=r.projection.u-base.projection.u;
   for(let y=0;y<r.h;y++)for(let x=0;x<r.w;x++){
    const i=(y*r.w+x)*4;if(!r.alpha[i+3])continue;
    const bx=x+dx,by=y+dy,j=(by*base.w+bx)*4;
    if(bx<0||by<0||bx>=base.w||by>=base.h||!base.alpha[j+3]||
      Math.abs(r.alpha[i]-base.alpha[j])+Math.abs(r.alpha[i+1]-base.alpha[j+1])+Math.abs(r.alpha[i+2]-base.alpha[j+2])>20)return true;
   }
   return false;
  };
  for(const version of C.vanilla.versions){
   if(C.pack.version!==version)await C.selectPack(version);
   await C.vanilla.pendingModels(version);
   const pool=[...C.headCatalog().keys()];
   const test=results[version]={count:pool.length,issues:[]};
   const views=[34,222,108].map(yaw=>[yaw,render({...bare,yaw})]);
   for(let i=0;i<pool.length;i+=48){
    const keys=pool.slice(i,i+48);await C.prepareHeadItems(keys);
    for(const key of keys){
     const h=C.headSettings(key),model=C.headModel(h);
     if(!model||['cube','rod'].includes(model.type))test.issues.push([key,'missing original mesh']);
     if(!/[\u4e00-\u9fff]/.test(C.headTitle(key)))test.issues.push([key,'missing Chinese name']);
     for(const headItem of [h,C.headSettings(key,false)]){
      const visible=views.some(([yaw,b])=>changes(b,render({...bare,yaw,headItem})));
      if(!visible)test.issues.push([key,headItem.vanilla?'invisible on player':'invisible on crown']);
     }
    }
   }
  }
  return results;
 });
 assert.deepEqual(report,{
  '26.2':{count:1536,issues:[]},'26.3':{count:1657,issues:[]},'1.21.11':{count:1504,issues:[]}
 });
 const result=await p.evaluate(async()=>{
  const large=['block/dragon_head','block/white_banner','block/decorated_pot','block/copper_golem_statue','item/shield','item/trident'];
  const keys=[...C.headFavorites,...large,'item/turtle_helmet','item/diamond_helmet','block/oak_stairs','block/oak_slab'];
  await C.prepareHeadItems(keys);
  const a=Object.assign(C.blankActor(),{pose:'calm',angles:{head:[0,0,0],body:[0,0,0]},outer:false,
   yaw:0,roll:0,pitch:0,armor:C.armorSet('diamond')});
  const worn=()=>C.navigationModel(a).faces.filter(f=>f.headItem);
  const vertices=()=>worn().flatMap(f=>[f.p,f.p1,f.p2,f.p3]);
  const extent=(k,top=true)=>Math[top?'max':'min'](...vertices().map(p=>p[k]));
  C.equipHead(a,'block/carved_pumpkin');
  const faces=worn();
  const front=faces.find(f=>f.n[2]>.99);
  // North is measured from the lower right in the block's local axes.
  const pumpkin=faces.length===6&&front.src===C.tex('block/carved_pumpkin')&&
   front.uv[2]===-front.src.width&&front.uv[3]===-front.src.height&&
   faces.find(f=>f.n[1]>.99).src===C.tex('block/pumpkin_top')&&!C.navigationModel(a).faces.some(f=>f.slot==='helmet');
  const count=()=>new Set([0,90,180,270].map(yaw=>C.actorRender({...a,yaw},182,C.defaultLight).img.toDataURL())).size;
  C.equipHead(a,'block/end_rod');
  const horn=extent(2)>10&&extent(1)>21&&extent(1)<23&&extent(2,false)>0&&count()===4;
  const orig=vertices();
  a.mirror=true;
  const mirrored=vertices().every((v,i)=>v.every((n,j)=>Math.abs(n-(j===0?-1:1)*orig[i][j])<1e-6));
  a.mirror=false;a.angles.head=[0,90,0];
  const turns=extent(0)>10&&extent(2)<1.3;
  a.angles.head=[0,0,0];a.headItem.vanilla=false;
  const upright=extent(1,false)===20&&extent(1)===30&&Math.abs(extent(2)-1.25)<1e-6;
  a.headScale=125;a.offsets={head:[2,1,0]};
  const follows=Math.abs(extent(1)-35.5)<1e-6&&Math.abs((extent(0)+extent(0,false))/2-2)<1e-6;
  a.headScale=100;a.offsets={};
  C.equipHead(a,'item/bone');
  const bone=worn().some(f=>f.side)&&worn().some(f=>f.broad)&&extent(2)>4;
  C.equipHead(a,'item/turtle_helmet');
  const helmet=worn().some(f=>f.slot==='helmet'&&f.src===C.tex(C.equipKey('helmet','turtle_scute')));
  const supported=large.every(key=>{
   C.equipHead(a,key,false);return Math.abs(extent(1,false)-20)<1e-6;
  });
  C.equipHead(a,'block/copper_golem_statue',true);
  const statue=extent(1,false)>20&&extent(1,false)<20.1;
  C.equipHead(a,'block/dragon_head',true);
  const dragon=extent(0)===7.125&&extent(2)>21;
  const lane=C.actorLane();let match=true;
  try{
   for(const key of keys){
    C.equipHead(a,key);a.headItem.glint=true;
    const light={...C.defaultLight,skipProjection:true},target={...a,yaw:34,pitch:15};
    const asyncPic=await C.actorRender(target,211,light,false,lane,false);
    const sync=C.actorRender(target,211,light,false,null,false);
    if(lane.fallback||sync.img.toDataURL()!==asyncPic.img.toDataURL())match=false;
   }
  }finally{lane.close()}
  C.equipHead(a,'none');
  const restores=!a.headItem&&C.navigationModel(a).faces.some(f=>f.slot==='helmet');
  return {pumpkin,horn,mirrored,turns,upright,follows,bone,helmet,match,restores,supported,statue,dragon};
 });
 for(const [name,ok] of Object.entries(result))assert.ok(ok,name+' '+JSON.stringify(result));
 const delayed=await p.evaluate(async()=>{
  const v=C.vanilla,id=C.pack.version,models=v.models,pending=v.pendingModels,live=models(id);
  await C.selectPack(id);
  const rod={key:'block/end_rod'},pumpkin={key:'block/carved_pumpkin'},stairs={key:'block/oak_stairs'};
  let complete,job=new Promise(r=>{complete=r});
  v.models=()=>null;v.pendingModels=()=>job;
  try{
   await C.prepareHeadItems([rod.key,pumpkin.key]);
   const ready=C.headModel(rod).type==='rod'&&C.headModel(pumpkin).tiles[3]===C.tex(pumpkin.key);
   let done=false;
   const slow=C.prepareHeadItems([stairs.key]).then(()=>{done=true});
   await new Promise(r=>setTimeout(r,710));
   const waiting=!done&&!C.headModel(stairs);
   v.models=models;complete(live);await slow;
   await C.prepareHeadItems([rod.key,pumpkin.key]);
   return [ready,waiting,C.headModel(stairs).faces.length>6,C.headModel(pumpkin).faces.length===6,C.headModel(rod).faces.length>6];
  }finally{v.models=models;v.pendingModels=pending;complete(live)}
 });
 assert.deepEqual(delayed,[true,true,true,true,true]);
 const materials=await p.evaluate(async()=>{
  // Transparent hat layers rest on the scalp. Raised hair needs extra clearance.
  const a=Object.assign(C.blankActor(),{pose:'calm',angles:{head:[0,0,0],body:[0,0,0]},outer:true,
   yaw:0,roll:0,pitch:0,headItem:C.headSettings('block/end_rod',false)});
  const skin=C.canvas(64,64),g=skin.getContext('2d');
  g.fillStyle='#d78145';g.fillRect(0,0,32,16);
  const support=async()=>{
   a.skin=await C.registerImage(skin.toDataURL(),'skin');
   const faces=C.navigationModel(a).faces.filter(f=>f.headItem);
   const y=Math.min(...faces.flatMap(f=>[f.p,f.p1,f.p2,f.p3].map(v=>v[1])));
   C.discardImage(a.skin);return Math.round(y*100);
  };
  const base=await support();g.fillRect(40,0,8,8);const raised=await support();
  a.skin='steve';
  const json=o=>fflate.strToU8(JSON.stringify(o)),id='model/fixture/item/visor';
  const head={rotation:[0,0,-20],translation:[1,13,2],scale:[.9,.9,.9]};
  const graphic={parent:'minecraft:item/generated',display:{head},textures:{layer0:'fixture:item/cloth'}};
  const lib=await C.readModelPack(new Blob([fflate.zipSync({
   'assets/fixture/models/item/visor.json':json(graphic),
   'assets/fixture/models/item/unusual.json':json({...graphic,display:{head:{scale:[99,4,1]}}}),
   'assets/fixture/textures/item/cloth.png':new Uint8Array(await (await C.toBlob(skin)).arrayBuffer())
  })]));
  try{
   await C.useModelLibrary(lib);C.equipHead(a,id,true);
   await C.prepareHeadItems([id]);const model=C.headModel(a.headItem);
   const unusual=await C.loadModel('model/fixture/item/unusual');
   let blocked=false;try{C.publicCharacter(C.captureCharacter(a,'帽子'))}catch{blocked=true}
   const visible=C.navigationModel(a).faces.some(f=>f.headItem&&f.broad);
   await C.useModelLibrary(null);
   return [base,raised,JSON.stringify(model.head)===JSON.stringify(head),visible,!!unusual.sprite&&!unusual.head,
    blocked,C.missingModels({actors:[a]})[0]===id];
  }finally{await C.useModelLibrary(null)}
 });
 assert.deepEqual(materials,[2000,2047,true,true,true,true,true]);
 console.log('Head attachments: 4,697 item/version pairs, slow loading, resource pack, worker, hair, armor, pivots, mirrors and Java transforms passed');
});
