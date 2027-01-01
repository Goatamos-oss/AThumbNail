'use strict';
const {stage}=require('./perform-field.cjs');
require('./perform-page.cjs')(async({p,scene,idle,assert,shot})=>{
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await stage(p,scene,idle);
 const metrics=await p.evaluate(async()=>{
  const P=C.perform,d=A.space,q=P.begin(d),vp=q.volley;
  const check=(v,msg)=>{if(!v)throw Error(msg)};
  const counts=()=>[d.stands.length,d.draft.labels.length];
  q.freeze();const first=q.selected;
  const arrow=await vp.place({item:'arrow',origin:'eyes',step:100});
  check(arrow.route.hit?.cell?.join()===bFixture.aim.join(),'ray crossed the wall');
  check(arrow.layers.length===3,'impact burst');
  const [prop,stream]=arrow.layers;
  check(arrow.at[2]<bFixture.aim[2],'arrow floats behind wall');
  check(C.particleValid(stream.label)&&stream.label.particleTo===prop.label.uid,'missing endpoint');
  const v={stage:d.stands,dimension:d.blocks.field.dim,cam:{java:!!d.data.place},origin:d.data.origin};
  const emit=C.stageEmitter(stream.label,v,stream.stand,d.draft);
  const vector=emit.a.particleVector;
  check(Math.abs(vector[2]-arrow.distance)<.01,'trail disconnected');
  const original=JSON.stringify(d.draft.labels);
  const mid=await vp.place({...arrow.config,step:50},'step');
  check(mid.layers.length===2&&mid.distance<arrow.distance&&d.draft.labels.length===2,'burst expired / stale labels');
  check(mid.route===arrow.route,'slider rescanned the world');
  q.blocking.undo();check(JSON.stringify(d.draft.labels)===original,'impact undo');
  q.blocking.undo(true);check(vp.slot()===mid,'redo');
  const ghost=await vp.place({item:'ender_pearl',origin:'eyes',collide:false,step:100,span:8,speed:55});
  check(ghost.at[2]>bFixture.aim[2]&&ghost.at[1]<ghost.route.nodes[0].at[1]-.7,'free arc');
  const directions=[];
  for(const item of ['arrow','spectral_arrow','trident','snowball','ender_pearl','egg','wind_charge','fire_charge']){
   const row=await vp.place({item,span:2,offsetY:-14});
   const {label,stand}=row.layers[0],actor=C.navigationSubject(label,stand);
   check(actor.inFlight&&!actor.shadow,'model orientation');
   const nav=C.navigationModel(actor);
   check(nav.origin.every(k=>Math.abs(k)<1e-6),'incorrect pivot');
   if(item.endsWith('arrow')||item==='trident'){
    const pts=nav.faces.flatMap(f=>[f.p,f.p1,f.p2,f.p3]);
    // The outer corners of an atlas quad can be transparent and lower
    // than the shaft. Measure the centre of the leading cross section.
    const ang=stand.tilt*Math.PI/180,axis=[0,-Math.sin(ang),Math.cos(ang)];
    const dot=([x,y,z])=>y*axis[1]+z*axis[2];
    const length=Math.max(...pts.map(dot)),front=pts.filter(p=>dot(p)>length-.001);
    const tip=axis.map((_,i)=>(Math.min(...front.map(p=>p[i]))+Math.max(...front.map(p=>p[i])))/2);
    check(stand.tilt<0&&tip[1]>0&&tip[2]>6,'tip inverted '+item);
    check(Math.abs(Math.atan2(tip[1],tip[2])-14*Math.PI/180)<.04,'misaligned shaft '+item);
    directions.push([item,tip[1].toFixed(3),tip[2].toFixed(3)]);
   }
  }
  vp.remove();check(counts().join()==='1,0','layer leak');
  const pig=q.add('mob-pig');q.select(first);
  const shot=await vp.place({item:'snowball',origin:'eyes',target:pig,step:100});
  check(shot.route.hit?.id===pig,'missed actor '+JSON.stringify([shot.route.hit?.name,shot.route.nodes.map(n=>n.at),q.available.get(pig).state.pos]));
  q.freeze(false);check(!vp.slot()&&counts()[1]===4,'resume dropped prop');
  q.close(false);check(counts().join()==='1,0','cancel changed original');
  const start=P.begin;P.begin=(...a)=>window.actorQ=start(...a);
  return {wall:arrow.route.distance,gravity:ghost.at[1],directions};
 });
 console.log('PASS physical prop orientation, sweep, particles, batching, history and cancellation',metrics);
 await idle();
 if(!await p.isVisible('#perform-open'))await p.click('[data-action="finder-pane"][data-val="stage"]');
 await p.click('#perform-open');await p.waitForSelector('#pt-output[data-revision]');
 await p.keyboard.press('q');await p.waitForSelector('#perform[data-mode=hold]');
 await p.click('[data-dp=page][data-k=props]');
 assert.equal(await p.evaluate(()=>{const keys=Array.from(document.querySelectorAll('#perform [id]'),e=>e.id);return new Set(keys).size===keys.length}),true);
 await p.selectOption('[data-fly=item]','trident');
 await p.click('[data-vp=release]');
 const ready=()=>p.waitForFunction(()=>actorQ.volley.slot()&&document.querySelector('#pt-output').dataset.revision===String(actorQ.revision)&&document.getElementById('pt-error').hidden);
 await ready();await idle();await shot(p,'arc');
 assert.ok(await p.locator('#pt-guides circle').count()>0);
 await p.click('[data-vp=end]');await ready();await idle();await shot(p,'end');
 const count=()=>p.evaluate(()=>A.space.draft.labels.length);
 assert.equal(await count(),3);
 await p.keyboard.press('Control+z');assert.equal(await count(),2);
 await p.keyboard.press('Control+y');assert.equal(await count(),3);
 await p.uncheck('#pt-route');assert.equal(await p.locator('#pt-guides circle').count(),0);
 await p.click('#pt-apply');await idle();
 assert.equal(await count(),3);
 const states=()=>p.evaluate(()=>JSON.parse(JSON.stringify([A.space.stands.map(p=>({raise:0,tilt:0,...p})),A.space.draft.labels])));
 const result=await states();
 await p.keyboard.press('Control+z');await idle();assert.equal(await count(),0);
 await p.keyboard.press('Control+y');await idle();assert.deepEqual(await states(),result);
 await p.click('#accept-view');await p.waitForFunction(()=>!A.space&&A.s.background.kind==='scene'&&document.getElementById('busy').hidden);
 const proof=await p.evaluate(async()=>{
  const s=A.s;
  const compare=src=>{
   C.validateScene(src);
   const c=C.exportCanvas(src,C.images.get(src.background.file),1280),pixels=c.getContext('2d').getImageData(0,0,1280,720).data;
   return pixels;
  };
  const token=s.labels.find(k=>k.resource==='item/trident');
  const shot=C.sceneActors(s).find(a=>a.inFlight);
  if(token?.modelRoll!==58||shot?.hands.right.roll!==58)throw Error('lost trident roll in scene');
  const a=compare(s),data=JSON.parse(JSON.stringify(C.serialise(s,true)));
  const restored=await C.restore(data);
  const b=compare(restored),props=C.sceneActors(restored).filter(a=>a.inFlight);
  let diffs=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i])diffs++;
  if(props[0]?.hands.right.roll!==58)throw Error('lost trident roll after reopen');
  return {diffs,props:props.length,trail:restored.labels.some(a=>C.particleLine(a)&&a.particleTo===props[0]?.id)};
 });
 assert.deepEqual(proof,{diffs:0,props:1,trail:true});
 assert.deepEqual(errors,[]);console.log('PASS applied shot + single undo/redo + full image roundtrip',proof);
});
