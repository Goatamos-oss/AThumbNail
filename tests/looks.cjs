'use strict';
const ui=require('./workspace-controls.cjs');
const fs=require('node:fs/promises');
const zip=require('../editor/vendor/fflate-0.8.2.js');
const compress=data=>Buffer.from(zip.zipSync(Object.fromEntries(Object.entries(data).map(([k,v])=>[k,Buffer.from(v)]))));
const options=`// example scalar settings, unrelated program text must remain local
#define SHADOW
#define SHADOW_FILTER
#define AO
#define SHADER_STYLE 4 // [1 4]
#define CLOUD_STYLE_DEFINE -1
//#define BLOOM
#define BLOOM_STRENGTH 0.16
#define ATM_FOG_MULT 0.5
#define TM_EXPOSURE 1.1
#define T_SATURATION 1.15
#define SUN_I 1.3
#define LIGHTSHAFT_QUALI_DEFINE 2
/* #define VIGNETTE 0 */
const bool VIGNETTE = true;
const float TM_CONTRAST = 1.1;
const int binaryNoise = 687;
#define UNSAFE(value) value
`;
const properties='profile.LOW = !AO !SHADOW !BLOOM !program.composite TM_EXPOSURE:0.9\n'+
 'profile.HIGH = profile.LOW SHADOW AO BLOOM \\\n TM_EXPOSURE=1.25 SHADOW_QUALITY:3\n';
const paths={'Test/shaders/shaders.properties':properties,'Test/shaders/lib/settings.glsl':options,
 'Test/shaders/composite.fsh':'void main() { /* Not retained. */ }','other/gbuffers.glsl':'#define OTHER\n'};
const bundle=compress(paths);
const makeCube=(inverse=false)=>`TITLE "lookup"
DOMAIN_MIN 0 0 0
DOMAIN_MAX 1 1 1
LUT_3D_SIZE 2
`+Array.from({length:8},(_,n)=>[0,1,2].map(i=>String(n>>(inverse?2-i:i)&1)).join(' ')).join('\n');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 const press=name=>p.locator('[data-action="'+name+'"]:visible').first().click();
 const pick=async files=>{
  const [picker]=await Promise.all([p.waitForEvent('filechooser'),p.click('#look-add')]);
  await picker.setFiles(files);
 };
 const zipFile={name:'Fixture.zip',mimeType:'application/zip',buffer:bundle};
 const textFile={name:'Fixture.zip.txt',mimeType:'text/plain',buffer:Buffer.from('BLOOM=true\nTM_EXPOSURE=0.8\nLOG_LEVEL=1\n')};
 const lutFile={name:'Swap.cube',mimeType:'text/plain',buffer:Buffer.from(makeCube(true))};
 await open('F001');
 const java=(v,grade=true)=>compress({'shaders/final.fsh':
  '// AThumbNail still-camera grade.\n#define EDITION '+v+'\n'+
  (grade?'#define STRENGTH 1.0\n#define EDGE_GLOW 0.8\n#define ATMOSPHERE 0.5\n':'#define GRADE_SATURATION 1.11\n')+'void main(){}'});
 const kit={
  'shaderpacks/AThumbNail-Light-1.8.9.zip':java(8),
  'shaderpacks/AThumbNail-Light-1.12.2.zip':java(12),
  'shaderpacks/AThumbNail-Light-1.21.x.zip':java(21,false)
 };
 await p.evaluate(async files=>{
  const file=(n,name='looks.zip')=>new File([Uint8Array.from(atob(files[n]),ch=>ch.charCodeAt(0))],name);
  if(!await C.isLookDrop([file(0)])||await C.isLookDrop([file(3)]))throw Error('Incorrect drag-and-drop target');
  const {look,variants}=await C.readLookFiles([file(0)]);
  if(variants.size!==3||look.options.GRADE_SATURATION!==1.11)throw Error('Expected current edition');
  if(variants.get('1.8.9').look.options.GRADE_SATURATION!==1.09||
     variants.get('1.12.2').look.options.GRADE_CONTRAST!==1.04)throw Error('Incorrect legacy grade');
  const personal=new File(['STRENGTH=0.4\nEDGE_GLOW=1.1\n'],'looks.zip.txt');
  const adjusted=await C.readLookFiles([file(1),personal]);
  if(adjusted.look.amount!==40||Math.abs(adjusted.look.profiles[0].values.BLOOM_STRENGTH-.605)>.001)
   throw Error(JSON.stringify(adjusted.look));
  for(const parts of [[file(2)],[file(0),personal],[file(4)]]){
   let refused=false;
   try{await C.readLookFiles(parts)}catch{refused=true}
   if(!refused)throw Error('Invalid collection accepted');
  }
 },[compress(kit),java(8),compress({'shaderpacks/AThumbNail-Light-1.8.9.zip':java(12)}),
  compress({...kit,'world/level.dat':'fixture'}),compress({...kit,'shaders/shaders.properties':'a'})].map(v=>v.toString('base64')));
 const tested=await p.evaluate(async({data,identity,swap})=>{
  const checks=[];
  function check(ok,name){if(!ok)throw Error(name);checks.push(name)}
  const load=(str,name='Demo.cube')=>C.readLookFiles([new File([str],name)]);
  const reject=async fn=>{try{await fn();return false}catch{return true}};
  const zip=str=>load(Uint8Array.from(atob(str),c=>c.charCodeAt(0)),'Book.zip');
  const {look}=await zip(data[0]);
  check(C.validLook(look)&&look.name==='Book','nested ZIP root');
  check(look.options.BLOOM===0&&look.options.VIGNETTE===1&&look.options.TM_CONTRAST===1.1,'literal and commented declarations');
  check(look.profiles.length===2&&look.profiles[1].values.TM_EXPOSURE===1.25&&look.profiles[1].values.SHADOW_QUALITY===3,'profiles');
  check(C.measureLook({...look,choice:1}).shadow===0&&C.measureLook({...look,choice:2}).bloom>0,'profile lighting');
  check(!JSON.stringify(look).match(/composite|binaryNoise|OTHER|UNSAFE|void main/),'no sources or code');
  for(const bad of data.slice(1))check(await reject(()=>zip(bad)),'invalid pack refused');
  for(const bad of [identity.replace('LUT_3D_SIZE 2','LUT_1D_SIZE 2'),identity+'\n1 1 1',identity.slice(0,-6),identity.replace('DOMAIN_MAX 1','DOMAIN_MAX 0'),identity.replace('1 1 1','NaN 1 1'),'LUT_3D_SIZE 99999']){
   check(await reject(()=>load(bad)),'invalid LUT refused');
  }
  const abort=new AbortController();abort.abort();
  check(await reject(()=>C.readLookFiles([new File([identity],'X.cube')],abort.signal)),'cancellable');
  const colors=[0,0,0,255,255,0,0,255,44,135,214,255,6,20,106,255,255,255,255,255,0,0,0,0];
  const canvas=C.canvas(6,1),g=canvas.getContext('2d',{willReadFrequently:true});
  for(const [table,mix] of [[identity,100],[swap,100],[swap,50],[swap,0]]){
   const entry=await load(table),lut=C.installLook(entry);
   check(lut.kind==='cube'&&C.validLook(lut)&&lut.size===2,'valid LUT');
   g.putImageData(new ImageData(new Uint8ClampedArray(colors),6,1),0,0);
   C.lookupCube(g,6,1,{...lut,amount:mix});
   const actual=g.getImageData(0,0,6,1).data;
   const expected=Uint8ClampedArray.from(colors,(n,i)=>n+(table===swap&&i%4!==3?(colors[i-i%4+2-i%4]-n)*mix/100:0));
   check(actual.every((v,i)=>v===expected[i]),'LUT red fast, trilinear, strength, alpha '+mix+' '+actual+' vs '+expected);
   C.discardImage(lut.file);
  }
  const sample=await load(identity.replace('DOMAIN_MAX 1 1 1','DOMAIN_MAX 0.5 1 1'));
  const lut=C.installLook(sample);
  g.putImageData(new ImageData(new Uint8ClampedArray(colors),6,1),0,0);
  C.lookupCube(g,6,1,lut);
  check(g.getImageData(0,0,6,1).data[8]===88,'domain bounds');
  C.discardImage(lut.file);
  check(!C.validLook({...look,options:{CONTRAST:Infinity}})&&!C.validLook({...look,amount:101})&&!C.validLook({...look,name:'<fake>'}),'bounded saved settings');
  const hidden={...A.s,look:{...look,amount:0}};
  const thumb=v=>C.exportCanvas(v,A.background,384).toDataURL();
  check(thumb(hidden)===thumb(A.s),'zero strength');
  return checks.length;
 },{data:[bundle,compress({'assets/minecraft/test.png':'textures'}),compress({'shaders/test.fsh':'#define WAVING_WATER'}),
  compress({...paths,'second/shaders/test.glsl':options}),compress({...paths,'Test/shaders/shaders.properties':'profile.L=profile.H\nprofile.H=profile.L'})].map(b=>b.toString('base64')),identity:makeCube(),swap:makeCube(true)});
 await press('look');await press('import-look');await pick(lutFile);
 await p.waitForSelector('#look-use:enabled');await p.click('#look-store');await p.waitForSelector('.look-saved');
 await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>!!A.s.look),false,'cancel should not affect 2D');
 await press('import-look');await p.click('.look-chip');await p.waitForSelector('#look-use:enabled');await p.click('#look-use');
 const stats=await p.evaluate(async()=>{
  const data=C.serialise(A.s,true),dup=await C.restore(data),look=dup.look;
  const raw=C.exportCanvas({...dup,look:null},A.background,384);
  const a=C.readPixels(raw).p,b=C.readPixels(C.exportCanvas(dup,A.background,384)).p;
  const encoded=JSON.parse(JSON.stringify(data));encoded.files[encoded.project.look.file]='bad';
  let blocked=false;try{await C.restore(encoded)}catch{blocked=true}
  const equivalent=C.exportCanvas(A.s,A.background,384).toDataURL()===C.exportCanvas(dup,A.background,384).toDataURL();
  C.releaseDetached(dup);return [look.kind,blocked,equivalent,b.some((n,i)=>n!==a[i])];
 });
 assert.deepEqual(stats,['cube',true,true,true],'LUT restored from project files');
 await press('clear-look');assert.equal(await p.evaluate(()=>!!A.s.look),false);
 await p.keyboard.press('Control+z');assert.equal(await p.evaluate(()=>A.s.look.kind),'cube');
 // Persist the last edit before navigating. A completed autosave
 // correctly restores 2D instead of showing the first-launch chooser.
 await p.evaluate(()=>A.flushDraft());await open('resume');
 assert.equal(await p.evaluate(()=>A.s.look?.kind),'cube');
 await p.click('#desk-more');await press('new-document');await press('begin-3d');await p.click('[data-action="choose-world"][data-val="orchard"]');
 await p.waitForFunction(()=>{window.f=A.space;return f?.stands.length&&f.frame?.cam.distance<10&&f.presented===f.seq&&f.frame?.pic.width===f.quality.width(false)});
 await p.click('[data-action="finder-pane"][data-val="light"]');
 const before=await p.evaluate(()=>JSON.stringify([f.opt,f.tune,f.finish,f.sky]));
 await press('import-look');await pick([zipFile,textFile]);await p.waitForSelector('#look-use:enabled');
 assert.equal(await p.inputValue('#look-profile'),'1');assert.match(await p.innerText('#look-info'),/光束/);
 await p.selectOption('#look-profile','3');await p.waitForSelector('#look-use:enabled');
 await p.focus('#look-amount');await p.keyboard.press('ArrowLeft');await p.waitForSelector('#look-use:enabled');
 assert.equal(await p.inputValue('#look-amount'),'99');
 await shot(p,'shader-compare');
 await p.click('#look-use');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f&&f.presented===f.seq&&f.frame?.pic?.width===f.quality.width(false)});
 await ready();
 assert.equal(await p.evaluate(()=>JSON.stringify([f.opt,f.tune,f.finish,f.sky])),before);
 assert.deepEqual(await p.evaluate(()=>[f.draft.look.choice,f.draft.look.amount,f.frame.light.atmosphere.cloud]),[3,99,'billow']);
 await p.keyboard.press('Control+z');await ready();assert.equal(await p.evaluate(()=>!!f.draft.look),false);
 await p.keyboard.press('Control+y');await ready();assert.equal(await p.evaluate(()=>f.draft.look.choice),3);
 await p.click('[data-action="finder-pane"][data-val="sky"]');await p.selectOption('[data-sky=cloud]','volume');await ready();
 assert.equal(await p.evaluate(()=>f.frame.light.atmosphere.cloud),'volume','explicit block clouds override the profile');
 await ui.choose(p,'#world-output','1280');
 const save=async name=>{
  if(name==='space-save')await p.click('#space-project');
  const [d]=await Promise.all([p.waitForEvent('download'),press(name)]);
  return fs.readFile(await d.path());
 };
 const project=JSON.parse(await save('space-save')),render=await save('save-view');
 assert.equal(project.project.look.kind,'iris');assert.equal(project.project.background.view.sky.lookClouds,false);
 assert(!JSON.stringify(project.project.look).includes('UNSAFE'));
 await p.click('#accept-view');await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&document.getElementById('busy').hidden);
 const result=await p.evaluate(async({data,png})=>{
  const image=new Image();image.src='data:image/png;base64,'+png;await image.decode();const original=C.readPixels(image).p;
  const diff=s=>{
   C.validateScene(s);const after=C.readPixels(C.exportCanvas(s,C.images.get(s.background.file),1280)).p;
   let count=0;for(let i=0;i<after.length;i++)if(original[i]!==after[i])count++;
   return count;
  };
  const copy=await C.restore(data);
  return [diff(A.s),diff(copy)];
 },{data:project,png:render.toString('base64')});
 assert.deepEqual(result,[0,0],'3D export, 2D image and restored project');
 await press('space');await ready();assert.equal(await p.evaluate(()=>f.draft.look.choice),3);
 await p.click('[data-action="finder-pane"][data-val="light"]');await press('import-look');await pick(lutFile);await p.waitForSelector('#look-use:enabled');
 await p.click('#look-use');await ready();
 // A browser without file handles can finish a download while the project
 // shelf is still writing. Undo immediately after receiving the file.
 await p.evaluate(()=>{
  const save=A.projects.saveStage,download=C.download;
  A.projects.saveStage=async(...args)=>{
   await new Promise(r=>setTimeout(r,360));
   return save(...args);
  };
  C.download=(...args)=>{
   window.lockedOnDownload=f.loading||!!document.querySelector('.space-render[open]');
   return download(...args);
  };
 });
 const second=JSON.parse(await save('space-save'));
 assert.equal(second.project.look.kind,'cube');assert(second.files[second.project.look.file]);
 assert.equal(await p.evaluate(()=>window.lockedOnDownload),false,'project download cannot swallow a following shortcut');
 await p.keyboard.press('Control+z');await ready();assert.equal(await p.evaluate(()=>f.draft.look.kind),'iris');
 console.log('PASS look library, '+tested+' parser and colour checks, 3D ZIP + sidecar, profiles, LUT, undo, byte-identical 2D and reopened project pixels');
});
