'use strict';
// Verify strips against the single-threaded compositor at several angles.
// A late frame from before a team edit must be discarded, including its hit map.
require('./editor-page.cjs')(async({p,open,assert})=>{
 await p.setViewportSize({width:1500,height:920});
 await open('');await p.locator('[data-action="begin-3d"]:visible').first().click();
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10&&!A.space.frame.live);
 await p.waitForTimeout(400);
 const result=await p.evaluate(async()=>{
  const d=A.space,t=C.worldTeam(C.sceneDimension(d.data)),u=C.worldTeam(t.dim,1);
  t.points=C.planTeam(d.data,t,[[122.5,10,21.5],[134.5,10,25.5]],{mode:'rows'},[],d.stands).points;
  u.points=C.planTeam(d.data,u,[[122.5,10,26.5],[134.5,10,32.5]],{mode:'rows'},[t],d.stands).points;
  Object.assign(u,{follow:'point',target:[119,10,21],pose:'lineup',jitter:22,shiftPose:true});
  d.teams=[t,u];
  Object.assign(d.opt,{at:[128,11,26],distance:16,elevation:25});
  await d.render();
  const rows=[];
  const saved=d.frame,width=704,light={...saved.light,quick:true,captureDepth:true},lamp=saved.lamp;
  for(const [dy,bank,edit] of [[0,0,false],[-24,12,false],[14,-9,false],[17,0,true]]){
   const cam={...saved.cam,yaw:saved.cam.yaw+dy,bank};
   const [pic,ready]=await Promise.all([d.preview.render(d.data.world,cam,width,light),d.cast.prime(width,cam,light,lamp,true)]);
   d.frame={pic,cam,light,lamp,live:true};
   if(edit)t.visible=false;
   const render=(primed,destination)=>{
    const c=C.renderStands(d,pic,cam,light,lamp,true,primed,destination);
    const v=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    const picked=[];
    for(let y=1;y<720;y+=9)for(let x=1;x<1280;x+=9)picked.push(d.teamHits?.at(x,y)||null);
    return {v,picked,stats:d.teamHits?.stats};
   };
   const source=pic.toDataURL(),a=render({...ready,team:null}),b=render(ready,C.canvas(pic.width,pic.height));
   let differences=0,peak=0;
   for(let i=0;i<a.v.length;i++){
    const diff=Math.abs(a.v[i]-b.v[i]);
    if(diff){differences++;peak=Math.max(diff,peak)}
   }
   rows.push({dy,edit,parallel:b.stats?.parallel||0,differences,peak,
    stable:source===pic.toDataURL(),people:b.stats?.visible,picks:a.picked.filter(Boolean).length,
    same:JSON.stringify(a.picked)===JSON.stringify(b.picked)});
  }
  t.visible=true;
  const cam={...saved.cam,bank:7},fixed={...saved.light,quick:false,captureDepth:true},full=1216;
  const [pic,prepared]=await Promise.all([d.preview.render(d.data.world,cam,full,fixed),d.cast.prime(full,cam,fixed,lamp,false)]);
  const image=prime=>C.renderStands(d,pic,cam,fixed,lamp,false,prime).toDataURL();
  const still=image(prepared)===image(null);
  d.frame=saved;
  return {rows,still,prepared:prepared?.rendered.size||0,cores:navigator.hardwareConcurrency,mem:navigator.deviceMemory||8};
 });
 assert.ok(result.still,'Still frame with threaded closeups differs');
 if(result.cores>2&&process.env.ATH_REQUIRE_GPU==='1')assert.ok(result.prepared>1);
 console.log(result.rows);
 for(const r of result.rows){
  assert.ok(r.stable&&r.same&&r.people&&r.picks,'Incorrect picking or modified terrain data');
  assert.equal(r.differences,0,'Unexpected strip seam');
  if(r.edit)assert.equal(r.parallel,0);
  else if(result.cores>=6&&result.mem>=4&&process.env.ATH_REQUIRE_GPU==='1')assert.ok(r.parallel>0,'Parallel path was skipped');
 }
 console.log('PASS parallel formation raster, per-pixel depth, terrain reuse, hit testing and stale frames');
});
