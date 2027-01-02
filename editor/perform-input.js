// The scene editor owns the output rig. This controller owns relative input
// only while a player or mob is being piloted. No event survives the dialog.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform,E=C.performEngine;
const t=(zh,en)=>C.i18n?.english?en:zh;
const map={KeyW:'forward',KeyA:'left',KeyS:'back',KeyD:'right',Space:'jump',
 ShiftLeft:'crouch',ShiftRight:'crouch',ControlLeft:'run',ControlRight:'run',
 Mouse0:'attack',Mouse2:'guard',KeyG:'guard',
 ArrowLeft:'turnLeft',ArrowRight:'turnRight',ArrowDown:'lookDown',ArrowUp:'lookUp'};
const views=['first','follow','front'];
const viewName=k=>({first:t('第一人称','First person'),follow:t('背后','Behind'),front:t('正面','Front')})[k];
const period=1000/E.HZ;
// Process one physical axis at a time. A lone warp from the lock/unlock
// boundary must not pitch the lens to a pole. Ordinary counts remain 1:1,
// including fractional sensitivity, reversals and sustained fast turns.
function aimAxis(vertical){
 let last=0,stamp=-Infinity;
 return (distance,gain,now,fresh)=>{
  if(!distance||!Number.isFinite(distance))return 0;
  const amount=Math.abs(distance);
  const fast=now-stamp<40&&last*distance>0&&amount<=Math.abs(last)*4;
  // Only suspect a large, isolated packet. Real flicks are commonly
  // coalesced into a large aggregate; their samples are fed individually.
  const limit=fresh?Math.min(160,28/gain):vertical?Math.min(320,44/gain):Math.min(680,97/gain);
  if(amount>limit&&(!fast||amount>limit*3))return 0;
  stamp=now;last=distance;
  return distance*gain;
 };
}
P.walkControls=({q,modal,el,on,focus,refresh,notice,help,picker,leave,gear,preferences,guide,shutter,studio,monitorKey})=>{
 const pointer=el('focus'),keys=new Set(),tap=new Set();
 const translate=raw=>P.keys.decode(preferences.keys,raw),caption=id=>P.keys.format(preferences.keys[id]);
 let disposed=false,turn=0,nod=0,panning=null,time=0,debt=0,previous=null;
 const held=new Set();
 let latched=false;
 let lastJump=-Infinity,lastW=-Infinity,sprint=false,mouse='off',releaseTime=-Infinity,timeout=0;
 let level,boost=0,sway=0,aimUntil=0;
 const active=()=>!disposed&&!q.locked;
 const captured=()=>document.pointerLockElement===pointer;
 const eat=e=>{e.preventDefault();e.stopImmediatePropagation()};
 function clear(){
  keys.clear();tap.clear();panning=null;turn=nod=debt=time=aimUntil=0;
  held.clear();latched=false;lastW=lastJump=-Infinity;sprint=false;previous=null;
  level=undefined;sway=boost=0;delete q.camera.eyeLevel;delete q.camera.boost;
 }
 function status(next){
  mouse=next;modal.dataset.mouse=mouse;
  el('grab').hidden=mouse!=='free';
 }
 let obtain=0,legacyLock=false;
 let xAxis,yAxis,enter=0,freeX=null,freeY=null,parts=null;
 function resetMouse(){
  turn=nod=0;freeX=freeY=parts=null;
  xAxis=aimAxis(false);yAxis=aimAxis(true);enter=performance.now();
 }
 function unlock(){
  ++obtain;clearTimeout(timeout);resetMouse();status('off');
  if(captured())document.exitPointerLock?.();
 }
 function unlocked(){
  if(!active()||captured()||mouse!=='waiting')return;
  clearTimeout(timeout);resetMouse();status('free');focus();
 }
 function request(){
  if(!active())return;
  const ticket=++obtain;
  clearTimeout(timeout);resetMouse();focus();
  if(captured()){status('locked');return}
  status('waiting');
  if(!pointer.requestPointerLock){unlocked();return}
  const attempt=raw=>{
   if(obtain!==ticket||!active()||mouse!=='waiting')return;
   legacyLock=false;
   const fail=error=>{
    if(obtain!==ticket||!active()||mouse!=='waiting')return;
    if(raw&&['TypeError','NotSupportedError'].includes(error?.name)){
     attempt(false);return;
    }
    unlocked();
   };
   try{
    const pending=raw?pointer.requestPointerLock({unadjustedMovement:true}):pointer.requestPointerLock();
    if(pending?.catch)pending.catch(fail);
    else legacyLock=true;
   }catch(error){fail(error)}
  };
  timeout=setTimeout(()=>{if(ticket===obtain)unlocked()},900);
  attempt(preferences.rawInput!==false);
 }
 function applyLook(){
  if(!turn&&!nod)return;
  aimUntil=performance.now()+100;
  q.look(turn,nod);turn=nod=0;
 }
 function step(){
  const input={useWorld:keys.has('Mouse2')||tap.has('Mouse2')};
  for(const code of keys)input[map[code]]=true;
  for(const code of tap)input[map[code]]=true;
  tap.clear();
  // Double-tap lasts for this forward stride. A held key never latches.
  if(input.crouch||input.back||!input.forward)sprint=false;
  input.run=sprint||(preferences.sprintToggle?latched:!!input.run);
  const effect=q.effects?.detect(input);
  if(effect){
   review(false);
   // The default straight-on review hides the impact behind the target.
   // Offset the working view only. The output camera and pilot stay put.
   if(q.camera.pilot==='first')q.camera.azimuth=effect.side==='left'?72:-72;
   try{
    const done=q.effects.apply(effect);
    if(done?.then)done.then(()=>{if(!disposed)refresh()}).catch(e=>{if(!disposed)notice(e.message)});
    refresh();
   }catch(e){notice(e.message)}
   return;
  }
  previous=q.state.pos.slice();
  if(q.tick(input)){
   previous=null;notice(t('已回到最近的落脚点','Returned to the last foothold'));
  }
 }
 function settle(){
  if(!active())return;
  applyLook();
  // A short click followed by Q in the same physics tick is still a pose.
  if(tap.size)step();
  else q.holdFrame(previous,debt/period);
 }
 function review(commit=true){
  if(!active())return;
  if(commit)settle();
  if(!active())return;
  clear();q.freeze();releaseTime=performance.now();
  unlock();focus();refresh();
 }
 function resume(){
  if(disposed||!q.locked)return;
  el('instructions').hidden=true;picker(false);
  clear();q.freeze(false);refresh();request();
 }
 function pause(){
  if(disposed)return;
  clear();
  if(active())review(false);
 }
 function cycle(){
  if(!active())return;
  const cam=q.camera;
  cam.mode=views[(views.indexOf(cam.mode)+1)%views.length];
  q.draw();refresh();notice(viewName(cam.mode),900);
 }
 function escape(){
  if(studio.sheet.opened){studio.sheet.close();return}
  if(studio.hide()){studio.resetClean();studio.sync();return}
  if(gear.opened){gear.close();return}
  if(!el('instructions').hidden){help();return}
  if(!el('picker').hidden){picker(false);return}
  if(active()){review();return}
  // Escape may cause both a native pointer unlock and dialog cancellation.
  if(performance.now()-releaseTime>260)leave(false);
 }
 function keyDown(e){
  if(disposed)return;
  if(studio.sheet.opened){
   if(e.key==='Escape'){eat(e);studio.sheet.close()}
   return;
  }
  // Some Windows IMEs flag physical shortcuts as composing even when the
  // pointer is captured. Never interrupt text or search composition.
  const raw=P.keys.sideButton(e)||e.code||(/^[a-z]$/i.test(e.key)?'Key'+e.key.toUpperCase():''),code=translate(raw);
  if(e.target===el('pose-name')){
   e.stopImmediatePropagation();
   if(e.isComposing||e.keyCode===229)return;
   if(raw==='Escape'){e.preventDefault();focus()}
   if(raw==='Enter'||raw==='NumpadEnter'){e.preventDefault();if(!e.repeat)el('save-pose').click()}
   return;
  }
  if(e.isComposing&&(gear.opened||e.target===el('find')||!/^Key[BVCEFQXTK]$/.test(code)))return;
  if(guide.capture){eat(e);guide.key(e);return}
  if(code==='Escape'){
   eat(e);if(!e.repeat)escape();return;
  }
  if(gear.opened||e.target===el('find')){
   if(gear.opened&&e.target?.closest?.('button')&&['Enter','NumpadEnter','Space'].includes(raw)){
    e.stopImmediatePropagation();return;
   }
   if(code==='Enter'||code==='NumpadEnter'){
    eat(e);
    if(gear.opened)gear.chooseFirst();else el('palette').querySelector('button')?.click();
   }else if(code==='KeyE'&&gear.opened&&e.target!==el('item-query')){eat(e);gear.close()}
   else e.stopImmediatePropagation();
   return;
  }
  if(!active()&&(e.ctrlKey||e.metaKey)&&['KeyZ','KeyY'].includes(raw))return;
  if(e.altKey||e.metaKey)return;
  if(code==='F3'){
   eat(e);
   if(!e.repeat){
    const stats=el('stats');stats.hidden=!stats.hidden;
    if(!stats.hidden)stats.textContent='…';
   }
   return;
  }
  if(code==='F5'){eat(e);if(!e.repeat)cycle();return}
  if(code==='Slash'){eat(e);if(!e.repeat){review();help()}return}
  if(!el('instructions').hidden){if(code!=='Tab')e.stopImmediatePropagation();return}
  if(e.target.matches?.('select,input,button')&&['Enter','Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(raw))return;
  if(['KeyR','KeyH','KeyM'].includes(code)&&!e.ctrlKey){
   eat(e);if(!e.repeat)monitorKey(code);return;
  }
  if(guide.key(e,code)||shutter.key(e,code)){eat(e);return}
  if(code==='KeyQ'){eat(e);if(!e.repeat){if(active())review();else resume()}return}
  if(code==='Enter'||code==='NumpadEnter'){eat(e);if(!e.repeat){settle();leave(true)}return}
  if(code==='KeyE'){eat(e);if(!e.repeat)gear.open();return}
  if(!active()){
   if(map[code]&&!e.ctrlKey&&!/^(Control|Shift)/.test(code)){
    eat(e);if(!e.repeat)notice(t('按 '+guide.legend()+' 继续走位','Press '+guide.legend()+' to resume'));
   }
   return;
  }
  if(code==='Tab'){eat(e);if(!e.repeat)review();return}
  if(code==='KeyF'||/^Digit[1-9]$/.test(code)){
   eat(e);if(!e.repeat)gear.setSlot(code==='KeyF'?'swap':Number(code.at(-1))-1);return;
  }
  if(!map[code]){
   if(e.ctrlKey)eat(e);
   return;
  }
  eat(e);
  if(e.repeat||held.has(raw))return;
  held.add(raw);
  if(keys.has(code))return;
  if(map[code]==='run'){
   lastW=-Infinity;sprint=false;
   if(preferences.sprintToggle)latched=!latched;
  }
  const now=performance.now();
  if(code==='Space'){
   if(now-lastJump<=340){
    lastJump=-Infinity;
    q.adjust('flight',!q.state.flying);refresh();
    notice(q.state.flying?t('飞行 · '+caption('jump')+' 上升，'+caption('crouch')+' 下降','Flying · '+caption('jump')+' up, '+caption('crouch')+' down'):t('已停止飞行','Flight off'),1550);
   }else lastJump=now;
  }
  if(code==='KeyW'){
   if(!keys.has('ControlLeft')&&!latched&&now-lastW<=320)sprint=true;
   lastW=keys.has('ControlLeft')||latched?-Infinity:now;
  }
  keys.add(code);tap.add(code);
 }
 on(window,'keydown',keyDown,{capture:true});
 function releaseKey(e,raw){
  const code=translate(raw);
  held.delete(raw);
  if(code==='KeyW')sprint=false;
  if(!keys.has(code))return;
  eat(e);
  // Either physical Ctrl/Shift may still be held.
  for(const down of held)if(translate(down)===code)return;
  keys.delete(code);
  if(map[code]==='run')tap.delete(code);
 }
 on(window,'keyup',e=>releaseKey(e,e.code),{capture:true});
 // mousedown is delivered even when another mouse button is held.
 // Consume the Back/Forward gesture only inside the directing surface.
 on(window,'mousedown',e=>{
  const raw=P.keys.sideButton(e);
  if(!raw||disposed)return;
  eat(e);
  if(guide.capture||active()||translate(raw)==='KeyQ')keyDown(e);
 },{capture:true});
 on(window,'mouseup',e=>{
  const raw=P.keys.sideButton(e);
  if(raw&&!disposed){eat(e);releaseKey(e,raw)}
 },{capture:true});
 on(window,'auxclick',e=>{if(!disposed&&P.keys.sideButton(e))eat(e)},{capture:true});
 on(document,'pointerlockchange',()=>{
  if(captured()){
   if(!active()){unlock();return}
   clearTimeout(timeout);resetMouse();status('locked');focus();
  }else if(mouse==='locked')pause();
 });
 // On promise-based hosts a failed raw request can also dispatch an
 // error event while the normal lock retry is already in progress.
 on(document,'pointerlockerror',()=>{if(legacyLock)unlocked()});
 on(el('grab'),'click',request);
 on(pointer,'mouseleave',()=>{freeX=freeY=null});
 on(document,'pointermove',e=>{
  parts=null;
  if(!active()||!captured()||e.pointerType!=='mouse'||!e.getCoalescedEvents)return;
  // Avoid building a sample array for small, unambiguous deltas.
  if(Math.abs(e.movementX)>24||Math.abs(e.movementY)>24)parts=e;
 },{capture:true});
 on(document,'mousemove',e=>{
  if(!active()||document.hidden)return;
  const packet=parts;parts=null;
  const gain=E.sensitivity(preferences.sensitivity),invert=preferences.invert?-1:1;
  const now=performance.now(),fresh=now-enter<85;
  if(!captured()){
   if(mouse!=='free'||!pointer.contains(e.target)||e.target.closest?.('button,#pt-output')){
    freeX=freeY=null;return;
   }
   // Unlocked hosts may deliver a mouse move from the other side of
   // the screen on re-entry. Only compare locations inside this view.
   const x=freeX,y=freeY;
   freeX=e.clientX;freeY=e.clientY;
   if(x!==null){
    turn+=xAxis(freeX-x,gain,now,fresh);
    nod+=yAxis(freeY-y,gain,now,fresh)*invert;
   }
   return;
  }
  if(mouse!=='locked')return;
  const move=sample=>{
   turn+=xAxis(sample.movementX,gain,now,fresh);
   nod+=yAxis(sample.movementY,gain,now,fresh)*invert;
  };
  if(packet&&packet.timeStamp===e.timeStamp&&packet.movementX===e.movementX&&packet.movementY===e.movementY){
   const samples=packet.getCoalescedEvents();
   if(samples.length>1){
    // A few hosts omit relative motion on their constituent events.
    let x=0,y=0;
    for(const sample of samples){x+=sample.movementX;y+=sample.movementY}
    if(x===e.movementX&&y===e.movementY){for(const sample of samples)move(sample);return}
   }
  }
  move(e);
 },{capture:true});
 on(pointer,'contextmenu',e=>e.preventDefault(),{capture:true});
 on(pointer,'mousedown',e=>{
  if(!active()||(!captured()&&e.target.closest('button,#pt-output'))||![0,1,2].includes(e.button))return;
  eat(e);focus();
  const name=translate('Mouse'+e.button);
  if(name==='Mouse1'){gear.pick();return}
  keys.add(name);tap.add(name);
 },{capture:true});
 on(window,'mouseup',e=>{if(keys.delete(translate('Mouse'+e.button)))eat(e)},{capture:true});
 on(pointer,'pointerdown',e=>{
  if(active()||panning||![0,2].includes(e.button)||e.target.closest('button,#pt-output'))return;
  if(!el('picker').hidden)picker(false);if(!el('instructions').hidden)help();
  focus();e.preventDefault();
  if(q.camera.mode==='fixed')return;
  panning={id:e.pointerId,x:e.clientX,y:e.clientY};
  pointer.setPointerCapture(e.pointerId);
 });
 on(pointer,'pointermove',e=>{
  if(panning?.id!==e.pointerId||active())return;
  const dx=e.clientX-panning.x,dy=e.clientY-panning.y;
  panning.x=e.clientX;panning.y=e.clientY;
  q.camera.pitch=E.clamp(q.camera.pitch+dy*.32,-68,81);
  q.camera.azimuth=E.turn(q.camera.azimuth+q.sign*dx*.32);
  q.draw();
 });
 for(const name of ['lostpointercapture','pointercancel','pointerup'])on(pointer,name,e=>{
  if(panning?.id===e.pointerId)panning=null;
 });
 let wheel=0,wheelTime=0;
 on(pointer,'wheel',e=>{
  if(!e.deltaY)return;
  eat(e);
  if(e.altKey||!captured()&&el('output').contains(e.target)){
   const now=performance.now();
   if(now-wheelTime>110){monitorKey('KeyM',-Math.sign(e.deltaY));wheelTime=now;wheel=0}
   return;
  }
  if(active()){
   const now=performance.now();
   if(now-wheelTime>180||Math.sign(e.deltaY)!==Math.sign(wheel))wheel=0;
   wheelTime=now;wheel+=e.deltaMode?e.deltaY*40:e.deltaY;
   if(Math.abs(wheel)>=30){gear.scroll(Math.sign(wheel));wheel=0}
  }else if(q.camera.mode!=='fixed'){
   q.camera.distance=E.clamp(q.camera.distance+Math.sign(e.deltaY)*.35,1.5,21);q.draw();
  }
 },{passive:false});
 on(window,'blur',pause);
 on(document,'visibilitychange',()=>{if(document.hidden)pause()});
 on(modal,'cancel',e=>{e.preventDefault();escape()});
 // Only the operator's lens responds to locomotion. This state never
 // touches the shot camera, saved pose, actor scale, or monitor projection.
 function easeView(elapsed){
  const s=q.state,c=q.camera,eye=P.eyeHeight(q.actor,s);
  const mix=(v,target,ms)=>Math.abs(target-v)<.0001?target:target+(v-target)*Math.exp(-elapsed/ms);
  level=preferences.effects?mix(level??eye,eye,46):eye;
  const target=preferences.effects&&s.run&&!s.crouch?.1:0;
  boost=mix(boost,target,75);
  const moving=preferences.effects&&c.mode==='first'&&s.grounded&&!s.flying&&s.stride>.02;
  const phase=E.sample(s,debt/period).phase*Math.PI/180;
  sway=mix(sway,moving?-Math.abs(Math.sin(phase))*s.stride*(s.crouch?.012:.043):0,30);
  const changed=level+sway!==c.eyeLevel||boost!==c.boost;
  c.eyeLevel=level+sway;c.boost=boost;
  return changed;
 }
 function frame(now){
  if(!active())return;
  const rev=q.revision;
  applyLook();
  // Physics advances at 20 Hz, but aim and eye interpolation follow display
  // frames. At most three ticks run after a long renderer stall.
  const elapsed=Math.max(0,time?now-time:0);
  const scaled=elapsed*shutter.rate;
  debt=Math.min(period*3,debt+scaled);time=now;
  while(debt>=period){
   debt-=period;step();
   if(!active())return;
   const hit=q.moments.consume();
   if(hit){shutter.stop(hit);return}
  }
  let pos;
  if(previous&&previous.some((v,i)=>v!==q.state.pos[i])){
   pos=previous.map((v,i)=>v+(q.state.pos[i]-v)*debt/period);
  }
  if(!pos&&previous&&(q.state.stride||q.state.attack>=0))pos=q.state.pos;
  q.camera.partial=debt/period;
  if(easeView(scaled)||pos||rev!==q.revision)q.draw(pos,q.camera.partial);
  if(rev!==q.revision)refresh(false);
 }
 return {frame,clear,review,resume,request,get turning(){return performance.now()<aimUntil},dispose(){
  disposed=true;clear();unlock();
 }};
};
})();
