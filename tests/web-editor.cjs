'use strict';
const ui=require('./workspace-controls.cjs');
// Exercise the shipped browser bundle through the public entry points, with
// real downloads. ATH_WEB_NETWORK=1 enables a fresh-profile Mojang test.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {spawn}=require('node:child_process'),{createHash}=require('node:crypto');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..'),meta=require('../dist/release.json');
const qa=process.env.ATH_QA_DIR;
const asset=require('../dist/amosgame/athumbnail/editor/files.json');
const hash=b=>createHash('sha256').update(b).digest('hex');
const live=!!process.env.ATHUMBNAIL_SITE,network=process.env.ATH_WEB_NETWORK==='1';
let server;
async function start(){
 if(live)return new URL(process.env.ATHUMBNAIL_SITE);
 return new Promise((resolve,reject)=>{
  server=spawn(process.execPath,['tools/preview.cjs','--site'],{cwd:root,env:{...process.env,PORT:'0'},windowsHide:true});
  server.on('error',reject);server.on('exit',code=>reject(Error('HTTP server exited '+code)));
  server.stdout.once('data',data=>resolve(new URL(data.toString().trim())));
 });
}
async function run(){
 const base=await start(),editor=new URL('editor/',base);
 const browser=await chromium.launch({headless:true,channel:process.env.CHROME_CHANNEL||'chrome'});
 const errors=[],failed=new Set(),loaded=new Set();
 const snapshot=async(p,name)=>{if(qa)await p.screenshot({path:path.join(qa,name+'.png'),animations:'disabled'})};
 let tab;
 try{
  const context=await browser.newContext({viewport:{width:1512,height:932},acceptDownloads:true,reducedMotion:'reduce'});
  await context.addInitScript(()=>{delete window.showSaveFilePicker;delete window.showOpenFilePicker});
  if(live)await context.route(base.href+'**',r=>r.continue({headers:{...r.request().headers(),'x-athumbnail-probe':'1'}}));
  context.setDefaultTimeout(85000);
  if(!network)await context.route(/^https:\/\/(?:piston-data\.mojang\.com|textures\.minecraft\.net)\//,require('../tools/vanilla-cache.cjs').resources);
  context.on('page',p=>{
   p.on('pageerror',e=>errors.push(e.message));
   p.on('response',res=>{
    if(res.url().startsWith(base.href)&&res.status()>=400)errors.push(res.status()+' '+res.url());
    if(res.ok()&&res.url().startsWith(editor.href+'photos/'))loaded.add(res.url());
   });
   p.on('requestfailed',req=>{
    const u=new URL(req.url());if(u.protocol==='https:'&&u.origin!==base.origin)failed.add(u.hostname+' '+req.failure()?.errorText);
   });
  });
  const home=await context.newPage();
  await home.goto(base.href,{waitUntil:'domcontentloaded'});
  await home.click('#site-language [data-language=zh-CN]');
  await home.locator('#scene').waitFor();
  await home.evaluate(()=>document.fonts.ready);
  await snapshot(home,'web-home');
  let launched=false;
  const visit=async selector=>{
   const [p]=await Promise.all([context.waitForEvent('page'),home.locator(selector).click()]);
   tab=p;
   await p.waitForURL(editor.href+'**',{waitUntil:'domcontentloaded'});
   const language=p.locator('#editor-language');
   if(!launched){
    await language.waitFor();
    assert.equal(await p.evaluate(()=>localStorage.getItem('athumbnail.site.language')),'zh-CN');
    await snapshot(p,'web-language');
    await language.locator('[data-locale="en"]').click();
    await p.locator('#access-choice').waitFor();
    await snapshot(p,'guest-choice');
    await p.getByRole('button',{name:'Continue as guest'}).click();
    launched=true;
   }else assert(!await language.isVisible(),'A remembered editor language should skip the prompt');
   await p.waitForFunction(()=>window.CoverStudio?.app?.s||document.querySelector('input[accept=".jar"]')?.closest('dialog[open]'));
   await p.locator('#busy').waitFor({state:'hidden'});
   const state=await p.evaluate(()=>{
    const C=window.CoverStudio,A=C?.app;
    return {version:C?.version,ref:A?.s?.ref,ready:!!A?.s,desktop:!!A?.desktop,unavailable:C?.vanilla?.missing()?.length,
     error:document.querySelector('dialog[open] [role=alert]')?.innerText};
   });
   console.log('Web entry',state,Array.from(failed));
   assert(state.ready);assert.equal(state.version,meta.version);assert(!state.desktop);
   assert.deepEqual(await p.evaluate(()=>[document.documentElement.lang,localStorage.getItem('athumbnail.editor.language'),localStorage.getItem('athumbnail.site.language')]),['en','en','zh-CN']);
   assert.match(await p.textContent('#desk-menu .web-install'),/Get Windows app/);
   if(!network)assert.equal(state.unavailable,0);
   assert.equal(await p.locator('.web-install').getAttribute('download'),meta.windows.file);
   assert.equal(await p.locator('.web-install').evaluate(a=>a.href),new URL('downloads/'+meta.windows.file+'?v='+meta.windows.sha256,base).href);
   return p;
  };
  const start=await visit('.hero-actions .secondary');
  await start.locator('[data-action=begin-3d]:visible').first().waitFor();
  const images=start.locator('.start-layout .layout-art img');
  assert.equal(await images.count(),2);
  assert(await images.evaluateAll(async els=>{
   await Promise.all(els.map(img=>img.decode()));
   return els.every(img=>img.naturalWidth>0);
  }),'Both workspace previews must be available on first launch');
  await snapshot(start,'web-start');
  for(const [ratio,margin,right=margin] of [['4:3',12.5],['1:1',21.875],['3:4',28.90625],['9:16',34.21875,34.140625],['16:9',0]]){
   await start.selectOption('#new-ratio',ratio);
   const preview=await start.locator('.start-layout').evaluate(el=>{
    const css=getComputedStyle(el);
    return [el.classList.contains('cropped'),parseFloat(css.getPropertyValue('--crop-left')),
     parseFloat(css.getPropertyValue('--crop-right')),document.querySelector('#ratio-info').innerText];
   });
   assert.deepEqual(preview.slice(0,3),[!!margin,margin,right]);
   assert.match(preview[3],margin?/editable/i:/switch/i);
  }
  for(const width of [320,360,390,428]){
   await start.setViewportSize({width,height:800});
   const overflow=await start.locator('#new-ratio').evaluate(el=>{
    const d=el.closest('dialog');
    return d.scrollWidth>d.clientWidth+1||el.getBoundingClientRect().right>Math.min(d.getBoundingClientRect().right,innerWidth)+1||el.clientWidth<140;
   });
   assert.equal(overflow,false,'New project settings exceed '+width);
  }
  await start.setViewportSize({width:1512,height:932});
  assert(loaded.size<10,'Eagerly loaded the background library');
  await home.locator('.tile[data-id=F056]').click();
  await home.locator('#preview[open]').waitFor();
  const p=await visit('#editTemplate');
  assert.equal(await p.evaluate(()=>CoverStudio.app.s.ref),'F056');
  assert.equal(new URL(p.url()).hash,'#F056');
  if(!live){
   const settings=async()=>{await p.evaluate(()=>CoverStudio.app.openAppearance({privacy:true}));await p.waitForSelector('#usage-count')};
   await settings();
   assert(await p.isChecked('#usage-count'));await p.uncheck('#usage-count');
   await snapshot(p,'web-privacy');
   await p.click('#skin-apply');await p.locator('#modal').waitFor({state:'hidden'});
   assert.equal(await home.evaluate(()=>window.athUsage.allowed()),false);
   await settings();assert(!await p.isChecked('#usage-count'));
   await p.check('#usage-count');await p.click('#skin-apply');await p.locator('#modal').waitFor({state:'hidden'});
   assert.equal(await home.evaluate(()=>window.athUsage.allowed()),true);
  }
  const act=name=>p.locator('[data-action="'+name+'"]:visible').first().click();
  const save=async name=>{
   const [file]=await Promise.all([p.waitForEvent('download'),act(name)]);
   return fs.readFileSync(await file.path());
  };
  const title='网页版 '+meta.version;
  await p.click('#desk-more');assert(await p.isVisible('#desk-menu .web-install'));await p.keyboard.press('Escape');
  await act('rename');await p.fill('#doc-name',title);await act('rename-ok');
  await act('project');
  const project=await save('save-project');
  const data=JSON.parse(project.toString());
  assert.equal(data.project.ref,'F056');assert.equal(data.project.name,title);
  assert(!project.includes(Buffer.from('editor/photos/')));
  if(qa)fs.writeFileSync(path.join(qa,'from-web.athumb'),project);
  await act('export');await p.selectOption('#out-width','1280');await p.selectOption('#out-format','png');
  const png=await save('save-image');
  assert.equal(png.readUInt32BE(16),1280);assert.equal(png.readUInt32BE(20),720);assert(png.length>90000);
  if(qa)fs.writeFileSync(path.join(qa,'from-web.png'),png);
  await snapshot(p,'web-editor');
  console.log('Template, project and PNG',project.length,png.length,hash(png).slice(0,16));
  for(const width of [320,360,390,428,768,1024,1140,1280,1512]){
   await p.setViewportSize({width,height:850});
   const clipped=await p.evaluate(()=>{
    const bar=document.querySelector('#command');
    return bar.scrollWidth>bar.clientWidth+1||Array.from(document.querySelectorAll('#host #desk-more,#host #project,#command [data-action=export]')).some(a=>a.getBoundingClientRect().right>innerWidth+1);
   });
   assert.equal(clipped,false,'Toolbar exceeds '+width);
  }
  for(const [width,height] of [[320,568],[375,667],[390,800],[568,320],[812,375],[890,410],[960,540]]){
   await p.setViewportSize({width,height});
   const fit=await p.evaluate(()=>{
    const pane=document.getElementById('library'),list=document.getElementById('choices'),header=document.getElementById('host');
    const steps=document.getElementById('steps');
    return {height:list.clientHeight,overflow:pane.scrollHeight-pane.clientHeight,header:header.scrollWidth-header.clientWidth,steps:steps.scrollWidth-steps.clientWidth};
   });
   assert(fit.height>=80&&fit.overflow<=1&&fit.header<=1&&fit.steps<=1,'Inaccessible shelf '+width+' × '+height+' '+JSON.stringify(fit));
  }
  await p.setViewportSize({width:375,height:667});
  await p.locator('#query').waitFor();
  assert.equal(await p.isVisible('#web-extra'),false);
  await p.click('#filter [data-action=template-filters]');
  assert(await p.isVisible('#template-options'));
  await p.keyboard.press('Escape');
  await p.selectOption('#filter [data-list=category]','PVP 对决');
  assert.equal(await p.locator('#template-options').isVisible(),false);
  await p.fill('#query','SH006');
  await p.click('.template-card[data-val=SH006]');
  await p.waitForFunction(()=>CoverStudio.app.s.ref==='SH006'&&document.getElementById('busy').hidden);
  await snapshot(p,'web-narrow');
  for(const step of ['backgrounds','actors','elements']){
   await p.click('#steps [data-val='+step+']');
   assert(await p.locator('#choices').evaluate(el=>el.clientHeight>=100),'Collapsed '+step+' picker');
  }
  await p.click('#filter [data-action=element-mode][data-val=particle]');
  await p.locator('#filter [data-list=particle-group]').waitFor();
  assert(await p.locator('#choices').evaluate(el=>el.clientHeight>=100));
  for(const [width,height] of [[320,568],[568,320],[812,375]]){
   await p.setViewportSize({width,height});
   for(const mode of ['particle','3d','2d']){
    await p.click('#filter [data-action=element-mode][data-val="'+mode+'"]');
    const state=await p.evaluate(()=>{
     const filters=document.getElementById('filter'),matches=document.getElementById('choices');
     return {available:matches.clientHeight,spill:filters.scrollHeight-filters.clientHeight,
      covered:[...filters.querySelectorAll('button,input,select')].some(el=>{
       const r=el.getBoundingClientRect();
       return r.width>0&&!el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      })};
    });
    assert(!state.covered&&state.spill<=1&&state.available>=(width===568?72:100),
     'Elements shelf '+mode+' '+width+' × '+height+' '+JSON.stringify(state));
   }
  }
  console.log('Narrow shelves, search, template selection and extra controls passed');
  await p.close();
  tab=start;
  await start.locator('[data-action=begin-3d]:visible').first().click();
  await start.click('[data-action=choose-world][data-val=orchard]');
  await start.waitForFunction(()=>{const f=CoverStudio.app.space;return f?.frame?.pic&&!f.frame.live&&f.presented===f.seq&&!f.inFlight&&!f.loading});
  await snapshot(start,'web-3d');
  await start.click('#render-open');
  assert.equal(await start.locator('[data-render=acceleration]').count(),0);
  await start.click('[data-rp=close]');
  const view=()=>start.evaluate(()=>JSON.stringify([CoverStudio.app.space.frame.cam,CoverStudio.app.space.stands]));
  const sceneState=await view();
  await start.click('#space-more');
  await start.click('#space-menu [data-choose-language]');
  assert.equal(await start.locator('#editor-language > .language-options').count(),1,'Keep both locale buttons outside the wordmark');
  assert.equal(await start.locator('#editor-language .language-brand button').count(),0);
  await start.click('#editor-language [data-locale=zh-CN]');
  assert.match(await start.innerText('.space-top'),/3D 布景/);
  assert.equal(await view(),sceneState);
  assert.equal(await start.evaluate(()=>localStorage.getItem('athumbnail.editor.language')),'zh-CN');
  await snapshot(start,'web-3d-zh');
  await ui.choose(start,'#world-output','1280');
  const [image]=await Promise.all([start.waitForEvent('download'),start.click('#save-view')]);
  const scene=fs.readFileSync(await image.path());
  assert.equal(scene.readUInt32BE(16),1280);assert.equal(scene.readUInt32BE(20),720);assert(scene.length>60000);
  console.log('3D workspace, camera and PNG',scene.length,'bytes');
  const check=file=>context.request.get(new URL(file,editor).href,{headers:live?{'X-AThumbNail-Probe':'1'}:{}});
  const manifest=await check('files.json');
  assert.deepEqual(await manifest.json(),asset);
  for(const file of ['index.html','app.js','app.css','artwork.js','theme-spec.js','icon.svg','LICENSES.txt','photos/cabin.webp']){
   const res=await check(file);
   assert.equal(res.status(),200,file);
   assert.equal(hash(await res.body()),asset.files[file],file);
  }
  assert.equal((await check('assets/reference-previews.js')).status(),404);
  assert.deepEqual(errors,[]);
  console.log('PASS web editor, manifest, desktop download and public boundaries, '+loaded.size+' backgrounds loaded');
 }catch(e){
  console.error(errors.slice(0,5),[...failed].slice(0,5));
  if(tab&&!tab.isClosed())await snapshot(tab,'web-error').catch(()=>{});
  throw e;
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server?.kill());
