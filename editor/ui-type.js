// Chrome typography is a device preference. Drawn text uses the project's font.
(()=>{
'use strict';
const C=window.CoverStudio||{app:{},interfaceFont:window.athInterface.fontStore},A=C.app,key='athumbnail.uifont.v1';
const {icon,esc}=A;
const text=(zh,en)=>document.documentElement.lang==='en'?en:zh;
const families={
 system:['系统默认','"Segoe UI Variable Text","Segoe UI",system-ui,"Microsoft YaHei UI","PingFang SC",sans-serif'],
 pixel:['Minecraft 像素','"ATHPixelUI"'],
 yahei:['微软雅黑','"Microsoft YaHei UI","Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif'],
 sans:['思源黑体','"Source Han Sans SC","Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif'],
 rounded:['圆体','ui-rounded,"SF Pro Rounded","Arial Rounded MT Bold","YouYuan","Yuanti SC","Microsoft YaHei",sans-serif'],
 song:['宋体','"Source Han Serif SC","Songti SC","SimSun","Noto Serif CJK SC",Georgia,serif'],
 mono:['等宽','"Cascadia Mono","SFMono-Regular",Consolas,"Sarasa Mono SC",monospace']
};
const root=document.documentElement;
let selected='system',local=null,serial=0;
try{
 const pick=localStorage.getItem(key);
 if(Object.hasOwn(families,pick)||pick==='local')selected=pick;
}catch{}
function paint(choice,file){
 const family=choice==='local'&&file?'"'+file.face.family+'"':families[choice]?.[1];
 root.style.setProperty('--ui-type',(family||families.system[1])+','+families.system[1]);
 root.dataset.uiType=family?choice:'system';
 if(choice==='pixel')C.preparePixelUI?.();
}
const limit=32*1024*1024;
async function decode(record){
 if(!(record?.bytes instanceof ArrayBuffer)||record.bytes.byteLength>limit)throw Error();
 const family='AthLocalInterface'+(++serial);
 const face=await new FontFace(family,record.bytes).load();
 return {record,face};
}
paint(selected,local);
const startup=C.interfaceFont().then(async saved=>{
 if(!saved)return;
 local=await decode(saved);
 document.fonts.add(local.face);
 paint(selected,local);
}).catch(()=>{if(selected==='local')selected='system'});
function markup(){
 return `<div class="type-setting"><h3><label for="skin-type">界面字体</label></h3>
  <div class="type-options"><select id="skin-type">${Object.entries(families).map(([id,[name]])=>`<option value="${id}">${esc(name)}</option>`).join('')}</select>
   <label class="type-file">${icon('upload')}导入字体<input id="skin-type-file" type="file" accept=".ttf,.otf,.woff,.woff2" aria-label="导入字体"></label>
   <button type="button" id="skin-type-clear" aria-label="移除本地字体" title="移除本地字体" hidden>${icon('trash')}</button>
  </div>
  <p id="type-note" role="status"></p>
 </div>`;
}
function mount(validate,scope=document){
 const $=id=>scope.getElementById(id);
 let current=local,choice=selected,epoch=0,busy=false,closed=false,removed=false;
 const list=$('skin-type'),upload=$('skin-type-file'),clear=$('skin-type-clear'),note=$('type-note');
 const discard=()=>{if(current&&current!==local)document.fonts.delete(current.face)};
 const render=()=>{
  list.querySelector('option[value=local]')?.remove();
  if(current){
   const option=new Option(current.record.name,'local');
   option.translate=false;list.append(option);
  }
  list.value=current?choice:choice==='local'?'system':choice;
  clear.hidden=!current;
  paint(choice,current);
  note.textContent=current&&choice==='local'?text('字体仅保存在这台电脑。','Font stored on this device only.'):'';
 };
 const pending=v=>{
  busy=v;list.disabled=upload.disabled=clear.disabled=v;
  validate();
 };
 list.onchange=()=>{epoch++;choice=list.value;render()};
 clear.onclick=()=>{epoch++;discard();removed=true;current=null;if(choice==='local')choice='system';render()};
 upload.onchange=async()=>{
  const file=upload.files[0];upload.value='';
  if(!file||busy)return;
  const request=++epoch;pending(true);
  try{
   if(!file.size||file.size>limit||!/\.(woff2?|ttf|otf)$/i.test(file.name))throw Error();
   const loaded=await decode({name:file.name.slice(0,90),bytes:await file.arrayBuffer()});
   if(closed||epoch!==request)return;
   discard();current=loaded;choice='local';document.fonts.add(loaded.face);render();
  }catch{if(!closed&&epoch===request)note.textContent=text('请选择 32 MB 以内的 TTF、OTF、WOFF 或 WOFF2 字体。','Choose a TTF, OTF, WOFF or WOFF2 file up to 32 MB.')}
  finally{if(!closed)pending(false)}
 };
 render();
 startup.then(()=>{if(!closed&&!epoch){choice=selected;current=local;render()}});
 return {
  busy:()=>busy,
  value:()=>choice,
  choose(id){
   if(!Object.hasOwn(families,id))return;
   epoch++;choice=id;render();
  },
  reset(){epoch++;discard();current=removed?null:local;choice='system';render()},
  dispose(){closed=true;discard();paint(selected,local)},
  async save(){
   if(busy||closed)return false;
   pending(true);
   try{
    await startup;if(closed)return false;
    if(local!==current)await C.interfaceFont(current?.record||null);
    if(closed)return false;
    if(local&&local!==current)document.fonts.delete(local.face);
    local=current;selected=choice;
    localStorage.setItem(key,choice);
    return true;
   }catch{note.textContent=text('无法保存到本机','Could not save on this device');return false}
   finally{if(!closed)pending(false)}
  }
 };
}
A.typeface={markup,mount,portable:id=>typeof id==='string'&&Object.hasOwn(families,id)};
window.athTypeface={mount,families};
})();
