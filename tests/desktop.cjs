'use strict';
// Browser half of the Windows bridge, using only app-generated fixtures.
require('./editor-page.cjs')(async({p,open,click,origin,assert,shot})=>{
 const files=new Map(),calls=[];
 await p.addInitScript(()=>{
  window.sent=[];const listeners=new Set();
  window.deliver=data=>listeners.forEach(f=>f({data}));
  Object.defineProperty(window.chrome,'webview',{value:{
   addEventListener:(type,f)=>{if(type==='message')listeners.add(f)},
   postMessage:id=>{sent.push(id);if(id==='desktop:ready')deliver('desktop:state:ready')}
  }});
 });
 await p.route(origin+'/local/project/*',route=>{
  const req=route.request(),id=req.url().split('/').at(-1);
  assert.equal(req.headers()['x-athumbnail-local'],'project');
  calls.push(id);
  const file=files.get(id);
  return route.fulfill({status:typeof file==='number'?file:file?200:404,body:typeof file==='string'?file:'',contentType:'application/octet-stream'});
 });
 await open('P001');
 const [f1,f2]=await p.evaluate(async()=>{
  await C.draft(C.serialise(A.s,true));
  return ['F001','T046'].map(id=>JSON.stringify(C.serialise(C.template(id),true)));
 });
 const a='a'.repeat(32),b='b'.repeat(32),c='c'.repeat(32),d='d'.repeat(32);
 files.set(a,f1);files.set(b,f2);files.set(c,'{"broken":1}');files.set(d,413);
 await open('open-'+a);
 const ref=()=>p.evaluate(()=>A.s.ref);
 assert.equal(await ref(),'F001');
 assert.equal(await p.evaluate(()=>A.previous.project.ref),'P001');
 assert.equal(await p.evaluate(()=>location.hash),'');
 await p.waitForSelector('#release-notice');
 assert.deepEqual(await p.evaluate(()=>sent),['desktop:language:zh-CN','project:done:'+a]);
 await p.click('#modal-actions [data-action=close]');
 await p.waitForFunction(()=>sent.includes('desktop:ready'));
 assert.equal(await p.isVisible('#project-home'),false);
 assert.equal(await p.evaluate(async()=>(await A.projects.list()).length),2);
 assert.equal(await p.evaluate(async()=>(await C.draft()).project.ref),'P001');
 assert.deepEqual(await p.evaluate(()=>sent),['desktop:language:zh-CN','project:done:'+a,'desktop:ready']);
 await click('project');await click('desktop');
 assert.match(await p.innerText('#desktop-state'),/注册/);
 await shot(p,'desktop-integration');
 await click('desktop-defaults');await click('desktop-repair');
 assert.deepEqual(await p.evaluate(()=>sent.slice(-2)),['desktop:defaults','desktop:repair']);
 await p.evaluate(id=>{deliver('project:open:'+id);deliver('project:open:'+id);deliver('project:open:../../not-a-file')},b);
 await p.waitForTimeout(220);assert.deepEqual(calls,[a]);
 await p.keyboard.press('Escape');
 await p.waitForFunction(()=>A.s.ref==='T046'&&document.querySelector('#busy').hidden);
 assert.deepEqual(calls,[a,b]);
 assert.equal(await p.evaluate(()=>A.previous.project.ref),'F001');
 await click('undo');await p.waitForFunction(()=>A.s.ref==='F001');
 await p.evaluate(id=>deliver('project:open:'+id),c);
 await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('.athumb'));
 assert.equal(await ref(),'F001');
 await p.evaluate(id=>deliver('project:open:'+id),d);
 await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('145 MB'));
 assert.equal(await ref(),'F001');
 await p.evaluate(data=>{
  const dt=new DataTransfer();dt.items.add(new File([data],'自定义封面.athumb',{type:'application/octet-stream'}));
  document.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));
 },f2);
 await p.waitForFunction(()=>A.s.ref==='T046');
 await p.evaluate(()=>A.flushDraft());await open('open-'+c);
 assert.equal(await ref(),'T046');
 assert.ok(await p.evaluate(()=>sent.includes('project:done:'+'c'.repeat(32))));
 assert.deepEqual(calls,[a,b,c,d,c]);
 console.log('Windows bridge: cold and warm open, drafts, busy dialog, undo, limits, invalid files and drop passed');
});
