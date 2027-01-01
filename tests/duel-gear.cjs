'use strict';
require('./editor-page.cjs')(async({p,open,assert})=>{
 await open('F056');
 const result=await p.evaluate(async()=>{
  const src=A.s,r=C.serialise(src,true),s=await C.restore(r),a=s.actors[1];
  await C.prepareActors(s);
  const bg=await C.loadBackdrop(s);
  function shot(){
   const c=C.canvas(640,360);
   C.drawCover(c,s,bg,640);
   return c.toDataURL();
  }
  const original=shot(),stable=shot()===original;
  const grain=s.light.grain;
  s.light.grain=0;const texture=shot()!==original;
  s.light.grain=grain;
  const d=s.labels[0];
  d.layerShadow=false;const ink=shot()!==original;
  d.layerShadow=true;
  const strap=a.hands[['left','right'].find(k=>a[k]==='item/shield')];
  const blade=a.hands[['left','right'].find(k=>a[k]?.endsWith('_sword'))];
  if(!strap?.armStrap||!blade?.bladeCore)throw Error('F056 must include the cuff and an illuminated sword');
  strap.armStrap=false;const shield=shot()!==original;strap.armStrap=true;
  blade.bladeCore=0;const core=shot()!==original;
  const canvas=C.canvas(80,80),g=canvas.getContext('2d'),block=C.canvas(6,7);
  block.getContext('2d').fillRect(0,0,6,7);
  C.drawCutout(g,{layerShadow:true,inkOpacity:100,inkX:9,inkY:5,inkBlur:0,inkColor:'#ff0000'},2,block,10,10);
  const pixel=(x,y)=>Array.from(g.getImageData(x,y,1,1).data);
  const samples=[pixel(28,20),pixel(21,15),g.shadowOffsetX,g.shadowBlur];
  const rejected=[];
  for(const [type,patch] of [['arm',{armStrap:'no'}],['arm',{bladeCore:101}],['body',{duelGear:1}],['body',{duelColor:'blue'}],['light',{grain:101}],['label',{inkBlur:103}],['label',{inkX:-201}]]){
   const q=structuredClone(r),state=q.project;
   Object.assign({arm:state.actors[1].hands.left,body:state.actors[1],light:state.light,label:state.labels[0]}[type],patch);
   try{await C.restore(q)}catch{rejected.push(Object.keys(patch)[0])}
  }
  C.setSkin(a,{skin:s.actors[0].skin});
  return {stable,texture,ink,shield,core,samples,rejected,wearing:a.uniform||a.duelGear};
 });
 for(const k of ['stable','texture','ink','shield','core'])assert.ok(result[k],k);
 assert.equal(result.wearing,false);
 assert.equal(result.rejected.length,7,result.rejected.join(','));
 assert.deepEqual(result.samples,[[255,0,0,255],[0,0,0,0],0,0]);
 const toggle=async key=>{
  const control=p.locator('#properties input[data-field="'+key+'"]').first();
  await control.evaluate(el=>{for(let d=el.closest('details');d;d=d.parentElement.closest('details'))d.open=true});
  await control.click();
 };
 await p.evaluate(()=>A.run('select',A.s.labels[0].uid));
 await toggle('o.layerShadow');
 assert.equal(await p.evaluate(()=>A.s.labels[0].layerShadow),false);
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>A.s.labels[0].layerShadow);
 await p.evaluate(()=>A.run('select',A.s.actors[1].id));
 await toggle('a.layerShadow');
 await p.waitForSelector('#properties [data-field="a.inkBlur"]',{state:'attached'});
 await p.evaluate(()=>A.run('look'));
 assert.equal(await p.locator('#properties [data-field="l.grain"]').count()>0,true);
 console.log('Straight shield arm, gear swap, blade core, repeatable film grain, layer shadows, undo and project validation passed');
});
