'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 p.on('pageerror',e=>console.error(e.message));
 await open('F056');
 const key=k=>p.keyboard.press(k);
 const get=fn=>p.evaluate(fn);
 const row=k=>'#layer-rows [data-layer-row="'+k+'"]';
 const click=(k,what='pick',options)=>p.click(row(k)+' [data-layer-do='+what+']',options);
 const selectMany=async(k,l)=>{await click(k);await click(l,'pick',{modifiers:['Control']})};
 const pixels=()=>get(()=>C.exportCanvas(A.s,A.background,480).toDataURL());
 const positions=()=>get(()=>C.layers.objects(A.s).map(v=>[v.x,v.y]));
 const wait=()=>p.waitForFunction(()=>!!A.frame&&!A.space&&document.getElementById('busy').hidden);
 const undo=async()=>{await key('Control+z');await wait()};
 await get(async()=>{
  const s=C.emptyProject(false);
  s.actors.push(C.blankActor('hero','左侧','steve'),C.blankActor('second','右侧','alex'));
  Object.assign(s.actors[0],{x:315,y:633,size:470});
  Object.assign(s.actors[1],{x:969,y:633,size:470});
  s.labels=[C.labelLayer('particle-crit',{x:625,y:207,width:212,uid:'crit',particleSize:.28})];
  s.fx=[C.fxLayer(C.template('F056').fx[0].id,{x:637,y:543,uid:'lamp',width:280})];
  await A.replace(s);
 });
 const canvas=()=>p.locator('#surface').boundingBox();
 const bounds=await canvas();
 const orig=await pixels();
 await p.click('#layer-open');
 const menu=async(s,k)=>{await p.click(s,{button:'right'});await p.click('[data-layer-command="'+k+'"]')};
 await menu(row('hero'),'hide-others');
 assert.deepEqual(await get(()=>[A.s.actors[0].visible,A.s.actors[1].visible,A.s.background.layerHidden]),[true,false,true]);
 await menu(row('hero'),'hide-others');
 assert.equal(await pixels(),orig);
 await menu('#track [data-action=select][data-val=hero]','lock-others');
 assert.deepEqual(await get(()=>['hero','second','lamp','crit','bg'].map(k=>A.locked(k))),[false,true,true,true,true]);
 await menu(row('second'),'unlock-all');
 assert.equal(await get(()=>A.locked('second')),false);
 await p.click(row('hero'),{button:'right'});await key('Escape');
 assert.equal(await p.locator('.layer-menu').count(),0);
 assert.deepEqual(await canvas(),bounds,'tree should not move main canvas');
 await selectMany('hero','second');
 assert.equal(await get(()=>A.chosen().length),2);
 await key('Control+g');
 const g=await get(()=>A.layerFolder);assert(g);
 assert.equal(await pixels()===orig,true,'grouping must not affect the render');
 await key('F2');await p.fill('#layer-title','对战 · 人物');await key('Enter');
 assert.equal(await get(()=>A.s.layerGroups[0].name),'对战 · 人物');
 await click(g,'expand');assert(!await p.locator(row('hero')).count());
 assert.equal(await pixels()===orig,true);
 await click(g,'expand');
 await click('hero','locked');
 assert.deepEqual(await get(()=>[A.locked('hero'),A.locked('second')]),[true,false]);
 const alt={modifiers:['Alt']};
 await click('second','locked',alt);
 assert(await get(()=>A.locked('crit')&&!A.locked('second')));
 await click('second','locked',alt);
 assert(await get(()=>!A.locked('crit')&&A.locked('hero')&&!A.locked('second')));
 await click(g,'locked');assert.equal(await get(()=>A.locked('second')),true);
 await click('second');
 assert.equal(await get(()=>!!document.querySelector('#properties [data-field]:enabled')),false);
 const saved=await positions();await key('ArrowRight');await key('Delete');
 assert.deepEqual(await positions(),saved);
 await click(g,'locked');
 assert.deepEqual(await get(()=>[A.locked('hero'),A.locked('second')]),[true,false]);
 await click('hero','locked');
 await click('hero','hidden');
 const one=await pixels();assert(one!==orig);
 await click(g,'hidden');assert(await pixels()!==one);
 await click(g,'hidden');assert(await pixels()===one,'restore child eye');
 await click('hero','hidden');assert(await pixels()===orig);
 await click(g);
 await key('Shift+ArrowRight');assert.deepEqual(await positions(),saved.map(([x,y],i)=>[i<2?x+10:x,y]));
 await undo();assert.deepEqual(await positions(),saved);
 await key('l');await key('Delete');assert.deepEqual(await positions(),saved);
 await key('l');await click('crit','pick',{modifiers:['Control']});await key('Control+g');
 const outer=await get(()=>A.layerFolder);assert(outer&&outer!==g);
 assert.deepEqual(await get(()=>A.s.layerGroups[1].items),[g,'crit']);
 await p.click('#layer-tree [data-layer-do=effects]');
 await click('lamp','pick',{modifiers:['Control']});
 await key('Control+g');
 const all=await get(()=>A.layerFolder);
 assert.equal(await get(()=>A.s.layerGroups.length),3);
 await shot(p,'layer-groups');
 await key('ArrowRight');assert.deepEqual(await positions(),saved.map(([x,y])=>[x+1,y]));
 await key('Control+d');
 assert.deepEqual(await get(()=>[A.s.actors.length,A.s.labels.length,A.s.fx.length,A.s.layerGroups.length,C.layers.valid(A.s)]),[4,2,2,6,true]);
 await undo();assert.equal(await get(()=>A.s.layerGroups.length),3);
 await click(all);
 const result=await get(async()=>{
  const data=C.serialise(A.s,true),copy=await C.restore(data),W=C.workshop;
  const portable=W.decode(W.encode(W.publicCopy(copy,'Folders').recipe)).data;
  const incoming=structuredClone(copy);
  incoming.layerGroups[0].locked=true;
  for(const mode of ['keep','add']){
   const merged=C.applyForeground(copy,incoming,mode);
   const model=C.layers.index(merged),newFolder=merged.layerGroups.at(-3);
   if(!newFolder.locked||model.leaves(newFolder.id).length!==model.leaves(copy.layerGroups[0].id).length&&mode==='add'||
      !C.layers.valid(merged)||merged.layerGroups.length!==(mode==='add'?6:3))throw Error('Lost template folders in '+mode);
   if(mode==='add'&&model.leaves(newFolder.id).some(k=>C.layers.objects(copy).some(o=>(o.uid||o.id)===k)))throw Error('Reused ID');
  }
  const invalid=[];
  for(const edit of [
   gs=>gs[0].items.push('missing'),
   gs=>gs[0].items.push(gs[2].id),
   gs=>gs[1].items.push('hero'),
   gs=>gs[0].name='<input>',
   gs=>gs[1].locked=1,
   gs=>gs[0].hidden='yes',
   gs=>gs.push({...gs[0]}),
  ]){
   const bad=structuredClone(data);edit(bad.project.layerGroups);
   try{await C.restore(bad);invalid.push(true)}catch{invalid.push(false)}
  }
  return [copy.layerGroups[0].name,portable.layerGroups.length,JSON.stringify(portable).includes('对战 · 人物'),invalid.some(Boolean)];
 });
 assert.deepEqual(result,['对战 · 人物',3,false,false]);
 await key('Control+Shift+g');
 assert.equal(await get(()=>A.s.layerGroups.length),2);
 await click('lamp','locked');
 await click('lamp');
 await key('Delete');assert.equal(await get(()=>A.s.fx.length),1);
 await key('l');await key('Delete');assert.equal(await get(()=>A.s.fx.length),0);
 await undo();assert.equal(await get(()=>A.s.fx.length),1);
 await click(outer);await key('Control+Shift+g');
 await p.dragAndDrop(row('crit')+' .lt-name',row(g)+' .lt-name');
 assert.equal(await get(()=>A.s.layerGroups[0].items.includes('crit')),true);
 await click('crit');await p.selectOption('#layer-move','root');
 assert.equal(await get(()=>A.s.layerGroups[0].items.includes('crit')),false);
 const sweep=async (start,end)=>{
  const pt=async k=>{const b=await p.locator(row(k)+' [data-layer-do=locked]').boundingBox();return[b.x+b.width/2,b.y+b.height/2]};
  await p.mouse.move(...await pt(start));await p.mouse.down();
  await p.mouse.move(...await pt(end),{steps:10});await p.mouse.up();
 };
 await sweep('hero','second');assert.equal(await get(()=>A.locked('hero')&&A.locked('second')),true);
 await undo();assert.equal(await get(()=>A.locked('hero')||A.locked('second')),false);
 await click('bg');
 const b=await canvas(),target=await get(()=>{
  const q=A.frame.boxes.find(v=>v.uid==='hero');return [q.x,q.y];
 });
 const [x,y]=[b.x+b.width*target[0]/1280,b.y+b.height*target[1]/720];
 const before=await positions();
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+42,y+10,{steps:5});await p.mouse.up();
 const after=await positions();
 assert(after[0][0]!==before[0][0]);
 assert.equal(after[1][0]-before[1][0],after[0][0]-before[0][0]);
 await p.mouse.dblclick(x+42,y+10);
 assert.deepEqual(await get(()=>A.chosen()),['hero']);
 await click(g);await key('Delete');
 assert.equal(await get(()=>A.s.actors.length===0&&!A.s.layerGroups),true);
 await undo();assert.equal(await get(()=>A.s.actors.length===2&&A.s.layerGroups.length===1),true);
 await p.fill('#layer-filter','人物');
 assert(await p.isVisible(row(g)));assert(!await p.isVisible(row('crit')));
 await key('Escape');await p.click('#layer-tree [data-layer-do=close]');assert.deepEqual(await canvas(),bounds);
 await get(()=>{
  const lamp=A.s.fx[0];
  A.change(()=>A.s.fx.push({...lamp,uid:'flare',x:326,y:387}));
  A.setPicks([lamp.uid,'flare']);A.run('layer-group');
 });
 const grip=p.locator('[data-drag=slide-group]');
 await grip.waitFor({state:'visible'});
 const startFx=await positions(),control=await grip.boundingBox();
 await p.mouse.move(control.x+control.width/2,control.y+control.height/2);await p.mouse.down();
 await p.mouse.move(control.x+55,control.y+24,{steps:4});await p.mouse.up();
 const stopFx=await positions();
 assert.notEqual(stopFx.at(-1)[0],startFx.at(-1)[0]);
 assert.equal(stopFx.at(-2)[0]-startFx.at(-2)[0],stopFx.at(-1)[0]-startFx.at(-1)[0]);
 await undo();assert.deepEqual(await positions(),startFx);
 if(await p.isVisible('#layer-tree'))await p.click('#layer-tree [data-layer-do=close]');
 await p.setViewportSize({width:390,height:844});
 await p.click('#layer-mobile');assert(await p.isVisible('#layer-tree'));
 await shot(p,'layer-phone');
 assert(await get(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log('PASS nested groups, eye and lock inheritance, stroke undo, canvas move, direct edit, shortcuts, effects, copy, project and public file, malformed groups, phone');
});
