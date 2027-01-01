'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,shot,assert})=>{
 p.setDefaultTimeout(30000);
 await p.setViewportSize({width:1440,height:900});
 const show=()=>ui.tool(p,'#appearance');
 const escape=()=>p.keyboard.press('Escape');
 const layout=()=>p.evaluate(()=>[document.documentElement.dataset.ui,document.documentElement.dataset.palette]);
 const pixel=()=>p.evaluate(()=>C.exportCanvas(A.s,A.background,400,'cover').toDataURL());
 const snap=()=>p.evaluate(()=>JSON.stringify(C.serialise(A.s,true)));
 const load=async data=>{
  const buffer=Buffer.from(typeof data==='string'?data:JSON.stringify(data));
  await p.setInputFiles('#skin-file',{name:'test.theme.json',mimeType:'application/json',buffer});
  await p.waitForFunction(()=>!document.getElementById('skin-import').disabled);
 };
 const download=async()=>{
  const [file]=await Promise.all([p.waitForEvent('download'),p.click('#skin-export')]);
  assert.match(file.suggestedFilename(),/^AThumbNail-.+\.theme\.json$/);
  return JSON.parse(await fs.readFile(await file.path(),'utf8'));
 };
 await open('F056');
 const before=await snap(),pixels=await pixel();
 assert.deepEqual(await layout(),['studio','mint']);
 await show();
 const pairs=await p.evaluate(()=>Object.entries(C.themeSpec.layouts).map(([id,d])=>[id,d[2]]));
 assert.equal(pairs.length,8);
 const result=await p.evaluate(()=>{
  const s=C.themeSpec,fail=[];
  const themes=[...Object.keys(s.layouts),'christmas'].map(k=>s.preset(k));
  for(const base of themes){
   for(const palette of Object.keys(s.names)){
    const t=structuredClone(base);
    if(palette==='custom')t.appearance.custom={bg:'#152c35',card:'#192a2d',accent:'#4fbbed'};
    Object.assign(t.appearance,{palette,density:'comfortable',motion:false,follow:false,fontSize:18,radius:17});
    t.font='rounded';
    const code=s.recipe(t),accepted=s.readRecipe(code);
    if(!accepted||s.recipe(accepted)!==code||('submit/ui/'+code).length>90)fail.push(code);
   }
  }
  const text=s.recipe(themes[0]);
  for(const raw of [null,{},'ATUI1','',text+'\n',text+'_',text.replace('studio','constructor'),
   text.replace('studio','__proto__'),text.replace('mint','red'),text.replace('system','local'),
   text.replace('14','100'),text.replace('standard','url(//x)'),text.replace('mint','<svg>')])
   if(s.readRecipe(raw)!==null)fail.push(raw);
  return fail;
 });
 assert.deepEqual(result,[]);
 for(const [id,palette] of pairs){
  await p.click('#appearance-list [data-theme="'+id+'"]');
  assert.deepEqual(await layout(),[id,palette]);
  assert.equal(await p.isVisible('#desk-more'),!['ore','classic'].includes(id));
  assert.equal(await p.locator('#command').count(),1);
  assert.equal(await p.locator('#appearance').count(),1);
  assert.equal(await p.locator('#template-options').count(),1);
  assert.equal(await p.locator('#project').count(),1);
 }
 await p.click('[data-theme=frost]');
 await p.click('[data-palette-pick=christmas]');
 await p.click('[data-theme=paper]');
 assert.deepEqual(await layout(),['paper','christmas']);
 assert.equal(await p.isChecked('#skin-follow'),false);
 await p.click('[data-density-pick=comfortable]');
 await p.focus('#skin-radius');await p.keyboard.press('Home');await p.keyboard.press('ArrowRight');
 await p.focus('#skin-size');await p.keyboard.press('End');
 await p.uncheck('#skin-motion');await p.uncheck('#skin-blur');
 await p.selectOption('#skin-type','mono');
 await p.click('#skin-peek');assert(await p.isVisible('#modal.skin-preview'));
 await escape();assert(await p.isVisible('#modal:not(.skin-preview)'));
 const shared=await download();
 assert.deepEqual(shared,{format:'AThumbNail.Theme',version:1,font:'mono',appearance:{
  layout:'paper',palette:'christmas',custom:null,density:'comfortable',fontSize:18,
  radius:1,motion:false,blur:false,follow:false}});
 assert.deepEqual(await p.evaluate(()=>A.appearance.read().layout),'studio');
 await escape();assert.deepEqual(await layout(),['studio','mint']);
 await show();
 const bad=[
  'bad JSON',JSON.stringify(shared).padStart(20000),{...shared,version:2},
  {...shared,font:'local'},{...shared,font:'url(font)'},{...shared,extra:'unknown'},
  ...[{fontSize:19},{radius:-1},{density:'loose'},{motion:0},{layout:'constructor'},
      {palette:'__proto__'},{palette:'custom',custom:{card:'#ffffff',bg:'#ffffff',accent:'white'}},
      {custom:{card:'#eeeeee',accent:'#1680ff',bg:'#333333',css:'test'}}]
   .map(invalid=>({...shared,appearance:{...shared.appearance,...invalid}}))
 ];
 for(const item of bad){
  await load(item);
  assert(await p.isVisible('#skin-message.invalid'));
  assert.deepEqual(await layout(),['studio','mint']);
 }
 await load(shared);assert.deepEqual(await layout(),['paper','christmas']);
 assert.equal(await p.inputValue('#skin-type'),'mono');
 await p.click('#skin-apply');await p.waitForSelector('#modal',{state:'hidden'});
 assert.equal(await snap(),before);assert.ok((await pixel())===pixels,'Theme must not alter exported pixels');
 await open('F056');
 assert.deepEqual(await layout(),['paper','christmas']);
 assert.deepEqual(await p.evaluate(()=>A.appearance.read()),shared.appearance);
 assert.equal(await p.getAttribute('html','data-ui-type'),'mono');
 await show();
 await p.click('#skin-reset');
 await p.setInputFiles('#skin-type-file',path.resolve(__dirname,'../site/fonts/outfit.woff2'));
 await p.waitForFunction(()=>document.querySelector('#skin-type').value==='local');
 await p.fill('[data-ui-hex=card]','#35222f');
 const portable=await download();
 assert.equal(portable.font,'system');assert.equal(portable.appearance.custom.card,'#35222f');
 assert.ok(!JSON.stringify(portable).includes('outfit'));
 await p.click('[data-palette-pick=christmas]');assert.equal((await download()).appearance.custom,null);
 await p.click('#skin-apply');await p.waitForSelector('#modal',{state:'hidden'});
 await open('F056');
 await p.waitForFunction(()=>document.documentElement.dataset.uiType==='local');
 assert.ok((await pixel())===pixels,'Local fonts apply only to the interface');
 await shot(p,'themed-christmas');
 await show();await p.click('#skin-type-clear');await escape();
 assert.equal(await p.getAttribute('html','data-ui-type'),'local');
 await show();await p.click('#skin-type-clear');await p.click('#skin-reset');await p.click('#skin-apply');
 await p.waitForSelector('#modal',{state:'hidden'});
 assert.equal(await p.getAttribute('html','data-ui-type'),'system');
 assert.deepEqual(await layout(),['studio','tide']);
 assert.equal(await p.evaluate(()=>C.interfaceFont().then(v=>!!v)),false);
 await show();await p.click('[data-theme=paper]');await p.click('[data-palette-pick=parchment]');await p.uncheck('#skin-motion');await p.click('#skin-apply');
 await p.waitForSelector('#modal',{state:'hidden'});
 await ui.action(p,'export');
 const labels=await p.evaluate(()=>{
  const pairs=[...document.querySelectorAll('#modal-body>.ctrl>span')];
  const lum=rgb=>{
   return rgb.reduce((n,v,i)=>n+[.2126,.7152,.0722][i]*(v<=10?v/3294.6:((v/255+.055)/1.055)**2.4),0);
  };
  const background=lum(C.rgb(C.themeSpec.color(A.appearance.read()).card));
  return pairs.map(el=>(background+.05)/(lum(getComputedStyle(el).color.match(/\d+/g).slice(0,3).map(Number))+.05));
 });
 assert(labels.length>=3&&labels.every(r=>r>=4.5),'Export settings must stay legible on the warm white panel');
 await escape();
 console.log('PASS all eight layouts, preview, JSON round trip, '+bad.length+' invalid themes, persistence, font removal and export isolation');
},{supporter:true});
