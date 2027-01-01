/* Independent, non-destructive sources for each side of a split. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{esc,btn,note,line}=A;
let current='left';
const cuts={solid:'纯色',dark:'黑线',duo:'双色',neon:'光刃',curve:'弧线',bolt:'闪电'};
const sideName=(arr,i)=>arr.length===2?(i?'右侧':'左侧'):'第 '+(i+1)+' 屏';
const paneOptions={inherit:'跟随整体',clear:'透出底图',...C.duelStyles};
const validId=v=>typeof v==='string'&&/^file-[\w-]{1,128}$/.test(v);
C.checkPanes=(d,check,range)=>{
 const sides=C.splitSides(d);
 check(d.panes&&typeof d.panes==='object'&&!Array.isArray(d.panes),'分屏背景格式无效');
 for(const [side,p] of Object.entries(d.panes)){
  check(sides.includes(side)&&p&&typeof p==='object'&&!Array.isArray(p),'分屏位置无效');
  check(Object.hasOwn(paneOptions,p.mode)||p.mode==='source'&&validId(p.file),'请选择分屏背景');
  check((p.file==null||validId(p.file))&&(p.shot==null||validId(p.shot)&&validId(p.file)&&p.shot!==p.file),'分屏素材无效');
  check((p.name==null||typeof p.name==='string'&&p.name.length<=160)&&(p.haze==null||typeof p.haze==='boolean'),'分屏信息无效');
  for(const [key,a,b] of [['zoom',100,450],['panX',-100,100],['panY',-100,100]])check(p[key]==null||range(p[key],a,b),'分屏取景参数无效');
 }
};
C.duelCrop=(d,i,pane,pic)=>{
 const [start,end]=C.cutBounds(d,i);
 const scale=Math.max((end-start)/pic.width,720/pic.height)*(pane.zoom??100)/100;
 const w=pic.width*scale,h=pic.height*scale;
 // Translate only inside the overscan. A tall photo must never stretch.
 return [start+(end-start-w)*(1-(pane.panX||0)/100)/2,(720-h)*(1-(pane.panY||0)/100)/2,w,h];
};
C.drawDuelSource=(g,d,i,pane)=>{
 const pic=C.images.get(pane.file);
 if(!pic)return;
 g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
 g.drawImage(pic,...C.duelCrop(d,i,pane,pic));
};
const set=(d,side,object)=>{
 d.panes??={};
 if(object)d.panes[side]=object;else delete d.panes[side];
 if(!Object.keys(d.panes).length)delete d.panes;
};
const valid=(d,side)=>d===A.s?.duel&&C.splitSides(d).includes(side);
const editable=()=>!A.locked('bg')||(A.layerTree.note(),false);
const crop={zoom:100,panX:0,panY:0,haze:false};
A.stageSplitSource=(d,side,file,name,shot='',reframe=false)=>{
 if(!valid(d,side)||A.locked('bg'))throw Error('请返回分屏构图并解锁背景后重试');
 const prev=d.panes?.[side],pane={...crop,mode:'source',file,name:name.slice(0,160)};
 if(reframe&&prev)for(const k of Object.keys(crop))pane[k]=prev[k]??crop[k];
 if(shot)pane.shot=shot;
 const duel={...d,enabled:true,paintBackground:true,panes:{...d.panes,[side]:pane}};
 const pack=A.space?.splitBase?.pack||A.space?.materials?.base?.pack||C.pack;
 C.ensureProjectFits(C.serialise({...A.s,duel},true,pack));
 return ()=>{
  if(!valid(d,side)||A.space||A.locked('bg'))throw Error('请返回分屏构图并解锁背景后重试');
  A.change(()=>{current=side;d.enabled=true;d.paintBackground=true;set(d,side,pane)});
 };
};
A.putSplitSource=(...args)=>A.stageSplitSource(...args)();
A.splitJump=()=>'<nav class="split-jump" aria-label="分屏工具">'+
 btn('split-jump','分隔线','split','line')+btn('split-jump','背景','image','paint')+btn('split-jump','人物','users','people')+'</nav>';
function activeCut(o){
 const cut=o.cut||'auto';
 return cut==='solid'&&o.line==='#080612'?'dark':cut;
}
A.splitSwatches=(d,i)=>{
 const active=activeCut(C.splitLines(d)[i]);
 return '<div class="cut-head"><span>分隔线样式</span><button type="button" data-action="split-cut" data-val="auto" aria-pressed="'+(active==='auto')+'">'+A.icon('undo')+'跟随背景</button></div>'+
 '<div class="cut-picker" role="group" aria-label="分隔线样式">'+Object.entries(cuts).map(([id,name])=>
  '<button type="button" data-action="split-cut" data-val="'+id+'" aria-pressed="'+(id===active)+'"><canvas width="288" height="162" aria-hidden="true" data-preview="split-cut" data-key="'+id+'"></canvas><span>'+name+'</span></button>'
 ).join('')+'</div>';
};
A.splitLineTools=(d,i,p,F)=>{
 const o=C.splitLines(d)[i],cut=o.cut||'auto',active=activeCut(o);
 return (cut==='duo'?line(F.color('左边',p+'.railA','#ffb22b'),F.color('右边',p+'.railB','#993cff')):'')+
 (['neon','curve','bolt'].includes(cut)?F.color('外光颜色',p+'.railA')+F.slide('辉光强度',p+'.shine',0,100):'')+
 (['curve','bolt'].includes(cut)?F.slide('弯曲幅度',p+'.swing',0,100):'')+
 (A.studyLinks?.(({solid:'A2',dark:'A88',duo:'A158',neon:'A145',curve:'A128',bolt:'A106'})[active])||'');
};
A.splitPaneTools=(d,F)=>{
 const sides=C.splitSides(d),i=A.splitIndex();
 if(![sides[i],sides[i+1]].includes(current))current=sides[i];
 const side=current,p=d.panes?.[side]||{mode:'inherit'},src=p.mode==='source',path='duel.panes.'+side;
 const opt={...paneOptions,...p.file?{source:p.shot?'已存的 3D 场景':'已传的图片'}:{}};
 const id=C.arenaId(C.paneStyle(d,side),side);
 const name=sideName(sides,sides.indexOf(side));
 const tabs=[i,i+1].map(j=>btn('pane-tab',sideName(sides,j),'',sides[j],side===sides[j]?'chosen':''));
 const sel='<label class="ctrl"><span>'+name+'背景</span><select data-pane-mode="'+side+'">'+Object.entries(opt).map(([k,v])=>'<option value="'+k+'" '+(k===p.mode?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>';
 return '<div class="duel-pane">'+line(tabs[0],btn('pane-swap','','swap','','flat','交换两侧背景'),tabs[1])+sel+
  (d.paintBackground===false?note('分屏背景已隐藏。选择素材时自动显示。'):'')+
  (src?'<div class="pane-filename" title="'+esc(p.name)+'">'+esc(p.name||'自定背景')+'</div>':'')+
  line(btn('pane-image','传图','image',side),btn('pane-3d','3D 取景','camera',side))+
  line(btn('pane-file','导入 .athumb','folder',side),src&&p.shot?btn('pane-edit','再编辑','edit',side,'chosen'):id?btn('pane-set','微调机位','camera',side):'')+
  (src?F.slide('缩放 (%)',path+'.zoom',100,450)+F.slide('左右取景',path+'.panX',-100,100)+F.slide('上下取景',path+'.panY',-100,100)+F.toggle('叠加底雾',path+'.haze')+line(btn('pane-center','复位取景','',side),btn('pane-clear','移除素材','trash',side)):
    (p.file?line(btn('pane-reuse','恢复素材','',side),btn('pane-clear','移除素材','trash',side)):'')+
    (A.studyLinks?.(({'pvp-ice':'A232','pvp-ridge':'A27','pvp-throne':'B245','pvp-aisle':'B252'})[id])||''))+
  note('两侧独立取景。保存为 .athumb 可保留各自的 3D 机位与布景。')+'</div>';
};
function mode(side,v){
 const d=A.s.duel;if(!valid(d,side)||!editable())return A.inspector(true);
 const p=d.panes?.[side];
 if(!Object.hasOwn(paneOptions,v)&&!(v==='source'&&p?.file))return;
 A.change(()=>{
  d.paintBackground=true;
  set(d,side,v==='inherit'&&!p?.file?null:{...p,mode:v});
 });
 C.warmArenas(A.s).then(()=>A.redraw()).catch(A.warn);
}
document.addEventListener('change',e=>{
 if(e.target.dataset?.paneMode)mode(e.target.dataset.paneMode,e.target.value);
});
Object.assign(A.duelActions,{
 'split-jump':where=>{
  const panel=A.$('properties'),bar=panel.querySelector('.split-jump');
  const part=panel.querySelector(({line:'.split-rows',people:'.split-people',paint:'.split-paint'})[where]);
  if(!bar||!part)return;
  const offset=parseFloat(getComputedStyle(bar).top)||0;
  const top=panel.scrollTop+part.getBoundingClientRect().top-panel.getBoundingClientRect().top-offset-bar.offsetHeight-3;
  panel.scrollTo({top,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 },
 'split-cut':k=>{if(editable())A.change(()=>C.setSplitCut(A.s.duel,A.splitIndex(),k))},
 'pane-tab':side=>{current=side;A.inspector(true)},
 'pane-swap':()=>{
  if(!editable())return;
  const d=A.s.duel,i=A.splitIndex(),sides=C.splitSides(d),l=sides[i],r=sides[i+1];
  const a=d.panes?.[l],b=d.panes?.[r];
  if(!a&&!b)return A.toast('请先为其中一侧选择独立背景');
  A.change(()=>{set(d,l,b);set(d,r,a)});
  C.warmArenas(A.s).then(()=>A.redraw()).catch(A.warn);
 },
 'pane-center':side=>{if(editable())A.change(()=>Object.assign(A.s.duel.panes[side],{zoom:100,panX:0,panY:0}))},
 'pane-clear':side=>{if(editable())A.change(()=>set(A.s.duel,side,null))},
 'pane-reuse':side=>mode(side,'source'),
 'pane-image':side=>{
  if(!editable())return;
  const d=A.s.duel;
  A.pick('image/png,image/jpeg,image/webp',async([file])=>{
   const key=await C.imageFile(file,'background');
   try{A.putSplitSource(d,side,key,file.name)}catch(e){C.discardImage(key);throw e}
  });
 },
 'pane-file':side=>{
  if(!editable())return;
  const d=A.s.duel;
  A.pick('.athumb,.cccover,.json',async([file])=>A.importSplitScene(d,side,await A.parseProjectFile(file)));
 },
 'pane-3d':side=>{if(editable())return A.newSplitScene(side)},
 'pane-set':side=>{if(editable())return A.newSplitScene(side,C.arenaId(C.paneStyle(A.s.duel,side),side))},
 'pane-edit':side=>{if(editable())return A.editSplitScene(side)}
});
})();
