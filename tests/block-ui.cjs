'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 p.setDefaultTimeout(60000);
 await p.setViewportSize({width:1366,height:768});
 await p.addInitScript(()=>localStorage.setItem('athumbnail.appearance.v2',JSON.stringify({layout:'ore',palette:'mint'})));
 await open('P003');
 const style=()=>p.evaluate(()=>document.documentElement.dataset.ui);
 const boxes=()=>p.evaluate(()=>{
  const rect=el=>el.getBoundingClientRect(),visible=t=>t.offsetWidth&&t.offsetHeight;
   const nodes=Array.from(document.querySelectorAll('#steps button,#right-switch button,#command button:not(#title),#host button,#filter button,.actor-tabs button,#canvas-tools button,.ore-rail button'));
  const bad=nodes.filter(n=>visible(n)&&(n.scrollWidth>n.clientWidth+2||rect(n).left<-.5||rect(n).right>innerWidth+1));
  return {clip:bad.map(n=>[n.dataset.action,n.textContent,n.clientWidth,n.scrollWidth]),height:document.getElementById('choices').clientHeight,
   first:Array.from(document.querySelectorAll('.template-card')).filter(t=>rect(t).bottom<=rect(document.getElementById('choices')).bottom).length};
 });
 assert.equal(await style(),'ore');
 await shot(p,'block-workspace');
 const resize=async(w,h)=>{await p.setViewportSize({width:w,height:h});await p.waitForTimeout(110)};
 const problems=[];
 for(const lang of ['zh-CN','en']){
  if(lang==='en'){
   await p.click('#change-language');await p.click('[data-locale="en"]');
  }
  for(const [w,h] of [[1920,1080],[1480,910],[1366,768],[1280,720],[1140,750],[1024,768],[895,700],[430,880],[390,844],[360,800],[320,640]]){
   await resize(w,h);
   const report=await boxes();
   if(report.clip.length||w>=1280&&report.first<4||w===390&&report.first<2)problems.push({lang,w,...report});
   if(w===390||w===1280)await shot(p,'block-'+lang+'-'+w);
  }
  await resize(390,844);
  const menu=p.locator('[data-action=template-filters]');
  assert.ok(!await p.locator('#template-options').isVisible());
  await menu.click();await p.click('[data-action=template-mode][data-val=keep]');
  assert.equal(await p.evaluate(()=>A.templateMode),'keep');
  await menu.click();
  assert.ok(!await p.locator('#template-options').isVisible());
  await resize(1366,768);
  await p.click('[data-action=template-mode][data-val=all]');
 }
 const image=()=>p.evaluate(()=>C.exportCanvas(A.s,A.background,384,'cover').toDataURL());
 const before=await image();
 for(const [theme,palette] of [['classic','blue'],['classic','graphite'],['classic','paper'],['ore','mint']]){
  await p.click('#appearance');await p.click('[data-theme='+theme+']');await p.click('[data-palette-pick='+palette+']');
  await p.click('#skin-apply');
  assert.equal(await style(),theme);
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.palette),palette);
  assert.ok(await image()===before,'Theme changed thumbnail');
 }
 await p.click('#steps [data-val=actors]');await p.click('#properties details[data-id="朝向"] summary');
 await shot(p,'block-character');
 await p.evaluate(()=>A.appearance.paint({layout:'ore',palette:'basalt'}));
 const stone=await p.evaluate(()=>{
  const style=selector=>getComputedStyle(document.querySelector(selector));
  const call=style('#command .primary'),choice=style('#properties [data-action=stage-object]'),
   box=style('#properties .ctrl input[type=checkbox]'),summary=style('#properties details>summary'),
   track=style('#properties .slide input[type=range]');
  return [call.backgroundColor,call.color,choice.backgroundColor,choice.borderRadius,
    summary.borderRadius,box.width,box.height,track.height,track.getPropertyValue('--ore-tick').trim()];
 });
 assert.deepEqual(stone,['rgb(60, 133, 39)','rgb(255, 255, 255)','rgb(208, 209, 212)','0px',
  '0px','20px','20px','20px','#3c8527']);
 const key=p.locator('#properties [data-action=stage-object]');
 const surface=()=>key.evaluate(b=>getComputedStyle(b).backgroundColor);
 await key.hover();assert.equal(await surface(),'rgb(231, 232, 235)');
 await p.mouse.down();assert.equal(await surface(),'rgb(177, 178, 181)');
 await p.mouse.move(1,1);await p.mouse.up();
 await shot(p,'block-ore-basalt');
 await p.click('#inspector [data-action=fold-right]');
 await p.click('#expand-right');
 await p.click('#library [data-action=fold-left]');
 await p.click('#expand-left');
 assert.deepEqual(problems,[]);
 console.log('PASS Ore UI · 22 viewport/language checks · two layouts, four palettes preserve pixels · filters · sidebars');
},{supporter:true});
