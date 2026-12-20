'use strict';
const path=require('node:path');
require('./editor-page.cjs')(async({p,open,shot,assert,click})=>{
 await open('T005');
 p.setDefaultTimeout(8500);
 await p.evaluate(async()=>{
  const d=C.labelLayer('gui-double',{x:470,y:375,width:482,angle:-9,flip:false});
  d.gui.title='';d.gui.bag=false;
  const items=['golden_sword','diamond_sword','iron_sword','netherite_sword','golden_axe','diamond_axe'];
  d.gui.slots=d.gui.slots.map((v,i)=>i<54?C.gameUI.stack('item/'+items[(i+Math.floor(i/9))%6]):v);
  await C.gameUI.prepare([d]);A.addLabel(d);
 });
 const button=(op,id='')=>p.locator('#properties [data-action="'+op+'"][data-val="'+id+'"]');
 const openPanel=async()=>{
  const summary=button('plane-set','left').locator('xpath=ancestor::details[1]/summary');
  if(!await button('plane-set','left').isVisible())await summary.click();
 };
 const plane=()=>p.evaluate(()=>structuredClone(A.selected().obj.floatPanel));
 const ready=()=>p.waitForFunction(()=>A.frame.boxes.some(b=>b.uid===A.selection&&b.panel));
 const handle=p.locator('[data-drag=plane-1]');
 await openPanel();await button('plane-set','left').click();await ready();await handle.waitFor();
 const before=await plane();
 const start=await handle.boundingBox(),x=start.x+start.width/2,y=start.y+start.height/2;
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+19,y+22,{steps:6});await p.mouse.up();
 const edited=await plane();
 assert.notDeepEqual(edited,before);
 assert.equal(edited.points[6],before.points[6]);
 assert(edited.points[2]>before.points[2]&&edited.points[3]>before.points[3]);
 await shot(p,'hovering');
 await click('undo');assert.deepEqual(await plane(),before);
 await click('redo');assert.deepEqual(await plane(),edited);await ready();
 const info=await p.evaluate(async()=>{
  const d=A.selected().obj,b=A.frame.boxes.find(b=>b.uid===d.uid),P=C.floatPlanes;
  const c=C.labelPNG(d,872),raw=C.readPixels(c);
  const o=d.floatPanel,inputs=Object.values(P.presets);
  const corners=inputs.every(p=>{
   const [a,b,c,d,e,f,g,h,j]=P.inverse(p);
   return [0,1,2,3].every(k=>{
    const x=p[2*k],y=p[2*k+1],D=g*x+h*y+j;
    return Math.abs((a*x+b*y+c)/D-Number(k===1||k===2))<1e-8&&Math.abs((d*x+e*y+f)/D-Number(k>1))<1e-8;
   });
  });
  const s=await C.restore(structuredClone(C.serialise(A.s)));
  const z=s.labels.find(t=>t.uid===d.uid),copy=C.labelPNG(z,872);
  const bad=structuredClone(s),lab=bad.labels.find(t=>t.uid===d.uid);
  lab.floatPanel.points.fill(0);
  let invalid=false;try{C.validateScene(bad)}catch{invalid=true}
  const cover=C.template('F001');cover.labels.push(structuredClone(d));
  const wk=C.workshop.create('template','UI','',cover);
  return [C.pickAt([b],b.x,b.y)?.uid===d.uid,!!C.pickAt([b],b.x-.48*b.w,b.y-.39*b.h),corners,
   c.toDataURL()===copy.toDataURL(),raw.p[3],raw.p.some((v,i)=>i%4===3&&v===255),invalid,
   wk.data.labels.at(-1).floatPanel.points.join()===o.points.join()];
 });
 assert.deepEqual(info,[true,false,true,true,0,true,true,true]);
 const hit=await p.evaluate(()=>{
  const b=document.querySelector('#edit-pins').getBoundingClientRect(),d=A.selected().obj;
  return [b.x+b.width*d.x/1280,b.y+b.height*d.y/720];
 });
 await p.mouse.dblclick(...hit);await p.waitForSelector('#gui-apply:enabled');
 await p.click('[data-gslot="0"]');await p.click('[data-gitem="item/diamond"]');
 await p.click('#gui-apply:enabled');await p.waitForSelector('#gui-apply',{state:'detached'});
 assert.equal(await p.evaluate(()=>A.selected().obj.gui.slots[0].resource),'item/diamond');
 assert.deepEqual(await plane(),edited);
 await openPanel();await button('plane-clear').click();assert.equal(await plane(),undefined);
 const chooser=p.waitForEvent('filechooser');await p.evaluate(()=>A.run('image-label'));
 await (await chooser).setFiles(path.join(__dirname,'../site/art/ice-rush.webp'));
 await button('picture-style','card').click();
 await openPanel();await button('plane-set','right').click();await ready();
 await p.evaluate(()=>A.change(()=>Object.assign(A.selected().obj,{flip:true,angle:18})));
 await shot(p,'card-tilt');
 assert(await p.evaluate(()=>{
  const d=A.selected().obj,c=C.labelPNG(d,768);
  return d.picture.radius>0&&C.readPixels(c).p.some((v,i)=>i%4===3&&v>125);
 }));
 console.log('Projective GUI/image corners, alpha picking, convexity, editing slots, workshop, undo and PNG round trip passed');
});
