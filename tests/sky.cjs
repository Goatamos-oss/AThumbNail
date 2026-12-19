'use strict';
const ui=require('./workspace-controls.cjs');
const fs=require('node:fs/promises'),path=require('node:path');
require('./editor-page.cjs')(async({p,assert,open,shot})=>{
 const apply=async(key,value='')=>{
  const attr=value?'[data-val="'+value+'"]':'';
  await p.locator('[data-action="'+key+'"]'+attr+':visible').first().click();
 };
 const idle=()=>p.waitForFunction(()=>{window.f=A.space;return !!f?.frame&&f.presented===f.seq&&f.frame.pic.width===f.quality.width(false)});
 const capture=async name=>{
  await idle();
  if(process.env.ATH_QA_DIR){
   const data=await p.evaluate(()=>document.getElementById('worldview').toDataURL());
   await fs.writeFile(path.join(process.env.ATH_QA_DIR,'scene-'+name+'.png'),Buffer.from(data.split(',')[1],'base64'));
  }
 };
 await open('');
 await apply('begin-3d');await apply('choose-world','orchard');
 await p.waitForFunction(()=>A.space?.stands.length===1&&A.space.frame?.cam.distance<10);await idle();
 const facts=await p.evaluate(async()=>{
  const env=f.data.world.environment,v=C.makeVolume(12,12,10).data;
  v.environment=env;
  const sky=C.newSky(f),cam={pos:[4,4,4],yaw:0,pitch:-26,shift:[640,360],f:785};
  const sun=[0,Math.sin(26*Math.PI/180),Math.cos(26*Math.PI/180)];
  const lighting=s=>C.cloudClimate({...f,sky:{...sky,...s}},{...f.frame.light,sun,night:true});
  const ray=s=>C.raycast(v,cam,280,158,lighting(s));
  const hash=bytes=>{let k=17;for(const b of bytes)k=Math.imul(k^b,0x1000193);return k};
  const checksum=s=>hash(ray(s));
  const moons=['full_moon','waning_gibbous','third_quarter','waning_crescent','new_moon','waxing_crescent','first_quarter','waxing_gibbous'];
  if(!moons.every(id=>env[id]?.p?.length))throw Error('Missing moon phase');
  const scope={body:'moon',cloud:'off',stars:0};
  const weather=['clear','rain','storm','overcast','snow'].map(weather=>checksum({weather}));
  const phases=moons.map(moon=>checksum({...scope,moon}));
  const types=['off','flat','volume','soft','billow'].map(cloud=>checksum({cloud}));
  const shifted=checksum({cloud:'volume',east:27,south:-46});
  const bank={cloud:'billow',weather:'clear'};
  const dynamic=[4,44,128].map(cloudDepth=>checksum({...bank,cloudDepth}));
  const empty=[checksum({...bank,coverage:0}),checksum({...bank,opacity:0})];
  const legacy={...sky};delete legacy.cloudDepth;
  if(!C.validSky(legacy)||C.validSky({...sky,cloudDepth:-4}))throw Error('cloud depth validation');
  const zero=checksum({opacity:0});
  const stellar=checksum({...scope,stars:90}),bare=checksum(scope);
  const light=lighting({cloud:'billow',weather:'rain'}),worker=C.makeRayWorker();
  const frame=await worker.render(v,cam,384,light);
  worker.stop();
  const same=frame.toDataURL()===C.rayImage(v,cam,384,light).toDataURL();
  const at={at:[1,1,2],height:2,id:'a'},data={world:v,origin:[0,0,0]};
  const level=(a,b)=>{
   v.skyLight=new Uint8Array(v.cells.length/2).fill(a<<4|a);
   v.blockLight=new Uint8Array(v.cells.length).fill(b);
   const brightness=C.standLight(data,at),stage=[{...at,brightness}];
   return C.localStageLight(C.defaultLight,{stage,light:{style:'vanilla',light:[1,1,1]}},'a');
  };
  const open=level(15,0),dark=level(2,0),torch=level(2,14);
  delete v.skyLight;delete v.blockLight;v.canopy=new Uint16Array(144).fill(8);
  const shade=C.standLight(data,at);
  return {dynamic,empty,cloudCount:env.clouds.alpha.filter(x=>x>96).length,phases,weather,types,shifted,zero,stellar,bare,same,
   scale:[open.ambient,dark.ambient,torch.ambient],shade,tint:torch.tint};
 });
 assert.ok(facts.cloudCount>1000);
 assert.equal(new Set(facts.phases).size,8);assert.equal(new Set(facts.weather).size,5);
 assert.equal(new Set(facts.dynamic).size,3);
 assert.deepEqual(facts.empty,[facts.types[0],facts.types[0]]);
 assert.equal(new Set(facts.types).size,5);assert.notEqual(facts.types[2],facts.shifted);
 assert.equal(facts.zero,facts.types[0]);assert.notEqual(facts.stellar,facts.bare);
 assert.ok(facts.same);assert.ok(facts.shade[0]<15);
 const [lit,dark,torch]=facts.scale;
 assert.ok(lit>dark*4&&torch>dark*3&&facts.tint[0]>facts.tint[2]);
 await capture('vanilla');
 await apply('finder-pane','light');await apply('light-style','studio');await apply('light-preset-3d','hero');
 await capture('studio');
 await apply('finder-pane','sky');
 await p.selectOption('[data-sky=weather]','snow');await apply('sky-frame');
 await capture('snow');
 await p.selectOption('[data-sky=weather]','clear');await apply('weather','night');
 await p.selectOption('[data-sky=body]','moon');await p.selectOption('[data-sky=moon]','waxing_crescent');
 await apply('sky-frame');await capture('moon');
 await p.selectOption('[data-sky=cloud]','flat');
 await p.selectOption('[data-sky=weather]','rain');await capture('rain');
 await shot(p,'scene-sky-settings');
 await p.selectOption('[data-sky=cloud]','billow');await idle();
 await capture('billow');
 const saved=await p.evaluate(()=>[f.sky,f.style,f.profile,f.tune,{...f.opt,extend:f.extend!==false}]);
 await ui.choose(p,'#world-output','1280');await p.click('#accept-view');
 await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&document.getElementById('busy').hidden);
 const stored=await p.evaluate(()=>{
  const b=A.s.background.view;
  C.validateScene(A.s);
  const bad=structuredClone(b);bad.sky.coverage=999;
  return [b.sky,b.style,b.profile,b.tune,b.opt,C.validStage(bad)];
 });
 assert.equal(stored.pop(),false);assert.deepEqual(stored,saved);
 await apply('space');await idle();
 assert.deepEqual(await p.evaluate(()=>[f.sky,f.style,f.profile,f.tune,{...f.opt,extend:f.extend!==false}]),saved);
 await apply('finder-pane','sky');await apply('sky-reset');await idle();
 assert.equal(await p.inputValue('[data-sky=weather]'),'clear');
 console.log('Sky OK · 8 moon phases · 5 cloud styles, volume density and depth · 5 climates · shadow and block light · worker parity · restore');
});
