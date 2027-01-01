'use strict';
require('./editor-page.cjs')(async({p,open,shot,assert})=>{
 p.setDefaultTimeout(45000);
 await open('T005');
 const read=()=>p.evaluate(()=>A.appearance.read());
 const style=()=>p.evaluate(()=>[document.documentElement.dataset.ui,document.documentElement.dataset.palette]);
 const preview=()=>require('./workspace-controls.cjs').tool(p,'#appearance');
 const fill=(k,s)=>p.fill('[data-ui-hex='+k+']',s);
 await preview();
 await p.click('[data-theme="classic"]');
 await fill('accent','#d479fa');
 await fill('card','261E35');
 await fill('bg','#191520');
 await fill('bg','#abc');
 assert.ok(await p.isDisabled('#skin-apply'));
 await fill('bg','#191520');
 assert.deepEqual(await style(),['classic','custom']);
 assert.equal((await read()).palette,'mint');
 await p.click('#skin-apply');
 const stored=await read();
 assert.deepEqual(stored,{density:'standard',radius:null,fontSize:14,blur:true,motion:true,follow:false,layout:'classic',palette:'custom',custom:{accent:'#d479fa',card:'#261e35',bg:'#191520'}});
 await open('T005');
 assert.deepEqual(await style(),['classic','custom']);
 await preview();await p.click('#skin-reset');
 assert.deepEqual(await style(),['studio','tide']);
 await p.keyboard.press('Escape');
 assert.deepEqual(await style(),['classic','custom']);
 await preview();await p.click('[data-palette-pick=paper]');await p.click('[data-theme=ore]');
 await p.click('[data-palette-pick=custom]');
 assert.equal(await p.inputValue('#ui-card'),'#261e35');
 await p.click('#skin-apply');
 assert.equal((await read()).layout,'ore');
 await p.click('#change-language');await p.click('[data-locale=en]');
 await preview();
 assert.equal(await p.locator('#modal [data-choose-language] b').innerText(),'中');
 for(const w of [1366,1024,390,320]){
  await p.setViewportSize({width:w,height:710});await p.waitForTimeout(150);
  const cuts=await p.evaluate(()=>Array.from(document.querySelectorAll('#appearance-list button,#appearance-list input,#skin-apply')).filter(n=>{
   const r=n.getBoundingClientRect();
   return n.offsetWidth&&(r.left<-.5||r.right>innerWidth+.5);
  }).map(n=>n.outerHTML.slice(0,120)));
  assert.deepEqual(cuts,[]);
  if(w===390)await shot(p,'appearance-mobile');
 }
 await p.setViewportSize({width:1366,height:768});
 await shot(p,'appearance-english');
 await p.keyboard.press('Escape');
 const worst=await p.evaluate(()=>{
  const val=k=>getComputedStyle(document.documentElement).getPropertyValue('--'+k).trim();
  const lum=c=>C.rgb(val(c)).reduce((sum,n,i)=>{
   const v=n/255;return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  },.05);
  let minimum=22;
  for(const card of ['#000000','#ffffff','#757575','#777777','#444444','#ff0000','#00ff00','#0000ff']){
   A.appearance.paint({layout:'classic',palette:'custom',custom:{accent:card,card,bg:'#777777'}});
   for(const [a,b] of [['text','card'],['muted','card'],['button-text','blue'],['desk-text','bg'],['field-text','field'],['head-text','head']]){
    minimum=Math.min(minimum,Math.max(lum(a),lum(b))/Math.min(lum(a),lum(b)));
   }
  }
  return minimum;
 });
 assert.ok(worst>=4.5,'Control contrast '+worst);
 const old=await p.evaluate(()=>{
  localStorage.setItem('athumbnail.appearance.v2','{"layout":"ore","palette":"custom","custom":{"card":"invalid"}}');
  const bad=A.appearance.read();
  localStorage.removeItem('athumbnail.appearance.v2');
  localStorage.setItem('athumbnail.appearance','paper');
  return [bad,A.appearance.read()];
 });
 assert.deepEqual(old.map(t=>[t.layout,t.palette]),[['ore','mint'],['classic','paper']]);
 await open('');await p.click('[data-action=begin-3d]');
 await p.click('[data-action=choose-world][data-val=forest]');
 await p.waitForFunction(()=>A.space?.frame&&!A.space.loading);
 await p.click('#space-editor [data-action=appearance]');await p.click('[data-theme=ore]');await p.click('#skin-apply');
 assert.deepEqual(await style(),['ore','paper']);
 assert.ok(await p.locator('#worldview').isVisible());
 await shot(p,'appearance-world');
 console.log('PASS live custom colours, invalid hex, reload, undo preview, English, responsive sizes, contrast, migration, 3D scene');
},{supporter:true});
