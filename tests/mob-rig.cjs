'use strict';
// Java 26.2 / 26.3 inventory, tracked independently of the editor palette.
// Include two command-only entities and the editable display stand.
const roster=('allay armadillo axolotl bat bee blaze bogged breeze camel camel_husk cat cave_spider chicken cod copper_golem cow creaking creeper dolphin donkey drowned elder_guardian ender_dragon enderman endermite evoker fox frog ghast glow_squid goat guardian happy_ghast hoglin horse husk iron_golem llama magma_cube mooshroom mule nautilus ocelot panda parched parrot phantom pig piglin piglin_brute pillager polar_bear pufferfish rabbit ravager salmon sheep shulker silverfish skeleton skeleton_horse slime sniffer snow_golem spider squid stray strider sulfur_cube tadpole trader_llama tropical_fish turtle vex villager vindicator wandering_trader warden witch wither wither_skeleton wolf zoglin zombie zombie_horse zombie_nautilus zombie_villager zombified_piglin illusioner giant armor_stand').split(' ').sort();
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('F056');
const bones=await p.evaluate(()=>{
 const errors=[],lengths={};let total=0;const names=new Set();
 for(const id of C.mobFilter())for(const move of Object.keys(C.mobMoves(id))){
  const a=C.mobActor(C.labelLayer(id,{mobPose:move,phase:35}));
  const {joints}=C.poseRig(a,true),fit=C.mobViewFrame(a);
  if(![fit.width,fit.height,...fit.center].every(Number.isFinite))errors.push([id,move,'bounds']);
  for(const [key,j] of Object.entries(joints)){
   if(!C.validMobBones({[key]:[3,0,0]}))errors.push([id,key,'key']);
   const name=C.mobBoneTitle(key);
   if(/[a-z]/i.test(name))names.add(name);
   if(!j.tip.concat(j.center,j.ring(1,1,5)).every(Number.isFinite))errors.push([id,move,key,'points']);
   ++total;lengths[id]=Object.keys(joints).length;
  }
 }
 return {total,errors:errors.slice(0,14),names:[...names],short:Object.entries(lengths).filter(([k,v])=>v<=2)};
});
 assert.deepEqual(bones.errors,[]);assert.deepEqual(bones.names,[]);assert.ok(bones.total>4000);
 const inventory=await p.evaluate(()=>C.mobFilter().map(k=>C.mobSpecies[k]).sort());
 assert.deepEqual(inventory,roster);
 const cameras=await p.evaluate(()=>{
  const issues=[];let count=0;
  for(const id of C.mobFilter())for(const angle of [0,65,125,180]){
   const java=angle%2===1,s=C.app.s,piece=C.labelLayer(id,{phase:39,mobPose:'idle'});
   const d={data:{origin:[0,-4,0],place:java},draft:{...s,actors:[],labels:[piece]},opt:{angle,f:960}};
   const p={id:piece.uid,at:[12,18,22],heading:180,height:C.stageScale(piece),raise:C.stageLift(piece)};
   const side=angle===0?0:angle>90?-195:195;
   C.frameStanding(d,p,side);
   const cam={...C.orbitCamera(d.opt),java},foot=p.at.map((n,i)=>n-d.data.origin[i]+(i===1?p.raise:0)),q=C.projectPoint(cam,foot);
   const a={...C.mobActor(piece),yaw:C.turn((java?-1:1)*angle),pitch:cam.pitch};
   const points=C.mobShotPoints(a),xs=[],ys=[];
   for(const [x,y,z] of points){
    const m=p.height/32,scale=cam.f/(q.forward-z*m);
    xs.push(cam.shift[0]+(q.horizontal+x*m)*scale);ys.push(cam.shift[1]-(q.vertical+y*m)*scale);
   }
   const lx=Math.min(...xs),rx=Math.max(...xs),ty=Math.min(...ys),by=Math.max(...ys);
   const dx=(lx+rx)/2-640-side,dy=(ty+by)/2-360;
   if(!Number.isFinite(dx+dy)||Math.abs(dx)>37||Math.abs(dy)>37||ty<0||by>720||lx< -35||rx>1315)
    issues.push([id,angle,dx,dy,lx,rx,ty,by].map(n=>typeof n==='number'?Math.round(n):n));
   count++;
  }
  return {issues:issues.slice(0,10),count};
 });
 console.log('Cameras',cameras);assert.deepEqual(cameras.issues,[]);
 const workers=await p.evaluate(async()=>{
  const lane=C.actorLane(),differences=[];
  try{
   for(const id of C.mobFilter()){
    const a=C.mobActor(C.labelLayer(id,{phase:34,mobYaw:33,mobPitch:11,mobBones:{body:[2,3,1]}}));
    const light={...C.defaultLight,skipProjection:true},w=id==='mob-ender-dragon'?54:115;
    const b=await C.actorRender(a,w,light,false,lane,false);
    if(lane.fallback)return {fallback:id};
    const base=C.actorRender(a,w,light,false,null,false);
    if(!b||base.alpha.length!==b.alpha.length||base.alpha.some((v,i)=>v!==b.alpha[i]))differences.push(id);
   }
   return {differences};
  }finally{lane.close()}
 });
 assert.deepEqual(workers,{differences:[]});
 for(const version of ['26.2','1.21.11','26.3']){
 const report=await p.evaluate(async ver=>{
   if(C.pack.version!==ver)await C.selectPack(ver);
   // Count actual painted texels for every named part. A global nonempty
   // sprite would miss an untextured arm on an otherwise complete robe.
   const missingParts=()=>{
    const blanks=[],original=C.mobSkeleton;
    for(const id of C.mobFilter()){
     if(!C.mobAvailable(id))continue;
     const keys=new Map(),painted=new Map();
     const a=C.mobActor(C.labelLayer(id,{phase:21}));
     C.mobSkeleton=(...args)=>{
      const rig=original(...args);
      const capture=(name,k)=>(...rest)=>{
       const n=rig[name](...rest);if(rest[k])keys.set(n,rest[k]);return n;
      };
      return {...rig,joint:capture('joint',2),branch:capture('branch',3)};
     };
     const box=(node,mid,[w,h,d],tex,u,v,o={})=>{
      const key=keys.get(node)||'body',s=tex.width/(o.atlas||64);
      if(painted.get(key))return;
      const ink=([x,y,W,H])=>{
       if(W<0)x+=W;if(H<0)y+=H;
       for(let i=Math.floor(x*s);i<(x+Math.abs(W))*s;i++)for(let j=Math.floor(y*s);j<(y+Math.abs(H))*s;j++){
        if(i>=0&&j>=0&&i<tex.width&&j<tex.height&&tex.p[(i+j*tex.width)*4+3]>0)return true;
       }
       return false;
      };
      const regions=o.tiles?Object.values(o.tiles):[[u+d,v,2*w,d],[u,v+d,2*(d+w),h]];
      painted.set(key,regions.some(ink));
     };
     const noTransform=()=>[0,0,0];
     try{C.mobGeometry(a,noTransform,()=>noTransform,box,()=>{},{})}finally{C.mobSkeleton=original}
     for(const [k,ink] of painted)if(!ink)blanks.push(id+' '+k);
    }
    return blanks;
   };
   const missing=[],blank=[],same=[],joint=[],failure=[],checkTwice=[],incomplete=missingParts();
   let rigs=0,controls=0,poses=0,looks=0;
   for(const id of C.mobFilter()){
    if(!C.mobAvailable(id)){missing.push(id);continue}
    rigs++;
    try{
     const a=C.mobActor(C.labelLayer(id,{mobPitch:12,mobYaw:32,phase:22}));
     a.mobHandles=true;
     function render(props){
      const spr=C.actorRender({...a,...props},id==='mob-ender-dragon'?48:150,{...C.defaultLight,skipProjection:true},false,null,false);
      let n=0,hash=0;
      for(let j=3;j<spr.alpha.length;j+=4)if(spr.alpha[j]){
       n++;hash=Math.imul(hash^j^spr.alpha[j-2]^spr.alpha[j-1],31);
      }
      if(n<15)blank.push([id,props]);
      return {hash,keys:Object.keys(spr.anchors).filter(k=>k.startsWith('joint:')).map(k=>k.split(':')[1])};
     }
     const orig=render({mobPose:'idle'}),keys=new Set();
     for(const mobPose of Object.keys(C.mobMoves(id))){
      const o=render({mobPose});poses++;
      if(mobPose!=='idle'&&o.hash===orig.hash)same.push(id+'/'+mobPose);
      o.keys.forEach(k=>keys.add(k));
     }
     for(const mobLook of Object.keys(C.mobLooks(id))){
      const o=render({mobPose:'idle',mobLook});looks++;if(mobLook!=='classic'&&o.hash===orig.hash)checkTwice.push(id+'/'+mobLook);
     }
     if(!keys.has('body')||keys.size<2)joint.push(id);
     controls+=keys.size;
    }catch(e){failure.push(id+' '+e.message)}
   }
   return {rigs,controls,poses,looks,missing,blank,same,joint,checkTwice,incomplete,failure};
 },version);

 console.log(version,report);
 const old=version==='1.21.11';
 assert.deepEqual(report.missing,old?['mob-sulfur-cube']:[]);
 for(const key of ['blank','same','joint','incomplete','checkTwice','failure'])assert.deepEqual(report[key],[],key);
 assert.equal(report.rigs,roster.length-(old?1:0));assert.ok(report.poses>=469);assert.ok(report.controls>788);
}
 // A project should survive attempts to switch to an older client that
 // does not supply its sulfur cube. The user can remove it and retry.
 await p.evaluate(()=>{A.s.labels.push(C.labelLayer('mob-sulfur-cube'));A.run('pack')});
 await p.selectOption('#version','1.21.11');
 await p.click('[data-action="apply-pack"]');
 await p.waitForFunction(()=>!document.getElementById('toast').hidden&&document.getElementById('toast').textContent.includes('硫方怪'));
 assert.equal(await p.evaluate(()=>C.pack.version),'26.3');
 assert.ok(await p.evaluate(()=>C.mobAvailable('mob-sulfur-cube')&&A.s.labels.some(d=>d.id==='mob-sulfur-cube')));
 await p.evaluate(()=>{A.s.labels.pop();A.run('pack')});
 await p.selectOption('#version','1.21.11');await p.click('[data-action="apply-pack"]');
 await p.waitForFunction(()=>C.pack.version==='1.21.11'&&document.getElementById('busy').hidden);
 assert.equal(await p.evaluate(()=>C.availableLabel(C.byLabel['mob-sulfur-cube'])),false);
 console.log('PASS independent mob inventory, articulated atlas meshes, joints, full shots, workers, poses and appearances',bones.total);
});
