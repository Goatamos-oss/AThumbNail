'use strict';
require('./editor-page.cjs')(async({p,open,click,assert,shot})=>{
 await p.setViewportSize({width:1366,height:768});
 await open('F056');
 const press=k=>p.keyboard.press(k),undo=()=>press('Control+z'),redo=()=>press('Control+y');
 const focused=async sel=>assert.ok(await p.locator(sel).evaluate(el=>document.activeElement===el),'focus lost on '+sel);
 await p.click('#steps [data-val=actors]');
 await p.click('#filter [data-action=actor-tab][data-val=pose]');
 const before=await p.evaluate(()=>A.actor().pose);
 const tile='#choices [data-action=pose][data-val=run]';
 await p.click(tile);
 const drawer=()=>p.evaluate(()=>[A.selection,A.step,A.tab,A.playerView,A.right,A.joint,A.category,
  document.getElementById('choices').scrollTop,document.getElementById('properties').scrollTop,
  ...[...document.querySelectorAll('#properties details[open]')].map(el=>el.dataset.id)]);
 const menu=await drawer();
 assert.ok(menu.includes('动作')&&menu.includes('pose'));
 await undo();await p.waitForFunction(v=>A.actor().pose===v,before);assert.deepEqual(await drawer(),menu);
 await redo();await p.waitForFunction(()=>A.actor().pose==='run');assert.deepEqual(await drawer(),menu);
 const joint='#properties [data-list=joint]';
 await p.focus(joint);await p.selectOption(joint,'ra');await focused(joint);
 const slider='#properties input[type=range][data-field="joint.ra.0"]';
 await p.focus(slider);
 await p.evaluate(()=>{document.getElementById('properties').scrollTop=87;document.getElementById('choices').scrollTop=255});
 const start=+await p.inputValue(slider),ctx=await drawer();
 assert.ok(ctx.includes('ra')&&ctx[7]>0&&ctx[8]>0);
 await press('ArrowRight');await focused(slider);await press('ArrowRight');
 const angle=v=>p.waitForFunction(n=>C.actorAngles(A.actor()).ra[0]===n,v);
 await angle(start+2);await undo();await angle(start+1);
 await focused(slider);assert.deepEqual(await drawer(),ctx);
 await shot(p,'action-undo');
 await p.focus(joint);await undo();await angle(start);await focused(joint);
 await press('Control+Shift+z');await angle(start+1);
 await p.click('#properties [data-action=pose-studio]');
 const readyRig=()=>p.locator('#rig-canvas[data-ready=yes]').waitFor();
 const current='#rig-deg-0',preset='#rig-presets',range='#rig-range-0';
 const tool=k=>p.click('[data-rig="'+k+'"]');
 async function rigChecks(key){
  await readyRig();
  await p.click('[data-joint="'+key+'"]');await tool('translate');
  const local=()=>p.evaluate(()=>[document.querySelector('[data-joint][aria-pressed=true]').dataset.joint,
   document.querySelector('.rig-mode [data-rig][aria-pressed=true]').dataset.rig,
   document.querySelector('.atelier-inspector').scrollTop,document.getElementById('rig-view').textContent]);
  await p.focus(range);
  const prev=+await p.inputValue(current),desk=await local();
  assert.equal(desk[0],key);assert.equal(desk[1],'translate');
  await press('ArrowRight');
  const next=+await p.inputValue(current);assert.notEqual(prev,next);
  await undo();assert.equal(+await p.inputValue(current),prev);
  await focused(range);assert.deepEqual(await local(),desk);
  await redo();assert.equal(+await p.inputValue(current),next);
  // Do not blur the number field first. A partial edit belongs to the
  // current draft, not the canvas, and the redo must reproduce it.
  await p.fill(current,'4.5');await undo();assert.equal(+await p.inputValue(current),next);
  await focused(current);await press('Control+Shift+z');assert.equal(+await p.inputValue(current),4.5);
  await press('Tab');await undo();assert.equal(+await p.inputValue(current),next);
  const name='#rig-name',old=await p.inputValue(name);
  await p.focus(name);await press('End');await p.keyboard.type('hello');await undo();
  assert.equal(await p.inputValue(name),old);assert.equal(+await p.inputValue(current),next);
  assert.deepEqual((await local()).slice(0,2),[key,'translate']);
  await shot(p,'undo-rig-'+key);
 }
 await readyRig();await p.focus(preset);await p.selectOption(preset,'walk');
 await undo();assert.equal(await p.inputValue(preset),'');await focused(preset);
 await redo();assert.equal(await p.inputValue(preset),'walk');
 await rigChecks('ra');
 await angle(start+1); // local edits haven't touched the project
 await p.click('#rig-apply');assert.equal(await p.evaluate(()=>A.actor().pose),'walk');
 const applied=await drawer();await undo();await angle(start+1);
 assert.deepEqual(await drawer(),applied);
 await p.click('[data-action=actor-tab][data-val=mob]');
 await p.selectOption('[data-list=mob-group]','air');
 await p.click('[data-action=add-mob][data-val=mob-phantom]');
 await p.click('#properties [data-action=pose-studio]');
 await rigChecks('leftWing');await press('Escape');
 assert.equal(await p.evaluate(()=>A.mobTarget().id),'mob-phantom');
 await p.evaluate(()=>A.run('begin-3d'));
 await p.click('[data-action=choose-world][data-val=orchard]');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.stands.length&&f.frame?.cam.distance<10&&f.presented===f.seq&&!f.frame.live});
 await ready();await p.click('[data-stage-tool=pose]');
 const joint3='.direct-tools:not([hidden]) select',pose3='#lens [data-setting=pose]';
 await p.selectOption(joint3,'la');await p.click('.direct-tools:not([hidden]) [data-tool=move]');
 const original=await p.inputValue(pose3);
 await p.focus(pose3);await p.selectOption(pose3,'run');await ready();await focused(pose3);
 await undo();await ready();assert.equal(await p.inputValue(pose3),original);await focused(pose3);
 await redo();await ready();assert.equal(await p.inputValue(pose3),'run');
 for(const pane of ['sky','camera','light']){
  const change=val=>p.click('#finder-pane [data-val="'+val+'"]');
  await change(pane);await undo();await ready();
  assert.deepEqual(await p.evaluate(()=>[f.pane,f.staging.mode(),f.draft.actors[0].pose]),[pane,'pose',original]);
  await change('stage');await ready();
  assert.equal(await p.inputValue(joint3),'la');
  assert.equal(await p.getAttribute('.direct-tools:not([hidden]) [data-tool=move]','aria-pressed'),'true');
  await redo();await ready();assert.equal(await p.inputValue(pose3),'run');
 }
 await shot(p,'action-in-stage');
 console.log('Undo/redo stays in the current action, joint, focused control and viewport across inspectors, player and mob editors');
});
