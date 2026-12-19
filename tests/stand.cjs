'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 const press=name=>p.locator('[data-action="'+name+'"]:visible').first().click();
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.frame&&f.presented===f.seq&&f.frame.pic.width===f.quality.width(false)});
 const move=async(x,y)=>{
  const b=await p.locator('#worldview').boundingBox();await p.mouse.move(b.x+x*b.width,b.y+y*b.height);
 };
 const check=async(height)=>{
  const [a,b]=await p.evaluate(()=>f.stands);
  assert.equal(a.on,b.id);
  assert.deepEqual(a.at,[b.at[0],b.at[1]+height,b.at[2]]);
  return b.at;
 };
 await open('');await press('begin-3d');
 await p.click('[data-action="choose-world"][data-val=orchard]');
 await p.waitForFunction(()=>A.space?.stands.length===1&&A.space.frame?.cam.distance<10);await ready();
 await p.click('[data-shelf=block]');await p.click('#build-prop');await p.click('[data-add="block/stone"]');
 await p.waitForFunction(()=>f.draft.labels.length===1);
 await move(.5,.8);await p.mouse.down();await p.mouse.up();
 await check(1);
 await p.selectOption('[data-setting=blockCut]','lower');
 const old=await check(.5);
 await p.locator('[data-entry]').first().click();if(!await p.isVisible('#stand-frame'))await p.click('#lens [data-section=framing] summary');
 await p.click('#stand-frame');await ready();
 await shot(p,'on-stone');
 await move(.576,.92);await p.mouse.down();await move(.20,.82);await p.mouse.up();
 const next=await check(.5);
 assert.notDeepEqual(old,next);
 await p.selectOption('[data-setting=blockCut]','upper');await check(1);
 await p.locator('[data-entry]').first().click();if(!await p.isVisible('#stand-frame'))await p.click('#lens [data-section=framing] summary');
 await p.click('#stand-frame');await ready();
 await shot(p,'on-upper');
 await p.selectOption('#world-output','1280');await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&document.getElementById('busy').hidden);
 await p.evaluate(async()=>{
  C.validateScene(A.s);
  const s=await C.restore(C.serialise(A.s,true)),b=s.background;
  for(const x of [b.view.origin,...b.view.stage.map(v=>v.at)])x[0]+=150000;
  C.validateScene(s);
  const [a,base]=b.view.stage;
  if(a.on!==base.id||base.cut!=='upper')throw Error('Lost support');
  C.releaseDetached(s);
 });
 await press('space');await ready();await check(1);
 await p.locator('[data-entry]').nth(1).click();await p.click('#stand-detach');
 const [a]=await p.evaluate(()=>f.stands);
 assert.equal(a.on,undefined);assert.deepEqual(a.at,next);
 console.log('Stands OK · lower, upper, full block · anchored move · reopen · large coordinates · release');
});
