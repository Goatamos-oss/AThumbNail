'use strict';
require('./perform-page.cjs')(async({p,scene,idle,assert,shot})=>{
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await scene();
 await p.evaluate(async()=>{
  const d=A.space,a=d.draft.actors.find(a=>a.id===d.staging.id());
  await C.prepareItems(['item/mace']);C.equipHand(a,'right','item/mace');
 });
 const search=async term=>{
  await p.keyboard.press('Control+k');await p.fill('#tool-query',term);
  assert.match(await p.locator('#tool-list [aria-selected="true"] b').textContent(),/手持物附魔/);
 };
 await search('附魔');await p.keyboard.press('Enter');
 await p.waitForSelector('#lens .item-enchant select:focus');
 await search('');await p.keyboard.press('Escape');

 await p.click('#perform-open');
 await p.waitForSelector('#perform[data-mode=move]');
 await p.keyboard.press('q');
 await p.waitForSelector('#perform[data-mode=hold]');
 await p.click('#pt-enchant-open');
 await p.waitForSelector('#pt-filter [data-pt-filter=fx][aria-pressed=true]');
 const grid=p.locator('#pt-items [data-gear]');
 assert(await grid.count()>3);
 await p.click('#pt-items [data-gear="item/mace"]');
 await p.waitForSelector('#pt-hand-effect:focus');
 const opts=await p.locator('#pt-hand-effect option').evaluateAll(a=>a.map(x=>x.value));
 console.log('effects',opts);
 assert(opts.some(x=>x.includes('wind')));
 const value=opts.find(x=>x.includes('wind'));
 await p.selectOption('#pt-hand-effect',value);
 await shot(p,'perform-enchant');
 await p.click('#pt-dismiss-gear');await p.waitForSelector('#perform[data-mode=hold]');
 await p.click('#pt-enchant-open');
 assert.equal(await p.inputValue('#pt-hand-effect'),value);
 assert.deepStrictEqual(errors,[]);
 console.log('PASS',await grid.count(),'enchant',value);
});
