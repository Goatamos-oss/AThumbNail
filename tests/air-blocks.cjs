'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 const press=name=>p.locator('[data-action="'+name+'"]:visible').first().click({timeout:4500});
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.frame&&f.presented===f.seq&&f.frame.pic.width===f.quality.width(false)});
 const move=async(x,y)=>{const b=await p.locator('#worldview').boundingBox();await p.mouse.move(b.x+x*b.width,b.y+y*b.height)};
 const tap=async(x,y)=>{await move(x,y);await p.mouse.down();await p.mouse.up()};
 await open('');await press('begin-3d');await p.click('[data-action="choose-world"][data-val=orchard]');
 await p.waitForFunction(()=>A.space?.stands.length===1&&A.space.frame?.cam.distance<10);await ready();
 await p.click('[data-shelf=block]');await p.click('[data-add="block/stone"]');await p.waitForFunction(()=>f.draft.labels.length===1);
 await tap(.5,.8);await ready();

 await p.click('#stand-copy');await ready();
 const [x,y]=await p.evaluate(()=>{
  const p=f.stands[1],at=p.at.map((v,i)=>v-f.data.origin[i]);at[1]+=.55;const q=C.projectPoint(f.frame.cam,at);
  return [q.x/1280,q.y/720]});
 await move(x,y);await shot(p,'neighbour-preview');await tap(x,y);
 await ready();await shot(p,'neighbour-result');
 assert.equal(await p.evaluate(()=>f.stands.length),3);
 const [b1,b2]=await p.evaluate(()=>f.stands.slice(1));assert.deepEqual(b2.at,[b1.at[0],b1.at[1],b1.at[2]-1]);
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>f.stands.length===2);await ready();
 const before=await p.evaluate(async()=>{
  const block=f.stands[1]; block.raise=7;f.opt.at[1]+=7;
  f.opt.distance=4;f.opt.elevation=16;f.opt.at[1]-=.34;
  f.render();return block.at;
 });
 await ready();
 const here=await p.evaluate(()=>{
  const v=f.hitBoxes.find(t=>t.uid===f.stands[1].id);
  const foot=C.projectPoint(f.frame.cam,f.stands[1].at);
  if(!v||foot.y<720)throw Error('require airborne selection '+JSON.stringify({foot,v:!!v}));
  return [v.x/1280,v.y/720];
 });
 await shot(p,'float-before');
 await move(...here);await p.mouse.down();await move(here[0]+.21,here[1]);await p.mouse.up();await ready();await shot(p,'float-drag');
 const after=await p.evaluate(()=>f.stands);console.log('floating',before,after[1].at,after[0].at);assert.notDeepEqual(after[1].at,before);
 assert.equal(after[1].at[1],before[1]);assert.equal(after[1].raise,7);assert.equal(after[0].on,after[1].id);
 await p.keyboard.press('Control+z');await ready();assert.deepEqual(await p.evaluate(()=>f.stands[1].at),before);
 await move(...here);await p.mouse.down();await move(here[0]-.20,here[1]);await p.keyboard.press('Escape');await p.mouse.up();await ready();
 assert.deepEqual(await p.evaluate(()=>f.stands[1].at),before);console.log('air ok');
});
