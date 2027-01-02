'use strict';
const fs=require('node:fs'),path=require('node:path');
require('./editor-page.cjs')(async({p,open,shot,assert})=>{
 p.on('pageerror',e=>console.error(e.stack?.slice(0,460)));
 await open('F056');
 p.setDefaultTimeout(9500);
 const out=process.env.ATH_QA_DIR;
 const png=(s,key)=>{const bytes=Buffer.from(s.slice(s.indexOf(',')+1),'base64');if(out)fs.writeFileSync(path.join(out,key+'.png'),bytes);return {name:key+'.png',mimeType:'image/png',buffer:bytes}};
 const glass=await p.evaluate(()=>{
  const d={id:'file',placeholder:{w:640,h:375,color:'#ffffff'},width:352,opacity:100,x:230,y:166,angle:23,flip:true};
  C.screens.apply(d,'glass');
  const cfg=d.floatPanel;
  Object.assign(cfg,{rim:0,glow:0,glass:100,thickness:0,mix:0,sheen:0,diffuse:64});
  const canvas=C.canvas(496,315),g=canvas.getContext('2d',{willReadFrequently:true});
  function run(ground,frost,mask){
   g.fillStyle=ground;g.fillRect(0,0,496,315);
   g.fillStyle='#111111';for(let n=0;n<496;n+=10)g.fillRect(n,0,5,315);
   cfg.diffuse=frost;d.mask=mask;C.paintLabel(g,d,1);
   const stats=(x,y,s=46)=>{
    const a=g.getImageData(x,y,s,1).data;
    const red=Array.from({length:s},(_,i)=>a[i*4]);
    return [Math.max(...red)-Math.min(...red),a[1],a[2],a[3]];
   };
   return {inner:stats(210,143),outer:stats(0,6),edge:stats(0,160,17)};
  }
  const strong=run('#ffffff',55),image=canvas.toDataURL();
  const clear=run('#ffffff',0),blue=run('#11ffff',55),red=run('#ff1111',55);
  d.x=18;
  const edge=run('#ffffff',55);
  g.fillStyle='#ffffff';g.fillRect(0,0,496,315);C.paintLabel(g,d,1);
  edge.white=g.getImageData(0,155,1,1).data[0];
  d.x=220;
  const soft=run('#ffffff',55,{points:[[82,38],[425,38],[425,300],[82,300]],mode:'polygon',enabled:true,invert:true,feather:5});
  return {strong,clear,blue,red,edge,soft,image};
 });
 png(glass.image,'glass-test');delete glass.image;
 console.log(JSON.stringify(glass));
 assert(glass.strong.inner[0]<12&&glass.strong.outer[0]>204&&glass.clear.inner[0]>204);
 assert(glass.blue.inner[1]>100&&glass.red.inner[1]<40&&glass.soft.inner[0]<14&&glass.edge.edge[3]===255&&glass.edge.white>=250);
 const render=(n=1152)=>p.evaluate(w=>C.exportCanvas(A.s,A.background,w).toDataURL(),n);
 const first=png(await render(),'screen-source-1');
 await open('T005');
 const second=png(await render(),'screen-source-2');
 await open('F001');
 await p.evaluate(()=>{A.step='elements';A.elementMode='2d';A.library()});
 const action=(id,val)=>p.locator('[data-action="'+id+'"]'+(val?'[data-val="'+val+'"]':'')).first();
 const files=p.waitForEvent('filechooser');
 await action('screen-pair').click();
 await (await files).setFiles([first,second]);
 await p.waitForFunction(()=>A.s.labels.filter(d=>d.floatPanel).length===2);
 await shot(p,'wings-ui');
 png(await render(1472),'wings-cover');
 const good=await p.evaluate(async()=>{
  const data=structuredClone(C.serialise(A.s,true));
  const pics=data.project.labels.filter(d=>d.floatPanel);
  const s=await C.restore(structuredClone(data));
  const reopened=s.labels.filter(d=>d.floatPanel);
  const check=()=>C.exportCanvas(s,C.images.get(s.background.file)||A.background,720).toDataURL();
  const a=check(),b=C.exportCanvas(A.s,A.background,720).toDataURL();
  reopened[1].floatPanel.points[0]+=2;
  let rejected=0;
  for(const inv of [{glass:200},{diffuse:-1},{thickness:Infinity},{notKnown:6}]){
   const bad=structuredClone(s);
   Object.assign(bad.labels.at(-1).floatPanel,inv);
   try{C.validateScene(bad)}catch{++rejected}
  }
  C.releaseDetached(s);
  return [a===b,reopened[0].floatPanel.points[0]===pics[0].floatPanel.points[0],pics[0].file!==pics[1].file,pics.every(d=>d.behind),rejected];
 });
 assert.deepEqual(good,[true,true,true,true,4]);
 const look=id=>p.locator('#properties [data-action="screen-look"][data-val="'+id+'"]');
 const panel=()=>p.evaluate(()=>A.selected().obj.floatPanel);
 const left=await p.evaluate(()=>C.screens.looks.foldLeft[3]);
 await look('foldLeft').click();
 await look('glass').click();
 const frosted=await panel();
 assert.deepEqual(frosted.points,left);assert.equal(frosted.glass,85);
 for(const id of ['foldLeft','glass'])assert.equal(await look(id).getAttribute('aria-pressed'),'true');
 await shot(p,'frosted-wing');
 await look('foldRight').click();
 const right=await panel();
 assert.deepEqual({...right,points:left},frosted);assert.notDeepEqual(right.points,left);
 await p.evaluate(()=>A.change(()=>Object.assign(A.selected().obj.floatPanel,{diffuse:72,sheen:11})));
 await look('foldLeft').click();
 assert.deepEqual(await panel(),{...frosted,diffuse:72,sheen:11});
 await p.evaluate(()=>A.change(()=>{A.selected().obj.floatPanel.points[1]+=3}));
 const edited=(await panel()).points;
 await look('cool').click();
 assert.deepEqual((await panel()).points,edited);
 const same=await p.evaluate(async()=>{
  const s=await C.restore(structuredClone(C.serialise(A.s,true)));
  const a=C.exportCanvas(A.s,A.background,892).toDataURL(),b=C.exportCanvas(s,C.images.get(s.background.file)||A.background,892).toDataURL();
  C.releaseDetached(s);return a===b;
 });
 assert(same);
 await look('plain').click();
 assert.deepEqual((await panel()).points,edited);assert.equal((await panel()).glass,0);
 await look('flat').click();
 assert.deepEqual((await panel()).points,[-50,-50,50,-50,50,50,-50,50]);
 await p.locator('#properties [data-action="screen-look"][data-val="blue"]').click();
 assert.equal(await p.evaluate(()=>A.selected().obj.picture.radius),7);
 await action('screen-glass').click();
 await p.waitForFunction(()=>A.selected().obj.floatPanel?.glass===100);
 await p.evaluate(()=>{A.change(()=>Object.assign(A.selected().obj,{x:687,y:380,angle:-6,width:632}))});
 await p.locator('#properties [data-action="screen-look"][data-val="glass"]').click();
 await shot(p,'glass-ui');
 png(await render(1472),'glass-cover');
 const eq=await p.evaluate(async()=>{
  const d=A.selected().obj;
  const sprite=C.labelPNG(d,548);
  const stamp=C.readPixels(sprite).p;
  const saved=structuredClone(C.serialise(A.s,true)),s=await C.restore(saved);
  const a=C.exportCanvas(A.s,A.background,892).toDataURL(),b=C.exportCanvas(s,C.images.get(s.background.file)||A.background,892).toDataURL();
  C.releaseDetached(s);
  return [a===b,stamp[3]===0,stamp.some((v,i)=>i%4===3&&v>90)];
 });
 assert.deepEqual(eq,[true,true,true]);
 console.log('Screen pairs, real backdrop sampling, rotation, blur boundaries, controls, isolated alpha and re-open passed.');
});
