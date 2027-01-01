'use strict';
// Move the light independently of the texture and of the primary shadow.
// A static recording and an orbiting camera must agree on the lit face.
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 p.setDefaultTimeout(65000);
 await open('T005');await p.evaluate(()=>A.run('look'));
 await p.click('#properties details[data-id="侧逆光"]>summary');
 const selector=key=>p.locator('#properties input[data-field="l.'+key+'"]').first();
 assert(!await selector('kickEnabled').isChecked());
 await selector('kickEnabled').check();
 const result=await p.evaluate(async()=>{
  const actor=A.s.actors[0],skin=actor.skin;
  const s=structuredClone(A.s);
  const key=s.light;
  Object.assign(key,{kickAngle:35,kickHeight:35,kickColor:'#ff0000',kickPower:187});
  const restored=await C.restore(C.serialise(s,true));
  const share=C.workshop.publicCopy(s,'Light test').recipe;
  const invalid=[];
  for(const [k,v] of Object.entries({kickHeight:100,kickPower:-1,kickAngle:181,kickHard:0,kickEnabled:'yes',kickColor:'url(no)',kickProps:1})){
   try{C.validateScene({...s,light:{...key,[k]:v}});invalid.push(k)}catch{}
  }
  const render=l=>{
   const a=C.sceneActors({...s,light:l})[0];
   return C.readPixels(C.actorRender(a,360,C.lightFor(l,a)).img).p;
  };
  const a=render({...key,kickEnabled:false}),b=render(key),c=render({...key,kickColor:'#0000ff'});
  let n=0,m=0,alpha=0;
  for(let i=0;i<a.length;i+=4){
   if(b[i]>a[i]+20&&b[i]>c[i]+20)n++;
   if(c[i+2]>a[i+2]+20&&c[i+2]>b[i+2]+20)m++;
   if(b[i+3]!==a[i+3]||c[i+3]!==a[i+3])alpha++;
  }
  let geometry=0;
  for(const java of [false,true])for(const yaw of [-162,-37,0,43,160])for(const pitch of [-35,45]){
   const lamp=C.stageLamp(C.lightFor(key),{java,yaw,pitch});
   const rad=Math.PI/180,h=(35+yaw*(java?-1:1))*rad;
   const x=Math.sin(h),y=-Math.cos(h)*Math.sin(pitch*rad),z=Math.cos(h)*Math.cos(pitch*rad);
   const dot=x*lamp.kick.dir[0]+y*lamp.kick.dir[1]+z*lamp.kick.dir[2];
   geometry=Math.max(geometry,Math.abs(dot-Math.cos(35*rad)));
  }
  C.releaseDetached(restored);
  return {n,m,alpha,invalid,geometry,still:skin===actor.skin&&restored.light.kickColor===key.kickColor&&share.data.light?.kickPower===187};
 });
 assert.ok(result.n>200&&result.m>200&&result.alpha===0&&result.geometry<1e-5&&result.still,JSON.stringify(result));
 assert.deepEqual(result.invalid,[]);
 await p.evaluate(()=>A.run('new-document'));
 await p.click('[data-action="begin-3d"]');await p.click('[data-action="choose-world"][data-val="orchard"]');
 const idle=()=>p.waitForFunction(()=>{window.f=A.space;return f?.stands.length&&!f.loading&&f.frame?.cam.distance<15&&!f.frame.live&&f.presented===f.seq&&!f.inFlight});
 await idle();await p.click('[data-action=finder-pane][data-val=light]');
 await p.click('#kick-panel > summary');
 const check=p.locator('#kick-panel input[data-kick="l.kickEnabled"]');
 await check.check();
 const angle=p.locator('#kick-panel input[type=number][data-kick="l.kickAngle"]');
 await angle.fill('10');await angle.press('Tab');await idle();
 assert.equal(await p.evaluate(()=>f.draft.light.kickAngle),10);
 await p.waitForFunction(()=>document.querySelector('#preview-backend').dataset.state!=='starting');
 const gpu=await p.evaluate(async()=>{
  if(!f.preview.active)return null;
  const {cam,light,lamp}=f.frame;
  const draw=async enabled=>{
   const l=f.draft.light,old={...l};
   Object.assign(l,{kickEnabled:!!(enabled&1),kickBEnabled:!!(enabled&2),kickBColor:'#224dff',kickBAngle:-34,kickBHeight:26,kickBPower:206});
   let plan;
   try{plan=f.motionCast.plan(cam,light,lamp)}finally{for(const key in l)if(!Object.hasOwn(old,key))delete l[key];Object.assign(l,old)}
   const pic=await f.preview.render(f.data.world,cam,640,{...light,quick:true,captureDepth:true},plan);
   if(!pic.accelerated)throw Error('Lost hardware renderer');
   const dst=C.canvas(640,360);C.presentView(dst,pic,true);
   return [C.readPixels(dst).p,plan.serial];
  };
  const [a,i]=await draw(0),[b,j]=await draw(1),[c,t]=await draw(2),[both,u]=await draw(3);
  let changed=0,blue=0,mixed=0;
  for(let k=0;k<a.length;k+=4){
   if(b[k]>a[k]+10)changed++;
   if(c[k+2]>a[k+2]+10)blue++;
   if(both[k+2]>b[k+2]+10)mixed++;
  }
  return [i===j&&i===t&&i===u,changed,blue,mixed];
 });
 if(gpu)assert.ok(gpu[0]&&gpu.slice(1).every(n=>n>50),JSON.stringify(gpu));
 else assert(!process.env.ATH_REQUIRE_GPU);
 await shot(p,'accent-3d');
 await p.keyboard.press('Control+z');await idle();
 assert(await p.locator('#kick-panel').evaluate(el=>el.open));
 assert.notEqual(await p.evaluate(()=>f.draft.light.kickAngle),10);
 await p.keyboard.press('Control+y');await idle();
 assert.equal(await p.evaluate(()=>f.draft.light.kickAngle),10);
 await ui.choose(p,'#world-output','1280');await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&document.getElementById('busy').hidden);
 assert.deepEqual(await p.evaluate(()=>[A.s.light.kickEnabled,A.s.light.kickAngle]),[true,10]);
 console.log('Accent light · hue, camera, validation, share, GPU, undo and capture',result,gpu);
});
