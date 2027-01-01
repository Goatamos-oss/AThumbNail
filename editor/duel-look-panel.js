(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{btn,esc,details,line}=A;
const L=(zh,en)=>C.i18n.english?en:zh;
let arm='auto';
const selected=()=>A.actor()?.visible?A.actor():A.s.actors.find(a=>a.visible);
function point(actor,frame,arm){
 const keys=arm==='auto'?['right','left']:[arm];
 const marks=frame?.anchors?.get(actor.id);
 const equipped=side=>actor[side]&&actor[side]!=='none';
 // A shield is frequently in the right hand in existing templates.
 // Pick a blade before an offhand prop, regardless of screen direction.
 const blade=k=>/(?:_sword|_axe|_pickaxe|mace|trident|spear|bow|rod)$/.test(actor[k]||'');
 const side=keys.find(blade)||keys.find(k=>equipped(k)&&marks?.[k+'Tip'])||keys.find(equipped)||keys[0];
 return [side,side+(equipped(side)?'Tip':'')];
}
C.impactLayer=(id,actor,s,frame,hand='auto')=>{
 const f=C.fxById[id],crop=C.platformBounds(s);
 const d=C.fxLayer(id,{x:crop.x+crop.width/2});
 if(!actor?.visible||actor.stageLabel||f.link==='frame')return d;
 const [side,anchor]=point(actor,frame,hand);
 Object.assign(d,{bind:actor.id,anchor,x:0,y:0});
 if(f.link==='weapon'&&side!==anchor){
  d.anchor=side;d.pair=actor.id;d.pairAnchor=anchor;d.align=true;
  if(s.duel?.enabled&&actor.lane&&s.duel.cross!=='both'&&s.duel.cross!==actor.lane)d.lane=actor.lane;
 }else if(f.link==='bridge'||f.link==='clash'){
  const opp=s.actors.filter(b=>b.id!==actor.id&&b.visible&&!b.stageLabel);
  const target=opp.find(b=>b.lane&&b.lane!==actor.lane)||opp[0];
  if(target){
   d.pair=target.id;d.pairAnchor=point(target,frame,'auto')[1];d.align=f.link==='bridge';
  }
 }else if(f.link==='tip')d.width=Math.round(C.clamp(actor.size*1.04,300,897));
 return d;
};
const thumb=(action,id,name,active,type)=>'<button type="button" data-action="'+action+'" data-val="'+id+
 '" aria-pressed="'+!!active+'" title="'+esc(name)+'"><canvas width="218" height="134" data-preview="'+type+
 '" data-key="'+esc(id)+'"></canvas><span>'+esc(name)+'</span></button>';
A.duelLights=()=>{
 let activeKey;
 const l=A.s.light;
 const rows=Object.entries(C.duelLightStudies).map(([id,[name,en,key]])=>{
  const active=Object.entries(C.duelLight({},id)).every(([k,v])=>l[k]===v);
  if(active)activeKey=key;
  return thumb('duel-light',id,L(name,en),active,'light-sample');
 });
 return '<div class="screen-looks light-looks">'+rows.join('')+'</div>'+
  (activeKey?A.studyLinks(activeKey):'')+
  line(btn('duel-lights-swap',L('交换灯色','Swap colours'),'mirror'),btn('duel-lights-off',L('关闭双灯','Lights off'),'hide'));
};
A.duelImpacts=()=>{
 const current=A.s.fx.find(f=>f.uid===A.fx),a=selected();
 const list=Object.entries(C.impactStudies).map(([id,[name,en]])=>thumb('fx',id,L(name,en),current?.id===id,'impact-sample')).join('');
 return details(L('对战特效','Duel effects'),
  (a?'<div class="duel-hand"><span>'+esc(a.name)+'</span>'+[['auto','自动','Auto'],['left','左手','L'],['right','右手','R']].map(([k,z,e])=>
   '<button type="button" data-action="duel-arm" data-val="'+k+'" aria-pressed="'+(arm===k)+'">'+L(z,e)+'</button>').join('')+'</div>':'')+
  '<div class="screen-looks impact-looks">'+list+'</div>'+
  line(btn('fx',L('掌心光球','Orb'),'orb','orb'),btn('fx',L('挥击光轨','Trail'),'sun','light-trail')),false,'sun');
};
A.impactFields=(d,F)=>{
 const info=C.impactStudies[d.id];if(!info)return '';
 return F.slide(info[7],'f.amount',0,100)+A.studyLinks(info[2])+
  (d.pair&&d.align?A.note(L('跟随两个锚点伸缩，范围 760 时对齐。','Scales between anchors. Set range to 760 to fit.')):'');
};
const cache=new Map();
A.lightSample=(g,id)=>{
 const base=id.startsWith('base-'),skin=C.skinInfo('flamefrags')?'flamefrags':'steve';
 const key=[C.pack.key,skin,id].join('/');
 if(!cache.has(key)){
  const {width:w,height:h}=g.canvas,c=C.canvas(w,h),t=c.getContext('2d');
  const l={...C.lightDefaults,...C.lightPresets[0]};
  if(base)Object.assign(l,C.lightPresets[Number(id.slice(5))]);
  else C.duelLight(l,id);
  const lamp={...C.lightFor(l),skipProjection:true};
  const a=C.blankActor('sample','',skin);
  a.yaw=335;a.pitch=-3;a.outer=true;a.right=a.left='none';
  const sprite=C.actorRender(a,267,lamp,false,null,false),im=sprite.img;
  const b=sprite.bounds||{left:0,top:0,w:im.width,h:im.height};
  const n=h*2.25/b.h,px=(w-b.w*n)/2-b.left*n,py=h*.105-b.top*n;
  const bg=t.createLinearGradient(0,0,w,h*.55);
  bg.addColorStop(0,base?C.shade(l.fill,.46):C.shade(l.kickColor,.72));
  bg.addColorStop(.5,'#101322');
  bg.addColorStop(1,base?C.shade(l.tint,.58):C.shade(l.kickBColor,.63));
  t.fillStyle=bg;t.fillRect(0,0,w,h);
  t.drawImage(im,px,py,im.width*n,im.height*n);
  C.paintDuelRim(t,sprite,lamp,l,0,px,py,1/n,true);
  if(cache.size>23)cache.clear();cache.set(key,c);
 }
 g.drawImage(cache.get(key),0,0);
};
A.impactSample=(g,id)=>{
 const {width:w,height:h}=g.canvas;
 const img=C.effectImage(C.fxLayer(id),w*2);
 const sky=g.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#080713');sky.addColorStop(1,'#191a30');
 g.fillStyle=sky;g.fillRect(0,0,w,h);g.drawImage(img,0,0,w,h);
};
Object.assign(A.duelActions,{
 'duel-light':id=>{
  if(!Object.hasOwn(C.duelLightStudies,id))return;
  A.change(()=>{const l=A.s.light;C.duelLight(l,id);l.id='custom';A.fxActive=false});
 },
 'duel-lights-swap':()=>A.change(()=>{
  const l=A.s.light;[l.kickColor,l.kickBColor]=[l.kickBColor,l.kickColor];
 }),
 'duel-lights-off':()=>A.change(()=>{const l=A.s.light;l.kickEnabled=l.kickBEnabled=false}),
 'duel-arm':key=>{arm=key;A.inspector(true)}
});
A.newImpact=id=>C.impactLayer(id,selected(),A.s,A.frame,arm);
})();
