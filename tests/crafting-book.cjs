'use strict';
const {files}=require('../tools/vanilla-cache.cjs');
require('./editor-page.cjs')(async({p,open,click,assert,shot})=>{
 let requests=0,fail=true;
 await p.route('**/client.jar',route=>{
  const req=route.request(),meta=files.get(req.url());
  if(meta?.recipes?.some(m=>req.headers().range==='bytes='+m.start+'-'+(m.end-1))){
   requests++;
   if(fail)return route.abort();
  }
  return route.fallback();
 });
 await open('');await click('begin-2d');await p.waitForSelector('#busy',{state:'hidden'});
 const slot=i=>p.locator('[data-gslot="'+i+'"]');
 const name=i=>slot(i).getAttribute('aria-label');
 const item=k=>p.locator('[data-gitem="'+k+'"]');
 const run=k=>p.click('[data-gdo="'+k+'"]');
 const input=k=>p.locator('[data-gkey="'+k+'"]');
 const view=()=>p.locator('#gui-canvas canvas').evaluate(c=>c.toDataURL());
 const ready=()=>p.locator('#gui-apply:enabled').waitFor();
 const openBook=()=>p.click('[data-gmode=recipes]');
 const recipe=id=>p.locator('[data-recipe="'+id+'"]');
 const place=async(i,k)=>{await slot(i).click();await item(k).click();await ready()};
 await p.evaluate(async()=>{
  await C.vanilla.pendingModels(C.pack.version);
  const d=C.labelLayer('gui-craft');d.gui.slots[10]=C.gameUI.stack('item/emerald',18);
  await C.gameUI.prepare([d]);A.addLabel(d);
 });
 await click('edit-gui');
 assert.equal(requests,0,'the book must remain lazy');
 const initial=await view();
 assert.equal(await p.locator('[data-gslot]').count(),46);
 const geometry=await p.evaluate(()=>{
  const c=document.querySelector('#gui-canvas canvas'),ctx=c.getContext('2d');
  const t=C.tex('gui/sprites/recipe_book/button'),r=C.gameUI.recipeButton;
  const matched=t&&t.width===r[2]&&t.height===r[3]&&t.p.every((v,n)=>{
   if(n%4===3||!t.p[(n&~3)+3])return true;
   const x=(n>>2)%t.width,y=Math.floor((n>>2)/t.width);
   return ctx.getImageData((x+r[0])*4+2,(y+r[1])*4+2,1,1).data[n%4]===v;
  });
  return [c.width,c.height,matched];
 });
 assert.deepEqual(geometry,[704,664,true]);
 await run('book');await p.locator('[data-gdo=retry]').waitFor();
 assert.ok(requests>0);assert.equal(await view(),initial);
 await p.click('[data-gmode=items]');await place(1,'block/tnt');await run('undo');
 assert.equal(await view(),initial,'the network is optional');
 fail=false;
 await openBook();await recipe('diamond_sword').waitFor();
 assert.equal(await view(),initial);
 await p.selectOption('#gui-group','equipment');await p.fill('#gui-query','钻石剑');
 assert.equal(await p.locator('[data-recipe]').first().getAttribute('data-recipe'),'diamond_sword');
 await recipe('diamond_sword').click();await ready();
 const sword=await view();
 assert.notEqual(sword,initial);
 for(const [i,match] of [[1,/钻石/],[4,/钻石/],[7,/木棍/],[9,/成品 · 钻石剑/],[10,/绿宝石 × 18/]])assert.match(await name(i),match);
 await run('undo');assert.equal(await view(),initial);
 await run('redo');assert.equal(await view(),sword);
 await slot(1).click();await run('fill');
 assert.match(await name(9),/钻石剑/);
 await run('clear-all');assert.match(await name(9),/钻石剑/);assert.match(await name(10),/18/);
 await run('undo');await run('undo');assert.equal(await view(),sword);
 await p.check('#gui-auto');await p.locator('#gui-auto:enabled').waitFor();await ready();
 await slot(1).click({button:'right'});await ready();assert.match(await name(9),/空/);
 await run('undo');assert.equal(await view(),sword);
 await place(9,'block/tnt');assert.equal(await p.isChecked('#gui-auto'),false);
 await slot(1).click({button:'right'});assert.match(await name(9),/TNT/);
 await run('undo');await run('undo');assert.equal(await view(),sword);assert.ok(await p.isChecked('#gui-auto'));
 await openBook();assert.equal(await p.inputValue('#gui-query'),'钻石剑');
 await p.selectOption('#gui-group','all');await p.fill('#gui-query','oak_planks');await recipe('oak_planks').click();await ready();
 assert.match(await name(9),/橡木板 × 4/);
 await slot(0).dragTo(slot(7));await ready();assert.match(await name(9),/橡木板 × 4/);
 await openBook();await p.fill('#gui-query','炸药');await recipe('tnt').waitFor({state:'visible'});
 await p.fill('#gui-query','TNT');await recipe('tnt').click();await ready();
 assert.match(await name(9),/TNT/);assert.match(await name(0),/火药/);
 await input('bag').uncheck();assert.equal(await p.locator('[data-gslot]').count(),10);
 const cropped=await view();await input('recipeButton').uncheck();assert.notEqual(await view(),cropped);
 assert.equal(await p.locator('[data-gdo=book]').count(),0);
 await run('undo');assert.equal(await view(),cropped);await input('bag').check();
 assert.match(await name(10),/18/);
 await shot(p,'workbench-recipe');
 const edited=await view();await p.click('#gui-apply');
 const applied=()=>p.evaluate(()=>C.gameUI.image(A.selected().obj).toDataURL());
 assert.equal(await applied(),edited);
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>A.selected().obj.gui.slots[9].resource==='block/diamond_block');
 assert.equal(await applied(),initial);
 await p.keyboard.press('Control+y');await p.waitForFunction(()=>A.selected().obj.gui.slots[9].resource==='block/tnt');
 const before=requests;
 assert.ok(await p.evaluate(async()=>{
  const g=C.gameUI,d=A.selected().obj,rows=C.serialise(A.s),state=await C.restore(JSON.parse(JSON.stringify(rows)));
  const restored=state.labels.find(o=>o.uid===d.uid);if(!restored.gui.recipeButton||g.draw(restored).c.toDataURL()!==g.draw(d).c.toDataURL())return false;
  const W=C.workshop,w=W.decode(W.encode(W.create('template','工作台','',state))).data.labels.find(l=>l.uid===d.uid);
  if(!w?.gui.recipeButton)return false;
  delete restored.gui.recipeButton;restored.gui.bag=false;C.validateScene(state);
  const same=g.draw(restored).c.toDataURL();restored.gui.recipeButton=false;
  if(g.draw(restored).c.toDataURL()!==same)return false;
  restored.gui.recipeButton='yes';try{C.validateScene(state)}catch{return true}return false;
 }));
 assert.equal(requests,before,'saved slots are self-contained');
 // Reproduce a WebView2 cache returning the whole client for separate
 // ranges. Stream synthetic padding, only use verified bytes in the slices.
 const ignored=await p.evaluate(async()=>{
  const version='1.21.11',meta=window.VanillaIndex[version],orig=window.fetch;
  const url='https://piston-data.mojang.com/v1/objects/'+meta.object+'/client.jar';
  const input=await Promise.all(meta.recipes.map(async p=>new Uint8Array(await (await orig(url,{headers:{Range:'bytes='+p.start+'-'+(p.end-1)}})).arrayBuffer())));
  const totals=[];let corrupt=true;
  window.fetch=(src,args)=>{
   if(src!==url||!meta.recipes.some(p=>args.headers.Range==='bytes='+p.start+'-'+(p.end-1)))return orig(src,args);
   const row={read:0};totals.push(row);
   return Promise.resolve(new Response(new ReadableStream({
    pull(controller){
     const pos=row.read,end=Math.min(pos+65536,meta.size),chunk=new Uint8Array(end-pos);
     for(const [i,p] of meta.recipes.entries()){
      const from=Math.max(p.start,pos),to=Math.min(p.end,end);
      if(from<to){
       chunk.set(input[i].subarray(from-p.start,to-p.start),from-pos);
       if(corrupt&&i===0&&from===p.start)chunk[from-pos]^=1;
      }
     }
     row.read=end;controller.enqueue(chunk);if(end===meta.size)controller.close();
    },
    cancel(){row.cancelled=true}
   },{highWaterMark:0}),{status:200,headers:{'content-length':String(meta.size)}}));
  };
  try{
   let rejected=false;
   try{await C.vanilla.recipeData(version)}catch(e){rejected=/校验/.test(e.message)}
   if(!rejected)throw Error('a corrupt recipe range was accepted');
   corrupt=false;
   const [a,b]=await Promise.all([C.vanilla.recipeData(version),C.vanilla.recipeData(version)]);
   return {valid:a===b&&a.every((data,i)=>data.length===input[i].length&&data.every((x,k)=>x===input[i][k])),
    stopped:totals.every(t=>t.cancelled&&t.read<meta.size),
    consumed:totals.filter(t=>t.read>0).length};
  }finally{window.fetch=orig}
 });
 assert.deepEqual(ignored,{valid:true,stopped:true,consumed:2});
 // Exercise the pack dialog with another version. Only the verified JSON
 // and texture ranges are needed. Do not save or load a whole client.
 await p.evaluate(async()=>{
  const m=window.VanillaIndex['26.3'],bytes=new Uint8Array(m.size);
  const url='https://piston-data.mojang.com/v1/objects/'+m.object+'/client.jar';
  for(const {start,end} of [m,...m.models,...m.recipes]){
   const r=await fetch(url,{headers:{Range:'bytes='+start+'-'+(end-1)}});
   bytes.set(new Uint8Array(await r.arrayBuffer()),start);
  }
  window.offlineFixture=new File([bytes],'26.3.jar');
 });
 const warm=requests;fail=true;
 await click('pack');await click('import-pack');
 await p.evaluate(()=>{
  const files=new DataTransfer(),input=document.getElementById('file');
  files.items.add(window.offlineFixture);delete window.offlineFixture;
  input.files=files.files;input.dispatchEvent(new Event('change'));
 });
 await p.waitForFunction(()=>C.pack.version==='26.3'&&!C.pack.custom&&document.getElementById('busy').hidden);
 assert.ok(await p.evaluate(async()=>!!C.vanilla.models('26.3')&&(await C.gameUI.crafting.load('26.3')).recipes.has('tnt')));
 assert.equal(requests,warm,'client JAR supplies recipes without a network lookup');
 fail=false;
 const runs=await p.evaluate(async()=>{
  const out=[],G=C.gameUI,R=G.crafting;
  for(const v of C.vanilla.versions){
   if(C.pack.version!==v)await C.selectPack(v);
   await C.vanilla.pendingModels(v);
   const keys=G.inventoryItems().map(r=>r.key),source=await R.load(v),{list,find}=R.catalogue(source,keys);
   const grid=(...pairs)=>{const slots=Array.from({length:9},()=>G.stack());for(const [i,k] of pairs)slots[i]=G.stack(k);return slots};
   const expect=(b,label)=>{if(!b)throw Error(v+': '+label)};
   expect(!keys.includes('block/tnt_side'),'face texture as item');
   expect(find(grid([2,'item/diamond'],[5,'item/diamond'],[8,'item/stick']))?.key==='item/diamond_sword','shifted sword');
   expect(find(grid([3,'block/spruce_planks'],[6,'block/oak_planks']))?.count===4,'tagged sticks');
   const empty=grid();expect(!find(empty),'empty');
   const used=new Set();
   for(const recipe of list){
    const slots=R.fill(recipe),found=find(slots);
    expect(found?.key===recipe.key&&found.count===recipe.count,'round-trip '+recipe.id);
    if(recipe.shaped){
     const mirrored=slots.slice(0,9).map((_,i)=>slots[i+2-2*(i%3)]);
     expect(find(mirrored)?.key===recipe.key,'mirror '+recipe.id);
    }else expect(find(slots.slice(0,9).reverse())?.key===recipe.key,'permuted '+recipe.id);
    for(const q of slots)if(q.resource)used.add(q.resource);
   }
   for(const key of used){
    expect(C.resourcePattern.test(key),key);await C.inventoryIcons.prepare([key]);
    const image=C.inventoryIcons.icon(key);
    expect(image&&C.readPixels(image).p.some((p,n)=>n%4===3&&p>10),'no icon '+key);
   }
   out.push([v,list.length,used.size]);
  }
  return out;
 });
 assert.ok(runs.every(([,n])=>n>=900));console.log('PASS workbench PNG, ingredient matching, manual override, retry, share, old projects, mirrored patterns and recipes',runs);
});
