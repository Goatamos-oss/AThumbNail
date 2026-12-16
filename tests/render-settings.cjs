'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 p.setDefaultTimeout(30000);
 await open('');
 await p.locator('[data-action="begin-3d"]:visible').first().click();
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.frame?.pic&&!f.frame.live&&
  f.presented===f.seq&&!f.inFlight&&!f.loading});
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);await ready();
 const opts=()=>p.evaluate(()=>({editor:f.previewProfile,output:f.outputProfile,dirty:f.history.dirty(),res:f.frame.pic.width}));
 const start=await opts();
 assert.equal(start.editor.mode,'balanced');assert(start.editor.keepPeople);
 await p.click('#render-open');await p.click('[data-mode=quality]');await ready();
 assert.equal(await p.evaluate(()=>f.quality.width(true)),start.res);
 await p.click('[data-mode=fast]');await ready();
 await p.selectOption('[data-render=distance]','16');await ready();
 await p.locator('[data-render=contact]').uncheck();await ready();
 await p.locator('[data-render=fog]').uncheck();await ready();
 const fast=await opts();
 assert.deepEqual(fast.output,start.output);
 assert(!fast.editor.contact&&!fast.editor.cast);
 assert.equal(fast.res,.75*start.res);
 assert.equal(await p.evaluate(()=>f.quality.width(true)),start.res/2);
 assert.equal(fast.dirty,false);
 const test=await p.evaluate(()=>{
  const v=C.sceneDraft(f,f.frame.cam,f.frame.light),a=f.draft.actors[0],p=f.stands[0];
  const far={...p,at:C.unprojectPoint(v.cam,640,360,120).map((x,i)=>x+v.origin[i])};
  const check=()=>C.stageIncluded(v,a,far),kept=check();
  v.render={...v.render,keepPeople:false};const culled=check();
  v.objects={[p.id]:{keep:true}};const pinned=check();
  return [kept,culled,pinned,Math.max(...f.frame.pic.depth.filter((_,i)=>i%6===0)),v.light.haze];
 });
 assert.deepEqual(test.slice(0,3),[true,false,true]);assert(test[3]<=16);assert.equal(test[4],0);
 // Hide a light for only one camera. It must not leak into the saved 2D
 // composition or follow the editor's lighting switches.
 const lights=await p.evaluate(()=>{
  const a=C.labelLayer('resource-icon',{resource:'block/glowstone',solid:true});
  const s={...f,stands:[{...f.stands[0],id:a.uid}],draft:{...f.draft,labels:[a]},
   objects:{[a.uid]:{except:['cam-a']}},previewProfile:{...f.previewProfile,environment:true},
   cameras:{active:()=>'cam-a'}};
  const power=(edit={},save=false)=>C.sceneDraft({...s,...edit},f.frame.cam,f.frame.light,save).embers?.[0]?.[3]||0;
  return [power(),power({},true),power({delivery:true,outputID:'cam-a'}),power({delivery:true,outputID:'cam-b'}),
   power({previewProfile:{environment:false},outputID:'cam-b'},true),power({outputProfile:{environment:false},outputID:'cam-b'},true)];
 });
 assert.deepEqual(lights,[.68,0,0,.68,.68,0]);
 await shot(p,'render-settings');
 await p.click('[data-rp=output]');await p.selectOption('[data-render=quality]','standard');
 assert.equal((await opts()).output.quality,'standard');await p.keyboard.press('Control+z');await ready();
 assert.equal((await opts()).output.quality,'high');
 assert.deepEqual((await opts()).editor,fast.editor);
 await p.selectOption('[data-render=resolution]','1280');await p.click('[data-rp=close]');
 await p.click('#accept-view');await p.waitForFunction(()=>!A.space&&A.s.background.view);
 const capture=await p.evaluate(()=>{const v=A.s.background.view;
  C.validateScene(A.s);const map=C.stageDepth(A.s.background);
  return [v.render,v.width,v.light.haze,v.light.far||0,v.working||false,map.depth.some(z=>z>16)]});
 assert.deepEqual(capture,[start.output,1280,await p.evaluate(()=>A.s.background.view.tune.fog/100),0,false,true]);
 console.log('Independent editor, shot resolution, clipping, effects, retain people, output depth and undo',capture);
});
