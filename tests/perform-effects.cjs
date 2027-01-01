'use strict';
const {stage,save}=require('./perform-field.cjs');
require('./perform-page.cjs')(async({p,scene,idle,assert,shot})=>{
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await stage(p,scene,idle);
 await p.evaluate(async()=>{
  await C.prepareItems(['item/diamond_sword','item/trident','item/arrow','item/totem_of_undying','item/mace','item/bow','item/crossbow_standby'],{held:false});
  const d=A.space,b=bFixture,P=C.perform;
  const actor=C.blankActor('other','Alex','alex');
  actor.pose='calm';C.equipHand(actor,'right','none');C.equipHand(actor,'left','none');
  const second={id:actor.id,heading:180,height:1.84,at:[b.x+.5,b.y,b.z+2.12],dim:d.blocks.field.dim};
  d.stands.push(second);d.draft.actors.push(actor);d.newIDs.push(actor.id);d.history.flush();d.render();
  const begin=P.begin;
  P.begin=(...args)=>window.ctrl=begin(...args);
  window.capture=async function(name){
   const reader=d.lensPreview();
   try{
    const full=await reader.frame({opt:ctrl.output.opt,travel:0,look:{tune:d.tune,finish:d.finish,weather:d.weather,
     style:d.style,profile:d.profile,focus:ctrl.output.focus}},960);
    try{return C.platformCrop(await full(ctrl.output.lensFX,false),d.draft).toDataURL()}finally{full.stop()}
   }finally{reader.stop()}
  };
 });
 await idle();
 for(const [item,id] of [['mace','wind_burst'],['trident','riptide'],['totem_of_undying','totem'],['bow','poison'],['bow','flame'],['diamond_sword','sweeping_edge'],['diamond_sword','fire_aspect']]){
  const row=await p.evaluate(async({item,id})=>{
   const d=A.space,q=C.perform.begin(d),s=q.state,check=(ok,label)=>{if(!ok)throw Error(id+' · '+label)};
   try{
    q.equip(0,'item/'+item);
    q.look(0,14-s.pitch);q.freeze();
    check(!q.effects.assign('right','bogus'),'unknown effect');
    check(q.effects.assign('right',id),'effect select');
    check(C.perform.handEffect(q.actor,'right')===id,'equipped');
    if(id==='totem')check(!q.actor.hands.right.glint,'totem added an enchantment');
    else if(item!=='bow'||id==='flame')check(q.actor.hands.right.glint,'glint');
    q.equip(1);check(C.perform.handEffect(q.actor,'right')==='none','leaked to other slot');q.equip(0);
    check(C.perform.handEffect(q.actor,'right')===id,'lost slot effect');
    q.freeze(false);
    const input=item==='mace'||item.endsWith('sword')?{attack:true}:item==='trident'||id==='totem'?{guard:true,useWorld:true}:{};
    if(item==='mace'){
     q.look(115,0);check(!q.effects.detect(input),'miss');q.look(-115,0);
     d.objects.other={locked:true};check(!q.effects.detect(input),'lock');delete d.objects.other;
    }
    if(item==='bow')q.tick({guard:true,useWorld:true});
    const prior=d.draft.labels.length,base=JSON.stringify([s.pos,d.stands.map(p=>p.at),q.output.opt,d.draft.actors[1]]);
    const cue=q.effects.detect(input);check(cue?.id===id,'no cue '+JSON.stringify(q.world.aim(true,true)?.key));
    if(id==='wind_burst')check(cue.hit.stand.id==='other','player not hit');
    q.freeze();
    check(await q.effects.apply(cue),'not applied');
    const placed=()=>d.draft.labels.slice(prior),names=placed().map(a=>a.id);
    check(placed().filter(a=>C.particleValid(a)).length>=2,'layers '+names);
    check(JSON.stringify([s.pos,d.stands.slice(0,2).map(p=>p.at),q.output.opt,d.draft.actors[1]])===base,'unwanted movement');
    if(id==='flame')check(placed().filter(a=>a.id==='particle-flame').length===2,'flame');
    if(id==='fire_aspect'){
     const fire=placed().find(a=>a.particleShape==='burn');
     check(fire?.particleFrom==='other'&&fire.particleAnchor==='feet','fire detached from target');
     const tiles=C.moteLayout(fire);
     check(tiles.length===4&&tiles.every(m=>m.front>0&&/^block\/fire_[01]$/.test(m.fire)),'missing fire overlay');
     check(Math.abs(tiles[0].y-tiles[0].h/2)<.001,'floating fire');
    }
    if(id==='totem')check(placed().every(a=>a.id==='particle-totem_of_undying'&&a.particleFrom===q.actor.id),'totem attachment');
    if(id==='poison'){
     check(placed().some(a=>a.arrowTint===C.perform.arrowTints.poison[2]),'arrow tint');
     check(placed().some(a=>a.id==='particle-effect'&&a.particleColor===C.perform.arrowTints.poison[2]),'trail');
     check(placed().some(a=>a.id==='particle-entity_effect'),'impact');
    }
    const pos=name=>C.stageAttachment(d.draft,{stage:d.stands,cam:{...C.orbitCamera(q.output.opt),java:!!d.data.place},dimension:d.blocks.field.dim,origin:d.data.origin},q.selected,name);
    const rendered=await window.capture();
    const signature=JSON.stringify(placed());
    if(item!=='bow'){
     const f=q.effects.frame();
     check(f&&f.value>1&&f.max>f.value,'frame control missing');
     check(!q.effects.scrub(Infinity),'invalid time');
     check(q.effects.scrub(1)&&placed().every(a=>a.particleFrame===1),'first frame');
     check(q.effects.scrub(f.max+10)&&placed().every(a=>a.particleFrame===a.particleDuration),'last frame');
     check(q.blocking.undo()&&signature===JSON.stringify(placed()),'scrub undo');
     check(q.blocking.undo(true)&&q.effects.frame().value===f.max,'scrub redo');
     check(q.blocking.undo()&&signature===JSON.stringify(placed()),'scrub back');
    }
    check(q.blocking.undo()&&!placed().length&&!q.effects.frame(),'undo');
    check(q.blocking.undo(true)&&signature===JSON.stringify(placed()),'redo');
    if(item!=='bow'){
     check(q.effects.scrub(1)&&q.effects.scrub(q.effects.frame().max),'scrub after redo');
     check(q.effects.assign('right','none')&&!q.actor.hands.right.glint,'residual glint');
    }
    return {rendered,names:[...names,...placed().filter(a=>a.particleBlock).map(a=>a.particleBlock)],pose:[pos('right'),pos('rightTip'),cue.hit?.contact].map(v=>v?.map(n=>+n.toFixed(3)))};
   }finally{q.close(false)}
  },{item,id});
  save('fx-'+id,row.rendered);
  console.log('PASS',id,row.names,row.pose);
  await idle();assert.equal(await p.evaluate(()=>A.space.draft.labels.length),0);
 }
 const sides=await p.evaluate(async()=>{
  const d=A.space,q=C.perform.begin(d),rows=[];
  try{
   q.freeze();
   q.equip(0,'item/crossbow_standby');q.equip('offhand','item/bow');
   q.effects.assign('left','poison');
   q.freeze(false);q.tick({guard:true});
   if(q.effects.detect({}))throw Error('offhand took over an ordinary shot');
   q.freeze();q.effects.assign('right','flame');
   for(const side of ['right','left']){
    if(side==='left')q.equip(0,'none');
    q.freeze(false);q.tick({guard:true});
    const cue=q.effects.detect({});
    if(cue?.side!==side)throw Error('wrong firing hand '+side);
    q.freeze();
    const shot=await q.effects.apply(cue);
    rows.push([shot.config.origin,shot.config.potion,q.state.override]);
    q.blocking.undo();
   }
  }finally{q.close(false)}
  return rows;
 });
 assert.deepEqual(sides,[['right','flame','aim'],['left','poison','bow']]);
 console.log('PASS bow and crossbow release hands',sides);
 assert.deepStrictEqual(errors,[]);
});
