'use strict';
const ui=require('./workspace-controls.cjs');
const fs=require('node:fs/promises');
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 const show=()=>ui.tool(p,'#appearance');
 const choose=id=>p.selectOption('#skin-type',id);
 const selection=()=>p.getAttribute('html','data-ui-type');
 const apply=async()=>{await p.click('#skin-apply');await p.locator('#modal').waitFor({state:'hidden'})};
 const output=()=>p.evaluate(()=>C.exportCanvas(A.s,A.background,400,'cover').toDataURL());
 const loaded=()=>p.evaluate(async()=>{
  await C.preparePixelUI();
  return [...document.fonts].filter(f=>f.family==='ATHPixelUI'&&f.status==='loaded').length;
 });
 await open('F056');
 const before=await output();
 assert.equal(await loaded(),0,'Default UI does not generate the pixel font');
 await show();
 assert.equal(await p.textContent('#skin-type option[value=pixel]'),'Minecraft 像素');
 await choose('pixel');
 assert.equal(await selection(),'pixel');
 assert.equal(await loaded(),1);
 assert.match(await p.locator('#skin-type').evaluate(el=>getComputedStyle(el).fontFamily),/^ATHPixelUI/);
 // Sample the centre of each bitmap cell at the face's native scale. This
 // catches an accidentally displayed system fallback, even for Chinese.
 const mismatches=await p.evaluate(()=>{
  const g=C.canvas(90,90).getContext('2d'),errors=[];
  g.font='80px ATHPixelUI';g.textBaseline='alphabetic';
  for(const ch of 'AaMgi09像素界面'){
   const ascii=ch.charCodeAt(0)<128,glyph=ascii?C.pixelGlyph(ch):C.bitmapGlyph(ch);
   const w=glyph.tile.width,h=glyph.tile.height,scale=ascii?8:5;
   const expected=glyph.tile.getContext('2d').getImageData(0,0,w,h).data;
   g.clearRect(0,0,90,90);g.fillText(ch,0,ascii?56:65);
   const actual=g.getImageData(0,0,90,90).data;
   const centre=i=>Math.floor((i+.5)*scale);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    if((expected[(x+y*w)*4+3]>64)!==(actual[(centre(x)+centre(y)*90)*4+3]>128))errors.push([ch,x,y]);
   }
  }
  return errors;
 });
 assert.deepEqual(mismatches,[]);
 await shot(p,'pixel-interface-zh');
 const code=(await p.getAttribute('#skin-share','href')).split('#submit/ui/')[1];
 const [file]=await Promise.all([p.waitForEvent('download'),p.click('#skin-export')]);
 const theme=JSON.parse(await fs.readFile(await file.path(),'utf8'));
 assert.equal(theme.font,'pixel');
 assert.deepEqual(await p.evaluate(code=>C.themeSpec.readRecipe(code),code),theme);
 await p.keyboard.press('Escape');
 assert.equal(await selection(),'system','Cancel restores the last applied font');
 await show();
 await p.setInputFiles('#skin-file',{name:'pixel.theme.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(theme))});
 await p.waitForFunction(()=>document.querySelector('#skin-type').value==='pixel');
 await apply();
 assert.equal(await loaded(),1,'Reapplying a recipe reuses its face');
 assert.equal(await p.evaluate(()=>localStorage.getItem('athumbnail.uifont.v1')),'pixel');
 assert.ok(before===await output(),'Interface fonts cannot change thumbnail pixels');
 await p.evaluate(()=>localStorage.setItem('athumbnail.editor.language','en'));
 await open('F056');
 assert.equal(await selection(),'pixel');assert.equal(await loaded(),1);
 await shot(p,'pixel-workspace-en');
 await show();assert.equal(await p.textContent('#skin-type option[value=pixel]'),'Minecraft Pixel');
 await p.setViewportSize({width:320,height:568});
 await p.locator('#skin-type').scrollIntoViewIfNeeded();
 assert.ok(await p.locator('#modal').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 await shot(p,'pixel-interface-mobile');
 await p.setViewportSize({width:1480,height:910});
 await p.click('#skin-reset');await apply();
 assert.equal(await selection(),'system');
 assert.equal(await p.evaluate(()=>C.interfaceFont().then(Boolean)),false);
 // Simulate a WebView that declines the face. Existing controls and
 // alternate typefaces must remain accessible.
 await open('F056');
 await p.evaluate(()=>{window.FontFace=class extends FontFace{
  load(){return this.family==='ATHPixelUI'?Promise.reject(Error('Unavailable')):super.load()}
 }});
 await show();await choose('pixel');
 assert.equal(await loaded(),0);
 assert.match(await p.locator('#skin-type').evaluate(el=>getComputedStyle(el).fontFamily),/system-ui/);
 await choose('mono');await apply();assert.equal(await selection(),'mono');
 console.log('Pixel UI matches the texture atlas and Unifont. Theme preview, sharing, persistence and export verified.');
});
