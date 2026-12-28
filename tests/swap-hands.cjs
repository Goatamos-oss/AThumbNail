'use strict';
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,click,shot,assert})=>{
 const get=()=>p.evaluate(()=>structuredClone(A.currentPlayer()));
 const key=code=>p.keyboard.press(code);
 const swapped=async yes=>{
  const a=await get();
  assert.deepEqual([a.right,a.left],yes?['item/shield','item/diamond_sword']:['item/diamond_sword','item/shield']);
 };
 const ready=()=>p.waitForFunction(()=>A.space?.frame?.pic&&A.space.seq===A.space.presented&&!A.space.loading);
 await open('');await click('begin-3d');
 await p.click('[data-action=choose-world][data-val=orchard]');await ready();
 const before=await p.evaluate(()=>JSON.stringify(A.s));
 await p.evaluate(async()=>{
  await A.prepareHand('right','item/diamond_sword');await A.prepareHand('left','item/shield');
  A.editPlayer(A.currentPlayer(),a=>{
   Object.assign(a.hands.right,{auto:false,x:2,y:1,yaw:31,pitch:20,roll:-16,glint:true,twist:17,armWidth:90});
   a.hands.left.twist=-12;
   a.shieldPattern='stripe_middle';
  });
 });
 await ready();
 const src=await get();
 await p.click('#lens [data-section=hand-right] summary');
 const swap3=p.locator('#lens [data-action=swap-hands]');
 await swap3.click();await swapped(true);
 const dst=await get();
 assert.deepEqual(dst.hands.left,{...src.hands.right,x:-2,yaw:-31,roll:16,twist:-12,armWidth:src.hands.left.armWidth});
 assert.equal(dst.hands.right.twist,17);assert.equal(dst.hands.right.armWidth,90);
 assert.equal(dst.shieldPattern,'stripe_middle');assert.deepEqual(dst.angles,src.angles);
 assert.equal(dst.mirror,src.mirror);
 assert.ok(await p.locator('#lens [data-section=hand-left]').evaluate(el=>el.open));
 await ready();await shot(p,'hands-3d');
 await key('Control+z');await swapped(false);
 await key('Control+y');await swapped(true);
 await key('x');await swapped(false);
 assert.deepEqual((await get()).hands,src.hands,'swap twice restores grips');
 assert.equal(await p.evaluate(()=>JSON.stringify(A.s)),before);
 await swap3.click();await swapped(true);
 await ui.choose(p,'#world-output','1280');await ready();await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&document.getElementById('busy').hidden);
 await p.evaluate(id=>{A.run('select',id);A.run('actor-tab','gear')},src.id);
 await swapped(true);
 await p.locator('[data-action=swap-hands]:visible').first().click();await swapped(false);
 await key('Control+z');await swapped(true);
 await key('Control+y');await swapped(false);
 await key('x');await swapped(true);await key('x');await swapped(false);
 await key('Control+k');await p.fill('#tool-query','换手');
 assert.equal(await p.locator('#tool-list [aria-selected="true"] b').textContent(),'交换左右手物品');
 await key('Enter');await swapped(true);
 await key('Control+z');await swapped(false);
 const rig=async()=>{await p.evaluate(()=>A.run('pose-studio'));await p.locator('#rig-canvas[data-ready=yes]').waitFor()};
 const tool=k=>p.click('#rig-editor [data-rig="'+k+'"]');
 await rig();await tool('swap');await swapped(false);
 await shot(p,'hands-pose');await key('Escape');await p.locator('#rig-editor').waitFor({state:'hidden'});await swapped(false);
 await rig();await tool('swap');await tool('undo');await tool('redo');
 await p.click('#rig-apply');await swapped(true);
 await key('Control+z');await swapped(false);
 await p.evaluate(()=>{A.run('actor-tab','gear');A.editPlayer(A.currentPlayer(),a=>C.equipHand(a,'left','none'))});
 await key('x');assert.equal((await get()).right,'none');assert.equal((await get()).left,'item/diamond_sword');
 await p.evaluate(()=>A.editPlayer(A.currentPlayer(),a=>C.equipHand(a,'left','none')));
 assert.ok(await p.locator('[data-action=swap-hands]:visible').first().isDisabled());
 const check=await p.evaluate(async()=>{
  const issues=[];let players=0;
  for(const {id} of C.templateOptions)for(const a of (await C.templateSettings(id)).actors){
   const old=structuredClone(a);C.swapHands(a);C.swapHands(a);players++;
   for(const side of ['left','right']){
    const h=a.hands[side],pre=old.hands[side];
    if(a[side]!==old[side]||Object.keys({...pre,...h}).some(k=>JSON.stringify(pre[k])!==JSON.stringify(h[k])))issues.push([id,a.id,side]);
   }
  }
  return {issues,players};
 });
 assert.ok(check.players>=50);assert.deepEqual(check.issues,[]);
 console.log('PASS swap hands in 3D, 2D and pose editor, undo, search, manual grip, shield, one empty hand, '+check.players+' template players');
});
