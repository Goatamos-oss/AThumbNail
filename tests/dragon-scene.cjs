'use strict';
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 p.setDefaultTimeout(24000);
 await open('');
 await p.locator('[data-action="begin-3d"]:visible').first().click();
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.frame?.pic&&!f.frame.live&&
  f.presented===f.seq&&!f.inFlight&&!f.loading});
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);await ready();
 await p.click('[data-shelf=mob]');await p.fill('#space-search','末影龙');
 await p.click('[data-add="mob-ender-dragon"]');const rect=await p.locator('#worldview').boundingBox();
 await p.mouse.click(rect.x+rect.width*.67,rect.y+rect.height*.78);
 await p.waitForFunction(()=>f.stands.length===2);await ready();
 await p.locator('#worldview').focus();await p.keyboard.press('f');await ready();
 await p.evaluate(()=>{window.dragon=f.draft.labels.find(k=>k.id==='mob-ender-dragon');window.dp=f.stands.find(k=>k.id===dragon.uid)});

 await p.click('#mob-direct');await ready();
 const drag=async(k,x,y)=>{
  const b=await p.locator('.creature-toolbar [data-creature="'+k+'"]').boundingBox();
  const X=b.x+b.width/2,Y=b.y+b.height/2;
  await p.mouse.move(X,Y);await p.mouse.down();await p.mouse.move(X+x,Y+y,{steps:4});await p.mouse.up();await ready();
 };
 const base=await p.evaluate(()=>C.navigationModel(C.mobActor(dragon)).origin);
 await drag('wings',-39,39);await drag('roll',68,0);await drag('tail',-106,-25);await drag('neck',-38,21);
 await shot(p,'dragon-flight');
 const result=await p.evaluate(()=>[dragon.mobRoll,dragon.wingSpread,dragon.tailCurl,dragon.neckPitch,
  C.navigationModel(C.mobActor(dragon)).origin,document.querySelectorAll('.creature-hud .dot:not([hidden])').length]);
 assert(result[0]>40&&result[1]<80&&result[2]<-60&&result[3]>10&&result[5]>=4);
 assert.deepEqual(result[4],base,'A moving wing tip must not lift the root of a flying dragon');
 await p.keyboard.press('Control+z');await ready();
 const now=()=>p.evaluate(()=>f.draft.labels.find(a=>a.id==='mob-ender-dragon'));
 assert.equal((await now()).neckPitch,0);assert.equal((await now()).mobRoll,result[0]);
 assert(await p.locator('.creature-hud').isVisible());
 await drag('light',-45,-60);assert((await now()).mobGlow>35&&(await now()).mobLight<80);
 await p.click('.creature-toolbar [data-creature=cast]');assert.equal((await now()).mobCast,false);
 await p.click('.creature-toolbar [data-creature=done]');
 await p.click('[data-section=mob-head] summary');
 await p.selectOption('[data-setting=gazeTarget]','hero');await ready();
 await p.waitForFunction(()=>f.draft.labels.some(a=>a.gazeTarget==='hero'));
 const track=await p.evaluate(()=>{
  const a=f.draft.labels.find(a=>a.gazeTarget==='hero'),cam=f.frame.cam;
  const v=C.sceneDraft(f,cam,f.frame.light),p=v.stage.find(p=>p.id===a.uid);
  const look=q=>{const b=C.lookMob(q,v,p);return [b.headTurn,b.headNod]};
  const actor=look(a),camera=look({...a,gazeTarget:'camera'});
  const other=look({...a,gazeTarget:'missing'});
  const motion=f.motionCast.plan(cam,f.frame.light,f.frame.lamp);
  return {actor,camera,other,manual:[a.headTurn,a.headNod],gpu:motion?.boxes.length,
   material:motion?.data.groups.some(g=>g.receive?.[1]>.35)};
 });
 assert.notDeepEqual(track.actor,track.camera);assert.deepEqual(track.other,track.manual);assert(track.gpu&&track.material);
 await ui.choose(p,'#world-output','1280');
 await p.click('#accept-view');await p.waitForFunction(()=>!A.space&&A.s.background.view?.stage?.length===2);
 const check=await p.evaluate(async()=>{
  const s=await C.restore(C.serialise(A.s,true)),d=s.labels.find(a=>a.gazeTarget);
  const a=C.sceneActors(s).find(a=>a.id===d.uid);
  const m=C.mobActor(d),draw=(light,glow)=>C.actorRender({...m,mobLight:light,mobGlow:glow},100).alpha.reduce((s,x)=>s+x,0);
  const level=[draw(0,0),draw(100,0),draw(100,100)];
  d.wingSpread=101;let refused=false;try{C.validateScene(s)}catch{refused=true}
  return {target:d.gazeTarget,angle:[a.headTurn,a.headNod],shadow:a.shadow,refused,level};
 });
 assert(check.refused);assert.deepEqual(check.angle,track.actor);assert.equal(check.shadow,0);
 assert(check.level[0]<check.level[1]&&check.level[1]<check.level[2]);console.log('Dragon',result,track,check);
});
