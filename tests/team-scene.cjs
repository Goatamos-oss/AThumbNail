'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 p.setDefaultTimeout(35000);
 await p.setViewportSize({width:1366,height:768});
 await open('');await p.locator('[data-action="begin-3d"]:visible').first().click();
 await p.click('[data-action="choose-world"][data-val="orchard"]'); await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10&&!A.space.frame.live);
 await p.waitForTimeout(450);
 const pick=async (v)=>p.locator('[data-team-'+(v.startsWith('$')?'action':'mode')+'="'+v.replace('$','')+'"]:visible').first().click();
 const settle=()=>p.waitForFunction(()=>!A.space.frame.live&&A.space.presented===A.space.seq&&!A.space.raf&&!A.space.inFlight);
 await p.click('[data-shelf=team]');await pick('$overview');await settle();
 const view=p.locator('#worldview'),box=await view.boundingBox();
 const pt=async (x,z)=>p.evaluate(([x,z])=>{const d=A.space,q=C.projectPoint(d.frame.cam,[x,10,z]);return [q.x/1280,q.y/720]},[x,z]).then(([u,v])=>[box.x+box.width*u,box.y+box.height*v]);
 const paint=async(a,b=a)=>{await p.mouse.move(...await pt(...a));await p.mouse.down();await p.mouse.move(...await pt(...b),{steps:10});await p.mouse.up();await p.waitForTimeout(180)};
 const select=(key,value)=>p.locator('[data-team-setting="'+key+'"]').selectOption(value);
 const groups=()=>p.evaluate(()=>structuredClone(A.space?.teams||A.s.background.view.teams));
 const update=async(k,v)=>p.locator('[data-team-setting="'+k+'"]').evaluate((el,n)=>{
  el.value=n;for(const ev of ['input','change'])el.dispatchEvent(new Event(ev,{bubbles:true}));
 },v);
 await pick('rows');await paint([119.5,20.5],[135.5,24.5]);
 const initial=await groups();assert.equal(initial.length,1);assert.equal(initial[0].points.length,85);
 await pick('$new');await pick('ring');await paint([127.5,15.5],[131.5,15.5]);
 const two=await groups();assert.equal(two.length,2);assert(two[1].points.length>12);assert.equal(two[1].follow,'path');
 await p.keyboard.press('Control+z');await settle();assert.deepEqual(await groups(),initial);
 await p.keyboard.press('Control+y');await settle();assert.deepEqual(await groups(),two);
 // Switching the shot or moving either team must not turn them toward
 // the viewer. Reciprocal targeting is one undoable operation.
 await select('follow','team');await pick('$face-both');
 const opposed=await groups();
 assert.equal(opposed[0].targetId,opposed[1].id);assert.equal(opposed[1].targetId,opposed[0].id);
 assert.ok(await p.evaluate(()=>{
  const d=A.space,[a,b]=structuredClone(d.teams),view={teams:[a,b],cam:d.frame.cam,stage:d.stands};
  const towards=t=>{
   const at=C.teamTarget(t,view);
   return t.points.every(p=>{
    const r=C.memberLook(t,p,at).heading*Math.PI/180;
    return Math.sin(r)*(at[0]-p[0])+Math.cos(r)*(at[2]-p[2])>0;
   });
  };
  const at=C.teamTarget(a,view);
  for(const p of b.points)p[0]+=4;
  return C.validWorldTeams(view.teams)&&towards(a)&&towards(b)&&Math.abs(C.teamTarget(a,view)[0]-at[0]-4)<1e-6;
 }));
 await p.keyboard.press('Control+z');await settle();
 assert.equal((await groups())[0].follow,two[0].follow);
 await p.keyboard.press('Control+y');await settle();
 assert.deepEqual(await groups(),opposed);
 await select('follow','actor');await select('pose','run');
 await p.click('[data-team-panel="appearance"] summary');await select('left','item/shield');
 await p.waitForFunction(()=>A.space.teams[1].left==='item/shield');
 const facing=await p.evaluate(()=>{
  const d=A.space,t=d.teams[1],at=C.teamTarget(t,{stage:d.stands});
  return t.points.every(p=>{
   const a=C.memberLook(t,p,at).heading*Math.PI/180;
   return Math.sin(a)*(at[0]-p[0])+Math.cos(a)*(at[2]-p[2])>0;
  });
 });
 assert(facing);
 await p.click('[data-team-panel="variation"] summary');
 await update('jitter',10);
 await p.click('[data-team-setting="shiftPose"]');
 await pick('$seed');
 await p.click('[data-team-panel="saved"] summary');
 await pick('$save');
 await p.click('[data-team-panel="saved"] summary');
 await shot(p,'crowd-teams');
 const first='[data-team-id="'+initial[0].id+'"] ';
 await p.click(first+'[data-team-action=switch]');await p.click(first+'[data-team-action=lock]');
 const locked=await groups();assert(locked[0].locked);
 await paint([123.5,17.5]);
 assert.deepEqual(await groups(),locked);
 await p.click(first+'[data-team-action=lock]');
 await p.click(first+'[data-team-action=hide]');assert.equal((await groups())[0].visible,false);
 await p.click(first+'[data-team-action=hide]');
 await pick('$new');
 const draft=p.locator('.team-row').last();
 const pending=await draft.getAttribute('data-team-id');
 await p.locator('[data-team-setting=name]').fill('近卫');
 await p.locator('[data-team-setting=name]').press('Tab');
 await p.click(first+'[data-team-action=switch]');
 await draft.locator('[data-team-action=hide]').click();
 assert.equal((await groups())[0].visible,true);
 await draft.locator('[data-team-action=hide]').click();
 await draft.locator('[data-team-action=switch]').click();
 assert.equal(await draft.getAttribute('data-team-id'),pending);
 assert.equal(await p.locator('[data-team-setting=name]').inputValue(),'近卫');
 await pick('route');
 await update('lanes',2);
 await paint([119.5,13.5],[119.5,18.5]);
 const three=await groups();assert.equal(three.length,3);assert(three[2].points.length>=6);assert.equal(three[2].follow,'path');
 await p.click('[data-team-panel=saved] summary');await pick('$load');
 await p.waitForFunction(()=>A.space.teams[2].left==='item/shield');
 assert.deepEqual((await groups())[2].points,three[2].points);
 await pick('brush');await update('radius',0);
 await paint([118.5,20.5]);
 assert.equal((await groups())[2].points.length,three[2].points.length+1);
 await pick('erase');await paint([118.5,20.5]);assert.equal((await groups())[2].points.length,three[2].points.length);
 // A pending draft survives switching. Copying/moving is all-or-nothing.
 const original=await groups();
 await pick('copy');await paint([136.5,15.5]);
 const copied=await groups();
 assert.equal(copied.length,4);assert.deepEqual(copied.slice(0,3),original);
 assert.equal(copied[3].points.length,original[2].points.length);
 await pick('move');await paint([119.5,15.5]);
 assert.deepEqual(await groups(),copied,'cannot overlap an existing formation');
 await pick('move');await paint([134.5,15.5]);
 const moved=await groups();
 assert.notDeepEqual(moved[3].points,copied[3].points);
 await pick('$clear');assert.equal((await groups())[3].points.length,0);
 await pick('$delete');assert.deepEqual(await groups(),original);
 await p.click('[data-team-id="'+pending+'"] [data-team-action=switch]');
 // Escape cancels an entire brush gesture.
 await pick('brush');await update('radius',2);
 const pre=await groups();
 await p.mouse.move(...await pt(136.5,17.5));await p.mouse.down();await p.mouse.move(...await pt(137.5,19.5));await p.keyboard.press('Escape');await p.mouse.up();
 assert.deepEqual(await groups(),pre);
 await pick('pick');
 const xy=await p.evaluate(()=>{
  const d=A.space,id=d.teams[2].id;
  for(let y=150;y<710;y+=2)for(let x=20;x<1260;x+=2)if(d.teamHits.at(x,y)?.id===id)return [x/1280,y/720];
 });
 assert(xy);
 await p.mouse.click(box.x+xy[0]*box.width,box.y+xy[1]*box.height);
 assert.deepEqual(await p.evaluate(()=>[A.space.stands.length,A.space.draft.actors.at(-1).left]),[2,'item/shield']);
 assert.equal((await groups())[2].points.length,three[2].points.length-1);
 await p.keyboard.press('Control+z');await settle();
 assert.deepEqual(await groups(),pre);
 await p.keyboard.press('Control+y');await settle();
 const last=await groups();
 await p.selectOption('#world-output','1280');
 const [download]=await Promise.all([p.waitForEvent('download'),p.locator('[data-action=save-view]:visible').first().click()]);
 const png=await require('node:fs/promises').readFile(await download.path());
 assert.equal(png.readUInt32BE(16),1280);
 await p.click('#accept-view');await p.waitForFunction(()=>!A.space&&A.s.background.view?.teams?.length&&A.frame?.boxes.length);
 assert.deepEqual(await groups(),last);
 const actual=await p.evaluate(async b64=>{
  const restored=await C.restore(C.serialise(A.s,true));
  C.validateScene(restored);
  const render=async s=>{
   const c=C.canvas(1280,720);C.drawCover(c,s,await C.loadBackdrop(s));
   return new Uint32Array(c.getContext('2d').getImageData(0,0,1280,720).data.buffer);
  };
  const a=await render(A.s),b=await render(restored);
  delete restored.background.view.teams;
  const c=await render(restored);
  let different=0,reopen=0;
  for(let i=0;i<a.length;i++){if(a[i]!==b[i])reopen++;if(a[i]!==c[i])different++}
  const ref=new Image();ref.src='data:image/png;base64,'+b64;await ref.decode();
  const pix=new Uint32Array(C.readPixels(ref).p.buffer);
  return {different,reopen,exported:a.length===pix.length&&a.every((v,i)=>pix[i]===v)};
 },png.toString('base64'));
 assert.ok(actual.exported,'3D PNG matches the 2D canvas');
 console.log('Saved file pixel check',actual);assert(actual.different>10000);assert.equal(actual.reopen,0);
 await shot(p,'crowd-canvas');
 await p.click('#reframe');await p.waitForFunction(()=>A.space?.frame?.pic&&!A.space.frame.live);
 assert.deepEqual(await groups(),last);
 console.log('PASS 3D multi-team paint, erase, target, promote, undo/redo, outfits, depth, round-trip and reframe');
});
