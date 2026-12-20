'use strict';
const ui=require('./workspace-controls.cjs');
const fs=require('node:fs/promises');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 p.setDefaultTimeout(58000);
 await open('W034');
 const info=await p.evaluate(()=>{
  const d=C.newWeather2D(),ids=Object.keys(C.weatherStyles);
  const bad={flash:101,frame:120,x:-1,y:721,density:202,wind:86,opacity:1000,trail:.4,preset:'__proto__',kind:'rain',
   color:'red',seed:0,front:Infinity,soft:NaN,haze:{},shelter:1,enabled:'true',extra:7};
  const invalid=Object.entries(bad).filter(([k,v])=>C.validWeather2D({...d,[k]:v}));
  const layer=(f,near=false,heads=[])=>{
   const c=C.canvas(512,288),ctx=c.getContext('2d');ctx.scale(.4,.4);
   C.paintWeather2D(ctx,f,near,heads);return ctx.getImageData(0,0,512,288).data;
  };
  const eq=(a,b)=>a.every((v,i)=>v===b[i]),stats={};
  for(const id of ids){
   const f=C.newWeather2D(id);
   if(!C.validWeather2D(f))throw Error('Invalid weather '+id);
   const a=layer(f),b=layer({...f,frame:60}),near=layer(f,true);
   stats[id]=[eq(a,layer(f)),!eq(a,b),near.some(v=>v>0)];
  }
  const fx={...d,haze:50,night:0},mark=[{x:640,y:360,r:140}];
  const a=layer({...fx,shelter:false},true,mark),b=layer(fx,true,mark);
  let protectedPixels=0,changedElsewhere=0;
  for(let y=0,i=3;y<288;y++)for(let x=0;x<512;x++,i+=4)if(a[i]!==b[i]){
   const r=Math.hypot(x-256,y-144);
   if(r<26&&b[i]===0)protectedPixels++;
   if(r>88)changedElsewhere++;
  }
  const off=layer({...d,enabled:false});
  const sheltered=C.weatherHeads(A.s.actors,A.frame.anchors);
  return {invalid,stats,protectedPixels,changedElsewhere,disabled:off.every(v=>!v),
   noFront:layer({...fx,front:0},true).every(v=>!v),noBack:layer({...fx,front:100}).every(v=>!v),
   face:sheltered.some(({x,y})=>A.s.actors.some(o=>A.frame.anchors.get(o.id)?.face?.[0]===x&&A.frame.anchors.get(o.id)?.face?.[1]===y))};
 });
 assert.deepEqual(info.invalid,[]);
 assert.equal(Object.keys(info.stats).length,12);
 for(const [name,test] of Object.entries(info.stats))assert(test.every(Boolean),name+' '+test);
 assert(info.disabled&&info.noFront&&info.noBack&&info.face);
 assert(info.protectedPixels>60&&info.changedElsewhere===0,JSON.stringify(info));
 const dialog=async()=>{
  await ui.tool(p,'#cover-weather');await p.waitForSelector('#weather-apply:enabled');
 };
 const close=async()=>p.waitForSelector('#weather-dialog',{state:'detached'});
 await dialog();
 await p.click('[data-weather=whiteout]');
 await p.locator('#weather-wind').press('ArrowRight');
 await p.click('#weather-before');assert.equal(await p.getAttribute('#weather-before','aria-pressed'),'true');
 await p.keyboard.press('Escape');await close();assert(!await p.evaluate(()=>A.s.weather2D));
 await dialog();
 await p.click('#weather-play');await p.waitForFunction(()=>Number(document.getElementById('weather-frame').value)>1);
 await p.click('#weather-play');
 await p.locator('#weather-frame').press('End');await p.locator('#weather-frame').press('ArrowLeft');
 assert.equal(await p.inputValue('#weather-frame'),'118');
 await p.click('#weather-roll');await p.waitForTimeout(200);
 await shot(p,'weather-snow');
 await p.click('#weather-apply');await close();
 assert(await p.evaluate(()=>A.s.weather2D.seed!==1219&&A.s.weather2D.frame===118));
 assert(await p.locator('#cover-weather').evaluate(n=>n.classList.contains('weather-on')));
 const roundtrip=await p.evaluate(async()=>{
  const s=A.s,old={...s,weather2D:null};
  const part=(state,value)=>C.exportCanvas(state,A.background,512,value).toDataURL();
  C.validateScene(s);
  const before=part(s,'cover');
  const parts=['cover','background','people',s.actors[0].id].map(k=>part(s,k)===part(old,k));
  const restored=await C.restore(JSON.parse(JSON.stringify(C.serialise(s,true))));
  let rejected=false;
  try{C.validateScene({...s,weather2D:{...s.weather2D,wind:92}})}catch{rejected=true}
  return [parts,JSON.stringify(restored.weather2D)===JSON.stringify(s.weather2D),before===part(restored,'cover'),rejected];
 });
 assert.deepEqual(roundtrip,[[false,true,true,true],true,true,true]);
 const layers=[];
 for(const k of ['@weather-far','@weather-near']){
  await p.evaluate(()=>A.run('export'));
  await p.selectOption('#out-type',k);
  assert(await p.isDisabled('#out-format'));
  const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('[data-action=save-image]').first().click()]);
  const encoded=(await fs.readFile(await dl.path())).toString('base64');
  const check=await p.evaluate(async ({encoded,k})=>{
   const img=new Image();img.src='data:image/png;base64,'+encoded;await img.decode();
   const pixels=C.readPixels(img).p;
   let alpha=0,visible=0;
   for(let i=3;i<pixels.length;i+=4){if(pixels[i]<240)alpha++;if(pixels[i])visible++}
   return [alpha>1000,visible>1000,img.width,img.height];
  },{encoded,k});
  assert(check[0]&&check[1]&&check[2]>=1280&&check[3]>=720,JSON.stringify(check));layers.push(encoded);
 }
 assert(layers[0]!==layers[1]);
 await p.keyboard.press('Control+z');await p.waitForFunction(()=>!A.s.weather2D);
 await p.keyboard.press('Control+y');await p.waitForFunction(()=>A.s.weather2D?.frame===118);
 await dialog();await p.click('#weather-enable');await p.click('#weather-apply');await close();
 assert.equal(await p.evaluate(()=>A.s.weather2D.enabled),false);
 await dialog();await p.click('#weather-remove');await close();
 assert(!await p.evaluate(()=>A.s.weather2D));
 await open('T005');
 await p.evaluate(()=>{A.s.platformRatio='3:4';A.s.cropPosition=30;A.run('look')});
 await p.click('#properties details[data-id=氛围]:not([open])>summary');
 await p.locator('#properties [data-action=open-weather]').first().click();
 await p.waitForSelector('#weather-apply:enabled');await p.click('[data-weather=thunder]');
 const rect=await p.locator('#weather-image').boundingBox();
 assert(Math.abs(rect.width/rect.height-.75)<.01);
 await p.mouse.click(rect.x+rect.width*.36,rect.y+rect.height*.75);
 await p.keyboard.press('ArrowRight');
 await p.click('#weather-apply');await close();
 const [strike,patch]=await p.evaluate(()=>[A.s.weather2D,C.platformBounds(A.s)]);
 assert(Math.abs(strike.x-(patch.x+.36*patch.width+1))<4&&Math.abs(strike.y-540)<3);
 await p.evaluate(()=>localStorage.setItem('athumbnail.editor.language','en'));
 await open('T005');await dialog();await p.click('[data-weather=thunder]');await p.waitForTimeout(200);
 await shot(p,'weather-rain');
 assert.doesNotMatch(await p.innerText('#weather-dialog'),/[\u3400-\u9fff]/);
 for(const [width,height] of [[1280,720],[760,460],[390,844],[320,640]]){
  await p.setViewportSize({width,height});await p.waitForTimeout(100);
  const sizes=await p.evaluate(()=>{
   const r=id=>document.getElementById(id).getBoundingClientRect(),p=r('weather-dialog'),b=r('weather-image'),ok=r('weather-apply');
   return [Math.round(p.width),b.height,ok.right,ok.bottom,document.getElementById('weather-dialog').scrollWidth];
  });
  assert(sizes[0]<=width&&sizes[1]>65&&sizes[2]<=width&&sizes[3]<=height&&sizes[4]<=width,JSON.stringify(sizes));
  if(width===390)await shot(p,'weather-phone');
 }
 console.log('PASS twelve independent weather presets, foreground and face mask, 120 frames, cropped lightning, two transparent exports, clean channels, undo, document reload, mobile and English');
});
