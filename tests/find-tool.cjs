'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('F001');
 const press=key=>p.keyboard.press(key),find=async term=>{
  await press('Control+k');await p.fill('#tool-query',term);
  return p.locator('#tool-list [aria-selected="true"] b').textContent();
 };
 const close=()=>press('Escape');
 async function layout(space){
  for(const width of [1480,1024,896,680]){
   await p.setViewportSize({width,height:720});
   const bars=await p.evaluate(space=>[...document.querySelectorAll(space?'.space-top':'#command,#host')].map(el=>[el.scrollWidth,el.clientWidth]),space);
   for(const [w,c] of bars)assert.ok(w<=c+1,'toolbar overflow at '+width+': '+w+' > '+c);
  }
  await p.setViewportSize({width:1280,height:800});
 }
 await layout(false);
 await p.click('#command [data-action="find-tool"]');
 await shot(p,'find-main');
 await press('ArrowDown');assert.equal(await p.getAttribute('#tool-query','aria-activedescendant'),'tool-1');
 await press('ArrowUp');await press('ArrowUp');
 assert.ok(await p.locator('#tool-list [aria-selected="true"]').isVisible());
 await p.click('[data-tools="后期"]');await p.fill('#tool-query','蒙板');
 await press('Enter');await p.waitForSelector('#pen-editor');await close();
 assert.match(await find('分离手臂'),/自由移动/);
 await press('Enter');assert.equal(await p.getAttribute('[data-rig="translate"]','aria-pressed'),'true');await close();
 assert.match(await find('ziti'),/像素字体/);await press('Enter');
 assert.ok(await p.locator('#vault-sample').isVisible());await close();
 assert.match(await find('mdoel'),/导入模组/);
 await p.fill('#tool-query','<svg onload=alert()>');assert.equal(await p.locator('#tool-list svg[onload]').count(),0);await close();
 const before=await p.evaluate(()=>JSON.stringify(A.s));
 assert.match(await find('建筑蓝图'),/建筑蓝图/);await press('Enter');
 assert.equal(await p.locator('[data-action="choose-world"]:visible').count(),18);
 await shot(p,'building-gallery');
 await p.click('[data-action="world-group"][data-val="nature"]');
 assert.equal(await p.locator('[data-action="choose-world"]:visible').count(),11);
 assert.equal(await p.locator('[data-action="choose-world"][data-val="pose-grid"]:visible').count(),1);
 await close();
 assert.match(await find('半方块'),/半砖/);await press('Enter');
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 await p.waitForSelector('[data-shelf="block"][aria-pressed="true"]');
 await p.waitForFunction(()=>A.space?.frame?.pic&&!A.space.loading);
 await layout(true);
 const initial=await p.evaluate(()=>JSON.stringify(A.space.opt));
 assert.match(await find('换天'),/天气/);await press('Enter');
 assert.equal(await p.evaluate(()=>A.space.pane),'sky');
 assert.match(await find('性能'),/分辨率/);await press('Enter');
 assert.equal(await p.evaluate(()=>document.activeElement.id),'preview-quality');
 assert.match(await find('GPU'),/显卡加速/);await press('Enter');
 assert.equal(await p.evaluate(()=>document.activeElement.id),'preview-backend');
 assert.match(await find('下降'),/键位/);await press('Enter');
 await p.waitForSelector('#flight-bindings');await close();
 await p.waitForSelector('#flight-bindings',{state:'detached'});
 assert.equal(await p.evaluate(()=>JSON.stringify(A.space.opt)),initial,'Ctrl+K must not move the camera');
 await p.click('.space-top [data-action="find-tool"]');
 await shot(p,'find-space');await press('Control+k');
 assert.equal(await p.locator('dialog[open]').count(),0);
 await p.click('#space-project');await p.click('[data-action="space-back"]');
 assert.equal(await p.evaluate(()=>JSON.stringify(A.s)),before);
 console.log('PASS tool search · keyboard, fuzzy matches, pose, type, 2D to 3D shelf, sky, performance and key bindings');
});
