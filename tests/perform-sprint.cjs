'use strict';
require('./perform-page.cjs')(async({p,scene,idle,assert,shot})=>{
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const poll=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:5500});
 const key=code=>p.keyboard.press(code);
 const play=()=>p.waitForSelector('#perform[data-mode=move]');
 const pause=()=>p.waitForSelector('#perform[data-mode=hold]');
 const rig=()=>p.evaluate(()=>JSON.stringify(A.space.cameras.save()));
 const state=()=>p.evaluate(()=>{
  const d=A.space,p=d.stands[0],a=d.draft.actors[0],opt=d.opt;
  const roles=delivery=>C.sceneDraft({...d,delivery},d.frame.cam,d.frame.light).stage.map(r=>r.id);
  return {eye:d.performing?.eyeActor,at:opt.at,pos:p.at,heading:p.heading,yaw:opt.angle,up:opt.elevation,
   distance:opt.distance,item:a.right,other:a.left,id:p.id,pose:a.motionFrame,
   preview:roles(false),delivery:roles(true),capture:document.pointerLockElement?.id};
 });
 const open=async()=>{await p.click('#perform-open');await play();await p.waitForSelector('#pt-output[data-revision="0"]');await idle()};
 const role=selector=>p.locator(selector);
 await scene();
 const original=await rig(),world=await p.evaluate(()=>JSON.stringify(A.space.stands));
 await open();

 p.setDefaultTimeout(8000);
 const resume=async()=>{await key('q');await play()};
 const stop=async()=>{await key('q');await pause();await idle()};

 const side=async(type,button=3)=>assert.equal(await p.evaluate(([type,button])=>{
  const e=new MouseEvent(type,{bubbles:true,cancelable:true,button});
  return !document.querySelector('#pt-focus').dispatchEvent(e)
 },[type,button]),true,type);
 const running=async run=>poll(r=>{const a=A.space.draft.actors[0];return r?a.motionFrame?.motion==='run':a.motionFrame?.motion==='walk'},run);
 const controls=()=>p.evaluate(()=>C.perform.keys.saved());
 await p.evaluate(()=>{
  const fn=Element.prototype.requestPointerLock;window.csv=[];
  Element.prototype.requestPointerLock=function(opts){window.csv.push(!!opts?.unadjustedMovement);return fn.call(this,opts)};
 });
 await p.keyboard.down('Control');await p.keyboard.down('w');await running(true);
 await p.keyboard.up('Control');await running(false);await p.keyboard.up('w');
 await stop();
 await p.click('#pt-settings summary');await p.click('#pt-runkey');
 await side('mousedown');await side('mouseup');await side('auxclick');
 assert.equal((await controls()).keys.run,'Mouse3');
 await p.uncheck('#pt-rawInput');
 await resume();assert.equal(await p.evaluate(()=>window.csv.at(-1)),false);
 await p.keyboard.down('w');await running(false);await side('mousedown');await running(true);
 await side('mouseup');await running(false);await p.keyboard.up('w');await stop();
 await p.selectOption('#pt-sprint','toggle');await p.check('#pt-rawInput');
 await shot(p,'run-mode');
 await resume();assert.equal(await p.evaluate(()=>window.csv.at(-1)),true);
 await side('mousedown');await side('mouseup');await p.keyboard.down('w');await running(true);
 await side('mousedown');await side('mouseup');await running(false);
 await p.keyboard.up('w');await stop();await p.click('#pt-runkey');await key('w');assert.equal((await controls()).keys.run,'Mouse3');
 await side('mousedown',4);await side('mouseup',4);assert.equal((await controls()).keys.run,'Mouse4');
 assert((await p.textContent('#pt-help-run')).includes('2'));
 await p.click('#pt-cancel');await idle();await open();await stop();
 assert.equal(await p.inputValue('#pt-sprint'),'toggle');
 assert.equal(await p.isChecked('#pt-rawInput'),true);
 await p.click('#pt-cancel');await idle();
 const prefs=await p.evaluate(()=>{
  const c=C.perform.keys,root=document.createElement('div');
  document.body.append(root);
  const editor=c.panel(()=>{},{});editor.render(root);
  const find=s=>root.querySelector('[data-pilot-'+s+']');
  find('bind=run').click();find('bind=run').dispatchEvent(new MouseEvent('mousedown',{button:3,bubbles:true,cancelable:true}));
  find('raw').click();find('sprint').value='hold';find('sprint').dispatchEvent(new Event('change',{bubbles:true}));
  editor.commit();root.remove();const v=c.saved();return [v.rawInput,v.sprintToggle,c.bindings(v).run];
 });
 assert.deepEqual(prefs,[false,false,'Mouse3']);
 assert.deepEqual(errors,[]);assert.equal(await rig(),original);
 console.log('PASS hold, Ctrl W, both side buttons, toggle, raw lock, collisions, save and reopen');
});
