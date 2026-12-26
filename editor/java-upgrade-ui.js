(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,esc,icon}=A;
const L=(zh,en)=>C.i18n?.english?en:zh;
const format=(a,b)=>a.toLocaleString()+' / '+b.toLocaleString();
const files=new WeakMap();
A.keepLegacySource=(source,file)=>files.set(source,file);
A.hasLegacySource=source=>files.has(source);
function message(err){
 const t=err.message||String(err);
 if(!C.i18n?.english)return t;
 if(/Linux export/.test(t))return t;
 if(/1\.13/.test(t))return 'Only pre-1.13 Java worlds are supported. Pick the original world, without upgraded chunks.';
 if(/多个|唯一|自定义维度/.test(t))return 'Select a single Java world with level.dat and the vanilla dimensions.';
 if(/过大|超过|上限|最多|GiB|MiB/.test(t))return 'The map exceeds conversion limits. Crop the original or choose a smaller archive.';
 if(/解压|ZIP|打包|世界数据/.test(t))return 'Select a complete Java world ZIP including level.dat and region/.';
 return 'Cannot convert this archive. Check the files and the chunk coordinates. '+(t.match(/minecraft:[\w]+ \([0-9, -]+\)/)?.[0]||'');
}
A.convertWorld=()=>{
 if($('java-converter')?.open)return;
 const d=document.createElement('dialog');
 d.id='java-converter';d.setAttribute('aria-labelledby','java-title');d.setAttribute('translate','no');
 const t=L('另存为新版世界','Convert legacy world');
 d.innerHTML=`<header><h2 id="java-title">${t}</h2><button type="button" class="flat" id="java-close" aria-label="${L('关闭','Close')}">${icon('close')}</button></header>
 <div class="java-body">
 <p class="java-line"><b>Java · .mcr / .mca</b><span aria-hidden="true">→</span><b>Java 1.21.6</b></p>
 <p>${L('适用于 Java 1.13 以前的原版存档。整张地图在本机转换，原文件保持不变。','For vanilla Java worlds before 1.13. Converts the entire map locally and leaves the source untouched.')}</p>
 <button id="java-file" type="button">${icon('folder')}<span></span></button>
 <div id="java-options">
  <label><span>${L('地图外的新区块','New terrain beyond the map')}</span><select id="java-terrain">
   <option value="auto">${L('自动识别','Automatic')}</option><option value="void">${L('虚空 · 保留悬空地图','Void · floating islands')}</option>
   <option value="normal">${L('自然地形','Natural terrain')}</option>
  </select></label>
  <label><input id="java-players" type="checkbox" checked> ${L('保留玩家位置、背包和末影箱','Keep player positions, inventories and Ender chests')}</label>
 </div>
 <p class="caption">${L('转换原始存档，不含编辑器布景。自定义地形、模组、计分板和复杂物品数据可能有差异。命令方块会清空。','Converts the source without editor decorations. Custom generators, mods, scoreboards and advanced item data may differ. Command blocks are cleared.')}</p>
 <div id="java-progress" hidden><span role="status"></span><progress value="0" max="1" aria-label="${L('转换进度','Conversion progress')}"></progress></div>
 <div id="java-summary" hidden aria-live="polite"></div>
 <div id="java-error" role="alert" hidden></div>
 </div>
 <footer><button type="button" id="java-reset" hidden>${L('修改设置','Change settings')}</button><button type="button" id="java-cancel">${L('取消','Cancel')}</button>
 <button id="java-convert" class="primary" type="button" disabled>${L('转换世界','Convert world')}</button></footer>`;
 document.body.append(d);
 const pick=$('java-file'),accept=$('java-convert'),cancel=$('java-cancel'),options=$('java-options'),warn=$('java-error');
 const prog=$('java-progress'),summary=$('java-summary');
 const terrain=$('java-terrain'),players=$('java-players');
 let file=files.get(A.space?.source),task=null,result=null;
 const close=()=>{task?.abort();d.close();d.remove()};
 d.oncancel=e=>{e.preventDefault();close()};
 $('java-close').onclick=cancel.onclick=close;
 d.addEventListener('keydown',e=>e.stopPropagation());
 const update=()=>{
  pick.querySelector('span').textContent=file?.name||L('选择旧世界 ZIP','Choose legacy world ZIP');
  pick.disabled=terrain.disabled=players.disabled=!!task;
  options.hidden=!!result;$('java-reset').hidden=!result;
  accept.disabled=!file||!!task;
  accept.textContent=result?L('保存 ZIP','Save ZIP'):task?L('转换中…','Converting…'):L('转换世界','Convert world');
  cancel.textContent=result?L('完成','Done'):L('取消','Cancel');
 };
 const choose=f=>{
  if(task||!d.isConnected)return;
  result=null;file=f;summary.hidden=true;warn.hidden=true;update();
 };
 $('java-reset').onclick=()=>choose(file);
 pick.onclick=()=>A.pick('.zip',files=>choose(files[0]));
 const drag=e=>{e.preventDefault();e.stopPropagation()};
 d.ondragover=drag;d.ondrop=e=>{drag(e);if(e.dataTransfer?.files?.length===1)choose(e.dataTransfer.files[0])};
 const progress=({step,ratio,done,total})=>{
  const label={read:L('读取目录','Reading archive'),check:L('校验区块','Checking regions'),write:L('转换区块','Converting chunks'),
   finish:L('写入世界信息','Writing metadata'),done:L('已完成','Ready')};
  prog.querySelector('span').textContent=label[step]+(total?' · '+format(done,total):'');
  prog.querySelector('progress').value=ratio;
 };
 const complete=({stats:s})=>{
  summary.hidden=false;
  const note=(label,value)=>`<li><strong>${value.toLocaleString()}</strong><span>${label}</span></li>`;
  const amount=(n,zh,one,many)=>[n,L(zh,n===1?one:many)];
  const lines=[
   amount(s.unknownBlocks,'未识别方块已替换为石头','unknown block replaced with stone','unknown blocks replaced with stone'),
   amount(s.unknownItems,'件物品未转换','item omitted','items omitted'),amount(s.unknownEntities,'个实体未转换','entity omitted','entities omitted'),
   amount(s.profiles,'个头颅已移除非原版纹理','unsupported head profile removed','unsupported head profiles removed'),
   amount(s.commands,'条命令已清空','command removed','commands removed'),amount(s.details,'处附加数据已简化','detail simplified','details simplified')
  ].filter(([n])=>n);
  summary.innerHTML=`<strong>${esc(s.name)} · ${esc(C.outputSize(s.size))}</strong>
   <ul>${note(L('区块',s.chunks===1?'chunk':'chunks'),s.chunks)}${note(L('方块',s.blocks===1?'block':'blocks'),s.blocks)}${note(L('维度',s.dimensions.length===1?'dimension':'dimensions'),s.dimensions.length)}${note(L('实体',s.entities===1?'entity':'entities'),s.entities)}${note(L('物品',s.items===1?'item':'items'),s.items)}</ul>
   <p>${L('出生点','Spawn')} ${esc(s.spawn.join(', '))} · ${{void:L('虚空','Void'),flat:L('超平坦','Flat'),normal:L('自然地形','Natural terrain')}[s.generator]}</p>
   ${lines.length?'<p class="java-notes">'+lines.map(([n,k])=>n+' '+k).join(' · ')+'</p>':''}
   <p>${L('在 .minecraft/saves 中新建文件夹，将 ZIP 解压进去。确认文件夹里直接有 level.dat，再进入游戏。','Extract into a new folder inside .minecraft/saves. Check that level.dat is directly inside that folder before starting the game.')}</p>`;
 };
 accept.onclick=async()=>{
  if(task||!file)return;
  warn.hidden=true;
  if(result){
   accept.disabled=true;
   try{await C.download(result.blob,C.filename(file.name.replace(/\.zip$/i,'')).slice(0,50)+'-Java-1.21.6.zip')}
   catch(e){warn.textContent=message(e);warn.hidden=false}
   finally{accept.disabled=false}
   return;
  }
  task=new AbortController();prog.hidden=false;update();
  try{
   result=await C.javaConvertJob(file,{terrain:terrain.value,players:players.checked},progress,task.signal);
   if(location.protocol==='athumbnail:'&&result.blob.size>145*1048576)throw Error(L('Linux 版单次导出上限为 145 MiB，建议用网页版转换。','Linux export exceeds 145 MiB. Use the web editor.'));
   if(d.isConnected)complete(result);
  }catch(e){
   if(!task.signal.aborted){result=null;warn.textContent=message(e);warn.hidden=false}
  }finally{
   task=null;prog.hidden=true;
   if(d.isConnected){update();(result?accept:pick).focus()}
  }
 };
 update();d.showModal();(file?accept:pick).focus();
};
})();
