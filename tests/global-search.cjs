'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 p.setDefaultTimeout(26000);
 const press=k=>p.keyboard.press(k),esc=()=>press('Escape');
 const row=p.locator('#tool-list [aria-selected=true]');
 const fill=async q=>{await p.fill('#tool-query',q);return row.locator('b').textContent()};
 const search=async q=>{await press('Control+k');return fill(q)};
 const run=async(q,re)=>{assert.match(await search(q),re);await press('Enter')};
 const scope=k=>p.click('[data-kind-filter='+k+']');
 await open('F001');
 const before=await p.evaluate(()=>JSON.stringify(A.s));
 assert.equal(await search('jsz'),'监守者');
 // Chromium may emit only composing input events before compositionend.
 const ime=await p.context().newCDPSession(p);
 await p.keyboard.press('Control+a');
 await ime.send('Input.imeSetComposition',{text:'moyinglong',selectionStart:10,selectionEnd:10});
 await ime.send('Input.insertText',{text:'末影龙'});
 assert.equal(await row.locator('b').textContent(),'末影龙');
 await ime.detach();
 for(const [q,n] of [
  ['myl','末影龙'],['监守者','监守者'],['wadr en','监守者'],['yinbo','音波攻击'],['sonci boom','音波攻击'],
  ['minecraft:sonic_boom','音波攻击'],['minecraft:oak_log','橡木原木'],['jian shou zhe','监守者'],['ybgj','音波攻击'],
  ['炸药方块','TNT 炸药方块'],['minecraft:tnt','TNT 炸药方块'],['T031','100 人对战两位最危险的玩家'],['死亡动画','死亡倒地'],['受击','受击变红'],['mdoel','导入模组模型']
 ])assert.equal(await fill(q),n,q);
 await fill('监守者');
 assert.equal(await p.locator('[data-result-id=mob-ender-dragon]').count(),0);
 await p.waitForTimeout(180);await shot(p,'query-echo');
 await fill('');await scope('block');
 assert(await row.getAttribute('aria-setsize')>1000);
 await press('ArrowUp');
 assert.equal(await row.getAttribute('aria-posinset'),await row.getAttribute('aria-setsize'));
 assert(await p.locator('#tool-list [role=option]').count()<34,'large lists stay virtual');
 await press('ArrowDown');await fill('紫色玻璃');assert.match(await row.innerText(),/玻璃/);
 await fill('cherry');await scope('all');await p.setViewportSize({width:680,height:620});
 assert(await p.evaluate(()=>['modal','modal-actions','tool-search','tool-list'].every(id=>{
  const el=document.getElementById(id);return el.scrollWidth<=el.clientWidth+1;
 })));
 await esc();await p.setViewportSize({width:1420,height:870});assert.equal(await p.evaluate(()=>JSON.stringify(A.s)),before);
 await run('死亡动画',/死亡/);assert(await p.isVisible('[data-field="a.dying"]'));
 await run('受击',/受击/);assert(await p.isVisible('[data-field="a.hurt"]'));
 await run('T031',/100 人对战两位最危险的玩家/);assert.equal(await p.locator('[data-action=apply-template]').count(),1);
 assert.equal(await p.evaluate(()=>A.s.ref),'F001','lookups do not overwrite the foreground or the background');
 await run('DO017',/DO017/);assert.equal(await p.inputValue('#idea-q'),'DO017');await esc();await p.waitForSelector('#idea-q',{state:'detached'});
 await search('minecraft:diamond');await scope('item');await p.click('#tool-extra [data-hold=left]');
 await p.waitForFunction(()=>A.actor().left==='item/diamond');
 await run('myl',/末影龙/);await run('yinbo',/音波/);await run('myl',/末影龙/);
 assert.deepEqual(await p.evaluate(()=>[A.selected().obj.id,A.s.labels.filter(d=>d.id==='mob-ender-dragon').length]),['mob-ender-dragon',1]);
 await search('鱼');await scope('item');await fill('fishing_rod');await p.click('#tool-extra [data-hold=solid]');
 await p.waitForFunction(()=>A.selected().obj.solid&&A.selected().obj.resource==='item/fishing_rod');
 await p.click('#steps [data-val=resources]');await p.click('#choices [data-action=vault]');await p.click('#vault-nav [data-dimension="all"]');await p.click('#vault-nav [data-group="方块贴图"]');await p.click('#vault [data-sub="建筑材料"]');
 await p.fill('#vault-search','羊毛');
 assert(await p.locator('[data-asset-id="block/red_wool"]').count());
 await p.waitForTimeout(220);await shot(p,'query-block');await esc();
 const versions=await p.evaluate(async()=>{
  const rows=[];
  for(const v of ['1.21.11','26.3','26.2']){
   await C.selectPack(v);
   const all=C.searchLibrary().entries.filter(d=>d.type==='resource');
   rows.push([v,all.length,all.filter(d=>!/[一-龥]/.test(d.name)).map(d=>d.id),C.findElements(all,'minecraft:oak_log')[0]?.id]);
  }
  return rows;
 });
 console.log('Search resource coverage',versions);
 for(const [v,count,missing,id] of versions){
  assert(count>1500,v);assert.deepEqual(missing,[],v);assert.equal(id,'block/oak_log');
 }
 await p.evaluate(()=>A.run('new-document'));
 await p.locator('[data-action="begin-3d"]:visible').first().click();
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.frame?.pic&&!f.frame.live&&
  f.presented===f.seq&&!f.inFlight&&!f.loading});
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);await ready();
 await run('死亡动画',/死亡/);assert(await p.isVisible('[data-setting=dying]'));
 await run('渲染设置',/渲染设置/);assert.equal(await p.getAttribute('[data-rp=preview]','aria-pressed'),'true');await esc();
 await run('摄像机输出设置',/输出/);assert.equal(await p.getAttribute('[data-rp=output]','aria-pressed'),'true');await esc();
 await run('场景对象管理器',/对象管理器/);assert(await p.isVisible('#tree-list'));
 await p.click('[data-shelf=item]');await p.selectOption('#space-item-group',{label:'食物与药水'});
 assert(await p.isVisible('[data-add="item/apple"]'));assert(!await p.locator('[data-add="item/diamond"]').count());
 await p.fill('#space-search','zuanshi');await p.waitForSelector('[data-add="item/diamond"]');
 await p.fill('#space-search','yinbo');await p.waitForSelector('[data-add=particle-sonic_boom]');
 await p.click('[data-shelf-clear]');assert(!await p.locator('[data-add="item/diamond"]').count());
 await p.selectOption('#space-item-group',{index:0});
 const prev=await p.locator('[data-kind=item]').count();await p.click('[data-shelf-more=item]');
 assert(await p.locator('[data-kind=item]').count()>prev);
 await search('钻石');await scope('item');await p.click('#tool-extra [data-hold=right]');
 await p.waitForFunction(()=>f.draft.actors[0].right==='item/diamond');await ready();
 await run('sonci boom',/音波/);
 const view=await p.locator('#worldview').boundingBox();
 await p.mouse.click(view.x+view.width*.27,view.y+view.height*.76);await ready();
 assert(await p.evaluate(()=>f.draft.labels.at(-1)?.id==='particle-sonic_boom'&&f.stands.length===2));
 await run('主角',/主角/);assert.equal(await p.evaluate(()=>f.staging.id()),'hero');
 await search('T031');assert.equal(await row.locator('.tool-verb').innerText(),'转到 2D');await press('Enter');
 await p.waitForFunction(()=>!A.space&&document.querySelector('#tool-query')?.value==='T031');
 assert.equal(await row.getAttribute('data-result-id'),'T031');await esc();
 assert(await p.evaluate(()=>A.s.background.view.stage.length===2&&A.s.labels.some(d=>d.id==='particle-sonic_boom')));
 console.log('Global results, pinyin, typo ranking, category filters, keyboard, non-destructive 3D → 2D handoff and object selection OK');
});
