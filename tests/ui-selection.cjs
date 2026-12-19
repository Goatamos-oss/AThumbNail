'use strict';
// The inspector must behave like a desktop panel without taking over
// native editing inside name, number and search fields.
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await p.setViewportSize({width:1440,height:900});await open('F056');
 // Chromium may return the last field's text after blur even though the
 // document range is collapsed. Test the document and fields independently.
 const collapsed=()=>p.evaluate(()=>window.getSelection().isCollapsed);
 const selected=()=>p.evaluate(()=>String(window.getSelection()));
 async function drag(from,to){
  const a=await from.boundingBox(),b=await to.boundingBox();
  assert(a&&b);
  await p.mouse.move(a.x+12,a.y+a.height/2);await p.mouse.down();
  await p.mouse.move(b.x+b.width-7,b.y+b.height/2,{steps:10});
  const during=await collapsed();await p.mouse.up();
  assert(during&&await collapsed());
 }
 const id=await p.evaluate(()=>A.s.labels.find(l=>l.text==='ClownPierce').uid);
 await p.locator('#track [data-val="'+id+'"]').first().click();
 const panel=p.locator('#properties'),heading=panel.locator('.object-head b');
 const field=panel.locator('[data-field="o.text"]');
 assert.equal(await field.inputValue(),'ClownPierce');
 await drag(heading,panel.getByText('倾斜',{exact:true}));
 await heading.dblclick();assert(await collapsed());
 await shot(p,'non-selectable-inspector');
 await field.click();await p.keyboard.press('Control+a');
 assert.equal(await selected(),'ClownPierce');
 await p.keyboard.press('ArrowLeft');await p.keyboard.press('Shift+ArrowRight');
 assert.equal(await selected(),'C');
 const value=panel.locator('input[type=number][data-field="o.bg"]');
 await value.click();await p.keyboard.press('Control+a');assert.equal(await selected(),'54');
 await p.keyboard.type('49');await p.keyboard.press('Enter');
 assert.equal(await value.inputValue(),'49');
 const slider=panel.locator('input[type=range][data-field="o.bg"]');
 await slider.focus();await p.keyboard.press('ArrowRight');
 assert.equal(await value.inputValue(),'50');
 await heading.click();await p.keyboard.press('Control+a');
 assert(await collapsed());assert(await p.evaluate(()=>A.chosen().length>1));
 await p.click('#title');
 const name=p.locator('#doc-name');assert.equal(await selected(),await name.inputValue());
 await p.locator('#modal-name').dblclick();assert(await collapsed());
 await p.keyboard.press('Control+a');assert(await collapsed());
 await p.keyboard.press('Escape');
 // Preserve one-click ID copying without touching the system clipboard.
 await p.evaluate(()=>{
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.copied=text}}});
  A.run('label','particle-crit');
 });
 const ref=panel.locator('.particle-ref');
 await ref.click();assert.equal(await p.evaluate(()=>window.copied),'minecraft:crit');
 assert(await collapsed());
 await p.evaluate(()=>{A.close();A.worldIntro()});
 await drag(p.locator('#modal-name'),p.locator('#modal-actions button:visible').last());
 console.log('Selection: inspector drag, text and number editing, slider, object shortcuts, dialogs and particle ID OK');
});
