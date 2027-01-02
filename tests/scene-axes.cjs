'use strict';
// Web and packaged builds share the editor. Exercise actual hit targets and a real scene.
require('./editor-page.cjs')(async({p,open,assert})=>{
 await p.setViewportSize({width:1480,height:910});
 await open('');
 await p.locator('[data-action="begin-3d"]:visible').first().click();
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);
 const idle=()=>p.waitForFunction(()=>A.space?.frame?.pic&&!A.space.frame.live&&A.space.presented===A.space.seq&&!A.space.inFlight&&!A.space.loading);
 await idle();
 const inspect=()=>p.evaluate(()=>{
  const d=A.space;
  const a=d.draft.actors.find(a=>a.id===d.staging.id())||d.draft.labels.find(a=>a.uid===d.staging.id());
  const node=document.querySelector('.scene-axis-tool svg>g');
  const actor=d.stands.find(s=>s.id===d.staging.id());
  return {pane:d.pane,pose:[a?.rotation,a?.angle,a?.modelRoll],id:d.staging.id(),actor,n:node?.querySelectorAll('[data-drag]').length,at:node?.getAttribute('transform'),busy:d.staging.busy(),c:d.frame.cam.pitch}
 });
 const state=inspect;
 const button=(k)=>p.locator('[data-stage-tool='+k+']');

 const image=()=>p.evaluate(()=>document.getElementById('worldview').toDataURL());
 const art=await image();
 await button('adjust').click();await p.waitForTimeout(320);
 assert((await image())===art,'Guides must be outside the image');
 const pos=async k=>p.evaluate(k=>{
  const n=document.querySelector('.scene-axis-tool [data-drag=axis-'+k+']');
  if(!n)throw Error('missing '+k);
  const at=n.querySelector('.axis-badge,.axis-center')||n.querySelector('.axis-line'),b=at.getBoundingClientRect();
  let x=b.x+b.width/2,y=b.y+b.height/2;
  if(k[0]==='r'&&!n.classList.contains('scrub-axis')){
    const angle=({rx:-.78,ry:-.72,rz:-.83})[k];
    x+=Math.cos(angle)*b.width*.5;y+=Math.sin(angle)*b.height*.5;
  }
  return [x,y,document.elementFromPoint(x,y)?.closest('[data-drag]')?.dataset.drag];
 },k);
 const move=async(k,dx,dy,f=false,cancel=false)=>{
  const [x,y,hit]=await pos(k);assert.equal(hit,'axis-'+k);
  await p.mouse.move(x,y);await p.mouse.down();if(f)await p.keyboard.down('Shift');
  await p.mouse.move(x+dx,y+dy,{steps:5});
  if(f)await p.keyboard.up('Shift');
  if(cancel)await p.keyboard.press('Escape');
  await p.mouse.up();await p.waitForTimeout(240);return state();
 };

 const hero=await state();assert.equal(hero.n,7);
 const rotate=()=>p.click('#stage-tools [data-axis-mode=rotate]');
 await rotate();
 const yaw=await move('ry',45,0);
 assert.equal(yaw.at,hero.at);assert.notEqual(yaw.actor.heading,hero.actor.heading);
 let fine=await move('rx',80,0,true);assert(Math.abs(Math.abs(fine.actor.tilt-(yaw.actor.tilt||0))-2)<.11,'fine');
 let reset=await move('rz',65,1,false,true);assert.deepEqual(reset.pose,fine.pose);assert.equal(reset.busy,false);
 let rolled=await move('rz',34,0);assert.notDeepEqual(rolled.pose,reset.pose);
 await p.click('#stage-tools [data-axis-mode=move]');
 for(let [k,x,y] of [['tx',22,0],['ty',0,-21],['tz',-14,17],['xy',32,-22]]){
  const a=await state();let b=await move(k,x,y);
  let diff=a.actor.at.map((v,i)=>+(b.actor.at[i]-v).toFixed(4));assert(diff.some(Boolean));
  if(k!=='xy')assert.equal(diff.filter(Boolean).length,1);
  const restore=await move(k,x,y,false,true);assert.deepEqual(restore.actor.at,b.actor.at);
 }
 await p.click('#stage-tools [data-axis-mode=scale]');
 const big=await move('scale',25,25);assert(big.actor.height>hero.actor.height);
 await button('select').click();assert(!await p.locator('.scene-axis-tool [data-drag]').count());
 const b=await p.locator('#worldview').boundingBox();
 const data=await p.evaluate(()=>{
  const t=document.createElement('canvas');t.width=500;t.height=140;
  const g=t.getContext('2d');g.fillStyle='#ffffff';g.fillRect(0,0,t.width,t.height);
  g.fillStyle='#167966';g.font='bold 38px Arial';g.fillText('AThumbNail',30,70);g.fillRect(30,89,432,7);
  return t.toDataURL().split(',')[1];
 });
 const choice=p.waitForEvent('filechooser');
 await p.click('[data-panel-image]:visible');
 await (await choice).setFiles({name:'panel.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
 await p.waitForFunction(()=>A.space.draft.labels.some(a=>a.id==='file'));
 await p.mouse.click(b.x+b.width*.76,b.y+b.height*.8);
 await idle();await button('adjust').click();
 await p.click('#stage-tools [data-axis-mode=all]');
 const picture=await state();
 assert.equal(picture.n,7);
 await move('ty',0,-80);
 const before=await state();
 await p.click('#stage-tools [data-axis-mode=rotate]');
 const rotated=await move('rz',24,8);assert.equal(rotated.at,before.at);assert.notEqual(rotated.pose[1],before.pose[1]);
 await button('select').click();
 await p.evaluate(()=>{window.f=A.space});await require('./model-robot.cjs')(p);
 await p.mouse.click(b.x+b.width*.24,b.y+b.height*.84);await idle();
 await button('adjust').click();let m=await state();
 assert.equal(m.n,3);
 const turn=await move('rz',20,1);assert.equal(turn.at,m.at);
 assert.notEqual(turn.pose[2],m.pose[2]);
 await p.keyboard.press('Escape');
 assert.equal(await p.locator('#stage-tools .axis-strip').count(),0);await button('adjust').click();
 for(const width of [1280,1024,920,1480]){
  await p.setViewportSize({width,height:820});await p.waitForTimeout(410);
  const ui=await p.evaluate(()=>{const q=document.querySelector('#stage-tools').parentElement;return [q.clientWidth,q.scrollWidth,q.children[0].innerText]});
  assert(ui[0]+1>=ui[1],'toolbar overflow '+width);
 }
 console.log('3D tools · actor, image, rig · axes and fine rotation · narrow screens');
});
