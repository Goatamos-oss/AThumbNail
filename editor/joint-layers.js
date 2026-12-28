// Manual character depth and interleaving. The choice of which layer
// to inspect is an editor preference, not part of the user's artwork.
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,J=C.jointLayers,{$,esc}=A;
const L=(zh,en)=>C.i18n.english?en:zh;
const names=[['躯干','Torso'],['头部','Head'],['右臂','Right arm'],['左臂','Left arm'],['右腿','Right leg'],['左腿','Left leg'],['右手物品','Right item'],['左手物品','Left item']];
const levels=v=>v>0?'+'+v:v<0?String(v):L('自动','Auto');
const name=i=>L(...names[i]);
let owner='',other='';
const candidates=a=>A.pinned(a.id)?[]:A.s.labels.filter(d=>J.jointTarget(d)&&!A.pinned(d.uid));
const current=(a,items)=>owner===a.id&&items.find(d=>d.uid===other);
function defaults(d,a){
 if(d.mobRider===a.id){
  if(d.id==='row-boat')return 48;
  const pose=C.poseRig(a).joints;
  const far=(r,l)=>pose[r].center[2]<pose[l].center[2]?r:l;
  return (1<<J.joints.indexOf(far('ra','la')))|(1<<J.joints.indexOf(far('rl','ll')));
 }
 return d.behind?0:255;
}
const bits=(d,a)=>d.jointParts?.find(([id])=>id===a.id)?.[1]??defaults(d,a);
const ctrl=(command,i,label,value,pressed,disabled=false)=>
 '<button type="button" data-depth-cmd="'+command+'" data-part="'+i+'" title="'+esc(label)+'" aria-label="'+esc(label)+'"'+
 (pressed==null?'':' aria-pressed="'+pressed+'"')+(disabled?' disabled':'')+'>'+value+'</button>';
function levelRow(a,i){
 const depth=a.jointDepth?.[i]||0;
 return '<div class="jl-level" data-part-row="'+i+'"><span>'+name(i)+'</span>'+
  ctrl('back',i,name(i)+L('后移一层',' back one level'),'−',null,depth<=-8)+
  ctrl('zero',i,name(i)+L('恢复自动',' reset depth'),levels(depth),!!depth)+
  ctrl('front',i,name(i)+L('前移一层',' forward one level'),'+',null,depth>=8)+'</div>';
}
function render(a){
 const options=candidates(a),d=current(a,options);
 const sel=options.length?'<label class="jl-select"><select aria-label="'+L('关节图层参照','Joint layer reference')+'" data-depth-target>'+
  '<option value="">'+L('人物内部','Within character')+'</option><optgroup label="'+L('与图层穿插','Interleave with')+'">'+
  options.map((v,j)=>'<option value="'+esc(v.uid)+'"'+(d===v?' selected':'')+'>'+esc((j+1)+' · '+A.layerTree.name(v))+'</option>').join('')+'</optgroup></select></label>':'';
 const wrap=html=>'<div class="joint-layers" data-depth-owner="'+esc(a.id)+'" translate="no">'+sel+html+'</div>';
 const row='<div class="jl-list">';
 const reset=ctrl('reset',0,L('重置本页','Reset this section'),L('恢复默认','Reset'));
 if(!d)return wrap('<p>'+L('数字越大越靠前。同层按实际远近显示。','Higher levels appear closer. Equal levels use actual depth.')+'</p>'+
  row+names.map((_,i)=>levelRow(a,i)).join('')+'</div><div class="jl-foot">'+reset+'</div>');
 const mask=bits(d,a),automatic=d.mobRider===a.id;
 if(A.locked(d.uid))return wrap('<p>'+L('请先解锁所选图层。','Unlock the selected layer to edit it.')+'</p>');
 return wrap('<p>'+L('选择各部位在此图层的前面还是后面。','Choose which parts appear in front of this layer.')+'</p>'+
  row+names.map((_,i)=>{
   const back=!!(mask&(1<<i));
   return '<div class="jl-cross" data-part-row="'+i+'"><span>'+name(i)+'</span>'+
    ctrl('above',i,name(i)+L('在前面',' in front'),L('前面','Front'),!back)+
    ctrl('below',i,name(i)+L('在后面',' behind'),L('后面','Back'),back)+'</div>';
  }).join('')+'</div><div class="jl-foot">'+
  (C.rideable(d)?ctrl('ride',0,d.id==='row-boat'?L('坐入船舱','Seat in boat'):L('自动骑乘','Auto riding'),d.id==='row-boat'?L('坐入船舱','Seat in boat'):L('自动骑乘','Auto ride'),automatic):'')+reset+'</div>');
}
function setOwner(id,uid=''){owner=id;other=uid}
function clicked(e){
 const control=e.target.closest('[data-depth-cmd]'),panel=control?.closest('[data-depth-owner]');
 if(!panel||control.disabled||A.space)return;
 const a=A.s.actors.find(a=>a.id===panel.dataset.depthOwner);
 if(!a||A.selection!==a.id||A.locked(a.id))return;
 const cmd=control.dataset.depthCmd,i=Number(control.dataset.part),d=current(a,candidates(a));
 if(d&&A.locked(d.uid)){A.layerTree.note();return}
 A.finishEdit();
 A.change(()=>{
  if(d){
   if(cmd==='reset')J.setParts(d,a.id,null);
   else if(cmd==='ride'){
    J.setParts(d,a.id,null);d.mobRider=a.id;d.behind=true;
   }else if(cmd==='above'||cmd==='below'){
    const prev=bits(d,a);
    J.setParts(d,a.id,cmd==='below'?prev|(1<<i):prev&~(1<<i));
   }
  }else if(cmd==='reset')delete a.jointDepth;
  else if(['zero','back','front'].includes(cmd)){
   const v=a.jointDepth?.[i]||0;
   J.setDepth(a,i,cmd==='zero'?0:v+(cmd==='front'?1:-1));
  }
 });
 const next=$('properties').querySelector('[data-depth-cmd="'+cmd+'"][data-part="'+i+'"]');
 if(next&&!next.disabled)next.focus({preventScroll:true});
}
$('properties').addEventListener('click',clicked);
$('properties').addEventListener('change',e=>{
 const select=e.target.closest('[data-depth-target]');if(!select||A.space)return;
 setOwner(A.selection,select.value);A.inspector(true);
 $('properties').querySelector('[data-depth-target]')?.focus({preventScroll:true});
});
A.jointPanel={render,setOwner,levelRow};
})();
