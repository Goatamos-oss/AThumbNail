'use strict';
const fs=require('node:fs/promises');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('F001');
 const menu=async()=>{
  await p.evaluate(()=>A.run('open-title3d'));
  await p.waitForSelector('#t3-text');await p.waitForFunction(()=>A.$('t3-board').width>300);
 };
 const apply=()=>p.click('[data-t3-do=apply]');
 const list=()=>p.evaluate(()=>A.s.labels.filter(l=>l.title3d));
 await menu();
 const box=await p.locator('#t3-board').boundingBox();
 await p.mouse.move(box.x+90,box.y+90);await p.mouse.down();
 await p.mouse.move(box.x+190,box.y+134,{steps:4});await p.mouse.up();
 const slider=k=>p.locator('[data-t3-slider='+k+']');
 assert.equal(await slider('yaw').inputValue(),'22');
 assert.equal(await slider('pitch').inputValue(),'9');
 await p.click('[data-t3-do=front]');
 assert.equal(await slider('yaw').inputValue(),'0');
 await p.locator('#t3-board').press('Shift+ArrowLeft');
 assert.equal(await slider('yaw').inputValue(),'-10');
 await p.click('[data-t3-do=return]');
 await p.fill('#t3-text','   ');assert(await p.isDisabled('[data-t3-do=apply]'));
 await p.fill('#t3-text','极冰 PRO');await p.click('[data-t3-paint=tide]');
 await p.selectOption('#t3-font','heavy');
 assert.equal(await p.inputValue('#t3-tile'),'packed_ice');
 const [file]=await Promise.all([p.waitForEvent('download'),p.click('[data-t3-do=png]')]);
 const b64=(await fs.readFile(await file.path())).toString('base64');
 const png=await p.evaluate(async code=>{
  const img=new Image();img.src='data:image/png;base64,'+code;await img.decode();
  const {p}=C.readPixels(img);
  let on=0,off=0;
  for(let i=3;i<p.length;i+=4){on+=p[i]===255;off+=!p[i]}
  return [img.width,img.height,on,off];
 },b64);
 assert(png[0]>=3000&&png[2]>10000&&png[3]>10000);
 await shot(p,'web-3d-title');
 await apply();
 const [first]=await list();
 assert.equal(first.text,'极冰 PRO');assert.equal(first.title3d.tile,'packed_ice');
 assert.equal(first.titleFont,'heavy');
 // Re-open the same layer. Escape must opt out of all draft changes.
 await menu();
 assert(await p.isChecked('#t3-replace'));
 await p.fill('#t3-text','DO NOT KEEP');await p.keyboard.press('Escape');
 assert.deepEqual(await list(),[first]);
 await menu();await p.fill('#t3-text','BLOCKS');await p.selectOption('#t3-font','brick');
 await p.click('[data-t3-paint=honey]');await slider('depth').press('End');
 await p.setViewportSize({width:390,height:844});
 await p.waitForTimeout(120);
 assert(await p.evaluate(()=>{
  const m=A.$('modal-body'),el=A.$('title3d');
  return m.scrollWidth<=m.clientWidth+1&&el.scrollWidth<=el.clientWidth+1;
 }),'phone layout has no horizontal scroll');
 await shot(p,'web-3d-title-phone');
 const cdp=await p.context().newCDPSession(p);
 await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
 const current=await p.locator('#t3-board').boundingBox();
 const drag=async(type,x=80)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:current.x+x,y:current.y+72,id:1}]});
 await drag('touchStart');await drag('touchMove',120);await drag('touchMove',180);await drag('touchEnd');
 await p.waitForFunction(()=>+document.querySelector('[data-t3-slider=yaw]').value>14);
 await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false});await cdp.detach();
 await apply();
 await p.setViewportSize({width:1470,height:905});
 const [second]=await list();
 assert.equal((await list()).length,1);assert.equal(second.uid,first.uid);assert.equal(second.title3d.depth,90);
 assert.equal(second.x,first.x);assert.equal(second.y,first.y);assert.equal(second.width,first.width);
 await p.keyboard.press('Control+z');assert.deepEqual(await list(),[first]);
 await p.keyboard.press('Control+y');assert.deepEqual(await list(),[second]);
 const saved=await p.evaluate(async()=>{
  const d=A.s.labels.find(l=>l.title3d),T=C.type3D;
  const layer=C.workshop.textStyle(d),src=C.labelImage(d,782);
  const copy=JSON.parse(JSON.stringify(C.serialise(A.s)));
  const reopened=await C.restore(copy);C.validateScene(reopened);
  const title=reopened.labels.find(l=>l.title3d);
  const img=T.render(title,768);
  const equivalent=img.toDataURL()===T.render(d,768).toDataURL();
  const flat=structuredClone(d);flat.title3d.depth=0;
  const diff=src.toDataURL()!==C.labelImage(flat,782).toDataURL();
  const invalid=[];
  for(const patch of [{depth:-1},{pitch:66},{yaw:99},{mix:101},{tile:'unknown'},{bevel:'3'},{beta:5}]){
   const s=structuredClone(reopened);Object.assign(s.labels.find(l=>l.title3d).title3d,patch);
   try{C.validateScene(s);invalid.push(patch)}catch{}
  }
  const rows=Object.keys(T.presets).map(k=>T.render(T.paint(T.start('AB'),k),300).toDataURL());
  const nonce=T.start('O');Object.assign(nonce.title3d,{yaw:0,pitch:0,bank:0});
  const ring=T.render(nonce,500),g=ring.getContext('2d'),hole=g.getImageData(ring.width/2,ring.height/2,1,1).data[3];
  C.releaseDetached(reopened);
  return [layer.title3d,title.title3d,equivalent,diff,invalid,new Set(rows).size,hole];
 });
 assert.deepEqual(saved,[second.title3d,second.title3d,true,true,[],6,0]);
 console.log('3D title: draft, lens, mobile, PNG, history, styles, invalid input, holes and project round trip passed',png);
});
