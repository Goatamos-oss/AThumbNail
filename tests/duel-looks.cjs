'use strict';
const fs=require('node:fs'),path=require('node:path');
require('./editor-page.cjs')(async({p,open,shot,assert})=>{
 p.on('pageerror',e=>console.log('pageerror',e.stack?.slice(0,350)));
 await open('F056');
 p.setDefaultTimeout(6000);
 const save=(file,s)=>{if(process.env.ATH_QA_DIR)fs.writeFileSync(path.join(process.env.ATH_QA_DIR,file+'.png'),Buffer.from(s.split(',')[1],'base64'))};
 const pack=await p.evaluate(()=>{
  const ids=Object.keys(C.impactStudies);
  const c=C.canvas(1136,4*192),g=c.getContext('2d');
  g.fillStyle='#111219';g.fillRect(0,0,c.width,c.height);
  const errors=[];
  ids.forEach((id,i)=>{
   const f=C.fxById[id],l=C.fxLayer(id),img=C.effectImage(l,830),x=(i%4)*284,y=Math.floor(i/4)*192;
   const pixels=C.readPixels(img).p;
   if(!pixels.some((v,j)=>j%4===3&&v>30)||!C.duelCredits[f.ref])errors.push(id);
   g.save();g.translate(x+5,y+5);
   g.fillStyle='#0d0e14';g.fillRect(0,0,274,155);
   g.imageSmoothingQuality='high';g.drawImage(img,0,0,274,155);g.restore();
   g.font='600 15px "Microsoft YaHei"';g.textAlign='center';g.fillStyle='#f5faff';g.fillText(f.name,x+142,y+181);
  });
  Object.keys(C.duelLightStudies).forEach((id,i)=>{
   const [name,,ref]=C.duelLightStudies[id],n=i+10,x=(n%4)*284,y=Math.floor(n/4)*192;
   if(!C.duelCredits[ref])errors.push(ref);
   const t=C.canvas(274,155);
   A.lightSample(t.getContext('2d'),id);
   g.drawImage(t,x+5,y+5);g.fillText(name,x+142,y+181);
  });
  A.run('look');
  return [c.toDataURL(),errors];
 });
 save('looks',pack[0]);assert.deepEqual(pack[1],[]);
 const section=async name=>{
  const target=p.locator('#properties details[data-id="'+name+'"]');
  if(!await target.evaluate(el=>el.open))await target.locator(':scope > summary').click();
 };
 await section('一键打光');
 await p.locator('#properties [data-action=duel-light][data-val="monitor"]').click();
 await p.waitForFunction(()=>A.s.light.kickBEnabled);
 await shot(p,'looks-ui');
 const check=await p.evaluate(()=>{
  const l=A.s.light;
  const orig=JSON.stringify(A.s.actors),draw=l=>C.exportCanvas({...A.s,light:l},A.background,612).toDataURL();
  const a=draw(l),b=draw({...l,kickBEnabled:false}),c=draw({...l,kickEnabled:false}),d=draw({...l,rimGain:0});
  const lamps=C.lightFor(l);
  const output=[];
  for(const bad of [{kickBPower:550},{kickBEnabled:'yes'},{kickBColor:'abc'},{rimGain:-3},{rimWidth:Infinity}]){
   try{C.validateScene({...A.s,light:{...l,...bad}});output.push(false)}catch{output.push(true)}
  }
  return [new Set([a,b,c,d]).size,orig===JSON.stringify(A.s.actors),lamps.kick.dir[0]*lamps.kickB.dir[0]<0,output.every(Boolean)];
 });
 assert.deepEqual(check,[4,true,true,true]);
 await section('对战特效');await shot(p,'effects-ui');
 const clickFX=id=>p.locator('#properties [data-action=fx][data-val="'+id+'"]').first().click();
 await clickFX('edge-violet');
 const props=await p.evaluate(()=>{
  const d=A.s.fx.at(-1),p=new Map([[d.bind,{right:[120,100],rightTip:[850,100],left:[120,100],leftTip:[850,100]}]]);
  const b=C.resolvedFx(d,p);
  const t={left:[50,80],leftTip:[50,445],right:[50,80],rightTip:[50,445]};
  p.set(d.bind,t);
  const u=C.resolvedFx(d,p);
  const y=C.impactLayer('edge-gold',{...A.s.actors[0],left:'item/golden_sword'},A.s,A.frame,'left');
  const isLeft=y.anchor==='left'&&y.pairAnchor==='leftTip';
  return [d.bind,d.anchor,d.pairAnchor,Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(u.angle),Math.round(u.width),isLeft];
 });
 console.log('anchor span',props);
 assert.deepEqual(props.slice(3),[485,100,1000,90,500,true]);
 await section('对战特效');await clickFX('cross-flare');
 const result=await p.evaluate(async()=>{
  const d=A.s.fx.at(-1),points=new Map([[d.bind,{[d.anchor]:[190,200]}],[d.pair,{[d.pairAnchor]:[700,280]}]]);
  const p=C.resolvedFx(d,points);
  if(d.pairAnchor!=='leftTip'||d.anchor!=='rightTip')throw Error('Both blades must be preferred over the shield');
  const crossing=C.bladeContact([0,0],[80,80],[20,60],[80,0]);
  if(crossing[0]!==40||crossing[1]!==40)throw Error('Crossing before midpoint');
  const data=structuredClone(C.serialise(A.s,true)),s=await C.restore(data);
  const expected=C.exportCanvas(A.s,A.background,768).toDataURL(),pic=C.exportCanvas(s,A.background,768).toDataURL();
  C.releaseDetached(s);
  const bad=structuredClone(A.s);bad.fx.at(-1).amount=301;
  let ok=false;try{C.validateScene(bad)}catch{ok=true}
  const without=fx=>C.exportCanvas({...A.s,fx},A.background,768).toDataURL();
  return [p.x,p.y,expected===pic,ok,without(A.s.fx.slice(0,-1))!==expected,without(A.s.fx.filter(f=>f.id!=='edge-violet'))!==expected];
 });
 assert.deepEqual(result,[445,240,true,true,true,true]);
 save('effects-cover',await p.evaluate(()=>C.exportCanvas(A.s,A.background,1320).toDataURL()));
 console.log('Duel studies, dual light directions, alpha rim, attachment, range, anchor follow, reopening passed');
});
