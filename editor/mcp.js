/* Opt-in, project-scoped MCP relay. Only explicit numeric pose fields cross the
   loopback connection. Never send project files, textures, paths or auth data. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app;
const t=(zh,en)=>C.i18n.english?en:zh;
const ids=Object.keys(C.joints),sides=['right','left'];
const handKeys=['x','y','z','scale','pitch','yaw','roll'];
const from=(keys,fn)=>Object.fromEntries(keys.map(k=>[k,fn(k)]));
const text=s=>typeof s==='string'?s.slice(0,100):'';
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
function requireThat(pass,message='参数无效'){
 if(!pass)throw new Error(message);
}
function keys(o,allowed){
 requireThat(record(o)&&Object.keys(o).every(k=>allowed.includes(k)));
 return Object.entries(o);
}
function bounded(v,min,max){return Number.isFinite(v)&&v>=min&&v<=max}
function vector(v,limit){
 requireThat(Array.isArray(v)&&v.length===3&&v.every(n=>bounded(n,-limit,limit)));
 return v.slice();
}
const actors=()=>A.space?.draft?.actors||A.s.actors;
const locked=a=>!!(a.canvasLocked||A.locked(a.id)||(A.space&&C.sceneLocked(A.space,a.id)));
const actorInfo=a=>({id:text(a.id),name:text(a.name),locked:locked(a),visible:a.visible!==false});
function pose(a){
 const angles=C.actorAngles(a);
 return {...actorInfo(a),preset:text(a.pose),angles:from(ids,k=>angles[k]),offsets:from(ids,k=>C.jointOffset(a,k)),
  bends:from(Object.keys(C.flexJoints),k=>[C.flexOf(a)[k]||0,C.flexAngle(a,k,1),C.flexAngle(a,k,2)]),
  hands:from(sides,side=>from(handKeys,k=>a.hands[side][k])),
  ...(a.motionFrame?{motion:{action:text(a.motionFrame.action),frame:a.motionFrame.frame}}:{})};
}
function editPose(a,args){
 const options=keys(args,['actor','preset','angles','offsets','bends','hands']);
 let edits=0;
 for(const [key,obj] of options)if(key!=='actor'&&key!=='preset')requireThat(record(obj));
 if(Object.hasOwn(args,'preset')){
  const p=C.poses.find(x=>x.id===args.preset);
  requireThat(p&&!p.motion&&!p.clip,'未知动作预设');
  C.changePose(a,p.id,false);edits++;
 }
 for(const [k,v] of keys(args.angles||{},ids)){a.angles[k]=vector(v,360);edits++}
 for(const [k,v] of keys(args.offsets||{},ids)){C.setJointOffset(a,k,vector(v,C.moveLimit));edits++}
 for(const [k,v] of keys(args.bends||{},Object.keys(C.flexJoints))){
  const [bend,y,z]=vector(v,180);
  requireThat(bounded(bend,0,C.flexLimit)&&(k!=='body'||(!y&&!z)));
  C.setFlex(a,k,bend);
  if(k!=='body'){C.setFlexAngle(a,k,1,y);C.setFlexAngle(a,k,2,z)}
  edits++;
 }
 for(const [side,h] of keys(args.hands||{},sides)){
  for(const [k,value] of keys(h,handKeys)){
   const range=k==='scale'?[20,300]:['x','y','z'].includes(k)?[-16,16]:[-360,360];
   requireThat(bounded(value,...range));
   a.hands[side][k]=value;a.hands[side].auto=false;edits++;
  }
 }
 requireThat(edits,'没有指定动作');
 delete a.clipFrame;delete a.motionFrame;
}
function setFrame(a,args){
 keys(args,['actor','action','frame','side','posture','motion','phase','stride','lookX','lookY']);
 const {actor,action,...data}=args;
 requireThat(typeof action==='string'&&Object.hasOwn(C.motion.actions,action)&&Number.isInteger(data.frame),'动作或帧号无效');
 const config={...C.motion.defaults(action),...data};
 requireThat(C.motion.valid(config),'动作参数或帧号超出范围');
 C.motion.applyPreset(a,config,false);
}
let socket,session,editing=false,connected=false,timer,watch,issue='';
const activeSession=()=>A.space?A.projects.stageSession(A.space):A.projects.session;
function execute(name,args){
 requireThat(window.athAccess?.allowed&&A.s&&session===activeSession(),'请重新配对');
 requireThat(record(args));
 const d=A.space;
 const selected=A.currentPlayer()?.id||null;
 if(name==='get_scene'){
  keys(args,[]);
  const list=actors().map(actorInfo);
  return {mode:d?'3d':'2d',selected,actors:list.slice(0,100),total:list.length,layerCount:list.length+(d?.draft||A.s).labels.length};
 }
 if(name==='list_poses'){
  keys(args,[]);
  return {poses:C.poses.filter(p=>!p.clip&&!p.motion).map(p=>({id:p.id,name:text(p.name)})),
   motions:Object.entries(C.motion.actions).map(([action,[label]])=>({action,name:text(label),lastFrame:C.motion.frames(action)}))};
 }
 const read=name==='get_pose';
 requireThat(read||name==='set_pose'||name==='set_motion_frame','不支持此操作');
 if(read)keys(args,['actor']);
 const actorId=read&&args.actor===undefined?selected:args.actor;
 const a=actors().find(x=>x.id===actorId);
 requireThat(a&&typeof actorId==='string','请指定玩家图层');
 if(read)return pose(a);
 requireThat(editing,'当前为只读');
 requireThat(!locked(a),'人物已锁定');
 requireThat(!document.querySelector('dialog[open]:not(#viewfinder):not(#finder):not(#space-editor)')&&
  !document.pointerLockElement&&!document.querySelector('input:focus,textarea:focus,[contenteditable=true]:focus')&&
  (d?(!d.loading&&d.staging&&d.history&&!d.drag):A.canOpenProject()),'请先完成当前编辑并关闭弹窗');
 const draft=structuredClone(a);
 if(name==='set_pose')editPose(draft,args);else setFrame(draft,args);
 const apply=()=>{
  for(const k of ['motionFrame','clipFrame','flex'])if(!(k in draft))delete a[k];
  Object.assign(a,draft);
 };
 A.finishEdit();
 if(d){
  d.history.flush();apply();d.staging.update();d.history.flush();
 }else A.change(apply);
 return pose(a);
}
function refresh(){
 const panel=document.getElementById('mcp-panel');
 for(const el of document.querySelectorAll('[data-action=mcp]'))el.classList.toggle('is-paired',connected);
 if(!panel)return;
 panel.querySelector('.mcp-pair').hidden=connected;
 panel.querySelector('.mcp-permission').hidden=!connected;
 panel.querySelector('#mcp-code').disabled=!!socket;
 panel.querySelector('#mcp-edit').checked=editing;
 panel.querySelector('#mcp-connect').disabled=!!socket;
 panel.querySelector('#mcp-disconnect').hidden=!socket;
 const msg=panel.querySelector('.mcp-status');
 msg.dataset.state=issue?'error':connected?'ready':'idle';
 msg.textContent=issue||(connected?t('已连接本机客户端','Local client connected'):socket?t('正在连接…','Connecting…'):t('未连接','Not connected'));
}
function disconnect(reason=''){
 const prior=socket;
 socket=session=null;editing=connected=false;issue=reason;
 clearTimeout(timer);clearInterval(watch);
 if(prior)prior.close();
 refresh();
}
function pair(code){
 if(socket||!window.athAccess?.allowed)return;
 if(!/^\d{8}$/.test(code))return disconnect(t('请输入 8 位配对码。','Enter the eight-digit code.'));
 issue='';session=activeSession();
 const failed=t('连接失败。请检查配对码和本机网络权限。','Check the pairing code and local network permission.');
 let ws;
 try{ws=socket=new WebSocket('ws://127.0.0.1:38721/athumbnail','athumbnail-mcp-v1')}catch{return disconnect(failed)}
 refresh();
 timer=setTimeout(()=>disconnect(failed),6500);
 watch=setInterval(()=>{if(!window.athAccess?.allowed||session!==activeSession())disconnect()},750);
 ws.onopen=()=>{if(ws===socket){ws.send(JSON.stringify({type:'pair',code}));code=''}};
 ws.onclose=()=>{if(ws===socket)disconnect(connected?'':failed)};
 ws.onerror=()=>{if(ws===socket)disconnect(failed)};
 ws.onmessage=e=>{
  if(ws!==socket)return;
  if(!window.athAccess?.allowed||session!==activeSession())return disconnect();
  let msg;
  try{if(typeof e.data==='string'&&e.data.length<=24576)msg=JSON.parse(e.data)}catch{}
  if(!record(msg))return disconnect(failed);
  if(!connected){
   if(msg.type!=='ready')return disconnect(failed);
   clearTimeout(timer);connected=true;refresh();return;
  }
  if(msg.type!=='call'||typeof msg.id!=='string'||msg.id.length>64)return disconnect(failed);
  const reply={type:'reply',id:msg.id};
  try{reply.result=execute(msg.name,msg.args);reply.ok=true}
  catch(err){reply.ok=false;reply.error=/^[\u3400-\u9fff，。 ]{1,36}$/.test(err.message)?err.message:'操作未完成'}
  if(ws===socket&&ws.readyState===1)ws.send(JSON.stringify(reply));
 };
}
function open(){
 if(!A.s||!window.athAccess?.allowed)return;
 issue='';
 A.modal(t('通过 MCP 连接 AI','Connect to AI via MCP'),`<div id="mcp-panel" translate="no">
  <div class="mcp-status" role="status"></div>
  <div class="mcp-pair">
   <label for="mcp-code">${t('本机配对码','Local pairing code')}</label>
   <div class="mcp-input"><input id="mcp-code" autocomplete="off" inputmode="numeric" maxlength="8" spellcheck="false" placeholder="00000000">
   <button type="button" class="primary" id="mcp-connect">${t('连接','Connect')}</button></div>
   <p>${t('在 AI 客户端运行','In your AI client, run')} <code>athumbnail_connect</code>${t(' 获取配对码。',' to get a code.')}</p>
   <details><summary>${t('首次配置','Setup')}</summary>
    <p>${t('从 GitHub 的 0.6.26 版本下载 MCP 文件。在客户端中添加 stdio 服务，命令填 node，参数填文件完整路径。','Download the MCP file from release 0.6.26 on GitHub. Add a stdio server with command node and the full path as its argument.')}</p>
    <code>AThumbNail-0.6.26-mcp.cjs</code><p>Node.js ≥ 22.13</p>
   </details>
  </div>
  <div class="mcp-permission" hidden>
   <label><input id="mcp-edit" type="checkbox">${t('允许修改动作','Allow pose edits')}</label>
  </div>
  <p>${t('客户端可读取本工程的玩家名称和姿势。换工程或退出登录会断开。','The client can read player names and poses in this project. Changing projects or signing out disconnects it.')}</p>
  <button id="mcp-disconnect" type="button">${t('断开连接','Disconnect')}</button>
 </div>`,'',430);
 const input=document.getElementById('mcp-code');
 document.getElementById('mcp-connect').onclick=()=>{const code=input.value.trim();input.value='';pair(code)};
 document.getElementById('mcp-disconnect').onclick=()=>disconnect();
 document.getElementById('mcp-edit').onchange=e=>{
  if(!connected||socket?.readyState!==1)return disconnect();
  editing=e.target.checked;
  socket.send(JSON.stringify({type:'permission',mode:editing?'edit':'read'}));
 };
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.nextElementSibling.click()}};
 refresh();
 if(!socket)input.focus();
}
for(const type of ['ath-access-paused','pagehide'])window.addEventListener(type,()=>disconnect());
A.mcp=Object.freeze({open,disconnect:()=>disconnect()});
})();
