(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,E=C.performEngine,P=C.perform;
const t=(zh,en)=>C.i18n?.english?en:zh,$=id=>document.getElementById(id);
const svg=(path)=>'<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
const icons={
 layers:svg('<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>'),
 grid:svg('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M9 4v16M15 4v16M2 9.4h20M2 14.6h20"/>'),
 resize:svg('<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>'),
 slate:svg('<path d="M3 9h18v11H3zM3 9l-1-4 18-3 1 4zM8 4l3 3M15 3l3 3M8 9l3 4M16 9l3 4M3 13h18"/>'),
 back:svg('<path d="M19 12H5m6-6-6 6 6 6"/>'),
 pause:svg('<path d="M8 5v14M16 5v14" stroke-width="4"/>'),
 undo:svg('<path d="M4 11h11a5 5 0 010 10h-3M9 6l-5 5 5 5"/>'),
 apply:svg('<path d="m4 12 5 5L20 6"/>'),
 camera:svg('<path d="M3 6h13v12H3zM16 10l6-4v12l-6-4Z"/>')
};
const esc=A.esc;
function button(id,label,icon='',text='',cls=''){
 return '<button type="button" class="pt-btn '+cls+'" id="pt-'+id+'" title="'+esc(label)+'" aria-label="'+esc(label)+'">'+(icons[icon]||'')+(text?'<span>'+esc(text)+'</span>':'')+'</button>';
}
P.entry=(d,a,p)=>{
 if(!p||!P.canPerform(a))return '';
 const ok=P.eligible(d,a,p),label=t('扮演','Direct');
 return '<button type="button" id="perform-open" class="wide" '+(ok?'':'disabled')+' title="'+
  (ok?t('亲自走位，看着输出机位定格','Move the actor while watching the output camera'):t('先显示并解锁该角色','Show and unlock the actor first'))+'">'+icons.slate+label+'</button>';
};

const sliders=[
 ['heading','身体朝向','Facing',0,359,'°'],['gaze','左右转头','Head turn',-85,85,'°'],
 ['pitch','抬头 / 低头','Head tilt',-85,85,'°'],['stride','步幅','Stride',0,100,'%'],['phase','迈步角度','Leg angle',0,359,'°']
];
const pad=(id,z,e,min,max,suffix)=>'<label class="pt-scale" id="pt-row-'+id+'"><span>'+t(z,e)+'</span>'+
 '<input type="range" id="pt-'+id+'" min="'+min+'" max="'+max+'" step="1" data-adjust="'+id+'" aria-label="'+t(z,e)+'">'+
 '<output for="pt-'+id+'" data-unit="'+suffix+'"></output></label>';
const toggle=(key,z,e)=>'<label class="pt-toggle"><input type="checkbox" id="pt-'+key+'" data-adjust="'+key+'"><span>'+t(z,e)+'</span></label>';
const moves=[
 ['stand','站立','Stand'],['watch','俯身查看','Inspect'],['hurry','疾跑','Sprint'],
 ['lunge','挥击','Strike'],['brace','格挡','Guard'],['reach','伸手','Reach']
];
const enName=k=>k.replace(/[_-]/g,' ').replace(/(^| )\w/g,c=>c.toUpperCase());
const mobileName=id=>t(C.mobs[id][0],enName(C.mobSpecies[id]||id));
const key=(k,z,e)=>'<span><kbd>'+esc(k)+'</kbd>'+t(z,e)+'</span>';
function layout(){
 const keys=P.keys.bindings(P.keys.saved()),cap=id=>P.keys.format(keys[id]);
 return '<header class="pt-head">'+button('exit',t('取消并返回布景 (Esc)','Cancel and return (Esc)'),'back')+
 '<h2 id="pt-title">'+t('扮演','Direct')+'</h2>'+P.directHistory()+'<div class="pt-shots" role="group" aria-label="'+t('观察视角','Working view')+'">'+
 [['follow','跟随','Follow'],['front','正面','Front'],['fixed','输出机位','Output']].map(([k,z,e])=>
  '<button type="button" data-shot="'+k+'">'+t(z,e)+'</button>').join('')+'</div>'+
 '<div class="pt-save">'+button('cancel',t('取消 (Esc)','Cancel (Esc)'),' ',t('取消','Cancel'))+
 button('apply',t('应用定格并返回布景 (Enter)','Apply pose and return (Enter)'),'apply',t('应用定格','Apply pose'))+'</div></header>'+
 '<div class="pt-body"><div id="pt-focus" tabindex="0" role="group" aria-label="'+t('扮演场景','Stage')+'">'+
 '<div class="pt-monitor" id="pt-monitor">'+
 '<svg id="pt-guide" viewBox="0 0 1280 720" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path id="pt-cam-lines"/><path id="pt-shape"/></svg>'+
 '<div id="pt-cam-pin" aria-hidden="true" hidden>'+icons.camera+'<span id="pt-cam-label"></span><b id="pt-cam-arrow">›</b></div>'+
 '<canvas id="pt-hands" width="1280" height="720" aria-hidden="true" hidden></canvas>'+P.blockingLayer()+'</div>'+
 '<div id="pt-reticle" aria-hidden="true"></div><span id="pt-stats" hidden></span>'+
 '<div id="pt-belt"><div id="pt-spare" hidden></div><div id="pt-hotbar"></div></div>'+
 '<div id="pt-aim-name" hidden></div><div id="pt-meter" hidden></div>'+
 '<div id="pt-tips"><button type="button" id="pt-toggle-interact" title="'+t('打开或关闭场景互动','Toggle interaction')+'"><kbd>'+esc(cap('interact'))+'</kbd><b id="pt-mode-name"></b></button><button type="button" id="pt-cycle"><kbd>'+esc(cap('mode'))+'</kbd><b>'+t('切换模式','Switch mode')+'</b></button>'+key(cap('view'),'视角','View')+
 '<span><kbd id="pt-tips-key">Q</kbd>'+t('定格','Freeze')+'</span>'+key('?','按键','Keys')+'</div>'+
 '<button id="pt-grab" type="button" hidden>'+t('点击锁定鼠标','Click to lock pointer')+'</button>'+
 '<div class="pt-label"><span id="pt-badge"></span><span id="pt-trigger" hidden></span><span id="pt-position"></span></div>'+
 '<div role="status" id="pt-notice" hidden></div>'+
 '<div id="pt-output" role="group" aria-label="'+t('小窗预览','Shot monitor')+'">'+
 '<button id="pt-screen" type="button" title="'+t('单击查看机位，拖动调整位置','Click to inspect. Drag to a corner.')+'">'+
 '<canvas id="pt-picture" width="384" height="216"></canvas><svg id="pt-grid-overlay" aria-hidden="true" preserveAspectRatio="none"></svg>'+
 '<span class="pt-caption">'+icons.camera+'<span id="pt-cam-name"></span></span>'+
 '<span id="pt-error" role="status">'+t('正在取景…','Framing…')+'</span></button>'+
 '<div class="pt-quick">'+
 '<button type="button" id="pt-monitor-source"></button>'+
 '<label id="pt-lines">'+icons.grid+'<select id="pt-mini-grid" aria-label="'+t('小窗构图线','Monitor guides')+'"></select></label>'+
 '<button type="button" id="pt-size">'+icons.resize+'</button></div></div>'+
 '</div><aside class="pt-aside">'+
 '<section class="pt-actors"><h3><span>'+t('当前角色','Character')+'</span>'+button('add',t('添加玩家或生物','Add a player or mob'),'','＋ '+t('添加','Add'))+'</h3>'+
 '<select id="pt-roles" aria-label="'+t('切换角色','Switch character')+'"></select>'+
 '<div id="pt-picker" hidden><div class="pt-find"><input type="search" autocomplete="off" id="pt-find" placeholder="'+t('搜索玩家或生物','Find a player or mob')+'" aria-label="'+t('搜索','Search')+'"></div>'+
 '<div id="pt-palette"></div></div><small id="pt-hidden" hidden>'+t('当前角色在输出机位中已隐藏。','Hidden in the output camera.')+'</small>'+
 '<div id="pt-loadout"><button type="button" id="pt-inventory">'+t('物品栏','Inventory')+'<kbd>'+esc(cap('inventory'))+'</kbd></button>'+
 '<button type="button" id="pt-enchant-open">'+t('附魔','Enchant')+'</button></div>'+
 pad('fxFrame','特效帧','Effect frame',1,20,'')+'</section>'+
 P.blockingTabs()+P.shutterUI(cap)+
 '<section id="pt-world"><h3><span>'+t('场景互动','World interaction')+'</span><small id="pt-change-count"></small></h3>'+
 '<div id="pt-interact" role="group" aria-label="'+t('挖掘与放置','Mining and placement')+'">'+
 [['off',t('关闭','Off')],['survival',t('生存','Survival')],['creative',t('创造','Creative')]].map(([k,title])=>
  '<button type="button" data-interaction="'+k+'" aria-pressed="false">'+title+'</button>').join('')+'</div>'+
 '<small id="pt-mode-help"></small>'+
 button('set-impact',t('在准星指向的方块上添加或调整裂纹','Edit cracks on the targeted block'),' ',t('设置方块裂纹','Set block cracks'))+
 '<div id="pt-impact">'+pad('progress','破坏进度','Damage',1,99,'%')+
 '<label class="pt-toggle"><input type="checkbox" id="pt-chips"><span>'+t('显示破坏碎屑','Block chips')+'</span></label></div>'+
 button('erase-impact',t('清除裂纹和碎屑','Clear impact'),' ',t('清除破坏特效','Clear impact'))+
 '<label class="pt-toggle" id="pt-crit-option"><input type="checkbox" id="pt-force-crit"><span>'+t('每次命中都暴击','Always critical')+'</span></label>'+
 '<div id="pt-hits" hidden><h3><span>'+t('保留命中特效','Keep hit effects')+'</span><small id="pt-hits-n"></small></h3>'+
 '<button type="button" id="pt-hit-recent" hidden></button><div id="pt-hit-list"></div></div>'+
 '<label class="pt-toggle"><input type="checkbox" id="pt-locate"><span>'+t('显示拍摄机位','Show camera position')+'</span></label></section>'+
 '<section><h3><span>'+t('姿势','Pose')+'</span>'+button('reset',t('还原当前角色的站位和动作','Reset this character'),'undo',t('还原','Reset'))+'</h3>'+
 '<div id="pt-presets">'+moves.map(([k,z,e])=>'<button type="button" data-pose="'+k+'">'+t(z,e)+'</button>').join('')+'</div>'+
 '<select id="pt-action" data-adjust="action" aria-label="'+t('动作','Action')+'"></select>'+
 pad('strength','动作幅度','Progress',0,100,'%')+toggle('autoEquip','匹配手持道具','Match held item')+
 '<div class="pt-flags">'+toggle('crouch','蹲下','Crouch')+toggle('run','疾跑','Sprint')+toggle('flight','飞行','Fly')+'</div></section>'+
 '<section><h3><span>'+t('微调','Adjust')+'</span>'+button('face',t('转向输出镜头','Face the output camera'),'camera',t('看镜头','Face camera'))+'</h3>'+
 sliders.map(a=>pad(...a)).join('')+'</section>'+
 '<details id="pt-settings"><summary>'+t('操控设置','Controls')+'</summary>'+
 '<label class="pt-binding"><span>'+t('惯用手','Main hand')+'</span><select id="pt-dominant" data-adjust="mainHand">'+'<option value="right">'+t('右手','Right')+'</option><option value="left">'+t('左手','Left')+'</option>'+'</select></label>'+
 '<div class="pt-binding"><span>'+t('疾跑','Sprint')+'</span><button type="button" class="pt-btn" id="pt-runkey" aria-label="'+t('更改疾跑键，可用鼠标侧键','Bind sprint to a key or side button')+'">Ctrl</button>'+
  '<select id="pt-sprint" aria-label="'+t('疾跑方式','Sprint mode')+'" data-adjust="sprintToggle"><option value="hold">'+t('按住','Hold')+'</option><option value="toggle">'+t('切换','Toggle')+'</option></select></div>'+
  '<p id="pt-runhint">'+t('双击前进也能疾跑。浏览器占用 Ctrl + W 时，点上面的按键改绑鼠标侧键。','Double-tap forward to sprint. If Ctrl + W closes a tab, bind a side button above.')+'</p>'+
  '<div class="pt-binding"><span>'+t('定格 / 继续','Freeze / resume')+'</span><button type="button" class="pt-btn" id="pt-hotkey" aria-label="'+t('更改定格热键','Set freeze key')+'">Q</button>'+
 button('reset-key',t('重设为 Q','Reset to Q'),'undo')+'</div>'+
 pad('sensitivity','灵敏度','Sensitivity',10,250,'%')+pad('fov','视野','FOV',40,105,'°')+
 toggle('rawInput','原始鼠标输入','Raw mouse input')+
  toggle('invert','反转垂直视角','Invert vertical look')+
 toggle('sleeve','持物时显示手臂','Show arm with held items')+
 toggle('effects','行走起伏与疾跑视野','View bobbing and sprint FOV')+'</details>'+
 P.blockingShelf(cap)+'</aside></div>'+
 '<footer class="pt-foot">'+P.shutterBar()+'<div id="pt-shortcuts" class="pt-shortcuts">'+key(t('拖动','Drag'),'环绕查看','Orbit')+key(t('滚轮','Wheel'),'调整远近','Zoom')+
 key('Enter','应用','Apply')+key('Esc','取消','Cancel')+'</div>'+
 '<div class="pt-footer-right">'+button('help',t('键位说明 (?)','Controls (?)'),'','?')+
 '<button id="pt-freeze" type="button"><kbd>Q</kbd><span></span></button></div></footer>'+
 '<div id="pt-instructions" hidden><h3>'+t('走位时的按键','While moving')+'</h3>'+
 [[['forward','left','back','right'].map(cap).join(' '),'前后左右','Move'],[t('移动鼠标','Mouse'),'转头','Look around'],
 ['@run','疾跑','Sprint'],[cap('crouch'),'潜行 / 飞行下降','Sneak / descend'],[cap('jump'),'跳跃 / 飞行上升','Jump / ascend'],
 [cap('jump')+' × 2','切换飞行','Toggle flight'],[cap('attack')+' / '+cap('use'),'挥击 / 使用物品','Swing / use'],
 [t('滚轮 / 快捷栏','Wheel / slots'),'切换物品','Select slot'],[cap('inventory')+' / '+cap('swap'),'物品栏 / 交换双手','Inventory / Swap hands'],
 [cap('interact'),'场景互动开关','Toggle interaction'],[cap('mode'),'生存 / 创造','Survival / Creative'],[cap('locate'),'显示拍摄机位','Camera markers'],
 [t('互动中','Interacting'),cap('attack')+' 挖掘 · '+cap('use')+' 放置或使用',cap('attack')+' mine · '+cap('use')+' place or use'],
 [cap('slow'),'慢速走位','Slow motion'],[cap('shutter'),'切换自动定格时机','Cycle auto freeze'],
 [cap('earlier')+' / '+cap('later'),'定格后挑帧','Choose a pose'],[cap('savePose'),'暂存姿势','Pin a pose'],
 [cap('nextActor'),'下一位角色','Next actor'],[cap('hideTools'),'隐藏辅助显示','Hide overlays'],
 [cap('pick'),'取样方块','Pick block'],[cap('stats'),'帧率与渲染模式','Frame rate / renderer'],[cap('view'),'第一人称 / 背后 / 正面','First person / behind / front'],['@hold','定格或继续走位','Freeze or resume'],
 ['Enter','应用姿势','Apply pose'],['Esc','松开鼠标并定格','Release mouse and freeze']].map(r=>(r[0]==='@hold'||r[0]==='@run')?'<span><kbd id="'+(r[0]==='@run'?'pt-help-run':'pt-help-key')+'"></kbd>'+t(r[1],r[2])+'</span>':key(...r)).join('')+'</div>'+
 '<div id="pt-gear" hidden><div id="pt-gear-out"></div><section aria-labelledby="pt-slot-title" role="dialog" aria-modal="true">'+
 '<h3><span id="pt-slot-title"></span>'+button('dismiss-gear',t('返回','Back'),'','Esc')+'</h3>'+
 '<div id="pt-hand-tabs" role="group" aria-label="'+t('更换手持物品','Equip a hand')+'">'+
 ['right','left'].map(side=>'<button type="button" data-pt-hand="'+side+'" aria-pressed="false"><span></span><strong></strong><small></small></button>').join('')+'</div>'+
 '<div id="pt-enchant" hidden><label for="pt-hand-effect"></label><select id="pt-hand-effect"></select><small></small></div>'+
 '<div class="pt-equip-row"><div id="pt-filter">'+[['all','全部','All'],['tools','物品','Items'],['blocks','方块','Blocks'],['fx','附魔','Effects']].map(([k,z,e])=>
  '<button type="button" data-pt-filter="'+k+'" aria-pressed="'+(k==='all')+'">'+t(z,e)+'</button>').join('')+'</div>'+
 '<input type="search" id="pt-item-query" placeholder="'+t('搜索物品或方块','Find items or blocks')+'" aria-label="'+t('搜索物品或方块','Find items or blocks')+'" autocomplete="off"></div>'+
 '<div id="pt-items"></div><p id="pt-empty-gear" hidden>'+t('没有匹配的物品','No matches')+'</p>'+
 '<div class="pt-gear-note"><span>'+t('右键物品可直接放到副手','Right-click an item to equip it offhand')+'</span>'+
 button('clear-hand',t('清空所选手','Clear selected hand'),' ',t('清空','Clear'))+'</div></section></div>';
}
function launch(d){
 if(!d||d.loading||d.staging.busy()||!d.frame||document.querySelector('dialog[open]'))return;
 let control;
 const modal=document.createElement('dialog'),view=$('worldview'),anchor=document.createComment('editor-viewport');
 modal.id='perform';modal.setAttribute('aria-labelledby','pt-title');modal.innerHTML=layout();
 const root=modal,el=name=>root.querySelector('#pt-'+name);
 const abort=new AbortController(),on=(obj,key,f,opts={})=>obj.addEventListener(key,f,{...opts,signal:abort.signal});
 let closed=false,raf=0,toast=0,controls,gear,guide,shutter,studio,waiting=false;
 const pointer=el('focus');
 const notice=(msg,duration=2600)=>{
  const e=el('notice');if(closed)return;
  e.textContent=msg;e.hidden=!msg;clearTimeout(toast);
  if(msg)toast=setTimeout(()=>{e.hidden=true},duration);
 };
 const focus=()=>pointer.focus({preventScroll:true});
 const release=()=>controls?.clear();
 function leave(apply=false,forget=false){
  if(closed)return;
  if(apply&&control?.world.pending&&!forget){
   if(waiting)return;
   waiting=true;controls?.review();el('apply').disabled=true;
   control.world.settle().then(()=>{waiting=false;if(!closed)leave(true)}).catch(e=>{
    waiting=false;el('apply').disabled=false;notice(e.message);
   });
   return;
  }
  closed=true;gear?.dispose();guide?.dispose();controls?.dispose();cancelAnimationFrame(raf);clearTimeout(toast);abort.abort();
  if(anchor.parentNode)anchor.replaceWith(view);
  if(modal.open)modal.close();modal.remove();
  if(control){
   control.close(apply,forget);
   if(!forget){view.focus({preventScroll:true});if(apply)A.toast?.(t('定格已应用 · Ctrl+Z 撤销','Pose applied · Ctrl+Z to undo'))}
  }
 }
 try{
  control=P.begin(d);
  document.body.append(modal);
  view.before(anchor);el('monitor').prepend(view);
  modal.showModal();focus();
 }catch(error){leave(false,true);A.warn(error);return}
 const q=control;

 const saved=P.keys.saved(),keys=P.keys.bindings(saved);
 const preferences={
  corner:['tl','tr','bl','br'].includes(saved?.corner)?saved.corner:'br',
  monitor:saved?.monitor==='cover'?'cover':'camera',grid:saved?.grid||'off',
  size:['s','m','l'].includes(saved?.size)?saved.size:'m',
  keys,freeze:keys.freeze,slowRate:saved?.slowRate,mode:saved?.mode,buildMode:saved?.buildMode,locate:saved?.locate!==false,
  sensitivity:E.clamp(Number(saved?.sensitivity)||d.nav.look?.sensitivity||100,10,250),
  invert:saved?.invert??d.nav.look?.invert??false,
  rawInput:saved?.rawInput!==false,sprintToggle:saved?.sprintToggle===true,
   mainHand:P.mainHand,sleeve:saved?.sleeve===true,
  effects:saved?.effects??!matchMedia('(prefers-reduced-motion: reduce)').matches,
  fov:E.clamp(Number(saved?.fov)||70,40,105)
 };
 const persist=()=>P.keys.write(preferences);
 q.camera.fov=preferences.fov;
 if(q.camera.fov!==70)q.draw();
 let monitor=null,lastShot=-1,lastTime=0,drawing=false,quick=false;
 let cost=0,nextShot=0,lastPulse=-1,serial=0,cover=preferences.monitor==='cover',delivered=0;
 el('cam-name').textContent=q.output.name;
 const shotError=e=>{
  if(closed)return;
  el('error').hidden=false;
  el('error').textContent=t('取景失败。请重新进入扮演。','Reopen Direct to retry the camera.');
  console.error(e);
 };
 let lastReader;
 function connectMonitor(){
  const reader=q.outputReady;
  if(reader===lastReader)return;
  lastReader=reader;monitor=null;
  if(!reader){el('error').hidden=false;el('error').textContent=t('正在取景…','Framing…')}
  reader?.then(render=>{if(!closed&&reader===lastReader&&render){monitor=render;lastShot=-1}}).catch(e=>{
   if(reader===lastReader)shotError(e);
  });
 }
 async function showCamera(now){
  connectMonitor();
  // Never queue a second miniature or wait for it to present the main view.
  // While moving, take one recent pose. On a pause, refine it exactly once.
  if(!monitor||drawing||document.hidden||(!q.locked&&modal.classList.contains('pt-clean')))return;
  const same=lastShot===q.revision&&lastPulse===q.pulse;
  if(same&&(!quick||!q.locked&&now-lastTime<155))return;
  // One frame in flight. Run at display pace up to 60 Hz. Keep the
  // fractional deadline across v-syncs, never replay missed frames.
  if(!q.locked&&lastShot>=0&&now+.8<nextShot)return;
  const revision=q.revision,pulse=q.pulse,token=serial;
  const live=!q.locked&&!same&&(lastShot>=0||monitor.preview);
  const interval=Math.max(1000/60,Math.min(42,cost*1.2));
  nextShot=Math.max(now-interval*.5,Math.min(now,nextShot))+interval;
  drawing=true;lastTime=now;
  try{
   const start=performance.now();
   const picture=await monitor(live,cover);
   if(token!==serial)return;
   if(live)cost=cost*.7+Math.min(60,performance.now()-start)*.3;
   if(!picture||closed||lastReader!==q.outputReady||q.locked&&(live||q.revision!==revision))return;
   const canvas=el('picture');
   if(canvas.width!==picture.width||canvas.height!==picture.height){canvas.width=picture.width;canvas.height=picture.height}
   canvas.getContext('2d',{alpha:false}).drawImage(picture,0,0);
   el('output').classList.toggle('pt-portrait',picture.height>picture.width);
   lastShot=revision;lastPulse=pulse;quick=live;delivered++;
   el('output').dataset.source=cover?'cover':'camera';
   el('output').dataset.build=monitor.buildRevision;
   el('output').dataset.quality=live?'preview':'still';
   el('output').dataset.revision=lastShot;studio?.ready(canvas,revision);
   el('error').hidden=true;
  }catch(e){if(token===serial&&lastReader===q.outputReady){monitor=null;shotError(e)}}
  finally{drawing=false}
 }
 const display=r=>r.source.uid?mobileName(r.source.id):r.source.name||r.name;
 function choices(){
  const list=el('roles');
  list.replaceChildren();
  for(const [id,r] of q.available){
   const text=C.objectRule(d,id).name||display(r);
   const name=r.source.uid&&r.source.mobLook&&r.source.mobLook!=='classic'?text+' · '+r.name:text;
   list.add(new Option(name,id,false,q.selected===id));
  }
  list.value=q.selected;
  const src=q.current.source,action=el('action');
  action.replaceChildren(new Option(t('跟随走位','Follow movement'),''));
  if(src.uid){
   for(const [id,title] of Object.entries(C.mobMoves(src.id)))action.add(new Option(t(title,enName(id)),id));
  }else{
   for(const [id,[title]] of Object.entries(C.motion.actions)){
    if(!C.motion.travel(id))action.add(new Option(t(title,enName(id)),id));
   }
  }
  el('presets').hidden=!!src.uid;
 }
 function sync(full=true){
  const s=q.state;
  const mode=q.locked?'hold':'move';
  if(modal.dataset.mode!==mode)modal.dataset.mode=mode;
  if(full)gear.slots();
  gear.draw();
  const status=q.locked?t('已定格','Frozen'):s.flying?t('飞行','Flying'):s.crouch?t('潜行','Sneaking'):s.run?t('疾跑','Sprinting'):'';
  const name=el('roles').selectedOptions[0].text;
  const badge=[name,status,q.hidden?t('输出隐藏','Not in output'):''].filter(Boolean).join('  ·  ');
  if(el('badge').textContent!==badge)el('badge').textContent=badge;
  if(!full)return;
  guide?.sync();shutter?.sync();studio?.sync();
  el('position').textContent=s.pos.map((v,i)=>'XYZ'[i]+' '+v.toFixed(1)).join('  ');
  el('hidden').hidden=!q.hidden;
  el('freeze').querySelector('span').textContent=q.locked?t('继续走位','Resume'):t('定格','Hold pose');
  el('freeze').setAttribute('aria-pressed',q.locked+'');
  el('reset').disabled=!q.current.edited;
  for(const b of root.querySelectorAll('[data-shot]'))b.setAttribute('aria-pressed',String(q.camera.mode===b.dataset.shot));
  const fx=q.effects.frame();
  el('row-fxFrame').hidden=!fx;
  if(fx)el('fxFrame').max=String(fx.max);
  for(const item of root.querySelectorAll('[data-adjust]')){
   const k=item.dataset.adjust,valueOf=k==='fxFrame'?fx?.value??1:k==='progress'?q.world.progress:Object.hasOwn(preferences,k)?preferences[k]:s[k];
   if(item.type==='checkbox')item.checked=k==='flight'?s.flying:!!valueOf;
   else if(item.type==='range'){
    const value=Math.round(k==='stride'?s.stride*100:valueOf);
    item.value=String(value);
    item.nextElementSibling.textContent=item.value+item.nextElementSibling.dataset.unit;
    item.style.setProperty('--progress',((Number(item.value)-Number(item.min))*100/(Number(item.max)-Number(item.min)))+'%');
   }else if(k==='action')item.value=s.override;
   else if(k==='mainHand')item.value=valueOf;
   else if(k==='sprintToggle')item.value=valueOf?'toggle':'hold';
  }
  el('row-strength').hidden=!s.override;
  el('autoEquip').closest('label').hidden=!s.override||!!q.current.source.uid;
 }
 function act(f,refocus=true){
  try{release();f();sync()}catch(e){notice(e.message)}
  if(refocus)focus();
 }
 const click=(name,f)=>on(el(name),'click',f);
 const mini=el('mini-grid'),sizeOptions=['s','m','l'];
 mini.replaceChildren(...[...el('grid').options].map(o=>o.cloneNode(true)));
 const cap=id=>P.keys.format(keys[id]);
 function syncMonitor(){
  const source=el('monitor-source'),grid=el('lines'),size=el('size');
  const hint=(b,label,shortcut)=>{
   b.title=label+' · '+cap(shortcut);
   b.setAttribute('aria-label',b.title);
  };
  el('output').dataset.size=preferences.size;
  el('output').dataset.corner=preferences.corner;
  el('output').style.setProperty('--ratio',C.platformBounds(d.draft).width/720);
  hint(source,t('摄像机 / 最终画面','Camera / Cover'),'compose');
  source.innerHTML=(cover?icons.layers:icons.camera)+'<span>'+(cover?t('最终画面','Cover'):t('摄像机','Camera'))+'</span><kbd>'+esc(cap('compose'))+'</kbd>';
  source.setAttribute('aria-pressed',String(cover));
  studio.setGrid(preferences.grid);
  preferences.grid=mini.value=el('grid').value;
  hint(grid,mini.selectedOptions[0].text,'guides');
  grid.classList.toggle('pt-active',mini.value!=='off');
  hint(size,t('小窗大小 · Alt + 滚轮','Monitor size · Alt + wheel'),'resize');
  for(const [btn,id] of [[grid,'guides'],[size,'resize']]){
   const key=btn.querySelector('kbd')||btn.appendChild(document.createElement('kbd'));
   key.textContent=cap(id);
  }
 }
 function monitorKey(code,dir){
  if(code==='KeyR'){
   cover=!cover;preferences.monitor=cover?'cover':'camera';
   serial++;lastShot=-1;nextShot=cost=0;
   if(!monitor)lastReader=null;
  }else if(code==='KeyM'){
   const i=sizeOptions.indexOf(preferences.size);
   preferences.size=sizeOptions[dir?C.clamp(i+dir,0,2):(i+1)%3];
  }else{
   mini.selectedIndex=(mini.selectedIndex+1)%mini.options.length;
   preferences.grid=mini.value;
   notice(mini.selectedOptions[0].text,780);
  }
  syncMonitor();persist();
 }
 click('monitor-source',()=>{monitorKey('KeyR');focus()});
 click('size',()=>{monitorKey('KeyM');focus()});
 for(const select of [mini,el('grid')])on(select,'change',()=>{
  preferences.grid=select.value;syncMonitor();persist();
  if(select===mini)focus();
 });
 const hold=()=>q.locked?controls.resume():controls.review();
 const picker=v=>{
  el('picker').hidden=!v;el('add').setAttribute('aria-expanded',v+'');
  if(v){release();el('find').value='';palette();el('find').focus()}
  else focus();
 };
 function palette(){
  const query=el('find').value.trim(),list=el('palette');
  const players=['steve','alex'].filter(k=>!query||((k==='steve'?'steve史蒂夫':'alex艾莉克斯').includes(query.toLowerCase())));
  const mobs=C.mobFilter('',query).filter(C.mobAvailable);
  list.replaceChildren();
  for(const k of [...players,...mobs]){
   const b=document.createElement('button');
   b.type='button';b.dataset.cast=k;
   b.textContent=players.includes(k)?enName(k):mobileName(k);
   b.title=b.textContent;list.append(b);
  }
  if(!list.childElementCount)list.textContent=t('没有匹配的角色','No results');
  list.scrollTop=0;
 }
 const camera=mode=>act(()=>{q.camera.mode=mode;q.camera.azimuth=0;q.camera.pitch=12;q.draw()});
 const help=()=>{el('instructions').hidden=!el('instructions').hidden;release();focus()};
 click('exit',()=>leave(false));click('cancel',()=>leave(false));click('apply',()=>leave(true));
 click('freeze',hold);click('help',help);
 click('face',()=>act(()=>q.blocking.face('lens')));
 click('reset',()=>act(()=>q.reset()));
 click('add',()=>picker(el('picker').hidden));
 const pip=el('output'),screen=el('screen');
 let drag=null,dragged=false;
 on(screen,'pointerdown',e=>{
  if(e.button!==0||document.pointerLockElement===pointer)return;
  dragged=false;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,base:pip.getBoundingClientRect(),area:pointer.getBoundingClientRect()};
  screen.setPointerCapture(e.pointerId);
 });
 on(screen,'pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  const {x,y,base,area}=drag;
  const dx=C.clamp(e.clientX-x,area.left-base.left,area.right-base.right);
  const dy=C.clamp(e.clientY-y,area.top-base.top,area.bottom-base.bottom);
  if(!dragged&&Math.abs(dx)+Math.abs(dy)<5)return;
  dragged=true;pip.style.transform='translate('+dx+'px,'+dy+'px)';
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])on(screen,type,e=>{
  if(drag?.id!==e.pointerId)return;
  const {area}=drag;
  if(dragged&&e.type==='pointerup'){
   preferences.corner=(e.clientY<area.top+area.height/2?'t':'b')+(e.clientX<area.left+area.width/2?'l':'r');
   pip.dataset.corner=preferences.corner;persist();
  }
  drag=null;pip.style.transform='';
 });
 click('screen',e=>{
  if(dragged&&e.detail){dragged=false;return}
  if(!q.locked)controls.review();
  camera(q.camera.mode==='fixed'?'follow':'fixed');
 });
 on(el('find'),'input',palette);
 on(el('palette'),'click',e=>{
  const value=e.target.closest('[data-cast]')?.dataset.cast;
  if(value)act(()=>{q.add(value);choices();picker(false)});
 });
 on(el('roles'),'change',e=>act(()=>{q.select(e.target.value);choices();picker(false)}));
 for(const b of root.querySelectorAll('[data-shot]'))on(b,'click',()=>camera(b.dataset.shot));
 on(el('presets'),'click',e=>{const pose=e.target.closest('[data-pose]')?.dataset.pose;if(pose)act(()=>q.blocking.edit('',()=>q.adjust('pose',pose)))});
 for(const e of root.querySelectorAll('[data-adjust]')){
  const range=e.type==='range';
  on(e,range?'input':'change',()=>act(()=>{
   const k=e.dataset.adjust,value=range?e.valueAsNumber:e.type==='checkbox'?e.checked:e.value;
   if(Object.hasOwn(preferences,k)){
    preferences[k]=k==='sprintToggle'?value==='toggle':value;
    if(k==='mainHand')q.setMainHand(value);
    q.camera.fov=preferences.fov;
    persist();
   }else if(k==='fxFrame')q.effects.scrub(value);
   else if(k==='progress'){q.world.revise(value);q.draw()}
   else q.blocking.edit('adjust-'+k,()=>q.adjust(k,value));
  },!range));
 }
 on(modal,'close',()=>leave(false));
 const stats=el('stats');
 let sample=0,seen=0,frames=0;
 function measure(now){
  if(stats.hidden){sample=0;return}
  if(!sample){sample=now;seen=d.presented;frames=delivered=0}
  if(seen!==d.presented){frames++;seen=d.presented}
  if(now-sample<500)return;
  const speed=frames?Math.round(1000*frames/(now-sample))+' FPS':t('静止','Idle');
  const pip=delivered?'  ·  '+t('小窗 ','PiP ')+Math.round(1000*delivered/(now-sample))+' FPS':'';
  stats.textContent=speed+pip+'  ·  '+(d.preview.active?'GPU':'CPU')+'  ·  '+(d.frame?.pic?.width||0)+' px';
  frames=delivered=0;sample=now;
 }
 function frame(now){
  if(closed)return;
  if(d!==A.space){leave(false,true);return}
  controls.frame(now);
  guide.draw(now);measure(now);showCamera(now);
  raf=requestAnimationFrame(frame);
 }
 try{
  gear=P.handsUI({q,d,preferences,el,on,notice,focus,review:()=>controls.review(),resume:()=>controls.resume(),refresh:sync});
  guide=P.makeGuide({d,q,el,on,focus,notice,preferences,persist});
  shutter=P.shutter({q,modal,el,on,preferences,notice,focus,refresh:sync,persist,review:v=>controls.review(v),studio:()=>studio});
  studio=P.directUI({d,q,modal,el,on,notice,choices,focus,refresh:sync,cap:id=>P.keys.format(keys[id])});
  controls=P.walkControls({q,modal,el,on,focus,refresh:sync,notice,help,picker,leave,gear,preferences,guide,shutter,studio,monitorKey});
  syncMonitor();choices();sync();controls.request();raf=requestAnimationFrame(frame);
 }catch(error){leave(false);A.warn(error);return}
 if(q.state.embedded)notice(t('角色与方块重叠。可先调整站位。','Actor overlaps a block. Try repositioning it.'));
}
document.addEventListener('click',e=>{
 if(e.target.closest?.('#perform-open')){e.preventDefault();launch(A.space)}
});
P.launch=launch;
})();
