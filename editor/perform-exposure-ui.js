(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform,t=(z,e)=>C.i18n?.english?e:z;
const b=(key,z,e)=>'<button type="button" data-print="'+key+'">'+t(z,e)+'</button>';
const field=(k,z,e,min,max)=>'<label class="pt-scale"><span>'+t(z,e)+'</span><input type="range" data-print-val="'+k+'" min="'+min+'" max="'+max+'"><output></output></label>';
const styles=[['ice','冰蓝疾影','Ice'],['fire','灼光','Ember'],['violet','紫电','Violet'],['solid','实体分身','Solid']];
P.exposureShelf=()=>'<section id="pt-exposure" hidden><h3>'+t('连拍残影','Multiple exposure')+'</h3>'+
 '<div id="pt-print-styles">'+styles.map(([k,z,e])=>b(k,z,e)).join('')+'</div>'+
 '<div id="pt-print-reel" aria-live="polite"></div>'+
 field('count','道数','Copies',1,5)+field('step','间隔','Spacing',1,8)+field('spread','距离','Spread',25,220)+
 field('power','不透明度','Opacity',5,100)+field('fade','衰减','Fade',0,100)+
 '<details id="pt-print-grade"><summary>'+t('颜色和边缘','Color and outline')+'</summary>'+
 '<label class="pt-toggle"><input type="color" data-print-val="color">'+t('叠加色','Tint color')+'</label>'+
 field('mix','着色','Tint',0,100)+field('line','轮廓','Edge',0,8)+
 '<label class="pt-toggle"><input type="checkbox" data-print-val="glow">'+t('滤色发光','Screen blend')+'</label></details>'+
 '<div class="dp-actions">'+b('run','取移动轨迹','Use motion')+b('bank','取暂存','Use pins')+'</div>'+
 b('frame','连拍构图','Frame all exposures')+'<small id="pt-print-help"></small>'+b('off','移除残影','Remove echoes')+'</section>';
P.exposureUI=({q,el,on,notice,refresh,focus})=>{
 const root=el('exposure'),api=q.exposures,controls=[...root.querySelectorAll('[data-print-val]')];
 const button=k=>root.querySelector('[data-print="'+k+'"]'),input=k=>controls.find(i=>i.dataset.printVal===k);
 let last=null,id='';
 function read(){
  return Object.fromEntries(controls.map(e=>[e.dataset.printVal,e.type==='color'?e.value:e.type==='checkbox'?e.checked:e.valueAsNumber]));
 }
 function fill(o){
  for(const x of controls){
   const val=o[x.dataset.printVal];if(x.type==='checkbox')x.checked=val;else x.value=val;
  }
 }
 function hints(){
  for(const e of controls)if(e.type==='range'){
   const k=e.dataset.printVal;
   e.style.setProperty('--progress',100*(e.value-e.min)/(e.max-e.min)+'%');
   e.nextElementSibling.textContent=k==='step'?e.value*50+'ms':e.value+(k==='line'?'px':k==='count'?'':'%');
  }
  const o=read();
  for(const [key] of styles){
   const cfg=api.presets[key];
   button(key).style.setProperty('--sample',key==='solid'?'#dbdce1':cfg.color);
   button(key).setAttribute('aria-pressed',String(['color','glow','line','mix'].every(k=>o[k]===cfg[k])));
  }
 }
 function sync(){
  const saved=api.read();
  if(saved!==last||id!==q.selected){last=saved;id=q.selected;fill(saved?.style||api.defaults)}
  hints();
  const can=!!q.blocking.bank().length,has=q.moments.cursor>0;
  button('run').disabled=!has;button('bank').disabled=!can;
  button('off').hidden=button('frame').hidden=!saved;button('frame').disabled=q.output.locked;
  const pins=saved?.from==='pins',frames=saved?P.exposureRows(saved):[];
  input('step').closest('label').hidden=pins;
  el('print-reel').textContent=saved?frames.map(v=>pins?'ABCD'[v.age-1]:'−'+v.age*50+'ms').reverse().concat(t('当前','Now')).join('  ·  '):
   t('动作 '+Math.max(0,q.moments.cursor)+' 帧   ·   暂存 '+q.blocking.bank().length,Math.max(0,q.moments.cursor)+' poses   ·   '+q.blocking.bank().length+' pinned');
  el('print-help').textContent=saved?t('变换机位时保留空间位置。再取样会替换这组残影。','Echoes stay in 3D. Re-sampling replaces this set.'):
   has||can?t('选择移动轨迹，或用 K 暂存的姿势生成分身。','Use the last movement or poses pinned with K.'):
   t('移动或挥动后马上定格。也可按 K 暂存不同的动作。','Freeze just after moving or swinging. Or press K to pin different poses.');
 }
 on(root,'input',e=>{
  const key=e.target.dataset.printVal;
  if(!q.locked||!key)return;
  try{hints();if(api.read()){api.adjust(read(),key);refresh()}}
  catch(err){id='';sync();notice(err.message)}
 });
 on(root,'click',e=>{
  const key=e.target.closest('[data-print]')?.dataset.print;if(!q.locked||!key)return;
  try{
   if(key==='run'||key==='bank')api.sample(key==='run'?'steps':'pins',read());
   else if(key==='off')api.remove();
   else if(key==='frame'){q.blocking.frame('echo');q.camera.mode='fixed';q.draw()}
   else if(Object.hasOwn(api.presets,key)){
    const o=api.presets[key];
    if(api.read())api.adjust(o);
    else if(q.moments.cursor>0||q.blocking.bank().length)api.sample(q.moments.cursor>0?'steps':'pins',o);
    else fill(o);
   }
   refresh();focus();
  }catch(err){notice(err.message)}
 });
 return {sync};
};
})();
