'use strict';
require('./editor-page.cjs')(async({p,open,click,assert,shot})=>{
 await open('F015');
 const waitFrame=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const pen=k=>p.click('[data-pen="'+k+'"]');
 const begin=async()=>{await click('advanced');await waitFrame()};
 const count=async()=>p.innerText('#pen-counter');
 const capture=async()=>p.evaluate(()=>JSON.stringify(A.s));
 const prev=await capture();
 await begin();
 const rect=await p.locator('#pen-canvas').boundingBox();
 const scale=Math.min(rect.width/1280,rect.height/720),x=rect.x+rect.width/2,y=rect.y+rect.height/2;
 const xy=(u,v)=>[x+(u-640)*scale,y+(v-360)*scale];
 const drag=async(a,b)=>{
  await p.mouse.move(...xy(...a));await p.mouse.down();
  await p.mouse.move(...xy(...b),{steps:5});await p.mouse.up();await waitFrame();
 };
 const pt=async(u,v)=>{await p.mouse.click(...xy(u,v));await waitFrame()};
 // Preview a temporary rectangle and dismiss it without touching history.
 await pen('rect');await drag([280,300],[1000,620]);await p.keyboard.press('Escape');
 assert.equal(await capture(),prev);
 await begin();await pt(416,471);await drag([648,446],[718,422]);await pt(922,470);await pt(922,693);await pt(416,693);
 await pt(416,471);assert.equal(await count(),'1 条 · 5 点');
 assert.ok(await p.locator('[data-pen="finish"]').isDisabled());
 await pt(648,446);await p.check('#pen-tint');await waitFrame();await shot(p,'advanced-curve');
 await p.keyboard.down('Alt');await drag([718,422],[736,462]);await p.keyboard.up('Alt');
 await pt(922,540);assert.equal(await count(),'1 条 · 6 点');
 await p.keyboard.press('Backspace');assert.equal(await count(),'1 条 · 5 点');
 await pen('undo');assert.equal(await count(),'1 条 · 6 点');
 await pen('redo');assert.equal(await count(),'1 条 · 5 点');
 await pen('oval');await drag([750,535],[820,621]);assert.equal(await count(),'2 条 · 9 点');
 await p.check('#pen-invert');await p.uncheck('#pen-invert');
 await p.click('#pen-feather');await p.keyboard.press('Home');await p.keyboard.press('ArrowRight');
 assert.equal(await p.innerText('#pen-radius'),'0.5 px');
 await pen('zoom-in');await waitFrame();assert.match(await p.innerText('#pen-scale'),/140/);await pen('fit');
 await pen('compare');await waitFrame();await pen('compare');
 assert.equal(await capture(),prev);
 await p.click('#pen-apply');await waitFrame();
 const mask=await p.evaluate(()=>A.actor().mask);
 assert.equal(mask.mode,'pen');assert.equal(mask.parts.length,1);assert.equal(mask.feather,.5);
 assert.ok(mask.handles[1][0]<-65&&mask.handles[1][2]>80);
 const checked=await p.evaluate(async()=>{
  const state=await C.restore(JSON.parse(JSON.stringify(C.serialise(A.s,true))));
  const hero=state.actors[0],m=hero.mask;
  const alpha=(canvas,x,y)=>canvas.getContext('2d').getImageData(x,y,1,1).data[3];
  const layer=C.exportCanvas(state,A.background,1280,hero.id);
  const pixels=[alpha(layer,640,300),alpha(layer,640,580)];
  const hit=[[640,300],[640,580],[785,580]].map(pt=>C.maskedAt(m,...pt));
  const invert=C.exportCanvas({...state,actors:[{...hero,mask:{...m,invert:true}}]},A.background,640,hero.id);
  const bad=[];
  for(const fix of [m=>m.handles.pop(),m=>m.parts[0].points[0][0]=1300,m=>m.feather=101,m=>m.parts.push(null),m=>m.handles[0][0]=Infinity]){
   const data=structuredClone(C.serialise(state,true));fix(data.project.actors[0].mask);
   try{await C.restore(data);bad.push(false)}catch{bad.push(true)}
  }
  return [m,pixels,hit,[alpha(invert,320,150),alpha(invert,320,290)],bad];
 });
 assert.deepEqual(checked,[mask,[255,0],[false,true,false],[0,255],[true,true,true,true,true]]);
 await click('undo');await waitFrame();assert.equal(await capture(),prev);
 await click('redo');await waitFrame();await begin();
 assert.equal(await count(),'2 条 · 9 点');
 await p.selectOption('#pen-target','1');await pen('rect');await drag([220,401],[555,670]);
 await p.click('#pen-apply');await waitFrame();
 assert.equal(await p.evaluate(()=>A.s.actors.filter(a=>a.mask).length),2);
 await click('undo');await waitFrame();assert.equal(await p.evaluate(()=>A.s.actors.filter(a=>a.mask).length),1);
 await p.setViewportSize({width:1024,height:660});await begin();await waitFrame();await shot(p,'advanced-compact');
 assert.ok(await p.evaluate(()=>document.getElementById('pen-canvas').offsetHeight>250));
 await p.keyboard.press('Escape');
 const math=await p.evaluate(()=>{
  const path=C.pen.shape([290,100],[925,600],true),m={mode:'pen',enabled:true,invert:false,...path};
  const sample=()=>Array.from({length:64*36},(_,i)=>C.maskedAt(m,i%64*20+1,Math.floor(i/64)*20+1));
  const old=sample();C.pen.insert(path,1,.3712);
  const diff=sample().filter((v,i)=>v!==old[i]).length;
  const soft=[];
  for(const k of [1,2,3])for(const inverted of [false,true]){
   const c=C.canvas(320*k,250*k),g=c.getContext('2d');g.scale(k,k);
   C.paintMasked(g,{mode:'pen',feather:12,invert:inverted,...C.pen.shape([160,0],[530,515])},ctx=>{ctx.fillStyle='red';ctx.fillRect(0,0,320,250)});
   soft.push([98,148,160,172,210].map(v=>g.getImageData(k*v,100*k,1,1).data[3]));
  }
  return {diff,soft};
 });
 assert.ok(math.diff<=1,JSON.stringify(math));
 for(const [i,arr] of math.soft.entries()){
  const [a,b,c,d,e]=i%2?[...arr].reverse():arr;
  assert.ok(a>250&&b>180&&b<245&&c>=105&&c<=145&&d<72&&d>12&&e<5,JSON.stringify(math.soft));
 }
 await p.evaluate(()=>{A.s.actors[0].mask={enabled:true,invert:false,mode:'edge',points:[[60,408],[750,408]]};A.selectObject(A.s.actors[0].id);A.refresh()});
 const simple=await capture();await begin();await p.click('#pen-apply');assert.equal(await capture(),simple);
 console.log('Pen masks: cancel, change, insert, handles, hole, invert, zoom, edge conversion, export, feather, validation and undo passed');
});
