/* Screen-space occluders. Keep the wall in place when a subject moves.
   Points live in the common 1280x720 design space, including for 4K exports. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,btn,bar,line,note}=A;
const valid=m=>!!m&&m.points?.length>=(m.mode==='polygon'?3:2);
const hiddenShape=m=>{
 const p=m.points;
 if(m.mode==='polygon')return p;
 return [[-4096,p[0][1]],...p,[5376,p.at(-1)[1]],[5376,4816],[-4096,4816]];
};
C.clipMask=(g,m)=>{
 if(!valid(m)||m.enabled===false)return;
 g.beginPath();
 if(!m.invert)g.rect(-5000,-5000,12000,12000);
 const loop=hiddenShape(m);g.moveTo(...loop[0]);
 for(const p of loop.slice(1))g.lineTo(...p);
 g.closePath();g.clip('evenodd');
};
C.maskedAt=(m,x,y)=>valid(m)&&m.enabled!==false&&C.pointInPolygon(hiddenShape(m),x,y)!==!!m.invert;
const active=()=>A.maskTool?.uid===A.selection&&A.right==='object'?A.maskTool:null;
const modes=[['line','水平线'],['edge','沿边描点'],['polygon','多边形']];
const stop=()=>{A.maskTool=null;$('surface').classList.remove('masking')};
A.stopMask=stop;
function refresh(){
 A.inspector(true);A.redraw();
}
function start(mode){
 const {obj,kind}=A.selected();
 if(kind==='bg')return;
 if(obj.visible===false||kind==='army'&&!obj.show){A.toast('请先显示对象');return}
 const edit=mode==='edit'&&obj.mask;
 if(!edit&&!modes.some(([key])=>key===mode))return;
 A.maskTool={uid:A.selection,mode:edit?'edit':mode,points:[],cursor:null};
 A.showGuides=true;A.directPick=true;
 $('surface').classList.toggle('masking',!edit);
 refresh();
}
function finish(){
 const d=active();
 if(!d||d.mode==='edit'){stop();refresh();return}
 if(!valid(d)){A.toast(d.mode==='polygon'?'请至少标出三个点':'请至少标出两个点');return}
 const m={mode:d.mode==='polygon'?'polygon':'edge',points:d.points,enabled:true,invert:false};
 if(m.mode==='edge')m.points.sort((a,b)=>a[0]-b[0]);
 d.mode='edit';d.cursor=null;$('surface').classList.remove('masking');
 A.change(()=>A.selected().obj.mask=m);
}
function removeLast(){
 const d=active();if(!d||d.mode==='edit')return;
 d.points.pop();refresh();
}
A.maskActions={
 'mask-line':()=>start('line'),
 'mask-mode':start,
 'mask-edit':()=>start('edit'),
 'mask-finish':finish,
 'mask-cancel':()=>{stop();refresh()},
 'mask-back':removeLast,
 'mask-show':()=>A.change(()=>{const m=A.selected().obj.mask;m.enabled=m.enabled===false}),
 'mask-flip':()=>A.change(()=>{const m=A.selected().obj.mask;m.invert=!m.invert}),
 'mask-clear':()=>{stop();A.change(()=>delete A.selected().obj.mask)}
};
A.maskPanel=(obj,actor=false)=>{
 const d=active(),m=obj.mask;
 if(!d&&!m)return actor?'':btn('mask-line','蒙版遮挡','layers','','wide');
 const editing=d?.mode==='edit';
 const mode=d&&!editing?d.mode:null;
 const caption=mode==='line'?'在画面上点墙沿，下方自动隐藏。':mode==='edge'?'沿边缘从左向右点选，隐藏折线下方。':mode==='polygon'?'沿遮挡物轮廓点选，完成后隐藏内部。':editing?'拖动蓝点调整。按 Enter 收起控制点。':'蒙版固定在画面上，移动对象可改变露出范围。';
 let box='<div class="mask-panel">'+bar('mask-mode',modes,mode)+note(caption);
 if(mode){
  if(mode==='line')box+=btn('mask-cancel','取消选点','','','wide');
  else box+=line(btn('mask-back','退一点','undo'),btn('mask-cancel','取消'),btn('mask-finish','完成 · '+d.points.length,'check','','primary'));
 }else if(m){
  box+=line(editing?btn('mask-finish','完成','check','','primary'):btn('mask-edit','调边缘','move'),
   btn('mask-show',m.enabled===false?'启用':'停用'),btn('mask-flip',m.invert?'取消反选':'反选'),btn('mask-clear','删除','trash'));
 }
 return box+'</div>';
};
// Only the live editor sees a work-in-progress path. A cancelled shape never
// enters autosave, the undo stack or a background export.
A.maskPreview=state=>{
 const d=active();if(!d||d.mode==='edit'||!valid(d))return state;
 const {kind,obj}=A.selected();
 const points=d.mode==='edge'?[...d.points].sort((a,b)=>a[0]-b[0]):d.points;
 const next={...obj,mask:{mode:d.mode,points,enabled:true}};
 if(kind==='army')return {...state,army:next};
 const list=kind==='actor'?'actors':'labels';
 return {...state,[list]:state[list].map(v=>v===obj?next:v)};
};
const point=(x,y)=>[Math.round(C.clamp(x,0,1280)),Math.round(C.clamp(y,0,720))];
A.maskClick=(x,y)=>{
 const d=active();if(!d)return false;
 if(d.mode==='edit'){stop();refresh();return false}
 const p=point(x,y);
 if(d.mode==='line'){
  const box=A.frame.boxes.find(b=>b.uid===A.selection),w=C.clamp(box?.w*.72||350,82,480);
  const center=C.clamp(box?.x??p[0],w+10,1270-w);
  d.points=[point(center-w,p[1]),point(center+w,p[1])];
  finish();return true;
 }
 if(d.points.length>=96){A.toast('已标出 96 个点，请完成蒙版');return true}
 if(d.mode==='polygon'&&d.points.length>=3&&Math.hypot(d.points[0][0]-p[0],d.points[0][1]-p[1])<12){finish();return true}
 const last=d.points.at(-1);
 if(!last||Math.hypot(last[0]-p[0],last[1]-p[1])>1)d.points.push(p);
 d.cursor=null;refresh();return true;
};
A.maskMove=(x,y)=>{
 const d=active();if(!d||d.mode==='edit')return false;
 d.cursor=point(x,y);return true;
};
A.maskKeys=(key,cmd)=>{
 const d=active();if(!d)return false;
 if(key==='escape'){stop();refresh();return true}
 if(key==='enter'){finish();return true}
 if(d.mode!=='edit'&&(key==='backspace'||cmd&&key==='z')){removeLast();return true}
 return false;
};
A.maskGuides=diagram=>{
 const d=active();if(!d)return false;
 const m=A.selected().obj.mask,editing=d.mode==='edit'&&m;
 const pts=editing?m.points:d.points;
 const mode=editing?m.mode:d.mode,col='#7ee8fc';
 const link=(p,q,dotted=false)=>{
  diagram.line(...p,...q,'#071e31',1,'none');
  diagram.line(...p,...q,col,1,dotted?'4 5':'9 2');
 };
 if(mode==='line'&&d.cursor)link([0,d.cursor[1]],[1280,d.cursor[1]]);
 for(let i=1;i<pts.length;i++)link(pts[i-1],pts[i]);
 if(pts.length&&mode==='edge'){
  const sorted=[...pts].sort((a,b)=>a[0]-b[0]);
  link([0,sorted[0][1]],sorted[0],true);link(sorted.at(-1),[1280,sorted.at(-1)[1]],true);
 }
 if(mode==='polygon'&&pts.length>=3)link(pts.at(-1),pts[0],!editing);
 if(pts.length&&d.cursor&&!editing)link(pts.at(-1),d.cursor,true);
 for(let i=0;i<pts.length;i++){
  diagram.point('mask-'+i,...pts[i],'遮挡点 '+(i+1),null,{corner:true,cls:'mask-dot'+(editing?'':' placing')});
 }
 if(editing&&mode==='edge'&&pts.length===2){
  diagram.point('mask-all',(pts[0][0]+pts[1][0])/2,(pts[0][1]+pts[1][1])/2,'移动遮挡线','grip',{cls:'row-pin',corner:true});
 }
 $('cursor-tip').textContent=editing?'拖动蓝点 · Enter 完成':mode==='line'?'点墙沿遮挡下方 · Esc 取消':'点击加点 · Enter 完成';
 return true;
};
A.maskDrag=(op,x,y)=>{
 const mask=A.selected().obj.mask;
 if(!mask||active()?.mode!=='edit')return;
 const index=op==='mask-all'?-1:Number(op.slice(5));
 return {mask,index,points:structuredClone(mask.points)};
};
A.moveMaskPoint=(d,dx,dy)=>{
 const {mask,points,index}=d;
 if(index===-1){
  const ys=points.map(p=>p[1]),change=C.clamp(dy,-Math.min(...ys),720-Math.max(...ys));
  mask.points=points.map(([x,y])=>point(x,y+change));return;
 }
 const [x,y]=points[index],p=point(x+dx,y+dy);
 if(mask.mode==='edge')p[0]=C.clamp(p[0],points[index-1]?.[0]??0,points[index+1]?.[0]??1280);
 mask.points[index]=p;
};
})();
