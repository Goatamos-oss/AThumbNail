'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('T005');await p.setViewportSize({width:1366,height:768});
 const act=id=>p.locator('[data-action="'+id+'"]:visible').first().click({timeout:6000});
 await act('project-settings');await p.click('[data-ratio="9:16"]');await p.selectOption('#frame-resolution','3413');
 await p.fill('#frame-offset','73');await shot(p,'frame-settings');
 await act('frame-apply');await shot(p,'frame-cropped');
 assert.deepEqual(await p.evaluate(()=>[A.s.platformRatio,A.s.cropPosition,A.s.renderWidth]),['9:16',73,3413]);
 await act('export');assert.equal(await p.locator('#out-width option:checked').innerText(),'1080 × 1920');await p.keyboard.press('Escape');
 await act('undo');await p.waitForFunction(()=>A.s.platformRatio!=='9:16');await act('redo');await p.waitForFunction(()=>A.s.platformRatio==='9:16');
 const summary=await p.evaluate(async()=>{
  const s=await C.restore(C.serialise(A.s,true)),x=C.platformCrop(C.canvas(3413,1920),s);
  A.run('look');A.run('fx',C.fx[0].id);
  return [s.platformRatio,s.cropPosition,x.width,x.height,A.s.fx.length,A.s.actors.length,A.fx,A.s.fx[0].uid];
 });
 console.log('2D',summary);await p.keyboard.press('Delete');await p.keyboard.press('Delete');
 const result=await p.evaluate(()=>[A.s.fx.length,A.s.actors.length,A.fxActive]);
 assert.deepEqual(result,[summary[4]-1,summary[5],false]);await p.keyboard.press('Control+z');await p.waitForFunction(uid=>A.fx===uid&&A.fxActive,summary[6]);
 await p.click('#desk-more');await act('new-document');await act('begin-3d');await p.click('[data-action="choose-world"][data-val="orchard"]');
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10&&!A.space.frame.live);
 await p.click('#space-project');await act('project-settings');await p.click('[data-ratio="3:4"]');await act('frame-apply');await shot(p,'frame-3d');
 console.log('3D',await p.evaluate(()=>[A.space.draft.platformRatio,A.space.draft.cropPosition,A.space.draft.renderWidth]));
 await act('space-undo');await p.waitForFunction(()=>A.space.draft.platformRatio!=='3:4');
 await act('space-redo');await p.waitForFunction(()=>A.space.draft.platformRatio==='3:4');console.log('frame & delete OK');
});
