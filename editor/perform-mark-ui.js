(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform;
const t=(z,e)=>C.i18n?.english?e:z;
const modes=[['slash','挥砍弧光','Slash'],['shine','刃口反光','Glint'],['impact','命中爆闪','Impact'],['rush','突进拖尾','Rush'],['orb','掌心光球','Energy'],['dust','落地扬尘','Dust']];
const swatches=['#f6fbff','#87dfff','#dc86ff','#ff5171','#ffb236','#86ffbc'];
const field=(k,z,e,min,max)=>'<label class="pt-scale"><span>'+t(z,e)+'</span><input type="range" data-stroke="'+k+'" min="'+min+'" max="'+max+'"><output></output></label>';
const b=(k,z,e)=>'<button type="button" data-ink="'+k+'">'+t(z,e)+'</button>';
P.markShelf=()=>'<div class="dp-row" id="pt-proptabs">'+b('fly','投掷物','Throw')+b('brush','动作光效','Pose FX')+b('burst','连拍残影','Echo')+'</div>'+P.exposureShelf()+
 '<section id="pt-brush" hidden><h3>'+t('跟随姿势','Pose effects')+'</h3>'+
 '<div class="dp-row">'+b('right','右手','Right')+b('left','左手','Left')+'</div>'+
 '<div id="pt-ink-list">'+modes.map(row=>b(...row)).join('')+'</div>'+
 '<div id="pt-ink-tint">'+swatches.map(col=>'<button type="button" aria-label="'+col+'" data-tint="'+col+'" style="--ink:'+col+'"></button>').join('')+
 '<input type="color" data-stroke="color" aria-label="'+t('自定颜色','Choose color')+'"></div>'+
 field('power','不透明度','Opacity',0,100)+field('size','大小','Size',12,240)+
 field('rotation','角度','Rotate',-180,180)+field('bend','弧度','Bend',-100,100)+
 '<label class="pt-toggle"><input type="checkbox" data-stroke="behind">'+t('置于人物背后','Behind characters')+'</label>'+
 '<div class="dp-actions">'+b('apply','添加光效','Add effect')+b('delete','移除','Remove')+'</div>'+
 '<small id="pt-ink-note" aria-live="polite"></small></section>';
P.markUI=({q,el,on,notice,refresh,focus,interrupt})=>{
 const root=el('props'),panel=el('brush'),brush=q.brushes,buttons=el('ink-list').children;
 const input=k=>panel.querySelector('[data-stroke="'+k+'"]');
 const ink=k=>root.querySelector('[data-ink="'+k+'"]');
 const pressed=(k,value)=>ink(k).setAttribute('aria-pressed',String(value));
 const prints=P.exposureUI({q,el,on,notice,refresh,focus});
 let side='right',kind='slash',last=null,key='',active=false,burst=false;
 const bits=()=>kind==='dust'?'right':side;
 const row=()=>brush.at(bits(),kind);
 const paints=[...panel.querySelectorAll('[data-stroke]')];
 function show(v){
  for(const ui of paints){
   const k=ui.dataset.stroke;
   if(ui.type==='checkbox')ui.checked=v[k];else ui.value=v[k];
  }
  hints();
 }
 function read(){
  const v={side:bits()};
  for(const ui of paints)v[ui.dataset.stroke]=ui.type==='checkbox'?ui.checked:ui.type==='color'?ui.value:ui.valueAsNumber;
  return v;
 }
 function hints(){
  for(const ui of paints)if(ui.type==='range'){
   ui.nextElementSibling.textContent=ui.value+(ui.dataset.stroke==='rotation'?'°':ui.dataset.stroke==='bend'?'':'%');
   ui.style.setProperty('--progress',100*(ui.value-ui.min)/(ui.max-ui.min)+'%');
  }
  for(const b of panel.querySelectorAll('[data-tint]'))b.setAttribute('aria-pressed',String(b.dataset.tint===input('color').value));
 }
 function sync(){
  const player=!q.actor.uid;
  if(!player)active=false;
  el('proptabs').hidden=false;ink('brush').hidden=!player;
  pressed('fly',!active&&!burst);pressed('brush',active);pressed('burst',burst);
  panel.hidden=!active;el('trajectory').hidden=active||burst;
  el('exposure').hidden=!burst;if(burst)prints.sync();
  if(!active)return;
  for(const k of ['right','left']){pressed(k,k===side);ink(k).disabled=kind==='dust'}
  const selected=row(),token=[q.selected,bits(),kind].join('.');
  if(key!==token||last!==selected){
   key=token;last=selected;
   show(selected?.config||{...brush.options,side,color:kind==='orb'?'#bd67ff':kind==='dust'?'#ffc78c':kind==='impact'?'#ffb236':'#87dfff'});
  }
  for(const b of buttons){
   const k=b.dataset.ink;
   pressed(k,k===kind);
   b.classList.toggle('marked',!!brush.at(k==='dust'?'right':side,k));
  }
  ink('delete').disabled=!selected;
  input('bend').closest('label').hidden=!['slash','rush'].includes(kind);
  const arc=selected?.measure.arc;
  ink('apply').textContent=selected?t('重新取样','Re-fit'):t('添加光效','Add effect');
  el('ink-note').textContent=(arc?t('已跟随 '+arc.count+' 个姿势采样点。',arc.count+' pose samples fitted. '):
   !input('bend').closest('label').hidden?t('挥动后定格可沿轨迹取样，静态姿势按手势生成。','Freeze during a swing to fit its path. Still poses use the grip direction. '):'')+
   t('回到 2D 后可逐层编辑。','Edit the layers in 2D after applying.');
 }
 function update(k){
  hints();
  if(k&&row())brush.place(kind,read(),k);
  refresh();
 }
 on(panel,'input',e=>{
  if(!q.locked||!active||!e.target.dataset.stroke)return;
  try{update(e.target.dataset.stroke)}catch(err){notice(err.message)}
 });
 on(root,'click',e=>{
  const b=e.target.closest('[data-ink],[data-tint]');if(!b||!q.locked)return;
  const k=b.dataset.ink;
  try{
   if(k==='brush'||k==='fly'||k==='burst'){active=k==='brush';burst=k==='burst';if(active||burst)interrupt()}
   else if(k==='right'||k==='left')side=k;
   else if(k==='apply')brush.place(kind,read());
   else if(k==='delete')brush.remove(kind,bits());
   else if(b.dataset.tint){input('color').value=b.dataset.tint;update('color')}
   else if(modes.some(v=>v[0]===k))kind=k;
   refresh();focus();
  }catch(err){notice(err.message)}
 });
 return {sync,get active(){return active||burst}};
};
})();
