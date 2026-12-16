'use strict';
require('./editor-page.cjs')(async({p,open,assert,shot})=>{
 await open('');await p.evaluate(()=>A.close());
 const result=await p.evaluate(async()=>{
  const c=C.canvas(940,546),g=c.getContext('2d');
  g.fillStyle='#121a26';g.fillRect(0,0,940,546);
  g.imageSmoothingEnabled=false;
  const text=(s,x,y,size=16,fill='#c6d1e1')=>{g.fillStyle=fill;g.font=`600 ${size}px "Microsoft YaHei"`;g.fillText(s,x,y)};
  text('AThumbNail  /  逐帧着色',24,38,22,'#65e7d2');
  const shade=(d,i=0)=>C.moteLayout({...d,particleGlow:0})[i].tile;
  const channels=t=>{
   let best=null;
   for(let j=0;j<t.p.length;j+=4)if(t.p[j+3]>=95&&(!best||t.p[j]>best[0]))best=[...t.p.slice(j,j+3)];
   return best||[0,0,0];
  };
  const keys=['crit','enchanted_hit','totem_of_undying','note','dripping_lava'],rows=[];
  for(const [row,key] of keys.entries()){
   const y=116+row*86;
   text(C.particleInfo[key].name,24,y-2,16,'#f0f4ff');text(key,24,y+18,12,'#829ab7');
   const d=C.labelLayer('particle-'+key,{particleDuration:7,particleShape:'single',particleGlow:0});
   const list=[];
   for(let i=0;i<8;i++){
    const x=218+i*96;
    if(!row)text(i?'第 '+i+' 帧':'贴图原色',x-30,64,14);
    const v={...d,particleNote:Math.max(0,i-1)*4,particleTone:i?'vanilla':'raw',particleFrame:i||1};
    if(key==='totem_of_undying')v.particleSeed=[47,81,1464,2133,360,4490,679,955][i];
    const tile=shade(v);list.push(channels(tile));
    g.fillStyle=i?'#243143':'#394052';g.fillRect(x-42,y-37,84,77);
    g.drawImage(tile.image,x-32,y-32,64,64);
   }
   rows.push(list);
  }
  text('音符按音高展示，图腾按不同粒子展示。',24,529,13,'#a2b8da');
  const q=C.labelLayer('particle-crit');
  const layout=v=>C.moteLayout(v).map(m=>[m.x,m.y,m.z,m.w,m.h]);
  const raw={...q,particleTone:'raw'},custom={...q,particleTone:'custom',particleColor:'#2ae31f',particleEnd:'#2ae31f'};
  const src=d=>C.labelImage(d,360).toDataURL();
  const data=src(q);
  const sorted=v=>C.navigationModel(C.navigationSubject(v)).faces.map(f=>channels(f.src).join()).sort();
  const twoD=C.moteLayout(q).map(m=>channels(m.tile).join()).sort();
  const palette=id=>new Set(C.moteLayout(C.labelLayer('particle-'+id,{particleGlow:0})).map(m=>channels(m.tile).join())).size;
  const proof={rows,custom:channels(shade(custom)),gpu:JSON.stringify(twoD)===JSON.stringify(sorted(q)),
    parity:JSON.stringify(layout(q))===JSON.stringify(layout(raw)),
    colors:new Set([data,src(raw),src(custom)]).size,stable:src(q)===data,crit:palette('crit'),gold:palette('totem_of_undying'),
    valid:!C.particleValid({...q,particleTone:'bad'})&&!C.particleValid({...q,particleNote:25})};
  return {proof,png:c.toDataURL()};
 });
 const {proof,png}=result,{rows}=proof;
 if(process.env.ATH_QA_DIR)require('node:fs').writeFileSync(require('node:path').join(process.env.ATH_QA_DIR,'particle-tints.png'),Buffer.from(png.split(',')[1],'base64'));
 console.log(JSON.stringify(proof));
 const [a,b,t,n,l]=rows;
 assert.deepEqual(a[0],[255,255,255]);
 assert(a.slice(1).every(([r,g,b])=>r>g&&g>b&&r<231&&r>=152));
 assert(a[1][2]>a.at(-1)[2]&&a[1][0]===a.at(-1)[0]);
 assert(b[1][2]>b[1][1]&&b[1][1]>b[1][0]);
 assert(new Set(n.slice(1).map(x=>x.join())).size>=6);
 assert(l[1][1]>l.at(-1)[1]&&l[1][2]>l.at(-1)[2]);
 assert.deepEqual(proof.custom,[42,227,31]);assert(proof.crit>8&&proof.gold>8&&t.length===8);
 assert(proof.gpu&&proof.parity&&proof.stable&&proof.valid&&proof.colors===3);
 await p.evaluate(()=>A.run('label','particle-crit'));
 const chooser=p.locator('#properties [data-field="o.particleTone"]');assert.equal(await chooser.inputValue(),'vanilla');
 await chooser.selectOption('custom');await p.waitForSelector('#properties [data-field="o.particleColor"]');
 await chooser.selectOption('raw');assert.equal(await p.locator('#properties [data-field="o.particleColor"]').count(),0);
 await p.keyboard.press('Control+z');assert.equal(await chooser.inputValue(),'custom');
 await p.evaluate(()=>A.run('begin-3d'));
 await p.click('[data-action="choose-world"][data-val="orchard"]');
 const ready=()=>p.waitForFunction(()=>{window.f=A.space;return f?.frame?.pic&&!f.frame.live&&f.presented===f.seq&&!f.inFlight&&!f.loading});
 await p.waitForFunction(()=>A.space?.stands.length&&A.space.frame?.cam.distance<10);await ready();
 await p.click('[data-shelf=particle]');await p.fill('#space-search','暴击');
 await p.click('[data-add="particle-crit"]');
 const view=await p.locator('#worldview').boundingBox();
 await p.mouse.click(view.x+view.width*.32,view.y+view.height*.77);await ready();
 const selector=p.locator('#lens [data-setting=particleTone]');
 assert.equal(await selector.inputValue(),'vanilla');await shot(p,'crit-stage');
 await selector.selectOption('raw');await ready();
 await selector.selectOption('custom');await ready();
 await p.waitForSelector('#lens [data-setting=particleColor]');
 const saved=await p.evaluate(async()=>{
  const data=C.serialise(f.draft,true);
  return (await C.restore(data)).labels.find(a=>a.uid===f.staging.id())?.particleTone;
 });
 assert.equal(saved,'custom');
 console.log('Particle shading, palette, 2D image, stage mesh, tint switch, undo and save OK');
});
