'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await p.setViewportSize({width:1440,height:900});await open('F056');
 const header=p.locator('#host .holiday-lights');
 await require('./workspace-controls.cjs').tool(p,'#appearance');await p.click('[data-theme=ore-plus]');await p.click('[data-palette-pick=christmas]');
 await p.selectOption('#skin-type','pixel');await p.locator('#skin-size').press('End');await p.click('#skin-apply');
 await p.waitForFunction(()=>document.documentElement.dataset.uiSize==='18');
 const bar=p.locator('#properties .bar:has(> [data-action="fx-set"])');
 for(const lang of ['zh','en']){
  if(lang==='en'){
   await p.evaluate(()=>localStorage.setItem('athumbnail.editor.language','en'));
   await open('F056');
  }
  await p.evaluate(()=>A.run('look'));
  const list=p.locator('#properties > details:has([data-action=fx-set])').first();
  if(!(await list.evaluate(n=>n.open)))await list.locator(':scope > summary').click();
  for(const width of [1440,1280,1100]){
   await p.setViewportSize({width,height:856});
   if(width>=1280){
    await p.mouse.move(520,310);const before=await header.boundingBox();assert(before);
    await p.hover('#host .brand');await p.waitForTimeout(160);assert.deepEqual(await header.boundingBox(),before);
   }
   await bar.scrollIntoViewIfNeeded();
   const result=await bar.locator('button').evaluateAll(nn=>nn.map(n=>{
    const r=document.createRange();r.selectNodeContents(n);
    const b=n.getBoundingClientRect(),l=r.getBoundingClientRect();
    const short=!n.matches(':lang(zh)')||r.getClientRects().length===1;
    return [n.innerText,n.clientWidth,n.scrollWidth,Math.ceil(l.width),short&&l.x>=b.x-1&&l.right<=b.right+1&&l.y>=b.y-1&&l.bottom<=b.bottom+1&&n.scrollWidth<=n.clientWidth+1];
   }));
   if(width===1440)await shot(p,'tabs-'+lang);
   assert.equal(result.length,6);assert(result.every(a=>a.at(-1)),JSON.stringify({width,result}));
  }
  await p.setViewportSize({width:1440,height:900});
 }
 console.log('PASS fixed header lights and effect category text, pixel 18px, Chinese & English');
})
