'use strict';
const ui=require('./workspace-controls.cjs');
// Turning in place must not move a single joint, even on a tilted player.
// The fast mesh, its hit tests and the precision pass must also agree.
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('');p.setDefaultTimeout(50000);
 await p.click('[data-action="begin-3d"]');await p.click('[data-action="choose-world"][data-val=orchard]');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.frame&&!f.frame.live&&!f.inFlight&&!f.loading&&f.presented===f.seq});
 await p.waitForFunction(()=>A.space?.stands.length&&A.space?.frame?.cam.distance<10);
 await p.waitForFunction(()=>document.querySelector('#preview-backend').dataset.state!=='starting');await ready();
 const report=await p.evaluate(async()=>{
  const {light,lamp}=f.frame,actor=f.draft.actors[0],stand=f.stands[0];
  Object.assign(actor,{pose:'glide',elytra:true,wingSpread:81,roll:11,rotation:21,angles:{},shadow:0});
  Object.assign(stand,{raise:5,tilt:22,poseAxes:[37,-12],heading:234});
  await C.prepareItems(['item/trident']);C.equipHand(actor,'right','item/trident');
  const w=448,h=252,montage=C.canvas(w*2,h*4),g=montage.getContext('2d');
  const at=stand.at.map((n,i)=>n-f.data.origin[i]+(i===1?5:0));
  const mesh=C.navigationModel(C.worldRig(actor,stand));
  const rim=mesh.faces.filter(q=>q.wingEdge);
  // A wing edge must sample solid pixels and be closed at grazing angles.
  if(!rim.length||rim.some(({src,uv:[u,v,x,y]})=>{
   const scale=src.width/64,k=Math.floor((u+x/2)*scale)+src.width*Math.floor((v+y/2)*scale);
   return src.p[4*k+3]<12;
  }))throw Error('Disconnected wing edge');
  let error=0,gpu=0,minimum=1,worst=null,samples=0,silhouette=1,drift=0;
  for(const java of [false,true])for(const turn of [true,false]){
   let first=null;
   for(let i=0;i<12;i++){
    const c=C.orbitCamera({at,angle:turn?0:i*30,elevation:turn?0:Math.sin(i)*28,distance:5.6,f:870,
     side:(i%3-1)*42,shiftY:366,bank:Math.sin(i)*18});
    if(turn){c.yaw=(i-6)*3;c.pitch=(i-6)*2}
    c.java=java;
    const view=C.sceneDraft(f,c,light);
    const state={actors:[structuredClone(actor)],labels:[],background:{...C.backdropDefaults(),kind:'world',view}};
    C.applyStands(state);const a=C.sceneActors(state)[0],rig=C.poseRig(a);
    const sprite=C.actorRender(a,100,{...C.defaultLight,skipProjection:true}),q=sprite.scene;
    const pos=v=>{
     const depth=(q.F-v[2])*q.unit,r=a.rotation*Math.PI/180,co=Math.cos(r),si=Math.sin(r);
     // The compositor banks offsets relative to the (already banked) foot.
     const k=q.d/(q.F-v[2]);
     const x=((v[0]-q.sx)*k+q.sx-q.origin[0])*a.size/32;
     const y=-((v[1]-q.sy)*k+q.sy-q.origin[1])*a.size/32;
     return C.unprojectPoint(c,a.x+x*co-y*si,a.y+x*si+y*co,depth);
    };
    const points=Object.values(rig.joints).flatMap(j=>[pos(j.center),pos(j.tip)]);
    // Also measure every vertex of the textured geometry, including both
    // wings and the held item. A skeleton-only check misses grip drift.
    for(const v of C.mobShotPoints(a))points.push(pos(v.map((n,k)=>n+q.origin[k])));
    samples+=points.length;
    first??=points;
    for(const [n,row] of points.entries())error=Math.max(error,Math.hypot(...row.map((k,j)=>k-first[n][j])));
    if(turn)continue;
    const flat=C.canvas(w,h);flat.depth=new Float32Array(w*h);
    const ctx=flat.getContext('2d');ctx.fillStyle='#ff00ff';ctx.fillRect(0,0,w,h);
    const out=C.renderStands(f,flat,c,light,lamp),plan=f.motionCast.plan(c,light,lamp);
    if(!java&&!(i%3))g.drawImage(out,0,h*i/3);
    if(!plan||plan.boxes.length!==1)throw Error('Lost pose bounds');
    if(!f.preview.active)continue;
    const pic=await f.preview.render(f.data.world,c,w,{...light,quick:true,captureDepth:true},plan);
    if(!pic?.accelerated)continue;
    const dst=C.canvas(w,h);C.presentView(dst,pic,true);gpu++;
    if(!java&&!(i%3))g.drawImage(dst,w,h*i/3);
    // Render the same shot with the player absent. Subtraction checks the
    // visible geometry independently of the accelerated picking proxies.
    const blank=await f.preview.render(f.data.world,c,w,{...light,quick:true,captureDepth:true});
    const empty=C.canvas(w,h);C.presentView(empty,blank,true);
    const read=canvas=>canvas.getContext('2d').getImageData(0,0,w,h).data;
    const pixels=read(out),scene=read(dst),ground=read(empty);
    let total=0,both=0,union=0,overlap=0,rx=0,ry=0,gx=0,gy=0,still=0,moving=0;
    for(let y=1;y<h;y+=2)for(let x=1;x<w;x+=2){
     const k=(y*w+x)*4,solid=pixels[k]<212||pixels[k+1]>75||pixels[k+2]<212;
     const hit=C.pickAt(pic.boxes,(x+.5)*1280/w,(y+.5)*720/h)?.uid===stand.id;
     if(hit||solid)total++;if(hit&&solid)both++;
     const shown=Math.abs(scene[k]-ground[k])+Math.abs(scene[k+1]-ground[k+1])+Math.abs(scene[k+2]-ground[k+2])>18;
     if(solid||shown)union++;if(shown&&solid)overlap++;
     if(shown){gx+=x;gy+=y;moving++}
     if(solid){rx+=x;ry+=y;still++}
    }
    if(!still||!moving)throw Error('Missing actor on the flight path');
    silhouette=Math.min(silhouette,overlap/union);
    drift=Math.max(drift,Math.hypot(gx/moving-rx/still,gy/moving-ry/still));
    if(both/total<minimum){minimum=both/total;worst=i}
   }
  }
  Object.assign(f.opt,{at,distance:5.6,elevation:-8,angle:6,f:900,side:0,shiftY:346});
  await f.render();f.history.flush();
  return {error,samples,gpu,minimum,worst,silhouette,drift,shot:montage.toDataURL(),pose:JSON.stringify(stand.poseAxes)};
 });
 if(process.env.ATH_QA_DIR)require('fs').writeFileSync(process.env.ATH_QA_DIR+'/fixed-orbit.png',Buffer.from(report.shot.split(',')[1],'base64'));
 delete report.shot;console.log('Flight around stationary pose',report);
 assert.ok(report.error<1e-8);assert.ok(report.minimum>.89);
 if(report.gpu){assert.ok(report.silhouette>.91);assert.ok(report.drift<1.5)}
 if(process.env.ATH_REQUIRE_GPU==='1')assert.equal(report.gpu,24);
 await ready();await shot(p,'fixed-flight');
 const initial=await p.evaluate(()=>JSON.stringify([f.stands,f.draft.actors]));
 const box=await p.locator('#worldview').boundingBox();
 const x=box.x+box.width*.42,y=box.y+box.height*.52;
 await p.mouse.move(x,y);await p.mouse.down({button:'right'});
 await p.mouse.move(x+46,y-15,{steps:6});await p.mouse.up({button:'right'});await ready();
 assert.equal(await p.evaluate(()=>JSON.stringify([f.stands,f.draft.actors])),initial);
 await ui.choose(p,'#world-output','1280');await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&A.$('busy').hidden);
 const saved=await p.evaluate(async()=>{
  const next=await C.restore(C.serialise(A.s,true));C.syncStands(next);C.validateScene(next);
  const p=next.background.view.stage[0];C.releaseDetached(next);return [p.tilt,p.poseAxes];
 });
 assert.deepEqual(saved,[22,[37,-12]]);
 // An older .athumb stored the tilt but no reference basis. Use that
 // document's camera once. Orbiting or re-saving must not pick new axes.
 const legacy=await p.evaluate(async()=>{
  const file=JSON.parse(JSON.stringify(C.serialise(A.s,true)));
  const v=file.project.background.view,raw=v.stage[0];
  delete raw.poseAxes;
  const expected=C.stageAxes(v.cam,raw);
  const s=await C.restore(file),b=s.background,p=b.view.stage[0];
  const actor=s.actors[0],projected=C.sceneActors(s)[0],start=projected.stagePose,axes=p.poseAxes?.slice();
  // Recreate the old film-space pose, including which boot corner was
  // anchored. Checking joints relative to the hips misses a global offset.
  const old=C.mobShotPoints({...actor,yaw:expected[0],pitch:expected[1]+p.tilt});
  const migrated=C.mobShotPoints(projected);
  if(old.length!==migrated.length)throw Error('Geometry lost during migration');
  const spin=actor.rotation*Math.PI/180,cs=Math.cos(spin),sn=Math.sin(spin);
  let offset=0;
  for(const [i,[x,y,z]] of old.entries()){
   const [X,Y,Z]=migrated[i];
   offset=Math.max(offset,Math.hypot(X-x*cs-y*sn,Y-y*cs+x*sn,Z-z));
  }
  const model=C.navigationModel(C.navigationSubject(actor,p));
  const key=model.faces[0].p.map((n,i)=>n-model.origin[i]);
  const opts={at:p.at.map((n,i)=>n-b.view.origin[i]+(i===1?p.raise:0)),distance:6.1,side:0,shiftY:360,f:825};
  let drift=0;
  for(const [angle,elevation] of [[-102,33],[91,-12],[212,79]]){
   b.view.cam=C.orbitCamera({...opts,angle,elevation});C.applyStands(s);C.syncStands(s);
   const shot=C.sceneActors(s)[0];
   if(!shot)throw Error('Missing migrated player at '+angle);
   const points=C.mobShotPoints(shot);
   const h=shot.yaw*Math.PI/180,v=shot.pitch*Math.PI/180;
   const [x,y,z]=points[0],f=y*Math.sin(v)-z*Math.cos(v);
   const unturned=[x*Math.cos(h)+f*Math.sin(h),y*Math.cos(v)+z*Math.sin(v),x*Math.sin(h)-f*Math.cos(h)];
   drift=Math.max(drift,Math.hypot(...unturned.map((n,i)=>n-key[i])));
  }
  const next=await C.restore(C.serialise(s,true));
  const same=JSON.stringify(start)===JSON.stringify(C.sceneActors(next)[0].stagePose);
  const result={expected,axes,after:next.background.view.stage[0].poseAxes,tilt:p.tilt,same,offset,drift,lift:next.background.view.stage[0].legacyLift};
  C.releaseDetached(next);C.releaseDetached(s);
  return result;
 });
 assert.deepEqual(legacy.axes,legacy.expected);assert.deepEqual(legacy.after,legacy.expected);
 assert.equal(legacy.tilt,22);assert.ok(legacy.same);
 assert.equal(legacy.lift,true);
 assert.ok(legacy.offset<1e-7,'The saved pose moved by '+legacy.offset+' model units on import');
 assert.ok(legacy.drift<1e-7,'The imported pose slid on orbit by '+legacy.drift+' model units');
 await p.locator('[data-action="space"]:visible').first().click();await ready();
 assert.deepEqual(await p.evaluate(()=>[f.stands[0].tilt,f.stands[0].poseAxes]),saved);
});
