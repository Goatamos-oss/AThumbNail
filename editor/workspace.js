/* The layout switch swaps two real editor workspaces. A change of camera
   never flattens a character, a 2D text layer or a model into the terrain. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,esc,btn,icon,thumb}=A;
const space=$('space-editor');
const ratio=()=>$('new-ratio')?.value||'16:9';
C.platformWidth=(value,h)=>Math.round(h*(Object.hasOwn(C.aspectRatios,value)?C.aspectRatios[value]:16/9));
// Keep the entire master editable. The crop only affects guides and final output.
C.platformBounds=(state,w=1280,h=720)=>{
 const width=Math.min(w,C.platformWidth(state?.platformRatio,h));
 const x=Math.round((w-width)*(state?.cropPosition??50)/100);
 return {width,x,right:w-x-width};
};
C.platformCrop=(canvas,state)=>{
 const {width,x}=C.platformBounds(state,canvas.width,canvas.height);
 if(width>=canvas.width)return canvas;
 const c=C.canvas(width,canvas.height);
 c.getContext('2d').drawImage(canvas,-x,0);
 return c;
};
C.platformGuide=(el,state)=>{
 if(!el)return;
 const {width,x,right}=C.platformBounds(state);
 el.style.setProperty('--cut',x/12.8+'%');
 el.style.setProperty('--cut-right',right/12.8+'%');
 el.classList.toggle('platform-cut',width<1280);
 if(el.id==='frame-preview')return;
 if(el===document.querySelector('.space-stage .worldpic'))A.traceLayer?.sync();
 const scope=el.id==='surface'?(A.desk?.active()?$('preview'):$('command')):space;
 const chip=scope.querySelector('.frame-settings b');
 if(chip)chip.textContent=(scope===space?A.space?.draft:state)?.platformRatio||'16:9';
};
function settings(){
 const d=A.space,state=d?.draft||A.s;
 if(!state||d?.loading)return;
 if(d){d.nav.release();d.history.flush()}
 const src=d?document.querySelector('#camera-monitor:not([hidden]) .monitor-image canvas')||$('worldview'):$('photo');
 const choices=Object.keys(C.aspectRatios);
 let ratio=state.platformRatio||'16:9';
 A.modal('工程设置',`<div class="frame-config">
  <div class="frame-stage"><div class="frame-preview" id="frame-preview"><canvas width="640" height="360" aria-label="裁切预览"></canvas></div></div>
  <div class="frame-inspector"><h3>画幅比例</h3>
  <div id="frame-ratios" role="group" aria-label="画幅比例">${choices.map(k=>`<button type="button" data-ratio="${k}"><i style="aspect-ratio:${k.replace(':','/')}"></i>${k}</button>`).join('')}</div>
  <div class="frame-position"><span>取景位置</span><input type="range" aria-label="取景位置" min="0" max="100" id="frame-offset" value="${state.cropPosition??50}"><button type="button" id="frame-center">居中</button></div>
  <label class="ctrl"><span>默认导出尺寸</span><select id="frame-resolution" aria-label="默认导出尺寸"></select></label>
  <p class="caption">${d?'预览为当前 3D 取景，尺寸用于 2D 封面导出。':''}暗区仍可编辑。图层和机位不变。</p>
  </div></div>`,
  btn('close','取消')+btn('frame-apply','应用','check','','primary'),580);
 const preview=$('frame-preview'),slider=$('frame-offset'),res=$('frame-resolution'),g=preview.firstElementChild.getContext('2d');
 if(src?.width){
  // Use the available preview pixels when the crop stage fills the window.
  const width=g.canvas.width=Math.max(640,Math.min(1920,src.width));
  g.canvas.height=Math.round(width*9/16);
  g.drawImage(src,0,0,width,g.canvas.height);
 }
 const update=()=>{
  const prev=Number(res.value)||state.renderWidth||1920;
  for(const b of $('frame-ratios').children)b.setAttribute('aria-pressed',b.dataset.ratio===ratio);
  slider.disabled=$('frame-center').disabled=ratio==='16:9';
  res.replaceChildren(...C.renderWidths.map(w=>{
   const h=Math.round(w*9/16);
   return new Option(C.platformWidth(ratio,h)+' × '+h,w);
  }));
  res.value=prev;
  C.platformGuide(preview,{platformRatio:ratio,cropPosition:+slider.value});
 };
 for(const b of $('frame-ratios').children)b.onclick=()=>{ratio=b.dataset.ratio;update()};
 slider.oninput=update;
 $('frame-center').onclick=()=>{slider.value=50;update()};
 let drag;
 preview.onpointerdown=e=>{
  if(e.button||slider.disabled)return;
  drag={x:e.clientX,initial:Number(slider.value)};preview.setPointerCapture(e.pointerId);
 };
 preview.onpointermove=e=>{
  if(!drag||!preview.hasPointerCapture(e.pointerId))return;
  slider.value=drag.initial+100*(e.clientX-drag.x)/preview.clientWidth/(1-C.platformWidth(ratio,720)/1280);update();
 };
 preview.onlostpointercapture=()=>{drag=null};
 preview.apply=()=>{
  const config={platformRatio:ratio,cropPosition:Number(slider.value),renderWidth:Number(res.value)};
  A.close();
  if(ratio===(state.platformRatio||'16:9')&&config.cropPosition===(state.cropPosition??50)&&config.renderWidth===(state.renderWidth||1920))return;
  if(d){Object.assign(state,config);d.cameras.grid(true);d.history.flush()}
  else A.change(()=>Object.assign(state,config));
 };
 update();
}
async function start2d(step){
 const s=C.emptyProject();s.platformRatio=ratio();
 if(!A.space)A.close();
 A.busy('保存中…');
 try{
  await A.flushDraft();
  await A.replace(s,false,null,{});
  A.run('step',step);
 }finally{A.busy('')}
}
function launch(initial=false,formats=false){
 // Both previews are already available locally. We don't need a world
 // worker or a fresh terrain render before the user chooses a workspace.
 const picture=C.local.cards.P001||C.local.cards[C.templateOptions[0].id];
 A.modal(initial?'开始制作封面':'新建工程',`<div class="start-config"><label for="new-ratio">视频比例</label><select id="new-ratio" aria-label="视频比例" aria-describedby="ratio-info">
  <option value="16:9" selected>宽屏（16:9）</option><option value="4:3">横版（4:3）</option><option value="1:1">方形（1:1）</option><option value="3:4">竖版（3:4）</option><option value="9:16">全屏竖版（9:16）</option>
  </select><span id="ratio-info" aria-live="polite"><span hidden>只导出亮区，暗区仍可编辑。</span></span></div><div class="start-layout">
  <button data-action="begin-2d">
   <span class="layout-art">${picture?`<img src="${picture}" alt="" fetchpriority="high">`:''}</span>
   <strong>2D 画布 ${icon('next')}</strong><span>套用模板或导入图片，调整图层、文字和特效。</span>
  </button>
  <button data-action="begin-3d">
   <span class="layout-art"><img src="assets/ember-ridge.webp" alt="" fetchpriority="high"></span>
   <strong>3D 布景 ${icon('next')}</strong><span>选择地形或导入存档，摆放角色、调整镜头。</span>
  </button></div>`,
  btn('open-project','打开工程','folder')+btn('begin-empty','空白画布','plus')+(initial?btn('project-home','项目库','library'):'')+
  '<span class="fill"></span><button type="button" class="flat" aria-haspopup="dialog" data-choose-language translate="no">中文 / English</button>',708);
 const select=$('new-ratio'),layout=$('modal-body').querySelector('.start-layout');
 let choices;
 if(formats){
  // Keep a single source of truth for cropping, 2D, blank and 3D projects.
  select.hidden=true;select.style.display='none';
  const row=select.parentElement;
  row.classList.add('start-formats');
  row.firstElementChild.removeAttribute('for');row.firstElementChild.id='new-format-label';
  choices=document.createElement('div');choices.id='new-formats';
  choices.setAttribute('role','group');choices.setAttribute('aria-labelledby','new-format-label');
  for(const {value} of select.options){
   const [w,h]=value.split(':').map(Number),size=32/Math.max(w,h);
   const button=document.createElement('button');
   button.type='button';button.dataset.ratio=value;
   button.innerHTML=`<span aria-hidden="true"><i style="width:${w*size}px;height:${h*size}px"></i></span>${value}`;
   button.onclick=()=>{select.value=value;updateCrop()};
   choices.append(button);
  }
  row.append(choices);
 }
 function updateCrop(){
  if(choices)for(const button of choices.children)button.setAttribute('aria-pressed',String(button.dataset.ratio===select.value));
  const {width,x,right}=C.platformBounds({platformRatio:select.value});
  layout.style.setProperty('--crop-left',x/12.8+'%');
  layout.style.setProperty('--crop-right',right/12.8+'%');
  layout.classList.toggle('cropped',width<1280);
  $('ratio-info').firstElementChild.hidden=width>=1280;
 }
 select.onchange=updateCrop;
 updateCrop();
}
A.startScreen=()=>launch(true);
A.chooseSplitScene=intent=>chooseScene(false,'camera','','',intent);
function chooseScene(fresh=false,pane='stage',focus='',tool='',split=null){
 const carry=fresh||split?null:A.s;
 const initial=tool==='buildings'?'buildings':tool==='examples'?'examples':'nature';
 const menu=(rows,group)=>`<div class="source-scenes" data-world-group="${group}" ${group===initial?'':'hidden'}>
  ${rows.map(s=>`<button data-action="choose-world" data-val="${esc(s.id)}">${s.building&&C.local.photos[s.id]?
    `<img loading="lazy" src="${C.local.photos[s.id]}" alt="">`:thumb('scene',s.id,308,173)}
   <span>${esc(s.name)}</span></button>`).join('')}</div>`;
 A.modal(split?split.splitName+' · 选择 3D 场景':'3D 布景 · 选择世界',
  `<div id="world-source"><div class="source-start">
   <button class="source-zip" data-action="choose-world" data-val="zip">${icon('folder')} 导入世界存档 <small>Java · 基岩版</small>${icon('next')}</button>
   <button class="source-zip source-studio" data-action="choose-world" data-val="pose-grid">${icon('bone')} 网格摄影棚 <small>摆姿 · 模型展示</small>${icon('next')}</button>
   </div>
   ${split?'<p class="caption">仅编辑该屏的场景。应用后可在 2D 画布继续调取景位置。</p>':''}
   ${carry?'<p class="caption">在新地形中重新放置已有角色。文字、特效和未放置的图层保留在 2D 画布。取消可回到原图。</p>':''}
   <div class="source-switch">${A.bar('world-group',[['nature',split?'对战与自然地形':'自然地形 · '+C.scenes.length,'mountain'],['buildings','建筑蓝图 · '+C.buildings.length,'box'],['examples',fresh?(C.i18n?.english?'Examples':'场景示例'):'维度示例','sun']],initial)}</div>
   ${menu(split?[...C.duelScenes,...C.scenes]:C.scenes,'nature')}${menu(C.buildings,'buildings')}
   <div class="source-examples" data-world-group="examples" ${initial==='examples'?'':'hidden'}>
    ${fresh?C.perform.demoCards():''}
    ${C.realmExamples.map(s=>`<button data-action="choose-world" data-val="${esc(s.id)}">
     <span class="realm-image"><img loading="lazy" src="assets/${esc(s.id)}.webp" alt=""></span>
     <b>${esc(s.name)}</b><small>${esc(s.detail)}</small></button>`).join('')}
    ${fresh?'':'<p class="caption">只替换地形和环境光，保留画布图层。</p>'}
   </div></div>`,
  btn('close','取消'),760);
 $('world-source').intent={fresh,pane,focus,tool,...split};
}
A.openSpace=(pane='stage',focus='',tool='')=>{
 if(A.canReframe(A.s.background))return A.viewActions.reframe({pane,focus,tool});
 chooseScene(false,pane,focus,tool);
};
A.layoutActions={
 'project-settings':settings,
 'frame-apply':()=>$('frame-preview')?.apply(),
 'new-document':mode=>launch(false,mode==='ratio'),
 'begin-empty':()=>start2d('backgrounds'),
 'begin-2d':()=>start2d('templates'),
 'begin-3d':()=>{const r=ratio();chooseScene(true);$('world-source').intent.platformRatio=r},
 space:()=>A.openSpace(),
 'buildings-3d':()=>chooseScene(false,'stage','','buildings'),
 'examples-3d':()=>chooseScene(false,'stage','','examples'),
 'stage-object':()=>A.openSpace('stage',A.selection),
 'world-group':key=>{
  const root=$('world-source');if(!root)return;
  for(const el of root.querySelectorAll('[data-world-group]'))el.hidden=el.dataset.worldGroup!==key;
  for(const b of root.querySelectorAll('[data-action="world-group"]'))b.setAttribute('aria-pressed',String(b.dataset.val===key));
 },
 'choose-world':id=>{
  const {fresh}=$('world-source').intent;
  const intent={...$('world-source').intent,seed:fresh&&(id==='orchard'||id==='pose-grid')};
  if(fresh&&id.startsWith('take-'))return C.perform.openDemo(id.slice(5),intent);
  if(id==='zip')return A.worldIntro(null,intent);
  return A.viewActions['scene-view'](id,null,intent);
 },
 'space-back':()=>A.requestExitSpace(),
 'space-undo':()=>A.space?.history.go(-1),
 'space-redo':()=>A.space?.history.go(1)
};
A.mountSpace=(d,title,content,footer)=>{
 A.projectHome.dismiss();
 A.stopFinder();A.close();
 document.body.classList.add('in-space');
 document.body.classList.remove('focus');
 A.space=d;
 space.hidden=false;
 space.innerHTML=`<header class="space-top"><span class="holiday-lights" aria-hidden="true"></span><button type="button" class="brand" data-action="project-home" title="项目库 · 保存并返回" aria-label="项目库"><img src="${A.appIcon.path()}" alt=""><b>A<span>Thumb</span>Nail</b></button>
  <nav class="tabs" aria-label="工作区">
   ${btn('use-view','2D 画布','image','','','应用当前机位并回到 2D 画布')}
   <button aria-current="page" type="button">${icon('box')}3D 布景</button>
  </nav>
  <span class="world-title cut" id="space-name">${esc(title)}</span><span class="fill"></span>
  <button type="button" class="icon" data-action="appearance" title="外观" aria-label="外观" aria-haspopup="dialog">${icon('paint')}</button>
  <button type="button" class="flat language-switch" title="界面语言" aria-label="界面语言" aria-haspopup="dialog" data-choose-language><b translate="no" lang="${C.i18n.english?'zh-CN':'en'}">${C.i18n.english?'中':'EN'}</b></button>
  <button class="find-tool" title="全局搜索 (Ctrl+K)" aria-label="全局搜索" aria-keyshortcuts="Control+k Meta+k" data-action="find-tool" aria-haspopup="dialog">${icon('search')}<span>全局搜索</span><kbd>Ctrl K</kbd></button>
  <button class="icon" data-action="space-undo" disabled title="撤销布景 Ctrl+Z" aria-label="撤销布景">${icon('undo')}</button>
  <button class="icon" data-action="space-redo" disabled title="重做布景 Ctrl+Y" aria-label="重做布景">${icon('redo')}</button>
  <button data-action="project-settings" class="frame-settings" title="工程设置 · 修改画幅与导出分辨率">${icon('tune')}<span>工程设置</span><b>16:9</b></button>
  ${btn('space-save','保存工程','save','','','保存 .athumb 工程 Ctrl+S')}
  ${btn('space-save-as','工程另存为','copy','','','另存为 · Ctrl+Shift+S')}
  ${btn('space-back','取消','close','','flat','放弃本次布景并返回')}
 </header>
 <div class="space-body">
  <aside class="space-library panel"><div class="cap">${icon('plus')}<strong>放入场景</strong></div>
   <div id="space-categories"></div>
   <div id="build-switch" hidden><button id="build-enter" title="在场景里连续画方块 (B)">搭建</button><button id="build-break" title="破坏方块 · 搭建时按 Delete 切换">破坏</button><button id="build-prop" title="单独旋转、移动、缩放一个方块">独立方块</button></div>
   <div class="space-search">${icon('search')}<input type="search" id="space-search" placeholder="跨分类搜名称、拼音或 ID" aria-label="搜索 3D 素材"></div>
   <div id="space-shelf" class="scroll"></div>
   <button data-action="mod-library" class="space-mod">${icon('box')} 导入模型 <small>BB / JAR</small></button>
   <div id="space-current"></div>
  </aside>
  ${content}
 </div>
 <footer id="space-actions">${footer}</footer>`;
 const viewer=space.querySelector('.finder>div'),panel=viewer.nextElementSibling;
 viewer.className='space-stage panel';panel.className='space-inspector panel scroll';
 const viewport=viewer.querySelector('.worldpic');
 const shell=document.createElement('div');shell.className='world-frame';viewport.replaceWith(shell);shell.append(viewport);
 viewer.insertAdjacentHTML('afterbegin',`<div class="cap">
  <div class="edit-strip" id="stage-tools" role="group" aria-label="布景工具">
   <button type="button" data-stage-tool="adjust" title="移动、旋转与缩放 · Shift 微调">${icon('move')}调整</button>
   <button type="button" data-stage-tool="select" title="选择与框选 (V)">${icon('cursor')}选择</button>
   <button type="button" data-stage-tool="place" title="点地面放置或移动 (G)">${icon('move')}放置</button>
   <button type="button" data-stage-tool="build" title="在地形上或空中搭建方块 (B)">${icon('box')}搭建</button>
   <button type="button" data-stage-tool="pose" title="直接拖关节调整动作 (P)">${icon('bone')}动作</button>
   <button type="button" data-stage-tool="team" title="在地面拖出队伍">${icon('users')}人群</button>
  </div>
  <button id="stage-snap" title="切换整格与自由摆放 (N) · 按住 Shift 临时切换">${icon('magnet')}<span>整格</span></button>
  <span class="fill"></span>
  <span id="space-instruction">左键放置 · 右键转动镜头</span>
  <button type="button" id="render-open" title="渲染设置" aria-label="渲染设置" aria-controls="render-panel" aria-expanded="false">${icon('tune')}<span data-en-short="Render">渲染设置</span></button>
  <button type="button" id="space-lens" title="镜头效果" aria-label="镜头效果">${icon('camera')}<span>镜头</span></button>
  <button type="button" id="space-dof" title="点画面中的角色或方块对焦" aria-pressed="false">${icon('focus')}<span>对焦</span></button>
  <button class="icon" id="space-grid" title="显示或隐藏构图辅助线" aria-label="显示构图辅助" aria-pressed="false">${icon('grid')}</button>
  <button class="flat composition-menu" data-action="composition-guide" title="辅助线和时长安全区">构图</button>
  <button class="flat trace-tool" id="space-trace-tool" data-action="trace-layer" title="叠加参考图调整取景" aria-expanded="false">对照图</button>
  <button class="icon" id="space-focus" title="专注预览" aria-label="专注预览">${icon('maximize')}</button></div>`);
 $('space-lens').onclick=()=>A.openLens();
 $('space-dof').onclick=()=>{
  if(d.loading)return;
  if(d.pane!=='camera')A.run('finder-pane','camera');
  $('focus-pick')?.click();A.revealFocus();
 };
 $('space-grid').onclick=e=>{
  const on=e.currentTarget.getAttribute('aria-pressed')!=='true';
  e.currentTarget.setAttribute('aria-pressed',String(on));
  if(d.cameras)d.cameras.grid(on);
  else viewport.classList.toggle('world-grid',on);
 };
 $('space-focus').onclick=()=>{space.classList.toggle('wide-screen');$('worldview').focus()};
 space.classList.remove('wide-screen');
 const bottom=viewer.querySelector('#weather');
 bottom.after(Object.assign(document.createElement('div'),{id:'space-track'}));
 // Thumbnails remain real camera presets. They don't contain edit overlays.
 $('shots').before(Object.assign(document.createElement('div'),{id:'space-shot-info',textContent:'推荐机位'}));
 const dest=$('map-area');dest.after($('space-shot-info'),$('shots'));
 const resize=new ResizeObserver(([entry])=>{
  if(d!==A.space)return;
  // Keep handles sharp even if the moving scene uses half resolution.
  const overlay=$('stand-markers'),w=C.clamp(Math.ceil(entry.contentRect.width*(devicePixelRatio||1)/16)*16,1280,2560);
  if(overlay.width!==w){overlay.width=w;overlay.height=w*9/16;if(d.frame&&!d.loading)d.staging.paint()}
  if(d.loading)return;
  clearTimeout(d.resize);
  d.resize=setTimeout(()=>{if(A.space===d&&d.frame&&d.frame.pic.width!==d.quality.width(false))d.render()},140);
 });
 resize.observe(viewport);d.observer=resize;
 A.traceLayer.mount(d);A.keymap.sync();
};
A.unmountSpace=d=>{
 d.renderPanel?.close();d.observer?.disconnect();clearTimeout(d.resize);d.history?.close();
 if(A.space!==d)return;
 A.studioSpace?.unmount();
 A.traceLayer.unmount(d);
 A.space=null;space.hidden=true;space.replaceChildren();document.body.classList.remove('in-space');
 A.thumbnailReview?.sync();
 document.title=A.s.name+' · AThumbNail';
};
A.requestExitSpace=()=>{
 const d=A.space;if(!d||d.loading)return;
 d.history.flush();
 if(!d.history.dirty())return A.close();
 d.nav.release();
 const el=document.createElement('dialog');el.className='leave-space';
 el.innerHTML='<b>退出 3D 布景？</b><p>应用到 2D 会保留镜头、角色、光影、搭建和对照图，后续可以重新取景。</p>'+
  '<div><button value="cancel">继续编辑</button><button value="discard">放弃修改</button><button value="apply" class="primary">应用到 2D</button></div>';
 space.append(el);
 el.onclick=e=>{
  const q=e.target.closest('button');if(!q)return;
  el.close();if(q.value==='apply')A.run('use-view');else if(q.value==='discard')A.close();
 };
 el.onclose=()=>el.remove();el.showModal();
};
// Snapshots include editable data only. No cloned chunks, bitmaps, or
// texture buffers, even if a rotation key stays down for several seconds.
A.spaceHistory=(d,capture,restore)=>{
 let history=[],current=-1,timeout=0,locked=false,initial='';
 const render=()=>{
  space.querySelector('[data-action="space-undo"]').disabled=current<=0;
  space.querySelector('[data-action="space-redo"]').disabled=current>=history.length-1;
 };
 const flush=(cameraEdit=null)=>{
  clearTimeout(timeout);
  if(locked||A.space!==d||d.loading)return;
  if(d.staging?.busy?.())return;
  // A pending placement is a preview. Store the object and its first
  // position as one undo step, so Undo never leaves a hidden copy armed.
  if(current>=0&&d.staging?.mode()==='place'&&d.staging.ids().some(id=>d.newIDs.includes(id)&&!d.stands.some(p=>p.id===id)))return;
  const data=capture(),v=data.view,rig=v.cameraRig;
  // Orbit, fly, selection and panel changes must not consume undo slots
  // or invalidate redo. Piloting a saved camera edits the camera itself.
  const {cam,light,applied,embers,teamLight,focusActor,pane,opt,selected,...scene}=v;
  scene.stage=v.stage.map(({daylight,brightness,grid,...position})=>position);
  scene.cameraRig=rig&&{items:rig.items,active:rig.active};
  scene.extend=rig?.editing?rig.main.extend:cam.extend!==false;
  if(rig?.editing){scene.focus=rig.main.focus;scene.lensFX=rig.main.lensFX}
  const {selectedIDs,selectedTeam,...project}=data;
  const key=JSON.stringify({...project,view:scene});
  const selection={focusActor,selectedIDs,selectedTeam};
  if(!cameraEdit&&key===history[current]?.key){history[current].selection=selection;return}
  if(current>=0)window.athUsage?.edited();
  history.splice(current+1);history.push({key,selection,cameraEdit});
  if(history.length>50)history.shift();
  current=history.length-1;render();
 };
 // A frame can take longer than the debounce on a busy GPU. A pause
 // while the thumb is still held is part of the same slider gesture.
 const schedule=()=>{
  if(locked||d.loading)return;
  clearTimeout(timeout);
  timeout=setTimeout(()=>{
   if(d.staging?.turning?.()||space.querySelector('input[type=range]:active'))schedule();
   else flush();
  },250);
 };
 const eye=()=>JSON.stringify(d.opt);
 let startEye='';
 const reset=()=>{history=[];current=-1;flush();initial=history[0]?.key;startEye=eye()};
 async function go(delta){
  if(locked||d.loading||d.staging?.busy?.())return;
  flush();const state=history[current+delta];if(!state)return;
  const step=(delta<0?history[current]:state).cameraEdit;
  const scene=JSON.parse(state.key);
  locked=true;d.nav.release();
  try{
   if(scene.packIndex!==d.materials?.index)await d.restorePack(scene.packIndex);
   if(A.space!==d)return;
   restore({...scene,...state.selection,lensEye:step&&structuredClone(delta<0?step.before:step.after)});
   current+=delta;render();
  }catch(e){A.warn(e)}finally{locked=false}
 }
 const commitLens=before=>flush(before&&{before,after:structuredClone({opt:d.opt,selected:d.selected})});
 reset();return {schedule,flush:()=>flush(),commitLens,reset,go,dirty:()=>history[current]?.key!==initial||eye()!==startEye,close:()=>clearTimeout(timeout)};
};
document.addEventListener('keydown',e=>{
 const d=A.space;
 if(!d||d.loading||document.querySelector('dialog[open]')||e.defaultPrevented||e.isComposing)return;
 const cmd=e.ctrlKey||e.metaKey,key=e.key.toLowerCase();
 if(A.keymap.resolve(e)==='locate'&&!e.target.closest?.('input,select,textarea,[contenteditable]')){
  e.preventDefault();if(!e.repeat&&!d.staging.busy())d.outliner.locate();return;
 }
 if(!e.target.closest?.('input,select,textarea,[contenteditable]')&&d.staging?.key(e))return;
 if(key==='escape'&&d.picking){e.preventDefault();$('focus-pick')?.click();return}
 if(key==='escape'){e.preventDefault();A.requestExitSpace();return}
 if(cmd&&key==='s'){e.preventDefault();if(!e.repeat)A.run(e.shiftKey?'space-save-as':'space-save');return}
 const historyKey=A.historyCommand(e);
 if(historyKey){
  e.preventDefault();d.history.go(historyKey==='undo'?-1:1);
 }else if(!e.target.closest?.('input,select,textarea,[contenteditable]')&&(key==='delete'||key==='backspace')){
  e.preventDefault();d.staging.remove();
 }
});
})();
