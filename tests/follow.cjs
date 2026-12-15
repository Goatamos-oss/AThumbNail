'use strict';
require('./editor-page.cjs')(async({p,open,click,assert,shot})=>{
 await open('P001');
 const result=await p.evaluate(async()=>{
  const w=C.workshop,canvas=C.canvas(640,360),s=C.template('P001'),bg=await C.loadBackdrop(s);
  const frame=()=>C.drawCover(canvas,s,bg,640).anchors;
  const a=frame(),f=s.fx[2],p=C.resolvedFx(f,a);
  const near=(x,y,tolerance=1.5)=>Math.abs(x-y)<=tolerance;
  const check=(ok,why)=>{if(!ok)throw Error(why)};
  check(p&&Math.abs(p.x-640)<66&&Math.abs(p.y-130)<65,'Initial focus moved');
  const plan=new Map(s.actors.map(a=>[a.id,C.planMarks(a)]));
  const q=C.resolvedFx(f,plan);
  check(near(q.x,p.x,1)&&near(q.y,p.y,12),'Backlight mismatch');
  s.actors[0].x+=70;s.actors[0].y+=18;
  const m=C.resolvedFx(f,frame());
  check(near(m.x-p.x,35)&&near(m.y-p.y,9),'Pair must follow the midpoint');
  s.actors[1].visible=false;check(!C.resolvedFx(f,frame()),'Hide linked FX when the target is hidden');
  s.actors[1].visible=true;
  const b=C.template('T005'),g=b.fx.at(-1);
  const mount=()=>C.resolvedFx(g,C.drawCover(canvas,b,bg,640).anchors);
  const u=mount();b.actors[1].hands.right.roll+=47;const v=mount();
  check(Math.abs(u.angle-v.angle)>5,'Not following the item tilt');
  b.actors[1].right='none';check(Number.isFinite(mount().x),'Empty palm fallback');
  for(const id of ['T016','T005','P001']){
   const original=C.template(id),scene=w.decode(w.encode(w.create('template','Pair','',original))).data;
   for(const [i,e] of scene.fx.entries())for(const k of ['pair','anchor','align','pairAnchor','bind'])check(e[k]===original.fx[i][k],'Missing field '+k);
  }
  const bad=structuredClone(s);bad.fx[0].pairAnchor='__proto__';
  let invalid=false;try{C.validateScene(bad)}catch{invalid=true}
  check(invalid,'Invalid anchor should be rejected');
  return [Math.round(p.x),Math.round(p.y)];
 });
 await click('look');await p.click('#properties details[data-id^="叠加效果"]>summary');
 await p.locator('[data-action=select-fx]').nth(2).click();
 const key=k=>p.locator('select[data-field="f.'+k+'"]');
 assert.equal(await key('pair').inputValue(),'actor2');
 await key('pair').selectOption('hero');await key('pairAnchor').selectOption('right');
 await p.check('[data-field="f.align"]');
 await p.waitForFunction(()=>A.s.fx[2].align&&A.frame.anchors.get('hero')?.rightTip);
 await shot(p,'follow-fx');
 const before=await p.evaluate(()=>C.resolvedFx(A.s.fx[2],A.frame.anchors));
 await key('bind').selectOption('');
 const now=await p.evaluate(()=>A.s.fx[2]);
 assert.ok(!now.bind&&!now.pair&&!now.align);
 assert.equal(Math.round(before.x),now.x);
 assert.equal(Math.round(before.y),now.y);
 await key('bind').selectOption('hero');await key('anchor').selectOption('head');
 assert.equal(await key('anchor').inputValue(),'head');
 console.log('Template, foreground/background marks, 2-point rotation, workshop, detach, hidden actor OK',result);
});
