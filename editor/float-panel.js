/* A layer effect, not an additional workspace. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,P=C.floatPlanes,{btn,details,line,note}=A;
const L=(zh,en)=>C.i18n.english?en:zh;
function current(){
 const {kind,obj}=A.selected();return kind==='label'&&P.allowed(obj)?obj:null;
}
A.floatPanel=(d,formFields)=>{
 if(C.placedStand(A.s.background,d))return note(L('透视跟随 3D 摄像机。在布景中调倾斜和发光，移回 2D 后可单独拖动四角。','The 3D camera controls perspective. Adjust the tilt and glow in the scene or return to 2D to edit corners.'));
 const o=d.floatPanel,active=o&&A.editPlane===d.uid&&A.showGuides;
 const names={left:L('近右','Right near'),right:L('近左','Left near'),floor:L('俯视','Above'),above:L('仰视','Below'),flat:L('正面','Front')};
 let html='<div class="plane-presets">'+Object.entries(P.presets).map(([id,p])=>{
  const xy=p.map(n=>n+50).join(' '),on=o&&p.every((n,i)=>n===o.points[i]);
  return `<button type="button" data-action="plane-set" data-val="${id}" aria-pressed="${!!on}" title="${names[id]}">
   <svg viewBox="-5 -5 110 110" aria-hidden="true"><polygon points="${xy}" fill="currentColor" fill-opacity=".24" stroke="currentColor" stroke-width="6"/></svg>${names[id]}</button>`;
 }).join('')+'</div>';
 if(o){
  const F=formFields(k=>o[k.split('.').pop()]??(k.endsWith('.diffuse')?48:0),'field');
  html+=line(btn('plane-drag',active?L('完成透视','Done'):L('拖动四角','Edit corners'),'focus','',active?'picked':''),
   btn('plane-clear',L('移除透视','Remove'),'undo'));
  if(active)html+=note(L('拖动蓝色角点。双击界面仍可编辑内容。','Drag the blue handles. Double-click a panel to edit its contents.'));
  const empty=d.placeholder&&!d.file&&o.glass===100;
  html+=(empty?F.slide(L('玻璃不透明度 (%)','Glass opacity (%)'),'o.floatPanel.mix',0,100):
   F.slide(L('透出背景 (%)','Show backdrop (%)'),'o.floatPanel.glass',0,100))+
   F.slide(L('毛玻璃模糊 (%)','Frost blur (%)'),'o.floatPanel.diffuse',0,100)+
   F.slide(L('屏幕厚度 (%)','Screen depth (%)'),'o.floatPanel.thickness',0,100)+
   F.color(L('玻璃颜色','Glass colour'),'o.floatPanel.tint')+
   (empty?'':F.slide(L('染色 (%)','Tint (%)'),'o.floatPanel.mix',0,100))+
   F.slide(L('边框 (%)','Rim (%)'),'o.floatPanel.rim',0,100)+
   F.slide(L('边缘发光 (%)','Edge glow (%)'),'o.floatPanel.glow',0,100)+
   F.slide(L('表面反光 (%)','Reflection (%)'),'o.floatPanel.sheen',0,100);
 }
 return details(L('悬浮与透视','Floating panel'),html,!!o,'box');
};
function toggle(d,on){
 A.editPlane=on?d.uid:'';
 if(on){A.showGuides=true;A.directPick=true;A.stopMask()}
}
A.planeActions={
 'plane-set':id=>{
  const d=current();if(!d||!Object.hasOwn(P.presets,id))return;
  toggle(d,true);
  A.change(()=>{d.floatPanel={...(d.floatPanel||P.make()),points:P.presets[id].slice()}});
  A.inspector(true);A.redraw();
 },
 'plane-drag':()=>{
  const d=current();if(!d?.floatPanel)return;
  toggle(d,A.editPlane!==d.uid||!A.showGuides);A.inspector(true);A.redraw();
 },
 'plane-clear':()=>{
  const d=current();if(!d?.floatPanel)return;
  toggle(d,false);A.change(()=>{delete d.floatPanel});
 }
};
A.planeGuides=(diagram,b)=>{
 if(!b.panel||b.uid!==A.editPlane||A.positionLocked(b.uid))return false;
 const angle=(b.angle||0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),{p}=b.panel;
 const points=[0,2,4,6].map(i=>{
  const x=p[i]*(b.flip?-1:1),y=p[i+1]+(b.slant||0)*p[i];
  return [b.x+x*c-y*s,b.y+x*s+y*c];
 });
 for(let i=0;i<4;i++){
  diagram.line(...points[i],...points[(i+1)%4],'#8bdcff',.99,'none');
  diagram.point('plane-'+i,...points[i],L('透视角点 ','Corner ')+(i+1),'',{cls:'plane-pin'});
 }
 return true;
};
})();
