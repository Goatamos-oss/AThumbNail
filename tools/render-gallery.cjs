'use strict';
// Re-render baked previews with the same engine used for PNG export.
// npm run shots -- --only=F056,SH030        update individual templates
// npm run shots -- --studies                refresh the bonus studies
// npm run shots -- --photos                 refresh the background cache
// npm run shots -- --proof                  write visual checks to dist/proof
const {chromium}=require('playwright-core');
const path=require('node:path'),fs=require('node:fs');
const root=path.join(__dirname,'..','editor');
const args=process.argv.slice(2),opt=n=>args.includes('--'+n);
// Optional local proofs use a separate directory. This mode cannot update
// the public preview cache or the packaged editor.
const models=args.find(v=>v.startsWith('--models='))?.slice(9);
const output=path.join(__dirname,'..','dist',models?'model-proof':'proof');
if(models&&(opt('photos')||opt('read')||!opt('proof')))throw Error('Pass --proof with --models=PATH');
const only=args.find(v=>v.startsWith('--only='))?.slice(7).split(',');
const width=+(args.find(v=>v.startsWith('--width='))?.slice(8)||1600);
const write=(file,uri)=>fs.writeFileSync(path.join(output,file),Buffer.from(uri.split(',')[1],'base64'));
const use=(name,id)=>!only||only.includes(id);
const main=async()=>{
 const browser=await chromium.launch({headless:true,channel:process.env.CHROME_CHANNEL||'chrome'});
 const page=await browser.newPage(),failures=[];
 page.on('pageerror',error=>{failures.push(error);console.log(error.message)});
 try{
  fs.mkdirSync(output,{recursive:true});
  await page.route('http://127.0.0.1:4173/renderer',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Render</title>'}));
  await page.route(/^https:\/\//,require('./vanilla-cache.cjs').resources);
  await page.goto('http://127.0.0.1:4173/renderer');
  const docs=fs.readFileSync(path.join(root,'index.html'),'utf8');
  for(const [,src] of docs.matchAll(/<script defer src="([^"]+)"/g)){
   if(src==='gizmos.js'||opt('photos')&&src==='references.js')break;
   if(['player-skins.js','dialogs.js','viewfinder.js'].includes(src))continue;
   const file=path.join(root,src);
   if(src.startsWith('assets/')&&!fs.existsSync(file)&&/photos|cards|studies|plates-/.test(src))continue;
   await page.addScriptTag({path:file});
  }
  if(failures.length)throw failures[0];
  await page.evaluate(async()=>{window.C=window.CoverStudio;await C.selectPack()});
  const missing=await page.evaluate(()=>C.vanilla.missing().map(p=>p.name));
  if(missing.length)throw Error('No preview will be made with a placeholder. Missing '+missing.join(', '));
  const kind=opt('photos')?'photos':opt('studies')?'studies':'cards';
  const ids=await page.evaluate(kind=>kind==='photos'?C.local.plates.map(d=>d.ref):(kind==='studies'?C.splitStudies:C.templateOptions).map(d=>d.id),kind);
  let targets=ids.filter(id=>use(kind,id));
  if(models){
   const input=await page.evaluateHandle(()=>{const el=document.createElement('input');el.type='file';document.body.append(el);return el});
   await input.asElement().setInputFiles(path.resolve(models));
   const matched=await page.evaluate(async el=>{
    const lib=await C.readModelPack(el.files[0]);
    lib.auto=true;await C.useModelLibrary(lib);el.remove();
    return C.templateOptions.filter(d=>C.modelMatches(C.template(d.id)).some(m=>lib.index.has(m.key))).map(d=>d.id);
   },input);
   targets=targets.filter(id=>matched.includes(id));
  }
  if(!targets.length)throw Error('No matching scenes');
  for(const id of targets){
   const bytes=await page.evaluate(async({kind,id,width,proof,read})=>{
    const target=C.local[kind]??={};
    let src=target[id];
    if(!read&&kind==='photos'){
     const {world,cam,light}=C.sceneBuilder(id);await C.prepareVolume(world);
     const photo=C.rayImage(world,cam,width,light);src=photo.toDataURL('image/webp',.938);
    }else if(!read){
     const state=C.template(id),dst=C.canvas(1280,720);
     if(C.modelLibrary()?.auto){
      await C.preferLocalModels(state);
      if(!state.actors.some(a=>C.isLocalModel(a.right)))throw Error('No matched local model for '+id);
     }
     await C.restore(C.serialise(state,true));
     const [bg]=await Promise.all([C.loadBackdrop(state),C.prepareActors(state)]);
     C.drawCover(dst,state,bg,1280);
     if(proof)window.latest=dst;
     const thumb=C.canvas(640,360),g=thumb.getContext('2d');
     g.imageSmoothingQuality='high';g.drawImage(dst,0,0,640,360);
     src=thumb.toDataURL('image/webp',.94);
    }
    if(!src?.startsWith('data:image/webp'))throw Error('Missing preview '+id);
    target[id]=src;
    return src.length;
   },{kind,id,width,proof:opt('proof'),read:opt('read')});
   console.log(id,Math.round(bytes/1024)+' kB');
   if(opt('proof')&&!opt('read')&&kind!=='photos')write(id+'.png',await page.evaluate(()=>latest.toDataURL()));
  }
  if(failures.length)throw failures[0];
  if(!models&&!opt('read')&&!opt('dry-run')){
   const val=await page.evaluate(({kind,ids})=>Object.fromEntries(ids.map(id=>[id,C.local[kind][id]])),{kind,ids});
   for(const id of ids)if(!val[id])throw Error('Missing '+id);
   fs.writeFileSync(path.join(root,'assets',kind+'.js'),'// Generated by tools/render-gallery.cjs\nwindow.CoverLocal.'+kind+'='+JSON.stringify(val,null,1)+';\n');
  }
  if(opt('proof')&&!models){
   const cols=kind==='cards'?2:4,rows=kind==='cards'?5:4;
   for(let i=0;i<ids.length;i+=cols*rows){
    const dest=await page.evaluate(async({kind,items,cols})=>{
     const w=cols===2?500:336,h=Math.round(w*9/16);
     const sheet=C.canvas(cols*w,Math.ceil(items.length/cols)*(h+20)),g=sheet.getContext('2d');
     g.fillStyle='#131517';g.fillRect(0,0,sheet.width,sheet.height);
     g.font='14px sans-serif';g.fillStyle='#a1f7df';g.imageSmoothingQuality='high';
     for(const [n,id] of items.entries()){
      const u=n%cols*w,v=Math.floor(n/cols)*(h+20);
      if(C.local[kind][id])g.drawImage(await C.loadImage(C.local[kind][id]),u,v,w,h);
      g.fillText(id+'  '+(C.templateById?.[id]?.name||''),u+8,v+h+15);
     }
     return sheet.toDataURL();
    },{kind,items:ids.slice(i,i+cols*rows),cols});
    write(kind+'-'+(1+i/cols/rows)+'.png',dest);
   }
  }
 } finally{await browser.close()}
};
main().catch(e=>{console.error(e);process.exitCode=1});
