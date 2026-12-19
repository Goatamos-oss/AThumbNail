'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 const press=k=>p.locator('[data-action="'+k+'"]:visible').first().click();
 const hand=async side=>p.locator('[data-action=hand][data-val='+side+']:visible').first().click();
 const pick=key=>p.locator('[data-action=choose-item][data-val="'+key+'"]').click();
 await open('F001');
 const lights=await p.evaluate(async()=>{
  const keys=['lantern','soul_lantern','copper_lantern','exposed_copper_lantern','weathered_copper_lantern','oxidized_copper_lantern'];
  const lamp=async key=>{
   await C.prepareItems([key]);
   const a=C.blankActor('test','Steve');
   Object.assign(a,{right:key,pose:'light',yaw:330});
   C.fitHand(a,'right');
   return [330,291].map(yaw=>C.actorRender({...a,yaw},160,{...C.defaultLight,skipProjection:true}).img.toDataURL());
  };
  const checks=[],results=new Set();
  for(const key of keys){
   const item=await lamp('item/'+key),block=await lamp('block/'+key);
   checks.push(item.every((img,j)=>img===block[j]));
   results.add(item[0]);
  }
  for(const key of ['sea_lantern','jack_o_lantern'])results.add((await lamp('block/'+key))[0]);
  return {checks,unique:results.size};
 });
 assert.deepEqual(lights,{checks:[true,true,true,true,true,true],unique:8});
 await p.click('[data-action=player-view][data-val=gear]');await hand('right');
 await p.fill('#item-q','紫晶重锤');
 await p.waitForFunction(()=>{
  const c=document.querySelector('[data-val=amethyst] canvas');
  return c?.getContext('2d').getImageData(0,0,c.width,c.height).data.some(n=>n);
 });
 await pick('amethyst');await p.waitForSelector('#modal',{state:'hidden'});
 await p.click('#properties [data-action=pose][data-val=together]');
 await p.waitForTimeout(450);await shot(p,'props-2d');
 const check=await p.evaluate(()=>{
  const a=structuredClone(A.actor()),W=C.workshop;
  const role=W.decode(W.encode(W.create('character','Profile','',C.captureCharacter(a,'Profile'))));
  const t=W.decode(W.encode(W.create('template','Test','',A.s))).data.actors[0];
  const pic=(a,yaw)=>C.actorRender({...a,yaw},280,{...C.defaultLight,skipProjection:true}).img.toDataURL();
  const views=new Set([0,90,180,270].map(y=>pic(a,y)));
  return [a.right,a.pose,views.size,role.data.look.hands.right.amethyst3d,t.hands.right.amethyst3d,pic(a,330)===pic(t,330)];
 });
 assert.deepEqual(check,['item/mace','together',4,true,true,true]);
 await hand('right');await p.fill('#item-q','mace');await pick('item/mace');
 await p.waitForFunction(()=>!A.actor().hands.right.amethyst3d);
 await p.click('#desk-more');await press('new-document');await press('begin-3d');await p.click('[data-action="choose-world"][data-val="orchard"]');
 await p.waitForFunction(()=>A.space?.frame?.cam.distance<10&&A.space?.stands.length&&!A.space.loading);
 await hand('left');await pick('amethyst');await p.waitForSelector('#modal',{state:'hidden'});
 const after=()=>p.evaluate(()=>A.space.draft.actors[0].hands.left.amethyst3d);
 assert.equal(await after(),true);await press('space-undo');assert.equal(await after(),undefined);
 await press('space-redo');assert.equal(await after(),true);
 await hand('right');await p.fill('#item-q','apple');await pick('item/apple');await p.waitForSelector('#modal',{state:'hidden'});
 assert.equal(await p.evaluate(()=>A.space.draft.actors[0].right),'item/apple');
 console.log('Editable 3D prop, all four sides, vanilla switch, pose, character + template, both hands in 3D passed');
});
