'use strict';
// Private proof sheet. Reads a local, hash-verified set of references only.
// None of its inputs or outputs belong in the public site or Windows app.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const {unzipSync}=require('../editor/vendor/fflate-0.8.2.js');
const root=path.join(__dirname,'..'),dist=path.join(root,'dist');
const zip=process.argv.slice(2).find(v=>!v.startsWith('--'))||path.join(dist,'AThumbNail-50-local-references.zip');
const window={CoverStudio:{local:{plates:[]}},CoverLocal:{}};
for(const f of ['references.js','assets/cards.js'])vm.runInNewContext(fs.readFileSync(path.join(root,'editor',f),'utf8'),{window});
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
  source.set(id,'data:image/jpeg;base64,'+Buffer.from(buf).toString('base64'));
}
const full=process.argv.includes('--full'),models=process.argv.includes('--models');
const records=references.map(({id,creator,name,group,reason})=>{
 if(!source.has(id))throw Error('A verified reference is missing for '+id);
 const file=path.join(dist,'proof',id+'.png');
 const actual=full?'data:image/png;base64,'+fs.readFileSync(file).toString('base64'):window.CoverLocal.cards[id];
 if(!actual?.startsWith('data:image/'))throw Error('Render the preview for '+id+' first');
 const local=path.join(dist,'model-proof',id+'.png');
 const alternate=models&&fs.existsSync(local)?'data:image/png;base64,'+fs.readFileSync(local).toString('base64'):undefined;
 return {id,name,creator,group,reason,original:source.get(id),actual,alternate};
});
const runtime=()=>{
 const q=id=>document.getElementById(id);
 let matches=all,i=0,useLocal=true;
 for(const g of groups)q('group').add(new Option(g,g));
 const refresh=()=>{
  const filter=q('group').value;
  matches=all.filter(r=>!filter||r.group===filter);q('pick').replaceChildren();
  for(const [n,v] of matches.entries())q('pick').add(new Option(v.id+'  '+v.name+' · '+v.creator,n));
 };
 function select(n){
  i=(n+matches.length)%matches.length;
  const v=matches[i];
  q('pick').value=String(i);q('position').textContent=(i+1)+' / '+matches.length;
  q('status').textContent=v.id+'　'+v.group+'  ·  '+v.creator+'　'+v.reason;
  q('reference').src=v.original;q('actual').src=useLocal&&v.alternate?v.alternate:v.actual;
  q('models').hidden=!v.alternate;
  q('models').textContent=useLocal?'查看 Vanilla 替代':'查看本地 Hoplite';
  q('label').textContent=v.alternate?(useLocal?'可编辑模板 · 本地 Hoplite':'可编辑模板 · Vanilla 替代'):'可编辑模板';
  try{history.replaceState(null,'','#'+v.id)}catch{}
 }
 q('models').onclick=()=>{useLocal=!useLocal;select(i)};
 q('group').onchange=()=>{refresh();select(0)};
 q('pick').onchange=e=>select(Number(e.target.value));
 q('prev').onclick=()=>select(i-1);q('next').onclick=()=>select(i+1);
 q('switch').onclick=()=>{
  const slide=q('viewer').classList.toggle('stack');
  q('slider').hidden=!slide;q('switch').textContent=slide?'左右并排':'拖动对照';
  q('switch').setAttribute('aria-pressed',slide);
 };
 q('slider').oninput=e=>q('viewer').style.setProperty('--x',e.target.value+'%');
 window.addEventListener('keydown',e=>{
  if(e.target.matches('select,input'))return;
  if(e.key==='ArrowLeft')select(i-1);if(e.key==='ArrowRight')select(i+1);
 });
 refresh();select(Math.max(0,matches.findIndex(r=>r.id===(location.hash.slice(1)||'P001'))));
};
const json=value=>JSON.stringify(value).replaceAll('<','\\u003c');
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:">
<title>AThumbNail · 50 张本机校样</title>
<style>*{box-sizing:border-box}body{margin:clamp(12px,3vw,50px);background:#0e1115;color:#f4f5f7;font:15px/1.5 system-ui,sans-serif}
header,nav{display:flex;gap:9px;flex-wrap:wrap;align-items:center;margin-bottom:18px}header b{font-size:22px}header span,#position{color:#7de3c3}span{margin-right:auto}
select,button{font:inherit;border:1px solid #464e56;padding:8px 13px;color:inherit;background:#191d24;border-radius:7px;max-width:100%;cursor:pointer}
#viewer{margin-top:22px;display:grid;grid-template-columns:1fr 1fr;gap:6px;--x:50%}figure{margin:0;position:relative}img{width:100%;display:block;aspect-ratio:16/9;object-fit:contain}
figcaption{position:absolute;top:12px;left:12px;background:#111d;padding:4px 9px;border-radius:6px}
#viewer.stack{max-width:min(1280px,110vh);margin:auto;position:relative;display:block}
.stack figure:last-of-type{position:absolute;inset:0;clip-path:inset(0 0 0 var(--x))}
.stack figure:last-of-type figcaption{left:auto;right:12px}.stack:after{content:'';width:2px;background:#fffc;position:absolute;left:var(--x);top:0;bottom:0;pointer-events:none}
input{position:absolute;inset:0;width:100%;height:100%;margin:0;cursor:col-resize;opacity:0}
footer,#status{color:#b9c3cd}footer{font-size:13px}@media(max-width:730px){#viewer{grid-template-columns:auto}}</style>
<header><b>AThumbNail　原图校样</b><span>v${require("../package.json").version} · 50 / 50 张来源校验通过</span></header>
<nav><select id="group" aria-label="题材"><option value="">全部题材</option></select><select id="pick" aria-label="模板"></select><span id="position"></span>
<button id="models" hidden>查看 Vanilla 替代</button><button id="prev">← 上一张</button><button id="next">下一张 →</button><button id="switch" aria-pressed="false">拖动对照</button></nav>
<main id="viewer"><figure><img id="reference" alt="参考封面"><figcaption>原封面</figcaption></figure><figure><img id="actual" alt="编辑器渲染"><figcaption id="label">可编辑模板</figcaption></figure><input hidden id="slider" type="range" value="50" aria-label="原图比例"></main>
<p id="status"></p><footer>← / → 切换模板。仅供本机对照，原图不会进入导出、网站或安装包。校验针对来源文件，画面仍需逐张对比。</footer>
<script>const all=${json(records)},groups=${json(templateGroups)};(${runtime.toString()})();</script></html>`;
const dest=path.join(dist,'AThumbNail-50-review.html');
fs.writeFileSync(dest,html);
console.log(records.length,'verified pairs,',full?'full resolution':'gallery resolution',dest);
