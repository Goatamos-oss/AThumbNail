// Physical controls are scoped to directing. Keep editor shortcuts, flight
// bindings, project data and the OS keyboard layout out of the mapping.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform,t=(zh,en)=>C.i18n.english?en:zh;
const storage='athumbnail.direct.controls.v1';
let session;
function saved(){
 if(session)return structuredClone(session);
 try{
  const v=JSON.parse(localStorage.getItem(storage));
  if(v&&typeof v==='object'&&!Array.isArray(v))return v;
 }catch{}
 return {};
}
function write(prefs){
 session=structuredClone(prefs);
 try{localStorage.setItem(storage,JSON.stringify(prefs));return true}catch{return false}
}
const newKeys=[
 ['slow','KeyX','切换慢速走位','Toggle slow motion'],['shutter','KeyT','切换抓拍时机','Cycle shutter trigger'],
 ['earlier','Comma','前一个姿势','Previous pose'],['later','Period','后一个姿势','Next pose'],
 ['savePose','KeyK','暂存姿势','Pin a pose'],['nextActor','BracketRight','切换下一位角色','Next actor'],
 ['hideTools','F1','隐藏辅助显示','Hide overlays'],
 ['compose','KeyR','小窗 · 摄像机 / 成图','Monitor · Camera / Cover'],
 ['guides','KeyH','小窗 · 切换构图线','Monitor · Cycle guides'],
 ['resize','KeyM','小窗 · 切换大小','Monitor · Resize']
];
const sections=[
 ['走位','Movement',[
  ['forward','KeyW','前进','Forward'],['back','KeyS','后退','Back'],
  ['left','KeyA','向左','Left'],['right','KeyD','向右','Right'],
  ['jump','Space','跳跃 / 上升','Jump / rise'],['crouch','ShiftLeft','潜行 / 下降','Sneak / descend'],
  ['run','ControlLeft','疾跑','Sprint'],['guard','KeyG','使用 / 格挡','Use / guard']]],
 ['取景与定格','Camera and pose',[
  ['freeze','KeyQ','定格 / 继续','Freeze / resume'],['view','F5','切换视角','Change view'],
  ['locate','KeyC','显示机位','Camera markers'],['stats','F3','帧率信息','Frame rate'],
  ['turnLeft','ArrowLeft','向左转','Turn left'],['turnRight','ArrowRight','向右转','Turn right'],
  ['lookUp','ArrowUp','抬头','Look up'],['lookDown','ArrowDown','低头','Look down']]],
 ['定格取景','Still photography',newKeys],
 ['场景互动','Interaction',[
  ['interact','KeyB','互动开关','Interaction'],['mode','KeyV','生存 / 创造','Survival / creative'],
  ['inventory','KeyE','物品栏','Inventory'],['swap','KeyF','交换双手','Swap hands'],
  ['attack','Mouse0','攻击 / 挖掘','Attack / mine'],['use','Mouse2','放置 / 使用','Place / use'],
  ['pick','Mouse1','选取方块','Pick block']]],
 ['快捷栏','Hotbar',Array.from({length:9},(_,i)=>['item'+i,'Digit'+(i+1),'物品 '+(i+1),'Slot '+(i+1)])]
];
const rows=sections.flatMap(g=>g[2]);
const byId=Object.fromEntries(rows.map(([id,code,z,e])=>[id,{code,z,e}]));
const name=id=>t(byId[id].z,byId[id].e);
const defaults=()=>Object.fromEntries(rows.map(([id,k])=>[id,k]));
const keyboard=/^(Key[A-Z]|Digit[0-9]|Space|ShiftLeft|ControlLeft|Arrow(Up|Down|Right|Left)|F([1-9]|10)|Backquote|Minus|Equal|Bracket(Left|Right)|Comma|Period|Semicolon|Quote)$/;
const physical=k=>k==='ShiftRight'?'ShiftLeft':k==='ControlRight'?'ControlLeft':k;
const mouse=id=>byId[id].code.startsWith('Mouse');
const ok=(id,k)=>typeof k==='string'&&(mouse(id)?/^Mouse[012]$/.test(k):keyboard.test(k)||/^Mouse[34]$/.test(k));
const owner=(keys,k)=>Object.keys(keys).find(id=>keys[id]===k);
function bindings(prefs){
 const keys=defaults();
 // Preserve every 0.1.5 binding, including a previously free key now used
 // by a new shortcut. Give only the missing actions a free key.
 if(prefs.keys&&typeof prefs.keys==='object'){
  const legacy=rows.filter(row=>!newKeys.includes(row));
  const valid=legacy.every(([id])=>ok(id,prefs.keys[id]));
  const entries=rows.filter(([id])=>ok(id,prefs.keys[id])).map(([id])=>[id,prefs.keys[id]]);
  const used=new Set(entries.map(([,k])=>k));
  if(valid&&used.size===entries.length){
   const restored=Object.fromEntries(entries);
   for(const [id,k] of newKeys)if(!restored[id]){
    const pick=[k,...Object.values(keys),'Backquote','KeyY','KeyU','KeyN','KeyM'].find(v=>!used.has(v)&&ok(id,v));
    restored[id]=pick;used.add(pick);
   }
   return restored;
  }
 }
 // Import the single freeze hotkey from older private builds.
 if(ok('freeze',prefs.freeze)){
  const id=owner(keys,prefs.freeze);
  if(id&&newKeys.some(([k])=>k===id))keys[id]=keys.freeze;
  if(!owner(keys,prefs.freeze))keys.freeze=prefs.freeze;
 }
 return keys;
}
const format=k=>({
 ShiftLeft:'Shift',ControlLeft:'Ctrl',Space:t('空格','Space'),ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',
 Mouse0:t('左键','LMB'),Mouse1:t('中键','MMB'),Mouse2:t('右键','RMB'),Mouse3:t('侧键 1','Mouse 4'),Mouse4:t('侧键 2','Mouse 5'),Backquote:'`',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Comma:',',Period:'.',Semicolon:';',Quote:"'"
})[k]||k.replace(/^Key|^Digit/,'');
function decode(keys,raw){
 const k=physical(raw);
 if(!(keyboard.test(k)||k?.startsWith('Mouse')))return raw;
 const id=owner(keys,k);
 return id?byId[id].code:'';
}
const sideButton=e=>e.button===3||e.button===4?'Mouse'+e.button:'';
function accept(e){
 const side=sideButton(e);
 if(side)return side;
 const code=physical(e.code);
 if(e.altKey||e.metaKey||(e.ctrlKey&&code!=='ControlLeft')||(e.shiftKey&&code!=='ShiftLeft')||!keyboard.test(code))return '';
 return code;
}
function panel(disable,look){
 const prefs=saved();
 let keys=bindings(prefs),pending='',element,query='',dirty=false;
 const sensitivity=v=>Math.max(10,Math.min(250,Math.round(Number(v)||100)));
 let gain=sensitivity(prefs.sensitivity??look?.sensitivity),inverse=(prefs.invert??look?.invert)===true;
 let sprintToggle=prefs.sprintToggle===true,rawInput=prefs.rawInput!==false;
 let hand=prefs.mainHand==='left'?'left':'right';
 function reset(){
  cancel();keys=defaults();inverse=false;gain=100;hand='right';sprintToggle=false;rawInput=true;dirty=true;
 }
 const status=txt=>{
  if(element)element.querySelector('[data-pilot-note]').textContent=txt||t('点动作，再按一个键。重复键自动互换。','Click an action and press a key. Reusing a key swaps the bindings.');
 };
 function mark(id){
  pending=id;disable(!!id);
  if(!element)return;
  for(const btn of element.querySelectorAll('[data-pilot-bind]')){
   const v=btn.dataset.pilotBind,wait=id===v;
   btn.setAttribute('aria-pressed',wait+'');
   btn.querySelector('kbd').textContent=wait?t('请按键','Press key'):format(keys[v]);
  }
  status(id?t('按键盘或鼠标侧键，Esc 取消。','Press a key or side button. Esc cancels.'):'');
 }
 function cancel(){if(pending)mark('')}
 function put(id,k){
  const other=owner(keys,k);
  if(other)keys[other]=keys[id];
  keys[id]=k;dirty=true;mark('');
  if(other&&id!==other)status(t('已互换「'+name(id)+'」和「'+name(other)+'」。','Swapped '+name(id)+' and '+name(other)+'.'));
  else status(name(id)+' · '+format(k));
 }
 function capture(e){
  if(!pending||!element?.isConnected||element.hidden)return false;
  if(e.key==='Tab'){cancel();return false}
  e.preventDefault();e.stopImmediatePropagation();
  if(e.isComposing||e.repeat)return true;
  if(e.key==='Escape'){cancel();return true}
  const k=accept(e);
  if(k)put(pending,k);
  else status(t('请用单个按键。Esc、Tab、回车和 / 用于控制面板。','Choose a single key. Esc, Tab, Enter and / control the panel.'));
  return true;
 }
 const compact=s=>s.toLowerCase().replace(/\s/g,'');
 function render(root,q=''){
  element=root;query=q;
  const match=(...values)=>!q||values.some(v=>compact(v).includes(q));
  const all=match('表演','Perform','Direct','扮演');
  const tuning=all||match('惯用手左手右手鼠标灵敏度反转垂直视角原始输入疾跑按住切换侧键','main hand left right mouse sensitivity invert vertical look raw input sprint hold toggle side button');
  const groups=sections.map(([z,e,list])=>{
   const options=list.filter(([id,,a,b])=>all||match(z,e,a,b,format(keys[id])));
   return !options.length?'':'<div class="pk-group"><strong>'+t(z,e)+'</strong><div class="pk-grid">'+options.map(([id])=>{
    const text=name(id);
    if(mouse(id))return '<label><span>'+text+'</span><select data-pilot-mouse="'+id+'" aria-label="'+text+'">'+['Mouse0','Mouse2','Mouse1'].map(v=>'<option value="'+v+'"'+(keys[id]===v?' selected':'')+'>'+format(v)+'</option>').join('')+'</select></label>';
    return '<button type="button" data-pilot-bind="'+id+'" aria-pressed="false"><span>'+text+'</span><kbd>'+format(keys[id])+'</kbd></button>';
   }).join('')+'</div></div>';
  }).join('');
  if(!groups&&!tuning)return false;
  root.innerHTML='<div class="pk-control" translate="no">'+
   '<div class="pk-status"><span role="status" data-pilot-note></span><button type="button" data-pilot-reset>'+t('重置表演','Reset controls')+'</button></div>'+
   (tuning?'<div class="pk-tune"><label><span>'+t('鼠标灵敏度','Mouse sensitivity')+'</span><input type="range" data-pilot-gain min="10" max="250" step="1" value="'+gain+'"><output>'+gain+'%</output></label>'+
    '<label><span>'+t('惯用手','Main hand')+'</span><select data-pilot-hand><option value="right"'+(hand==='right'?' selected':'')+'>'+t('右手','Right')+'</option><option value="left"'+(hand==='left'?' selected':'')+'>'+t('左手','Left')+'</option></select></label>'+
    '<label><span>'+t('疾跑方式','Sprint')+'</span><select data-pilot-sprint><option value="hold"'+(!sprintToggle?' selected':'')+'>'+t('按住','Hold')+'</option><option value="toggle"'+(sprintToggle?' selected':'')+'>'+t('切换','Toggle')+'</option></select></label>'+
    '<label><input type="checkbox" data-pilot-raw'+(rawInput?' checked':'')+'>'+t('原始鼠标输入','Raw mouse input')+'</label>'+
    '<label><input type="checkbox" data-pilot-invert'+(inverse?' checked':'')+'>'+t('反转垂直视角','Invert vertical look')+'</label></div>':'')+
   groups+'<p>'+t('连按两次前进可疾跑，连按两次跳跃切换飞行。左右 Shift 和 Ctrl 各自通用。','Double-tap forward to sprint, jump twice to fly. Either Shift or Ctrl key works.')+'</p></div>';
  status();
  root.onclick=e=>{
   const b=e.target.closest('button');
   if(!b)return;
   if(b.hasAttribute('data-pilot-reset')){
    reset();render(root,query);status(t('保存后恢复默认表演键位和灵敏度。','Save to restore the default controls and sensitivity.'));
    root.querySelector('[data-pilot-reset]')?.focus({preventScroll:true});
   }else if(b.dataset.pilotBind){
    const id=b.dataset.pilotBind;
    mark(id===pending?'':id);b.focus({preventScroll:true});
   }
  };
  root.oninput=e=>{
   const v=e.target;
   if(v.hasAttribute('data-pilot-gain')){
    gain=sensitivity(v.value);v.nextElementSibling.textContent=gain+'%';dirty=true;
   }
   if(v.hasAttribute('data-pilot-raw')){rawInput=v.checked;dirty=true}
   if(v.hasAttribute('data-pilot-invert')){inverse=v.checked;dirty=true}
  };
  root.onchange=e=>{
   if(e.target.hasAttribute('data-pilot-sprint')){sprintToggle=e.target.value==='toggle';dirty=true;return}
   if(e.target.hasAttribute('data-pilot-hand')){hand=e.target.value==='left'?'left':'right';dirty=true;return}
   const id=e.target.dataset.pilotMouse;
   if(!id||!ok(id,e.target.value))return;
   put(id,e.target.value);
   for(const sel of root.querySelectorAll('[data-pilot-mouse]'))sel.value=keys[sel.dataset.pilotMouse];
  };
  root.onmousedown=e=>{if(sideButton(e)&&pending)capture(e)};
  root.onmouseup=root.onauxclick=e=>{if(sideButton(e))e.preventDefault()};
  root.onfocusout=e=>{if(pending&&e.target.dataset.pilotBind&&!e.relatedTarget?.dataset?.pilotBind)cancel()};
  return true;
 }
 function commit(){
  if(!dirty)return true;
  return write({...saved(),keys,freeze:keys.freeze,invert:inverse,sensitivity:gain,mainHand:hand,sprintToggle,rawInput});
 }
 return {render,capture,reset,commit,cancel,get pending(){return !!pending}};
}
P.keys={saved,write,bindings,format,decode,physical,owner,accept,sideButton,panel,name};
})();
