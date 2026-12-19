'use strict';
// Fixed camera, identical environment, five poses. Separates repeat exports from the first frame.
const path=require('node:path'),fs=require('node:fs');
require('../tests/editor-page.cjs')(async({p,open,origin,assert})=>{
 p.setDefaultTimeout(90000);
 await p.addInitScript(()=>{
  window.athRenderTier=3;
  Object.defineProperty(window.chrome,'webview',{value:{addEventListener(){},postMessage(){}}});
  window.total=0;const send=Worker.prototype.postMessage;
  Worker.prototype.postMessage=function(data,...args){
   if(data?.cols&&data.w>=1920)total++;
   return send.call(this,data,...args);
  };
 });
 await p.route(origin+'/editor/index.html',r=>r.fulfill({path:path.resolve('editor/index.html'),headers:{'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'credentialless'}}));
 await open('');
 await p.locator('[data-action="begin-3d"]:visible').first().click();
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 const ready=()=>p.waitForFunction(()=>{const f=A.space;return f?.frame?.pic&&!f.frame.live&&f.presented===f.seq&&!f.inFlight&&!f.loading});
 await ready();
 console.log(await p.evaluate(()=>({plan:A.desktop.acceleration.plan,hw:navigator.hardwareConcurrency,stage:A.space.stands.length})));
 const results=[];
 for(const enabled of [false,true,true,false]){
  await p.click('#render-open');
  await p.locator('[data-render=acceleration]').setChecked(enabled);
  await p.click('[data-rp=close]');await ready();
  await p.selectOption('#world-output','1920');
  const details=await p.evaluate(async enabled=>{
   const out=[];
   for(const angle of [0,12,28,38,45]){
    const f=A.space;
    f.stands[0].heading=angle;
    const t=performance.now(),start=total;
    const finished=new Promise((ok,fail)=>{
     const previous=C.download;
     const timeout=setTimeout(()=>{C.download=previous;fail(Error('Capture timed out'))},60000);
     C.download=blob=>{C.download=previous;clearTimeout(timeout);ok(blob)};
     document.querySelector('#save-view').click();
    });
    const png=await finished;
    const ms=Math.round(performance.now()-t);
    const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await png.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('');
    out.push({angle,ms,sha,jobs:total-start});
    await new Promise(done=>requestAnimationFrame(()=>done()));
   }
   return {enabled,out};
  },enabled);
  console.log(enabled,details.out.map(x=>x.ms),details.out.map(x=>x.jobs),details.out.map(x=>x.sha.slice(0,6)));
  results.push(details);
 }
 for(const one of results)assert.deepEqual(one.out.map(i=>i.sha),results[0].out.map(i=>i.sha));
 assert.equal(new Set(results[0].out.map(i=>i.sha)).size,5);
 for(const enabled of [false,true]){
  const runs=results.filter(x=>x.enabled===enabled);
  const times=runs.flatMap(x=>x.out.slice(1).map(i=>i.ms)).sort((a,b)=>a-b);
  const median=(times[times.length/2-1]+times[times.length/2])/2;
  console.log('Acceleration '+(enabled?'on':'off'),{initial:runs.map(x=>x.out[0].ms),repeatMedianMs:median});
 }
 if(process.env.ATH_QA_DIR)fs.writeFileSync(path.join(process.env.ATH_QA_DIR,'bench-capture.json'),JSON.stringify(results,null,2)+'\n');
});
