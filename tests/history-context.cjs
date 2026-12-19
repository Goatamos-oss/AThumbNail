'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 p.setDefaultTimeout(16000);
 await open('F056');
 await p.setViewportSize({width:1366,height:768});
 await p.click('#properties [data-action=player-view][data-val=pose]');
 await p.click('#properties>details[data-id="朝向"]>summary');
 const yaw='#properties input[type=range][data-field="a.yaw"]';
 const before=await p.evaluate(()=>A.actor().yaw);
 await p.focus(yaw);await p.keyboard.press(before>0?'ArrowLeft':'ArrowRight');
 const after=await p.evaluate(()=>A.actor().yaw);
 assert.notEqual(before,after);
 await p.evaluate(()=>{
  A.run('zoom-in');A.joint='ra';A.query='Flame';A.choices();
  document.getElementById('properties').scrollTop=55;
 });
 const ui=()=>p.evaluate(()=>[A.selection,A.step,A.joint,A.query,document.getElementById('scale').textContent,
  ...[...document.querySelectorAll('#properties details[open]')].map(n=>n.dataset.id),document.getElementById('properties').scrollTop]);
 await p.focus(yaw);
 const expected=await ui();assert(expected.includes('朝向'));assert(expected.includes('125%'));
 await p.keyboard.press('Control+z');await p.waitForFunction(y=>A.actor().yaw===y,before);
 assert.deepEqual(await ui(),expected);
 await p.keyboard.press('Control+y');await p.waitForFunction(y=>A.actor().yaw===y,after);
 assert.deepEqual(await ui(),expected);
 await shot(p,'undo-context');
 await p.evaluate(()=>A.run('begin-3d'));
 await p.click('[data-action=choose-world][data-val=orchard]');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.stands.length&&f?.frame?.cam.distance<10&&f.presented===f.seq&&!f.frame.live});
 await ready();
 const base=await p.evaluate(()=>f.stands[0].heading);
 await p.click('#lens [data-section=orientation] summary');await p.click('#stand-flip');await ready();
 await p.evaluate(()=>{f.history.flush();f.opt.angle+=17;f.render();f.history.flush()});
 await p.click('[data-stage-tool=pose]');
 await ready();
 const ui3d=()=>p.evaluate(()=>[f.staging.id(),f.staging.mode(),f.pane,f.opt.angle,
  ...[...document.querySelectorAll('#lens details[open]')].map(n=>n.dataset.section),document.querySelector('.space-inspector').scrollTop]);
 await p.evaluate(()=>{document.querySelector('.space-inspector').scrollTop=121});
 const state=await ui3d();assert(state.includes('pose'));assert(state.includes('orientation'));
 await p.keyboard.press('Control+z');await ready();
 assert.equal(await p.evaluate(()=>f.stands[0].heading),base);
 assert.deepEqual(await ui3d(),state);
 await p.evaluate(()=>{f.opt.angle-=9;f.render();f.history.flush()});
 await p.keyboard.press('Control+y');await ready();
 state[3]-=9;
 assert.notEqual(await p.evaluate(()=>f.stands[0].heading),base);
 assert.deepEqual(await ui3d(),state);
 await shot(p,'undo-camera');
 console.log('2D & 3D undo keeps panels, selection, zoom, lens, scroll, search, pose mode and free camera');
});
