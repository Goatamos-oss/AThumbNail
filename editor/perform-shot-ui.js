// Compare at actual feed size or in grayscale. Never filter the engine canvas.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform,t=(z,e)=>C.i18n?.english?e:z;
const button=(key,z,e,extra='')=>'<button type="button" data-sheet="'+key+'" '+extra+'>'+t(z,e)+'</button>';
P.shotEntry=()=>'<section id="pt-scout">'+button('open','多机位选片','Compare 6 angles')+button('proof','2D 联看','2D proof')+
 '<div id="pt-scout-rows"></div></section>';
const structure=()=>'<header><div><h2>'+t('多机位选片','Camera contact sheet')+'</h2><p id="pt-scout-status" role="status"></p></div>'+
 '<div>'+button('layers','叠加 2D','Show 2D','aria-pressed="false"')+button('fit','避开前景','Make room','aria-pressed="false"')+button('small','小图','Small','aria-pressed="false"')+button('mono','黑白','B&W','aria-pressed="false"')+
 button('exit','返回','Back')+'</div></header><div id="pt-options"></div><footer>'+
 '<small id="pt-note"></small><div class="dp-out"><span id="pt-remaining"></span>'+
 '<select id="pt-proof-size" aria-label="'+t('选片导出高度','Export height')+'"><option value="1280">720p</option><option value="1920" selected>1080p</option></select>'+
 button('send','导出选片','Export ZIP','disabled')+'</div></footer>';
P.shotUI=({d,q,modal,el,on,notice,focus,refresh,target})=>{
 const sheet=document.createElement('dialog'),kit=q.shots,entry=el('scout'),saved=el('scout-rows');
 sheet.id='pt-sheet';sheet.setAttribute('aria-label',t('多机位选片','Compare camera angles'));
 sheet.innerHTML=structure();modal.append(sheet);
 const grid=el('options'),status=el('scout-status'),note=el('note');
 const samples=new Map(),proof=P.proofUI({q,modal,el,on,focus,refresh});
 let stamp='',withLayers=false,fit=false;
 const cache=[new Map(),new Map(),new Map()];
 let task=null;
 const send=sheet.querySelector('[data-sheet=send]'),size=el('proof-size');
 function offer(){
  send.disabled=!task&&(kit.busy||!kit.placed.length);
  send.textContent=task?t('停止','Stop'):t('导出选片','Export ZIP');
  send.title=withLayers?t('选中机位的 2D 合成图和对照图','2D covers and a contact sheet'):t('选中机位的纯布景图和对照图','Scene views and a contact sheet');
  grid.inert=size.disabled=!!task;
  for(const b of sheet.querySelectorAll('header button:not([data-sheet=exit])'))b.disabled=!!task;
 }
 async function deliver(){
  if(task){kit.interrupt();task=null;offer();status.textContent=t('已停止，未保存','Stopped without saving');return}
  if(kit.busy||!kit.placed.length)return;
  const token=task={};
  offer();
  try{
   const zip=await kit.exportKept(Number(size.value),withLayers,(i,n,name)=>{
    status.textContent=t('正在渲染 ','Rendering ')+(i+1)+' / '+n+' · '+name;
   });
   if(token!==task||!sheet.open)return;
   if(!zip){status.textContent=t('已停止','Stopped');return}
   send.disabled=true;
   const file=await C.download(zip,'AThumbNail-'+(withLayers?'Covers':'Scenes')+'-'+kit.placed.length+'.zip');
   if(token===task)status.textContent=file===false?t('已取消保存','Save cancelled'):t('已导出选片和对照图','Images and contact sheet exported');
  }catch(error){if(token===task)status.textContent=error.message}
  finally{if(token===task){task=null;offer()}}
 }
 function update(){
  for(const [i,s] of samples){
   const b=grid.children[i]?.querySelector('[data-sheet=keep]');if(!b)continue;
   const pinned=kit.pinned(s.opt)>=0;
   b.setAttribute('aria-pressed',String(pinned));b.disabled=!pinned&&!kit.room();
   b.textContent=pinned?t('✓  已选','✓  Kept'):t('＋ 机位','＋ Keep');
  }
  offer();
  el('remaining').textContent=t('已选 ','Selected  ')+kit.placed.length+t('　剩余 ','    Free slots  ')+kit.room();
  note.textContent=q.output.locked?t('输出机位锁定，可另存新机位。','Output locked. You can still add a camera.'):
   fit?t('按 2D 图层范围调整取景，点图套用。保留原本的人物站位、前景和文字。','Reframes around 2D layers. Pick a view to apply it. The cast and artwork stay in place.'):
   t('点图套用角度。选中的机位会随「应用定格」存入工程，光照由整个场景共享。','Pick an angle or keep several cameras with Apply pose. Lighting is shared.');
  const key=kit.placed.map(v=>v.name).join('|');if(key===stamp)return;
  stamp=key;saved.replaceChildren();
  for(const [i,v] of kit.placed.entries()){
   const r=document.createElement('div');r.innerHTML=button('go','','','data-i="'+i+'"')+button('discard','×','×','data-i="'+i+'"');
   r.firstChild.textContent=v.name;r.firstChild.disabled=q.output.locked;
   r.lastChild.setAttribute('aria-label',t('移除机位 ','Remove camera ')+v.name);saved.append(r);
  }
 }
 function show({index:i,name,img,opt,issue}){
  if(!sheet.open)return;
  const slot=grid.children[i];
  status.textContent=t('已取景 ','Framed  ')+(i+1)+' / 6';
  const main=slot.querySelector('[data-sheet=use]');
  if(!img){
   main.replaceChildren();const label=document.createElement('small');
   label.textContent=issue;main.append(label);slot.classList.add('unavailable');
   slot.querySelector('strong').textContent=name;return;
  }
  const preview=C.canvas(img.width,img.height);
  preview.getContext('2d',{alpha:false}).drawImage(img,0,0);
  main.replaceChildren(preview);main.disabled=q.output.locked;
  const el=slot.querySelector('strong');el.textContent=name;
  slot.querySelector('small').textContent=Math.round(2*Math.atan(360/opt.f)*180/Math.PI)+'°';
  samples.set(i,{name,opt});update();
 }
 function open(redraw=false){
  if((sheet.open&&!redraw)||!q.locked)return;
  kit.interrupt();
  if(!sheet.open)sheet.showModal();
  samples.clear();grid.replaceChildren();
  const partner=target(),all=kit.entries(partner);
  status.textContent=t('正在取景…','Framing…');
  for(const [i,[name]] of all.entries()){
   const article=document.createElement('article'),k='data-i="'+i+'" disabled';
   article.innerHTML=button('use','<span>0'+(i+1)+'</span>','<span>0'+(i+1)+'</span>',k+' aria-label="'+t('套用','Use ')+name+'"')+
    '<div><strong>'+name+'</strong><small></small>'+button('keep','＋ 机位','＋ Keep',k)+'</div>';
   grid.append(article);
  }
  update();
  const frames=cache[fit?2:Number(withLayers)];
  if(frames.size===all.length){for(const f of frames.values())show(f);return}
  kit.develop(partner,frame=>{
   if(frame.img)frames.set(frame.index,frame);
   show(frame);
  },withLayers,fit).catch(e=>{if(sheet.open)status.textContent=e.message}).finally(offer);
  offer();
 }
 function close(){
  if(proof.opened){proof.close();return}
  task=null;kit.interrupt();if(sheet.open)sheet.close();offer();
  for(const frames of cache)frames.clear();
  samples.clear();grid.replaceChildren();update();focus();
 }
 function handle(e){
  const b=e.target.closest('[data-sheet]');
  if(!b||b.disabled)return;
  const key=b.dataset.sheet,i=Number(b.dataset.i),s=samples.get(i);
  try{
   if(key==='send'){deliver();return}
   if(key==='proof'){proof.open();return}
   if(key==='open'){open();return}
   if(key==='exit'){close();return}
   if(key==='layers'||key==='fit'){
    if(key==='layers'){withLayers=!withLayers;if(!withLayers)fit=false}
    else{fit=!fit;if(fit)withLayers=true}
    for(const k of ['layers','fit'])sheet.querySelector('[data-sheet='+k+']').setAttribute('aria-pressed',String(k==='fit'?fit:withLayers));
    open(true);return;
   }
   if(key==='small'||key==='mono'){b.setAttribute('aria-pressed',String(sheet.classList.toggle('pt-'+key)));return}
   if(key==='keep'){
    if(!s)return;
    const n=kit.pinned(s.opt);if(n<0)kit.keep(s.opt,s.name);else kit.remove(n);
    update();return;
   }
   if(key==='discard'){kit.remove(i);update();return}
   if(key==='go'||key==='use'){
    const opt=key==='go'?kit.placed[i]?.cam.opt:s?.opt;if(!opt)return;
    close();q.camera.mode='fixed';q.blocking.choose(opt);refresh();
   }
  }catch(error){if(sheet.open)note.textContent=error.message;else notice(error.message)}
 }
 on(entry,'click',handle);on(sheet,'click',handle);
 on(sheet,'cancel',e=>{e.stopPropagation();e.preventDefault();close()});
 on(sheet,'keydown',e=>e.stopPropagation());
 return {close,update,get opened(){return sheet.open||proof.opened}};
};
})();
