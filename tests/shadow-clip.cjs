'use strict';
const ui=require('./workspace-controls.cjs');
require('./editor-page.cjs')(async({p,open,assert})=>{
 const press=name=>p.locator('[data-action="'+name+'"]:visible').first().click({timeout:4500});
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.frame&&f.presented===f.seq&&f.frame.pic.width===f.quality.width(false)});
 const move=async(x,y)=>{const b=await p.locator('#worldview').boundingBox();await p.mouse.move(b.x+x*b.width,b.y+y*b.height)};
 const tap=async(x,y)=>{await move(x,y);await p.mouse.down();await p.mouse.up()};
 await open('');await press('begin-3d');await p.click('[data-action="choose-world"][data-val=orchard]');
 await p.waitForFunction(()=>A.space?.stands.length===1&&A.space.frame?.cam.distance<10);await ready();
 await p.click('[data-shelf=block]');await p.click('#build-prop');await p.click('[data-add="block/stone"]');await p.waitForFunction(()=>f.draft.labels.length===1);
 await tap(.5,.8);await ready();

 await p.evaluate(async()=>{
  const block=f.stands[1]; block.raise=7;f.opt.at[1]+=7;
  f.opt.distance=4;f.opt.elevation=16;f.opt.at[1]-=.34;
  f.render();return block.at;
 });
 await ready();

 await p.evaluate(()=>{
  const block=f.stands[1];f.stands.splice(0,1);f.newIDs=f.newIDs.filter(id=>id===block.id);
  f.opt.elevation=27;f.opt.distance=3.1;f.opt.at[1]=18.61;f.opt.angle=21;f.opt.side=-210;
  f.render()
 });
 await ready();await ui.choose(p,'#world-output','1280');await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&document.getElementById('busy').hidden);
 const pics=await p.evaluate(async()=>{
  const s=A.s,b=s.background,block=b.view.stage.find(v=>v.cut);
  if(!b.depthFile)throw Error('Missing depth');
  const pos=block.at.map((v,i)=>v-b.view.origin[i]);pos[1]+=block.raise+1;
  const pt=C.projectPoint(b.view.cam,pos);
  const a=Object.assign(C.blankActor('hero','玩家','flowtives'),{x:pt.x,y:pt.y,pose:'calm',yaw:116,visible:true,size:Math.max(90,pt.y-35),shadow:119,shadowDrop:0,shadowShift:0});
  s.actors=[a];Object.assign(s.light,{source:'sun',angle:-57,elevation:32,shadow:94,shadowLength:156,shadowDepth:22,shadowSoft:7,shadowMode:'cast',lowerFade:0,vignette:0,bloom:0});
  await C.prepareActors(s);
  const render=(autoShadow,shadow=119)=>{
   const c=C.canvas(1280,720);Object.assign(a,{autoShadow,shadow});
   C.drawCover(c,s,A.background);return c;
  };
  const before=render(false),after=render(true),off=render(true,0);
  const rgb=c=>c.getContext('2d').getImageData(0,0,1280,720).data,raw=rgb(off);
  const diff=c=>{const p=rgb(c);let count=0,reach=0;for(let i=0;i<p.length;i+=4)if(raw[i]-p[i]>3){count++;reach=Math.max(reach,(i/4)%1280)}return [count,reach]};
  a.shadow=119;A.refresh();
  C.validateScene(s);
  const saved=await C.restore(C.serialise(s,true));if(!saved.actors[0].autoShadow)throw Error('lost shadow setting');
  const g=C.canvas(1280,360).getContext('2d');g.drawImage(before,0,0,640,360);g.drawImage(after,640,0,640,360);
  return {preview:g.canvas.toDataURL(),before:diff(before),after:diff(after),pt,block};
 });
 const {preview,...stats}=pics;console.log('stats',JSON.stringify(stats));
 if(process.env.ATH_QA_DIR)require('fs').writeFileSync(require('path').join(process.env.ATH_QA_DIR,'shadow-test.png'),Buffer.from(preview.split(',')[1],'base64'));
 assert(stats.after[0]<stats.before[0]&&stats.after[0]>12,'drop leaks but keep foot contact');

});
