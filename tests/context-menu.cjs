'use strict';
// Edge can dispatch contextmenu on a HUD control or the element under
// the released cursor, even when the drag began on the 3D canvas.
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('');
 await p.click('[data-action="begin-3d"]');
 await p.click('[data-action="choose-world"][data-val=orchard]');
 await p.waitForFunction(()=>A.space?.frame&&!A.space.loading);
 await p.evaluate(()=>{
  window.menus=[];
  document.addEventListener('contextmenu',e=>menus.push([e.target.id,e.defaultPrevented]));
 });
 const loc=p.locator('#worldview'),rect=await loc.boundingBox();
 const before=await p.evaluate(()=>A.space.opt.angle);
 const start={x:rect.x+rect.width*.4,y:rect.y+rect.height*.44};
 const dial=await p.locator('#fly-rate').boundingBox();
 await p.mouse.move(start.x,start.y);
 await p.mouse.down({button:'right'});
 await p.mouse.move(dial.x+6,dial.y+6,{steps:4});
 await p.mouse.up({button:'right'});
 const turned=await p.evaluate(()=>[A.space.opt.angle,A.space.opt.fly,document.querySelector('#worldview').classList.contains('turning')]);
 assert.notEqual(turned[0],before);
 assert.deepEqual(turned.slice(1),[true,false]);
 await p.locator('#fly-rate').click({button:'right'});
 const result=await p.evaluate(()=>{
  const menu=el=>!el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2}));
  const targets=['#worldview','.worldpic','#stand-markers','#fly-mode','#stage','#photo'];
  const prevent=targets.map(selector=>[selector,menu(document.querySelector(selector))]);
  const box=document.createElement('div');
  box.innerHTML='<input type="search"><textarea></textarea><div contenteditable="true"><b>Copy</b></div><a href="#help">Help</a>';
  document.body.appendChild(box);
  const allow=[box.firstElementChild,box.children[1],box.querySelector('b'),box.lastElementChild].map(el=>menu(el));
  const press=el=>el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:2,pointerId:70}));
  press(document.querySelector('.worldpic'));
  box.firstElementChild.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,button:2,pointerId:70}));
  const dragged=menu(box.firstElementChild);
  press(box.firstElementChild);
  const paste=menu(box.firstElementChild);
  box.remove();
  return {prevent,allow,dragged,paste,actual:menus.slice(0,2)};
 });
 assert.equal(result.actual.length,2);
 assert.deepEqual(result.actual.map(q=>q[1]),[true,true],JSON.stringify(result.actual));
 for(const [target,prevented] of result.prevent)assert(prevented,target);
 assert.deepEqual(result.allow,[false,false,false,false]);
 assert.equal(result.dragged,true);assert.equal(result.paste,false);
 console.log('Right drag still turns. Browser menus suppressed on canvas, HUD and drag release. Input, paste and link menus preserved.');
});
