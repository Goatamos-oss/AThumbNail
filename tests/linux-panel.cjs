'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright-core');
const dir=path.resolve(__dirname,'..');
const {version,windowsRevision=0,debianRevision=1+windowsRevision}=require('../package.json');
let server;
function start(){
 if(process.env.ATHUMBNAIL_SITE)return new URL(process.env.ATHUMBNAIL_SITE);
 return new Promise((resolve,reject)=>{
  server=spawn(process.execPath,['tools/preview.cjs','--site'],{cwd:dir,env:{...process.env,PORT:'0'},windowsHide:true});
  server.on('error',reject);server.on('exit',code=>reject(Error('HTTP server exited '+code)));
  server.stderr.on('data',data=>process.stderr.write(data));
  server.stdout.once('data',data=>resolve(new URL(data.toString().trim())));
 });
}
async function main(){
 const url=await start(),out=process.env.ATH_QA_DIR;
 const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||'msedge'});
 try{
 for(const lang of ['zh-CN','en']){
  const p=await b.newPage({locale:lang,viewport:{width:1280,height:920},reducedMotion:'reduce',isMobile:false});
  p.setDefaultTimeout(13000);
  await p.route('**/api/**',r=>r.fulfill({json:{users:null,items:[]}}));
  await p.goto(new URL('#download',url).href,{waitUntil:'domcontentloaded'});
  const box=p.locator('.linux-download');
  const pick=p.locator('#site-language[open] [data-language="'+lang+'"]');
  if(await pick.isVisible())await pick.click();
  assert.equal(await p.locator('html').getAttribute('lang'),lang);
  await box.waitFor();await p.evaluate(()=>document.fonts.ready);
  const deb=box.locator('a').first(),notes=box.locator('a').last(),prefix='https://github.com/Goatamos-oss/AThumbNail/';
  assert.equal(await deb.getAttribute('href'),prefix+'releases/download/v'+version+'/athumbnail_'+version+'-'+debianRevision+'_all.deb');
  assert.equal(await notes.getAttribute('href'),prefix+'blob/'+(process.env.ATHUMBNAIL_DOC_REF||'v'+version)+'/docs/LINUX.md');
  console.log(lang,await deb.getAttribute('aria-label'),await notes.textContent());
  for(const width of [1280,960,768,720,620,490,414,390,375,360,320,300]){
   await p.setViewportSize({width,height:920});
   await box.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const dim=await box.evaluate(el=>{
    const size=a=>{const {x,y,right,bottom,width,height}=a.getBoundingClientRect();return {x,y,right,bottom,width,height,px:parseFloat(getComputedStyle(a).fontSize),over:a.scrollWidth>a.clientWidth+1}};
    return [size(el),...Array.from(el.querySelectorAll('a'),size)];
   });
   if(out&&[1280,390,320].includes(width))await p.locator('#download').screenshot({path:path.join(out,'linux-'+lang+'-'+width+'.png'),animations:'disabled'});
   const [q,aa,ab]=dim;
   for(const x of dim)assert(x.x>=0&&x.right<=width+.1&&x.px>=15&&x.height>=46&&!x.over,JSON.stringify([lang,width,x]));
   for(const x of [aa,ab])assert(x.x>=q.x&&x.right<=q.right&&x.y>=q.y&&x.bottom<=q.bottom&&x.width>100&&x.px>=16,JSON.stringify([width,x,q]));
   assert(aa.right<=ab.x||aa.bottom<=ab.y);
  }
  await deb.focus();await p.keyboard.press('Tab');assert(await notes.evaluate(el=>document.activeElement===el));
  await p.close();
 }
 console.log('PASS Linux download and installation help, 12 widths and both languages');
 }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server?.kill());
