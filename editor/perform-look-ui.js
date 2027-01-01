// A short path from a frozen pose to a lit shot. Keep comparison images
// out of the render graph and out of the project file.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform;
const t=(z,e)=>C.i18n?.english?e:z;
const button=(action,z,e,args='')=>'<button type="button" data-lamp="'+action+'" '+args+'>'+t(z,e)+'</button>';
const range=(id,z,e,lo,hi,step=1)=>'<label class="pt-scale"><span>'+t(z,e)+'</span><input type="range" data-illum="'+id+'" min="'+lo+'" max="'+hi+'" step="'+step+'"><output></output></label>';
const swatches=[['#b9ffdc','#ffdc97'],['#ffd395','#f27749'],['#9ff8ff','#438acd'],['#ffc048','#ec5034'],['#84f5ff','#ab6eed'],['#321f36','#ffc36a']];
const dirTitles=[['sun','主光','Key'],['kick','轮廓光','Rim']];
P.lookShelf=()=>'<div id="pt-look" hidden>'+
 '<section><h3><span>'+t('现场布光','Lighting')+'</span>'+button('reset','复原','Reset')+'</h3>'+
 '<div id="pt-looks">'+P.lookRecipes.map(([z,e],i)=>button('preset','<i></i>'+z,'<i></i>'+e,'data-i="'+i+'" style="--l1:'+swatches[i][0]+';--l2:'+swatches[i][1]+'"')).join('')+'</div>'+
 '<div class="dp-row" id="pt-light-tabs">'+dirTitles.map(([k,z,e])=>button(k,z,e)).join('')+'<label><input type="color" id="pt-gel" aria-label="'+t('轮廓光颜色','Rim color')+'"></label></div>'+
 '<div id="pt-aim-light" role="group" aria-label="'+t('拖动光源','Drag to aim')+'">'+
 '<span>'+t('左后','Back L')+'</span><span>'+t('正面','Front')+'</span><span>'+t('右后','Back R')+'</span><i></i><b></b></div>'+
 range('az','水平','Angle',-180,180)+range('alt','高度','Height',-90,90)+
 '<div id="pt-key-gain">'+range('power','曝光','Exposure',45,175)+range('key','主光','Key',0,155)+range('ambient','补光','Fill',10,170)+range('shadows','阴影','Shadows',0,150)+'</div>'+
 '<div id="pt-rim-gain">'+range('kickPower','强度','Power',0,300)+range('kickHard','硬度','Hardness',1,6,.1)+'<label class="pt-toggle"><input type="checkbox" id="pt-rim-on">'+t('开启轮廓光','Rim light')+'</label></div></section>'+
 '<section id="pt-plane"><h3><span>'+t('焦平面','Focus')+'</span><output id="pt-focal"></output></h3>'+
 '<div class="dp-row">'+button('subject','跟随角色','Track')+button('pick','点选','Pick')+button('off','关闭','Off')+'</div>'+
 range('amount','虚化','Blur',0,100)+range('distance','物距 / 格','Depth',.1,64,.05)+
 '<small id="pt-pick-hint" hidden>'+t('点击画面中的人物或方块。','Select an actor or a block in the frame.')+'</small></section>'+
 '<section><h3><span>'+t('氛围','Finish')+'</span></h3>'+range('fog','雾量','Mist',0,130)+range('bloom','辉光','Bloom',0,70)+range('vignette','暗角','Vignette',0,90)+range('contrast','对比','Contrast',45,155)+range('saturation','饱和度','Saturation',35,185)+'</section>'+
 '<section><h3><span>'+t('比较布光','Compare lighting')+'</span></h3><div id="pt-boards">'+['A','B'].map(k=>'<div><strong>'+k+'</strong>'+button('load','待保存','Empty','data-key="'+k+'" disabled')+
 button('save','保存 '+k,'Save '+k,'data-key="'+k+'"')+'</div>').join('')+'</div>'+
 '<small>'+t('本次扮演内保留灯光与景深，调用时不改变动作或取景。','Recall lights and focus for this session. Poses and framing stay unchanged.')+'</small></section></div>';
P.lookUI=({d,q,el,on,notice,focus,refresh})=>{
 const panel=el('look'),pad=el('aim-light'),overlay=el('focus-pick'),gel=el('gel'),look=q.grading;
 let kind='sun',pick=false,drag=false,active=false;
 const button=k=>panel.querySelector('[data-lamp="'+k+'"]');
 const pressed=(k,v)=>button(k).setAttribute('aria-pressed',String(v));
 function sync(visible){
  if(!visible||!q.locked||q.camera.mode!=='fixed')pick=false;
  overlay.hidden=!pick;active=visible;
  if(!active)return;
  const sun=kind==='sun',lo=sun?0:-90;
  const [az,alt]=look.direction(kind),plan=look.focusPlan(),f=q.output.focus;
  el('key-gain').hidden=!sun;el('rim-gain').hidden=sun;
  pressed('sun',sun);pressed('kick',!sun);
  pressed('pick',pick);pressed('off',!plan);
  pressed('subject',f?.mode==='subject'&&q.selected===f.id);
  el('pick-hint').hidden=!pick;gel.value=d.draft.light.kickColor||C.kickDefaults.kickColor;
  pad.style.setProperty('--tint',sun?'#ffda87':gel.value);
  pad.style.setProperty('--x',(az+180)/3.6+'%');pad.style.setProperty('--y',(90-alt)*100/(90-lo)+'%');
  el('rim-on').checked=!!d.draft.light.kickEnabled;
  const distance=plan?.z||f?.distance||6;
  el('focal').textContent=q.output.locked?t('已锁定','Locked'):!plan?'—':plan.away?t('画外','Outside'):distance.toFixed(2)+t(' 格',' m');
  const values={...d.finish,...d.tune,...C.kickDefaults,...selectLight(d.draft.light),distance,az,alt,amount:f?.amount??42};
  for(const input of panel.querySelectorAll('[data-illum]')){
   const k=input.dataset.illum;
   if(k==='alt')input.min=lo;
   if(k==='key'||k==='ambient'){
    input.closest('label').hidden=d.style!=='studio';if(d.style!=='studio')continue;
   }
   if(k==='distance')input.max=Math.max(64,Math.ceil(distance));
   input.value=values[k];
   input.nextElementSibling.textContent=k==='distance'?distance.toFixed(distance<100?2:0):input.value+(['az','alt'].includes(k)?'°':'');
   input.style.setProperty('--progress',100*(input.valueAsNumber-Number(input.min))/(Number(input.max)-Number(input.min))+'%');
  }
  for(const e of el('plane').querySelectorAll('button,input'))e.disabled=q.output.locked;
  button('reset').disabled=!look.changed;
  for(const b of el('looks').children)b.setAttribute('aria-pressed',String(+b.dataset.i===look.recipe));
 }
 const selectLight=l=>Object.fromEntries(Object.keys(C.kickDefaults).filter(k=>l[k]!=null).map(k=>[k,l[k]]));
 function act(fn,focusAfter=false){
  if(!q.locked)return;
  try{fn();refresh()}catch(err){notice(err.message)}
  if(focusAfter)focus();
 }
 function aim(e){
  const r=pad.getBoundingClientRect();
  const x=C.clamp((e.clientX-r.left)/r.width),y=C.clamp((e.clientY-r.top)/r.height);
  act(()=>look.steer(kind,Math.round(x*360-180),Math.round(90-y*(kind==='sun'?90:180))));
 }
 on(pad,'pointerdown',e=>{
  if(e.button!==0||!q.locked)return;
  e.preventDefault();drag=e.pointerId;pad.setPointerCapture(e.pointerId);aim(e);
 });
 on(pad,'pointermove',e=>{if(e.pointerId===drag)aim(e)});
 on(pad,'lostpointercapture',()=>{drag=false});
 on(gel,'input',()=>act(()=>{kind='kick';look.touch('kickColor',gel.value)}));
 on(el('rim-on'),'change',()=>act(()=>look.touch('kickEnabled',el('rim-on').checked)));
 on(panel,'input',e=>{
  const k=e.target.dataset.illum,v=e.target.valueAsNumber;
  if(!k||!Number.isFinite(v))return;
  act(()=>{
   if(k==='distance')look.target('distance',v);
   else if(k==='az'||k==='alt'){
    const [az,alt]=look.direction(kind);look.steer(kind,k==='az'?v:az,k==='alt'?v:alt);
   }else look.touch(k,v);
  });
 });
 on(overlay,'pointerdown',e=>{
  if(e.button!==0||!pick)return;
  e.stopPropagation();e.preventDefault();
  const r=overlay.getBoundingClientRect();
  act(()=>{
   const a=d.frame?.cam,b=C.orbitCamera(q.output.opt);
   if(!a||Math.abs(a.yaw-b.yaw)>.01||Math.abs(a.pitch-b.pitch)>.01||Math.abs(a.f-b.f)>.01||a.pos.some((n,i)=>Math.abs(n-b.pos[i])>.01))
    throw Error(t('等待机位稳定后再点选。','Let the camera settle before picking.'));
   look.target('point',[(e.clientX-r.left)*1280/r.width,(e.clientY-r.top)*720/r.height]);pick=false;
  },true);
 });
 on(panel,'click',e=>{
  const b=e.target.closest('[data-lamp]');if(!b||b.disabled)return;
  const {lamp:k,i,key}=b.dataset;
  act(()=>{
   if(k!=='pick')pick=false;
   if(k==='preset'){look.preset(+i)}
   else if(k==='reset'){look.reset()}
   else if(k==='sun'||k==='kick')kind=k;
   else if(k==='save'){
    if(Number(el('output').dataset.revision)!==q.revision||!el('error').hidden)
     throw Error(t('正在更新小图，请稍等。','Waiting for the camera preview.'));
    const pic=el('picture'),canvas=C.canvas(220,Math.round(220*pic.height/pic.width));
    canvas.getContext('2d').drawImage(pic,0,0,canvas.width,canvas.height);
    look.pin(key);const target=b.previousElementSibling;
    target.replaceChildren(canvas);target.disabled=false;target.setAttribute('aria-label',t('调用方案 ','Recall ')+key);
   }else if(k==='load'){look.recall(key)}
   else if(k==='pick'){q.camera.mode='fixed';q.draw();pick=!pick}
   else look.target(k);
  },true);
 });
 return {sync,svg(){
  if(!active||pick)return '';
  const plan=look.focusPlan();
  if(!plan?.aim||plan.away)return '';
  const [x,y]=plan.aim;if(!Number.isFinite(x+y))return '';
  return '<g stroke="#94ffc2" stroke-width="2" fill="none" transform="translate('+x+' '+y+')"><path d="M-10 -19h-9v9M-10 19h-9v-9M10 -19h9v9M10 19h9v-9"/><circle r="2"/></g>';
 }};
};
})();
