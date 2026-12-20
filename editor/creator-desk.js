/* An original, editable example. Use the same .bbmodel path as a user's
   file, including the texture selector, rather than a special renderer. */
(()=>{
'use strict';
const C=window.CoverStudio;
function display(english){
 const pic=C.canvas(768,432),g=pic.getContext('2d');
 g.fillStyle='#111113';g.fillRect(0,0,768,432);
 const glow=g.createRadialGradient(181,322,10,181,322,255);
 glow.addColorStop(0,'#c6c0a522');glow.addColorStop(1,'#c6c0a500');
 g.fillStyle=glow;g.fillRect(0,0,768,432);
 const font=' "Segoe UI", "Microsoft YaHei", sans-serif';
 function title(s,x,y,size,tone='#f1e9e5',weight=650){
  g.fillStyle=tone;g.font=weight+' '+size+'px'+font;g.fillText(s,x,y);
 }
 title(english?'Watch time from subscribers':'订阅者观看时长',22,53,34);
 title(english?'Watch time (hours) · Last 28 days':'观看时长（小时）· 过去 28 天',22,104,25,'#b6afab',400);
 function bar(w,tone){
  g.fillStyle=tone;g.beginPath();g.roundRect(26,200,w,19,9);g.fill();
 }
 bar(716,'#3d3b3d');bar(716*.154,'#4452ff');
 g.fillStyle='#373336';g.fillRect(26+716*.154-1,200,2,19);
 for(const [x,align,pct,str] of [[22,'left','15.4%',english?'Subscribed':'已订阅'],[746,'right','84.6%',english?'Not subscribed':'未订阅']]){
  g.textAlign=align;title(pct,x,340,55);title(str,x,394,30,'#b6afab',400);
 }
 return pic;
}
function material(hex,top){
 const pic=C.canvas(16,16),g=pic.getContext('2d');
 g.fillStyle=hex;g.fillRect(0,0,16,16);
 if(top){
  g.fillStyle='#ffffff18';g.fillRect(0,0,16,2);g.fillRect(0,2,1,14);
  g.fillStyle='#03030760';g.fillRect(1,14,15,2);g.fillRect(15,0,1,16);
  g.fillStyle='#abaaaa';g.fillRect(4,4,4,1);g.fillRect(4,5,1,3);
 }
 return pic;
}
C.creatorDeskModel=(english=C.i18n.english)=>{
 const uuid=()=>crypto.randomUUID?.()||C.uid(),textures=[],elements=[],outliner=[],groups=[];
 const tex=(name,pic)=>{
  const id=textures.length;
  textures.push({name:name+'.png',uuid:uuid(),id:String(id),uv_width:16,uv_height:16,width:pic.width,height:pic.height,
   source:pic.toDataURL(),mode:'bitmap',internal:true,saved:false});
  return id;
 };
 const screen=tex('Screen',display(english)),body=tex('Graphite',material('#222227')),bezel=tex('Aluminum',material('#79777a'));
 const keys=tex('Keycaps',material('#686769',true)),keyboard=tex('Keyboard',material('#18181b')),shadows=tex('Seams',material('#0d0d0e'));
 const group=(name,origin,rotation=[0,0,0])=>{
  const id=uuid(),children=[];
  groups.push({name,uuid:id,origin,rotation,visibility:true,export:true});
  outliner.push({uuid:id,children});
  return (name,from,to,mat,front,cap)=>{
   const id=uuid(),faces={};
   for(const side of ['up','down','north','south','east','west']){
    faces[side]={uv:[0,0,16,16],texture:side==='south'&&front!=null?front:side==='up'&&cap!=null?cap:mat};
   }
   elements.push({uuid:id,name,type:'cube',origin,from,to,box_uv:false,faces,visibility:true});
   children.push(id);
  };
 };
 const base=group('Stand',[0,0,0]);
 base('Foot',[-13,0,-6],[13,.65,6],body);
 base('Bevel',[-11,.65,-5.5],[11,1.05,5.5],body);
 base('Post',[-2.3,.65,-3],[2.3,23,-.7],body);
 base('Post edge',[-2.3,1,-.8],[-2.03,21,-.63],shadows);
 const panel=group('Monitor',[0,30,0],[-3,0,0]);
 panel('Case',[-32.95,11,-1.55],[32.95,48.9,.5],body);
 panel('Back',[-29,13,-2.25],[29,47,-1.55],body);
 panel('Edge',[-32.88,11,.5],[32.88,48.87,.81],bezel);
 panel('Front',[-32,12.1,.81],[32,48.1,.96],shadows,screen);
 panel('Chin',[-31.9,11,.79],[31.9,12.1,1.03],bezel);
 panel('Shadow',[-32.2,10.72,-1],[32.2,11,.4],shadows);
 const kb=group('Keyboard',[1,0,21],[0,-5.9,0]);
 kb('Plate',[-29,0,15.8],[31,1.85,27.3],keyboard);
 kb('Inset',[-28.6,1.85,16.1],[30.6,2,27],shadows);
 const rows=[[1,1,1,1,1,1,1,1,1,1,1,1,1,2],[1.5,1,1,1,1,1,1,1,1,1,1,1,1,1.5],
  [1.75,1,1,1,1,1,1,1,1,1,1,1,2.25],[2.25,1,1,1,1,1,1,1,1,1,1,2.75],[1.3,1.3,1.3,6.3,1.2,1.2,1.2,1.2]];
 for(const [j,row] of rows.entries()){
  let x=-28.1;
  for(const w of [...row,.48,1,1,1]){
   const z=16.45+2.06*j;
   if(w!==.48)kb('Key',[x,2,z],[x+3.16*w-.28,2.54,z+1.82],body,null,keys);
   x+=w*3.16;
  }
 }
 // Keep clearance below the lower bezel and let the keyboard sit
 // near the foreground when the camera looks across the workstation.
 const panelIDs=new Set(outliner[1].children),keyIDs=new Set(outliner[2].children);
 for(const el of elements)for(const v of [el.from,el.to]){
  if(panelIDs.has(el.uuid))v[1]=49-(49-v[1])*.967;
  if(keyIDs.has(el.uuid)){v[0]=v[0]*1.03-2.66;v[2]+=6.19}
 }
 const doc={meta:{format_version:'5.0',model_format:'free',box_uv:false},name:'Creator-Desk',resolution:{width:16,height:16},textures,elements,groups,outliner};
 return new File([JSON.stringify(doc)],'Creator-Desk.bbmodel',{type:'application/json'});
};
})();
