'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 p.setDefaultTimeout(20000);
 await open('F056');
 await p.click('#properties [data-id="受击变红"] summary');
 await p.check('[data-field="a.hurt"]');
 await p.waitForSelector('[data-field="a.hurtFrame"]');
 const pixels=await p.evaluate(()=>{
  const a=C.blankActor();Object.assign(a,{pose:'ready',right:'item/diamond_pickaxe',armor:C.armorSet('diamond'),hurtStrength:64});
  const render=o=>C.actorRender({...a,...o},340,C.defaultLight).alpha;
  const base=render({}),strong=render({hurt:true}),late=render({hurt:true,hurtFrame:9}),skin=render({hurt:true,hurtArmor:false});
  let red=0,fade=0,per=0,shape=0;
  for(let i=0;i<base.length;i+=4){
   if(base[i+3]!==strong[i+3])shape++;
   if(base[i+3]>200&&strong[i]>base[i]+22&&strong[i+1]<base[i+1]-22)red++;
   if(base[i+3]>200&&late[i]>base[i]+22&&late[i+1]<base[i+1]-22)fade++;
   if(skin[i]!==base[i])per++;
  }
  const state=structuredClone(A.s);
  C.validateScene(state);state.actors[0].hurtFrame=20;
  let failed=false;try{C.validateScene(state)}catch{failed=true}
  return {enabled:A.actor().hurt,red,fade,shape,per,failed,prop:C.hurtMix({...a,hurt:true},{prop:true})};
 });
 console.log(pixels);
 assert(pixels.red>1000&&pixels.fade<pixels.red*.1&&pixels.per<pixels.red&&pixels.shape===0&&pixels.failed&&pixels.enabled&&pixels.prop===0);
 await shot(p,'hit-red-2d');
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>!A.actor().hurt);
 
 await p.evaluate(()=>A.run('begin-3d'));
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.frame?.pic&&!f.frame.live&&
  f.presented===f.seq&&!f.inFlight&&!f.loading});
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);await ready();
 await p.click('#lens [data-section="hurt"] summary');
 await p.selectOption('[data-setting="hurt"]','yes');
 await p.waitForFunction(()=>f.draft.actors[0].hurt);
 await ready();
 const value=await p.evaluate(()=>{
  const v=f.motionCast.plan(f.frame.cam,f.frame.light,f.frame.lamp).data.vertices;
  let high=0;for(let i=8;i<v.length;i+=9)high=Math.max(high,v[i]%1);
  return high;
 });
 assert(value>.09&&value<.13);
 await shot(p,'hit-red-3d');
 await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.view);
 assert(await p.evaluate(()=>A.s.actors[0].hurt));
 console.log('Hit overlay: skin, equipment exclusion, held props, fade, hardware layout, 2D, undo and project OK');
});
