'use strict';
require('./editor-page.cjs')(async({p,open,origin,assert,shot})=>{
 await p.addInitScript(()=>{
  window.sent=[];
  if(location.pathname.startsWith('/athumbnail/'))return;
  Object.defineProperty(window.chrome,'webview',{value:{
   addEventListener(){},postMessage:m=>sent.push(m)
  }});
 });
 await open('P001');
 if(await p.isVisible('#release-notice'))await p.click('#modal-actions [data-action=close]');
 assert(await p.evaluate(()=>!!A.desktop?.activity));
 const messages=()=>p.evaluate(()=>sent.filter(m=>m.startsWith('activity:')));
 const privacy=async()=>{
  await p.evaluate(()=>A.openAppearance({privacy:true}));
  await p.locator('#usage-count').waitFor();
 };
 const apply=async()=>{
  await p.click('#skin-apply');await p.locator('#modal').waitFor({state:'hidden'});
 };
 const change=()=>p.evaluate(()=>A.change(()=>{A.s.name+='!' }));
 assert.equal(await p.evaluate(()=>athUsage.enabled()),false);
 await change();await privacy();assert(!await p.isChecked('#usage-count'));
 await shot(p,'activity-desktop-opt-in');
 await p.check('#usage-count');await p.click('#modal-actions [data-action=close]');
 assert.equal(await p.evaluate(()=>athUsage.enabled()),false);
 await privacy();await p.check('#usage-count');await apply();
 assert.equal(await p.evaluate(()=>athUsage.enabled()),true);
 assert.deepEqual(await messages(),[]);
 await change();await change();
 let ids=await messages();
 assert.equal(ids.length,1);assert.match(ids[0],/^activity:use:[a-f0-9]{32}$/);
 const id=ids[0].split(':')[2];
 assert(!(await p.evaluate(()=>JSON.stringify(C.serialise(A.s,true)))).includes(id));
 await open('P001');assert.equal(await p.evaluate(()=>athUsage.enabled()),true);
 await change();assert.deepEqual(await messages(),[]); // Scripted load, no user action.
 await privacy();await p.check('#usage-saver');await apply();
 await change();assert.deepEqual(await messages(),[]);
 await privacy();await p.uncheck('#usage-saver');await apply();await change();
 assert.deepEqual(await messages(),['activity:use:'+id]);
 await privacy();await p.uncheck('#usage-count');await apply();await change();
 assert.deepEqual(await messages(),['activity:use:'+id,'activity:clear:'+id]);
 assert.equal(await p.evaluate(()=>localStorage.getItem('athumbnail.activityWindow.v1')),null);
 await privacy();await p.check('#usage-count');await apply();await change();
 assert.notEqual((await messages()).at(-1).split(':')[2],id);

 // Exercise a real editor under the production path, with isolated local routes.
 await p.route(origin+'/athumbnail/editor/**',r=>{
  const path=require('node:path'),u=new URL(r.request().url());
  return r.fulfill({path:path.join(__dirname,'..',u.pathname.slice('/athumbnail/'.length))});
 });
 const traffic=[];
 await p.route(origin+'/athumbnail/api/**',r=>{
  const req=r.request();traffic.push([req.method(),req.url(),req.postData(),req.headers().referer]);
  return r.fulfill({status:204});
 });
 await p.goto(origin+'/athumbnail/editor/index.html#P001');
 await p.locator('#steps button').first().waitFor({state:'attached'});
 await p.locator('#busy').waitFor({state:'hidden'});
 await p.evaluate(()=>{window.C=CoverStudio;window.A=C.app});
 assert(!await p.evaluate(()=>athUsage.local));await change();assert.deepEqual(traffic,[]);
 await p.keyboard.press('Shift');await change();await change();
 await p.waitForTimeout(150);
 assert.deepEqual(traffic,[['POST',origin+'/athumbnail/api/activity',null,undefined]]);
 await p.evaluate(()=>athUsage.setAllowed(false));
 await p.waitForTimeout(100);
 assert(!await p.evaluate(()=>athUsage.enabled()));
 assert.equal(traffic.length,2);assert.equal(traffic[1][0],'GET');
 console.log('PASS real editor changes, no automated visits, optional desktop, shared sessions, data saver, empty web pulse and opt-out');
});
