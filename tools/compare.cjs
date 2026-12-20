'use strict';
// Private proof sheet. Reads a local, hash-verified set of references only.
// None of its inputs or outputs belong in the public site or Windows app.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const {unzipSync}=require('../editor/vendor/fflate-0.8.2.js');
const root=path.join(__dirname,'..'),dist=path.join(root,'dist');
const zip=process.argv.slice(2).find(v=>!v.startsWith('--'))||path.join(dist,'AThumbNail-50-local-references.zip');
// The linked reader is local to this build. The default output remains portable.
const linked=process.argv.includes('--linked'),full=linked||process.argv.includes('--full');
const models=process.argv.includes('--models');
const window={CoverStudio:{local:{plates:[]}},CoverLocal:{}};
for(const f of (full?['references.js']:['references.js','assets/cards.js']))vm.runInNewContext(fs.readFileSync(path.join(root,'editor',f),'utf8'),{window});
const {references,originalHashes,templateGroups}=window.CoverStudio;
const idFor=f=>f.split(/[\\/]/).at(-1).match(/^([A-Z]{1,3}\d{3})(?:_[\w-]{11})?\.jpe?g$/i)?.[1]?.toUpperCase();
const source=new Map();
if(!fs.existsSync(zip))throw Error('Pass a local ZIP of matching reference JPEGs. See docs/REFERENCES.md.');
if(fs.statSync(zip).size>400*1024*1024)throw Error('Reference archive too large');
const entries=unzipSync(fs.readFileSync(zip),{filter:f=>{
 const id=idFor(f.name);
 return !!id&&Object.hasOwn(originalHashes,id)&&f.originalSize<=2*1024*1024;
}});
for(const [f,buf] of Object.entries(entries)){
 const id=idFor(f);
 if(crypto.createHash('sha256').update(buf).digest('hex')===originalHashes[id])
  source.set(id,Buffer.from(buf));
}
// The original locally verified set contains 50 thumbnails. CS001 was
// added later, so keep that archive useful without weakening hash checks.
const selected=references.filter(({id})=>id!=='CS001'||source.has(id));
if(selected.length!==references.length)console.log('50-image archive: add a verified CS001.jpg to include Snow Rider.');
for(const {id} of selected){
 if(!/^[A-Z]{1,3}\d{3}$/.test(id)||!source.has(id))throw Error('A verified reference is missing for '+id);
 if(full&&!fs.existsSync(path.join(dist,'proof',id+'.png')))throw Error('Render a proof for '+id+' first');
}
// Store only verified JPEGs. Ignore archive paths and never overwrite a
// file that the user has modified or replaced with a link.
if(linked){
 const dir=path.join(dist,'proof-reference');
 fs.mkdirSync(dir,{recursive:true});
 if(fs.lstatSync(dir).isSymbolicLink())throw Error('Reference folder cannot be a link');
}
function original(id){
 const bytes=source.get(id);
 if(!linked)return 'data:image/jpeg;base64,'+bytes.toString('base64');
 const src='proof-reference/'+id+'-'+originalHashes[id].slice(0,12)+'.jpg',file=path.join(dist,src);
 if(!fs.existsSync(file))fs.writeFileSync(file,bytes,{flag:'wx'});
 else if(!fs.lstatSync(file).isFile()||fs.statSync(file).size!==bytes.length||!fs.readFileSync(file).equals(bytes))
  throw Error('A local copy has changed. Check '+src);
 return src;
}
function proof(folder,id){
 const src=folder+'/'+id+'.png';
 return linked?src:'data:image/png;base64,'+fs.readFileSync(path.join(dist,src)).toString('base64');
}
const records=selected.map(({id,creator,name,group,reason})=>{
 const actual=full?proof('proof',id):window.CoverLocal.cards[id];
 if(!actual||(!full&&!actual.startsWith('data:image/')))throw Error('Render the preview for '+id+' first');
 const local=path.join(dist,'model-proof',id+'.png');
 const alternate=models&&fs.existsSync(local)?proof('model-proof',id):undefined;
 return {id,name,creator,group,reason,original:original(id),actual,alternate};
});
const runtime=()=>{
 const q=id=>document.getElementById(id);
 const catalog=all.filter(r=>r.alternate);
 let matches=all,i=0,mode='local';
 const modeKeys=['local','models','changes'];
 for(const g of groups)q('group').add(new Option(g,g));
 if(catalog.length)q('group').add(new Option('Hoplite · '+catalog.length+' 套','hoplite'));
 function picture(id,src,label,side){
  const img=q(id);
  if(img.getAttribute('src')!==src){
   img.dataset.failed='';
   img.src=src;
  }
  img.alt=label;
  q(side).textContent=label;
 }
 for(const id of ['reference','actual']){
  q(id).onerror=()=>{q(id).dataset.failed='1';q('error').hidden=false};
 }
 function select(n){
  i=(n+matches.length)%matches.length;
  const v=matches[i];
  q('pick').value=String(i);
  q('position').textContent=(i+1)+' / '+matches.length;
  q('status').textContent=v.id+'　'+v.group+'  ·  '+v.creator+'　'+v.reason;
  q('modes').hidden=!v.alternate;
  for(const k of modeKeys)q(k).setAttribute('aria-pressed',String(mode===k));
  const delta=v.alternate&&mode==='changes',local=v.alternate&&mode!=='models';
  picture('reference',delta?v.actual:v.original,delta?'Vanilla 替代':'原封面','source-label');
  const label=local?(v.id==='T046'?'本地 Hoplite · 右侧近似':'本地 Hoplite'):v.alternate?'Vanilla 替代':'可编辑模板';
  picture('actual',local?v.alternate:v.actual,label,'label');
  q('error').hidden=!q('reference').dataset.failed&&!q('actual').dataset.failed;
  if(location.hash!=='#'+v.id)try{history.replaceState(null,'','#'+v.id)}catch{}
 }
 function refresh(id){
  const group=q('group').value;
  matches=group==='hoplite'?catalog:all.filter(r=>!group||r.group===group);
  q('pick').replaceChildren();
  for(const [n,v] of matches.entries())q('pick').add(new Option(v.id+'  '+v.name+' · '+v.creator,n));
  select(Math.max(0,matches.findIndex(r=>r.id===id)));
 }
 for(const k of modeKeys)q(k).onclick=()=>{mode=k;select(i)};
 q('group').onchange=()=>refresh(matches[i].id);
 q('pick').onchange=e=>select(Number(e.target.value));
 q('prev').onclick=()=>select(i-1);
 q('next').onclick=()=>select(i+1);
 q('switch').onclick=()=>{
  const slide=q('viewer').classList.toggle('stack');
  q('slider').hidden=!slide;q('switch').textContent=slide?'并排查看':'拖动对照';
  q('switch').setAttribute('aria-pressed',String(slide));
 };
 q('slider').oninput=e=>q('viewer').style.setProperty('--x',e.target.value+'%');
 window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!q('slider').hidden){q('switch').click();q('switch').focus();return}
  if(e.target.matches('select,input')||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.key==='ArrowLeft')select(i-1);
  if(e.key==='ArrowRight')select(i+1);
 });
 window.addEventListener('hashchange',()=>{
  const id=location.hash.slice(1);
  if(!matches.some(r=>r.id===id))q('group').value='';
  refresh(id);
 });
 refresh(location.hash.slice(1)||catalog[0]?.id||'P001');
};
const json=value=>JSON.stringify(value).replaceAll('<','\\u003c');
const html=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src ${linked?"'self' ":""}data:">
<title>AThumbNail · ${records.length} 张本机校样</title>
<style>
:root{color-scheme:dark;--mint:#7de3c3;--line:#303844}
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:clamp(12px,2.3vw,40px);background:#0e1116;color:#f4f5f7;font:15px/1.5 system-ui,sans-serif}
header,nav,.row,#modes{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
header{margin-bottom:18px;justify-content:space-between}header b{font-size:21px}header span{font-size:14px;color:var(--mint)}
nav{margin-bottom:16px}.row{margin-left:auto}#position{color:#b9c3cd;font:15px Consolas,monospace;text-align:center;min-width:72px}
select,button{font:inherit;border:1px solid #424c5a;padding:8px 13px;color:inherit;background:#191e27;border-radius:7px;max-width:100%;cursor:pointer}
select:hover,button:hover{border-color:#8193a7}button[aria-pressed=true]{border-color:var(--mint);background:#183832;color:var(--mint)}
#modes{gap:4px;margin-bottom:15px}#modes button{font-size:14px;padding:6px 13px}#modes button:not([aria-pressed=true]){color:#bdc7d2;background:transparent;border-color:var(--line)}
#viewer{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;--x:50%}figure{margin:0;position:relative;display:grid;align-content:start;grid-template-columns:minmax(0,1fr)}
img{width:100%;display:block;aspect-ratio:16/9;object-fit:contain;background:#171c24;border-radius:6px}
figcaption{grid-row:1;color:#c5d0df;font-size:13px;line-height:24px;padding-bottom:4px;pointer-events:none}
figure:last-of-type figcaption{color:var(--mint)}
#viewer.stack{max-width:min(1400px,119vh);margin:auto;position:relative;display:block;user-select:none}
.stack figure:first-child{clip-path:inset(0 calc(100% - var(--x)) 0 0)}
.stack figure:last-of-type{position:absolute;inset:0;clip-path:inset(0 0 0 var(--x))}
.stack figure:last-of-type figcaption{text-align:right}
.stack:after,.stack:before{content:"";position:absolute;left:var(--x);top:0;bottom:0;pointer-events:none;z-index:2}
.stack:after{width:2px;background:#fff;box-shadow:0 0 3px #111}
.stack:before{content:"↔";display:grid;place-items:center;top:50%;bottom:auto;transform:translate(-50%,-50%);z-index:3;background:white;color:#17232d;width:34px;height:34px;border-radius:50%;font-size:20px}
.stack:has(input:focus-visible){outline:2px solid var(--mint);outline-offset:5px}
input{position:absolute;inset:0;width:100%;height:100%;margin:0;cursor:col-resize;opacity:0;z-index:1}
#status{color:#d1d9e2;margin-top:18px}footer{border-top:1px solid var(--line);padding-top:13px;font-size:13px;color:#9da9b9}
#error{color:#ffb37b}button:focus-visible,select:focus-visible{outline:2px solid var(--mint);outline-offset:2px}
@media(max-width:950px){.row{margin-left:0}#pick{flex-grow:1}}
@media(max-width:730px){#viewer{grid-template-columns:minmax(0,1fr)}header{margin-bottom:12px}body{font-size:14px}header b{font-size:18px}header span{font-size:12px}
nav{display:grid;grid-template-columns:minmax(0,1fr);gap:7px}nav select{width:100%}#group{font-size:13px}.row{justify-content:space-between;gap:5px}
select,button,#modes button{font-size:13px;padding:8px 9px}#position{font-size:12px;min-width:46px}#modes{display:grid;grid-template-columns:repeat(3,1fr)}#modes button{padding:7px 2px;font-size:12px}
#viewer.stack:before{width:26px;height:26px;font-size:16px}figcaption{font-size:11px;line-height:18px}}
</style></head><body>
<header><b>AThumbNail　原图校样</b><span>v${require("../package.json").version} · ${records.length} 张来源已校验</span></header>
<nav aria-label="选择校样"><select id="group" aria-label="筛选题材"><option value="">全部题材</option></select><select id="pick" aria-label="模板"></select>
<div class="row"><button id="prev">← 上一张</button><span id="position"></span><button id="next">下一张 →</button><button id="switch" aria-pressed="false">拖动对照</button></div></nav>
<div id="modes" role="group" aria-label="选择对照内容" hidden>
<button id="local">原图 / Hoplite</button><button id="models">原图 / Vanilla</button><button id="changes">Vanilla / Hoplite</button></div>
<main id="viewer"><figure><img id="reference" alt="参考封面"><figcaption id="source-label">原封面</figcaption></figure><figure><img id="actual" alt="编辑器渲染"><figcaption id="label">可编辑模板</figcaption></figure>
<input hidden id="slider" type="range" value="50" aria-label="左侧图像所占比例"></main>
<p id="error" role="alert" hidden>校样加载失败。${linked?'请保留页面旁边的 proof-reference、proof 和 model-proof 文件夹。':'请重新生成对照页。'}</p>
<p id="status" aria-live="polite"></p><footer>← / → 切换模板　·　拖动对照时按 Esc 返回并排视图　·　校验仅针对来源文件。原图仅供本机对照，不会进入导出图、网站或程序。</footer>
<script>const all=${json(records)},groups=${json(templateGroups)};(${runtime.toString()})();</script></body></html>`;
const dest=path.join(dist,'AThumbNail-'+records.length+(linked?'-quick.html':'-review.html'));
fs.mkdirSync(dist,{recursive:true});
fs.writeFileSync(dest,html);
console.log(records.length,'verified pairs,',linked?'linked':full?'full resolution':'gallery resolution',dest);
