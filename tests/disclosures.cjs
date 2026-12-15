'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('F056');await p.setViewportSize({width:1366,height:768});
 const count=()=>p.locator('#properties>details[open]').count(),act=k=>p.locator('[data-action="'+k+'"]:visible').first().click({timeout:6000});
 const group=k=>p.locator('#properties>details[data-id="'+k+'"]>summary').click({timeout:6000});
 await p.waitForTimeout(400);await shot(p,'inspector');
 assert.equal(await count(),0);
 await group('朝向');await shot(p,'heading');await act('actor-facing');
 assert(await p.locator('#properties details[data-id="朝向"] [data-action=pick-aim]').isVisible());
 await group('动作');assert.equal(await count(),1);
 await shot(p,'action-panel');await p.click('#properties [data-action=mirror]');
 assert.equal(await count(),1);await group('动作');assert.equal(await count(),0);
 await p.click('#track [data-val=actor2]');await p.click('#track [data-val=hero]');assert.equal(await count(),0);
 await act('action');assert.equal(await count(),1);
 await act('gear');await shot(p,'new-gear');assert.equal(await count(),1);
 await act('look');assert.equal(await count(),1);await group('主光位置');assert.equal(await count(),1);
 await p.evaluate(()=>A.run('fx',C.fx[0].id));assert(await p.locator('#properties [data-action=select-fx]').first().isVisible());
 await p.keyboard.press('Delete');console.log('inspector OK');
});
