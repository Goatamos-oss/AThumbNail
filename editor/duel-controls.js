(() => {
'use strict';
const C=window.CoverStudio,A=C.app;
A.duelActions={
 'swap-colors':()=>A.change(()=>{const d=A.s.duel;[d.left,d.right]=[d.right,d.left]}),
 'swap-players':()=>{
  const s=A.s,l=s.actors.find(a=>a.lane==='left'),r=s.actors.find(a=>a.lane==='right');
  if(!l||!r){A.toast('需要左右各一名选手');return}
  A.change(()=>{
   [l.x,r.x]=[r.x,l.x];[l.lane,r.lane]=[r.lane,l.lane];[l.name,r.name]=[r.name,l.name];
   for(const a of [l,r])C.mirrorActor(a);
   for(const m of s.labels){
    if(m.bind===l.id||m.bind===r.id){m.x=-m.x;m.angle=-m.angle}
    else if(!m.bind&&m.y>550&&m.text&&Math.abs(m.x-640)>140)m.x=1280-m.x;
   }
  });
 },
 'duel-reset':()=>A.change(()=>{A.s.duel=structuredClone((C.templateById[A.s.ref]?C.template(A.s.ref).duel:null)||C.defaultDuel())})
};
})();
