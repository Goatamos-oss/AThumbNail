'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 p.setDefaultTimeout(59000);
 await open('W034');
 // Reviewed W034 already includes brush strokes. Begin this brush-undo
 // exercise from a blank layer, without touching the saved template.
 await p.evaluate(()=>A.change(()=>{delete A.actor().relight}));
 const core=await p.evaluate(()=>{
  const brush={mode:'light',color:'#e8bcff',size:6,power:92,soft:50,points:[-3,-24,3,-8]};
  const invalid=Object.entries({mode:'bad',color:'red',size:30,power:-.1,soft:300,extra:1}).filter(([k,v])=>C.relight.valid([{...brush,[k]:v}]));
  for(const points of [[],[0],[1,NaN],[0,-513],Array(8194).fill(1)])if(C.relight.valid([{...brush,points}]))invalid.push('points');
  if(C.relight.valid(Array(97).fill(brush)))invalid.push('count');
  const j=C.coverJobs(A.s,640)[0],sprite=C.actorRender(j.a,j.height,j.light);
  const base=C.readPixels(sprite.img).p;
  const cache=C.actorKey(j.a,j.height,j.light)===C.actorKey({...j.a,relight:[brush]},j.height,j.light);
  const check=img=>{
   const p=C.readPixels(img).p;
   let delta=0,n=0,alpha=0,holes=0;
   for(let i=0;i<p.length;i+=4){
    if(base[i+3]!==p[i+3])alpha++;
    if(p[i]!==base[i]||p[i+1]!==base[i+1]||p[i+2]!==base[i+2]){
     n++;if(!base[i+3])holes++;
     for(let k=0;k<3;k++)delta+=p[i+k]-base[i+k];
    }
   }
   return {delta,n,alpha,holes};
  };
  const apply=mode=>check(C.relight.paint(sprite,[{...brush,mode}]).img);
  const off=check(C.relight.paint(sprite,[brush,{...brush,size:16,power:100,soft:0,mode:'erase'}]).img);
  const soft=apply('light'),dark=apply('shade'),tint=apply('tint');
  const dab=check(C.relight.paint(sprite,[{...brush,points:[0,-19]}]).img);
  return {cache,invalid,off,soft,dark,tint,dab,unchanged:check(sprite.img)};
 });
 assert.deepEqual(core.invalid,[]);assert(core.cache);assert.equal(core.unchanged.n,0);
 for(const t of [core.soft,core.dark,core.tint,core.dab]){
  assert(t.n>110&&t.alpha===0&&t.holes===0,JSON.stringify(t));
 }
 assert(core.soft.delta>0&&core.dark.delta<0&&core.off.n<core.soft.n*.02,JSON.stringify(core));
 const button='#properties [data-action=relight]';
 const start=async()=>{
  await p.evaluate(()=>A.run('look'));
  if(!await p.isVisible(button))await p.click('#properties details[data-id=一键打光] > summary');
  await p.click(button);await p.waitForTimeout(230);
 };
 const state=()=>p.evaluate(()=>A.actor().relight?.length||0);
 const canvas=p.locator('#brush-image'),hash=()=>canvas.evaluate(c=>c.toDataURL());
 const line=async (x0,y0,x1,y1)=>{
  const b=await canvas.boundingBox();
  await p.mouse.move(b.x+x0*b.width,b.y+y0*b.height);
  await p.mouse.down();await p.mouse.move(b.x+x1*b.width,b.y+y1*b.height,{steps:12});await p.mouse.up();
  await p.waitForTimeout(110);
 };
 await start();
 const original=await hash();
 await p.click('[data-dye="#6de9ff"]');
 await line(.497,.132,.49,.314);
 const first=await hash();assert(first!==original);assert.equal(await state(),0);
 await p.keyboard.press('Control+z');await p.waitForTimeout(90);assert(await hash()===original);
 await p.keyboard.press('Control+y');await p.waitForTimeout(90);assert(await hash()===first);
 await p.click('#brush-in');assert.equal(await p.textContent('#brush-fit'),'150%');
 const b=await canvas.boundingBox();await p.mouse.move(b.x+b.width/2,b.y+b.height/2);
 await p.mouse.down({button:'right'});await p.mouse.move(b.x+b.width*.64,b.y+b.height*.56,{steps:3});await p.mouse.up({button:'right'});
 await p.click('#brush-fit');await p.waitForTimeout(100);assert(await hash()===first);
 await p.keyboard.press('Escape');await p.waitForSelector('#brush-dialog',{state:'detached'});assert.equal(await state(),0);
 await start();
 await p.click('[data-dye="#6de9ff"]');
 await line(.496,.07,.682,.12);
 await p.click('[data-brush=tint]');await line(.59,.3,.51,.52);
 await shot(p,'brush-strokes');
 await p.click('#brush-scene');await p.waitForTimeout(350);await shot(p,'brush-scene');
 await p.click('#brush-apply');await p.waitForSelector('#brush-dialog',{state:'detached'});
 assert.equal(await state(),2);
 const saved=await p.evaluate(async()=>{
  const s=structuredClone(A.s),a=s.actors[0];
  a.rotation=17;a.x+=82;a.size*=.92;
  const file=JSON.parse(JSON.stringify(C.serialise(s,true)));
  const reload=await C.restore(file);
  const shot=(v,k)=>C.exportCanvas(v,A.background,768,k).toDataURL();
  const clean=structuredClone(s);delete clean.actors[0].relight;
  const equal=['cover',a.id,'background'].map(k=>shot(s,k)===shot(clean,k));
  const same=shot(s,'cover')===shot(reload,'cover');
  a.relight[0].points=[Infinity,0];
  let reject=false;try{C.validateScene(s)}catch{reject=true}
  return {equal,same,reject};
 });
 assert.deepEqual(saved,{equal:[false,false,true],same:true,reject:true});
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>!A.actor().relight);
 await p.keyboard.press('Control+y');await p.waitForFunction(()=>A.actor().relight?.length===2);
 await p.click(button);await p.waitForTimeout(230);
 await p.click('#brush-reset');await p.click('#brush-apply');await p.waitForSelector('#brush-dialog',{state:'detached'});
 assert.equal(await state(),0);
 await p.evaluate(()=>localStorage.setItem('athumbnail.editor.language','en'));
 await open('T005');await start();
 assert.doesNotMatch(await p.innerText('#brush-dialog'),/[\u3400-\u9fff]/);
 for(const [width,height] of [[1300,690],[390,844],[320,628],[720,405]]){
  await p.setViewportSize({width,height});await p.waitForTimeout(80);
  const issues=await p.evaluate(()=>[...document.querySelectorAll('#brush-dialog button,#brush-image')].filter(b=>!b.hidden&&
    (b.getBoundingClientRect().right>innerWidth+1||b.clientWidth+3<b.scrollWidth||b.getBoundingClientRect().left<0)).map(b=>[b.id,b.textContent]));
  assert.deepEqual(issues,[],width+' '+JSON.stringify(issues));
  if(width===390)await shot(p,'brush-mobile');
 }
 console.log('PASS dodge, burn, tint, erase, alpha and portrait cache, brush undo and document history, project migration, English and touch layouts');
});
