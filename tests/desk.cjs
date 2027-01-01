'use strict';
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,shot,assert})=>{
 p.setDefaultTimeout(25000);
 const resize=async(width,height)=>{await p.setViewportSize({width,height});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))};
 await resize(1440,900);await open('F056');
 const step=v=>p.click('#steps [data-val='+v+']');
 const mode=id=>p.click('#properties [data-action=player-view][data-val='+id+']');
 const escape=()=>p.keyboard.press('Escape');
 const snapshot=()=>p.evaluate(()=>JSON.stringify(A.s));
 const width=async()=>Math.round((await p.locator('#surface').boundingBox()).width);
 const before=await snapshot();
 await p.waitForFunction(()=>document.querySelector('#surface').clientWidth===852);
 assert.equal(await p.locator('#host .tabs button:visible').count(),2);
 assert.equal(await p.locator('#host #command').count(),1);
 assert.equal(await p.isVisible('#command [data-action=export]'),true);
 assert.equal(await p.isVisible('#desk-more'),true);
 const list=()=>p.evaluate(()=>{
  const rect=e=>e.getBoundingClientRect(),bounds=rect(document.getElementById('choices'));
  const boxes=[...document.querySelectorAll('.template-card')].map(rect);
  const note=document.querySelector('.template-list').previousElementSibling;
  return [boxes[0].top-rect(note).height,boxes.filter(b=>b.top>=bounds.top-1&&b.bottom<=bounds.bottom+1).length,note.textContent];
 });
 const [top,full,note]=await list();assert.match(note,/部分模板仍在打磨/);assert(top<260&&full>=10);
 const second=p.locator('.template-card').nth(1);
 const id=await second.getAttribute('data-val');
 await second.hover();await p.waitForSelector('#template-demo');
 assert((await p.innerText('#template-demo')).includes(id));
 await p.mouse.move(750,350);await p.waitForSelector('#template-demo',{state:'detached'});
 assert.equal(await snapshot(),before);
 await p.selectOption('#filter [data-list=category]','PVP 对决');
 assert.equal(await p.evaluate(()=>A.category),'PVP 对决');
 await p.click('#desk-placement');await p.click('[data-action=template-mode][data-val=keep]');
 assert.equal(await p.evaluate(()=>A.templateMode),'keep');
 assert.equal(await p.locator('#template-options').count(),1);
 await p.click('[data-action=template-filters]');
 await p.check('#keep-skin');await escape();
 assert.ok(await p.evaluate(()=>A.keepSkin));
 await p.click('#track [data-val=actor2]');await mode('pose');
 assert.equal(await p.evaluate(()=>A.step),'templates');
 assert.equal(await p.evaluate(()=>A.category),'PVP 对决');
 assert.equal(await p.locator('#properties>.block[open]').count(),1);
 assert(await p.isVisible('#properties [data-action=pose-studio]'));
 await mode('gear');assert(await p.isVisible('#properties [data-action=hand]'));
 await mode('appearance');
 await p.click('#desk-prop-options');assert(await p.isVisible('#desk-object-options [data-action=remove]'));await escape();
 await p.click('#desk-effects');await p.click('#desk-fx [data-action=look]');assert.equal(await p.evaluate(()=>A.right),'look');
 assert(await p.isVisible('#properties [data-action=reset]'));
 await p.click('#right-switch [data-action=object]');
 await step('resources');
 for(const id of ['pack','vault','ideas','workshop','publish-artwork','mod-library'])assert(await p.isVisible('#choices [data-action="'+id+'"]'));
 await step('templates');
 await p.click('#desk-more');assert(await p.isVisible('#desk-menu #appearance'));await escape();
 assert.equal(await p.evaluate(()=>document.activeElement.id),'desk-more');
 await p.keyboard.press('Control+k');await p.waitForSelector('#tool-query');await escape();
 const bar=p.locator('.desk-dragbar[data-side=left]');
 await bar.focus();await p.keyboard.press('ArrowRight');
 await p.waitForFunction(()=>document.getElementById('surface').clientWidth===842);
 await p.keyboard.press('Home');await p.waitForFunction(()=>document.getElementById('surface').clientWidth===852);
 await p.click('#library [data-action=fold-left]');await p.click('#expand-left');
 await p.click('#inspector [data-action=fold-right]');await p.click('#expand-right');
 await p.click('#layers .desk-add');assert(await p.isVisible('#desk-add-menu [data-action=add-actor]'));await escape();
 const boxes=async()=>{
  return p.evaluate(()=>{
   const bad=[];
   for(const e of document.querySelectorAll('#host button,#steps button,#canvas-tools button,.preview-tools button,#mobile button')){
    if(!e.offsetWidth)continue;
    const r=e.getBoundingClientRect(),s=getComputedStyle(e);
    if(!e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)))bad.push([e.id,e.textContent,'covered']);
    if(parseFloat(s.fontSize)===0&&!Array.from(e.querySelectorAll('svg')).some(v=>v.getBoundingClientRect().width)&&
       ['none','""'].includes(getComputedStyle(e,':after').content))bad.push([e.id,e.textContent,'blank']);
   }
   return bad;
  });
 };
 for(const lang of ['zh-CN','en']){
  if(lang==='en'){await ui.tool(p,'#change-language');await p.click('[data-locale=en]')}
  for(const [w,h] of [[1440,900],[1280,720],[1024,670],[851,710],[820,1130],[701,500],[568,320],[390,844],[320,568]]){
   await resize(w,h);assert.deepEqual(await boxes(),[],lang+' '+w);
   if(w===701)assert(await width()>=380);
   if(w===1440||w===390||w===701)await shot(p,'desk-'+lang+'-'+w);
  }
 }
 console.log('PASS Studio 852 px, '+full+' templates, hover, menu access, fold, resize, search, object and layer controls, bilingual responsive layouts');
});
