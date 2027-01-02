'use strict';
require('./editor-page.cjs')(async({p,open,assert})=>{
await p.setViewportSize({width:1480,height:910});
await open('F056');if(await p.locator('#modal').isVisible())await p.keyboard.press('Escape');
await p.evaluate(()=>{A.selectObject(A.s.actors[0].id);A.directPick=true;A.refresh(true)});
await p.click('[data-action=canvas-adjust]',{timeout:3500});
await p.waitForTimeout(320);
const state=()=>p.evaluate(()=>{
 const a=A.actor(),w=document.querySelector('#surface').getBoundingClientRect().width;
 return {x:a.x,y:a.y,yaw:a.yaw,pitch:a.pitch,rotation:a.rotation,size:a.size,c:C.planMarks(a).center,w,mode:A.adjusting(),n:document.querySelectorAll('.axis-grip').length}
});
const pos=async k=>p.evaluate(k=>{
 const n=document.querySelector('[data-drag=axis-'+k+']');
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
const before=await state();assert.equal(before.n,7);
const after=await move('tx',65,9);assert(Math.abs(after.x-before.x-65*1280/before.w)<2);assert.equal(before.y,after.y);
await p.keyboard.press('Control+z');await p.waitForTimeout(470);
assert.equal((await state()).x,before.x);
const fine=await move('ty',5,80,true);assert.equal(fine.x,before.x);assert(fine.y>before.y&&fine.y<before.y+4);
let prev=fine;
for(const [k,prop,dx,dy] of [['tz','size',-21,19],['ry','yaw',-14,18],['rx','pitch',19,33],['rz','rotation',19,27]]){
 const a=await move(k,dx,dy);
 assert.notEqual(a[prop],prev[prop]);
 assert(Math.hypot(...a.c.map((v,i)=>v-prev.c[i]))<1);
 prev=a;
}
const rr=await move('xy',30,-23,false,true);
assert.equal(rr.x,prev.x);assert.equal(rr.y,prev.y);
const mode=async k=>{await p.click('[data-axis-mode='+k+']',{timeout:2100});await p.waitForTimeout(140)};
await mode('rotate');
assert.equal((await state()).n,3);

const pivot=(await state()).c;
for(const [k,prop] of [['rx','pitch'],['ry','yaw'],['rz','rotation']]){
 const b=await state(),a=await move(k,22,15);assert(Math.abs(a[prop]-b[prop]-22)<.16,k+' '+a[prop]+' '+b[prop]);
 assert(Math.hypot(...a.c.map((v,i)=>v-pivot[i]))<.035);
}
await mode('move');assert.equal((await state()).n,3);
await mode('scale');assert.equal((await state()).n,1);
const q=await state(),z=await move('scale',35,23);assert(z.size>q.size);
await mode('all');assert.equal((await state()).n,7);

await p.keyboard.press('Escape');await p.waitForTimeout(200);
assert.equal((await state()).mode,false);
await p.click('[data-action=canvas-adjust]');await p.click('[data-action=canvas-pose]');await p.waitForTimeout(175);
assert.equal((await state()).mode,false);
await p.click('[data-action=canvas-select]');await p.click('[data-action=canvas-adjust]');
for(const [width,height] of [[1366,730],[1024,768],[768,1024],[390,844]]){
 await p.setViewportSize({width,height});await p.waitForTimeout(270);
 const ok=await p.evaluate(()=>{
  const strip=document.querySelector('#canvas-tools .axis-strip'),s=document.getElementById('stage').getBoundingClientRect();
  const b=strip.getBoundingClientRect();
  return b.left>=s.left-3&&b.right<=s.right+3&&[...strip.children].every(t=>parseInt(getComputedStyle(t).fontSize)>=11&&t.offsetWidth>=30);
 });
 assert(ok,'Transform modes fit '+width);
}
console.log('Canvas axes · independent rotation · fine motion · fixed pivot · cancellation · modes and narrow screens');
});
