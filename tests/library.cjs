'use strict';
require('./editor-page.cjs')(async({p,open,click,assert,shot})=>{
 const card=id=>p.locator('[data-asset-id="'+id+'"]'),group=name=>p.locator('#vault-nav [data-group="'+name+'"]').click();
 const search=term=>p.fill('#vault-search',term),el=p.locator('#vault-grid');
 const painted=async()=>p.waitForFunction(()=>{
  const c=document.querySelector('#vault-big canvas');
  return c&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(n=>n>0);
 });
 const checkFit=async()=>assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('#modal-body,.vault-main,.vault-peek,#vault-scroll')].filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.id||n.className)),[]);
 await open('F001');await click('vault');await painted();await checkFit();
 console.log((await p.innerText('#vault-nav')).replaceAll('\n',' '));
 assert.ok(await p.locator('#vault-grid canvas').count()<=60);
 await shot(p,'vault-overview');
 await group('像素字体');await p.fill('#vault-sample','DAY 100');await card('player').click();await painted();
 assert.equal(await el.locator('canvas').count(),24);
 assert.equal(await card('font-island').count(),0);
 assert.match(await p.innerText('#vault-info'),/F056.*FlameFrags/);
 assert.ok(await p.locator('#vault-info a').getAttribute('href').then(u=>u.endsWith('zvJ9Dr3Yp_k')));
 await p.waitForTimeout(290);await shot(p,'vault-typography');
 await search('F056');assert.equal(await el.locator('canvas').count(),3);
 await search('T058');assert.equal(await card('tier-tag').count(),1);
 await search('Flowtives');assert.ok((await el.locator('canvas').count())>=8);
 await group('标题字效');await p.fill('#vault-sample','极限生存');await card('font-island').click();await painted();
 await p.waitForTimeout(200);await shot(p,'vault-titles');
 assert.ok(await el.locator('canvas').count()>=8);
 await p.locator('#vault-info [data-star="font-island"]').click();
 await p.click('#vault-add');
 assert.equal(await p.evaluate(()=>A.selected().obj.text),'极限生存');
 assert.equal(await p.evaluate(()=>A.selected().obj.style),'island');
 await p.selectOption('[data-field="o.style"]','metal');
 await p.waitForFunction(()=>A.selected().obj.style==='metal');
 assert.equal(await p.evaluate(()=>A.step),'resources','Keep the broad library instead of reopening a 2D-only shelf');
 await click('vault');await group('star');
 assert.equal(await el.locator('canvas').count(),1);
 await group('recent');await card('font-island').waitFor();await group('');
 for(const [term,id] of [['极限心','hardcore'],['玩名','player'],['mingpai','player'],['箭头 红','pointer-red'],['hardocre','hardcore'],['字体','font-print'],['钻石','item/diamond'],['diamond_sowrd','item/diamond_sword'],['乐魂','mob-happy-ghast']]){
  await search(term);assert.equal(await card(id).count(),1,term+' → '+id);
 }
 await search('diamond');await card('item/diamond').click();await painted();
 await p.click('[data-size="large"]');await p.click('[data-matte="light"]');
 await p.check('#vault-keep');await p.click('#vault-add');await p.waitForFunction(()=>A.selected().obj.resource==='item/diamond');
 await search('stone');await card('block/stone').click();await painted();
 const downloaded=p.waitForEvent('download');await p.click('#vault-png');
 assert.match((await downloaded).suggestedFilename(),/\.png$/);
 await p.click('#vault-add');await p.waitForFunction(()=>A.selected().obj.resource==='block/stone');
 await group('recent');assert.equal(await el.locator('canvas').count(),3);
 assert.equal(await el.locator('canvas').first().getAttribute('data-asset'),'block/stone');
 await search('1234567890abcdefg');assert.equal(await el.locator('canvas').count(),0);assert.ok(await p.isDisabled('#vault-add'));
 await p.setViewportSize({width:1000,height:650});await group('像素字体');await checkFit();await shot(p,'vault-compact');
 await p.setViewportSize({width:1366,height:768});await group('生物');await p.click('[data-size="medium"]');await checkFit();await shot(p,'vault-mobs');
 await p.keyboard.press('Escape');
 const saved=await p.evaluate(async()=>{
  const state=await C.restore(JSON.parse(JSON.stringify(C.serialise(A.s,true))));
  const labels=state.labels.slice(-3);
  const icons=labels.map(l=>C.labelPNG(l,140).width>10);
  const data=C.serialise(state,true);data.project.labels.at(-1).resource='https://example.com/invalid';
  let rejected=false;try{await C.restore(data)}catch{rejected=true}
  return [labels[0].text,labels[0].style,icons,rejected];
 });
 assert.deepEqual(saved,['极限生存','metal',[true,true,true],true]);
 await open('F001');await click('vault');await group('star');await card('font-island').waitFor();
 await p.click('#vault-grid [data-star="font-island"]');assert.equal(await el.locator('canvas').count(),0);
 await p.keyboard.press('Escape');await p.click('[data-action="step"][data-val="elements"]');
 await p.fill('#query','mingpai');assert.ok(await p.locator('#choices [data-val="player"]').count());
 console.log('Asset browser: categories, type preview, fuzzy search, favorites, recents, import, export and responsive layout passed');
});
