// The shutter retains only the current character's last few kinematic
// samples. No frames, textures or scene copies are taken during movement.
(()=>{
'use strict';
const C=window.CoverStudio,P=C.perform,E=C.performEngine;
const t=(z,e)=>C.i18n?.english?e:z;
const copy=s=>({...s,pos:s.pos.slice(),anchor:s.anchor.slice()});
const different=(a,b)=>!a||['heading','gaze','pitch','flying','crouch','stride','phase','action','attack','override','part','run','grounded']
 .some(k=>a[k]!==b[k])||a.pos.some((v,i)=>v!==b.pos[i])||a.action&&a.useTicks!==b.useTicks;
const hand=s=>s.attack>=0||s.action||!!s.override;
const wide=s=>Math.abs(Math.sin(s.phase*Math.PI/180))*s.stride;
const impulse=s=>s.attack>=0?1-Math.abs(s.attack+(s.part??.5)-1.25)*.15:s.action?Math.min(.85,.25+s.useTicks/30):0;
const quality=(s,k)=>k==='step'?wide(s):k==='hit'?impulse(s):0;
const height=s=>s.height*(s.crouch?5/6:1);
const limit=48;
P.makeMoments=({current,world,terrain,locked,stamp,draw,alive})=>{
 let slots=[],cursor=-1,pointer=0,capacity=0,best={},edge=null,auto='',triggered='',slow=false;
 const tape=new Array(limit);
 // Keep clock time independent of how quickly the GPU presented the frame.
 let clock=0;
 function clear(){
  capacity=pointer=clock=0;edge=null;slots=[];cursor=-1;best={};triggered='';
  tape.fill(undefined);
 }
 function begin(){
  clear();slow=false;auto='';
 }
 function advance(){
  const item=current(),s=item.state;
  if(!alive()||locked())return;
  clock++;
  if(!item.posed||s.lost){if(s.lost)clear();return}
  const prev=edge;
  if(!different(prev,s))return;
  if(auto&&!triggered&&prev){
   if(auto==='apex'&&!s.grounded&&!s.flying&&prev.vy>0&&s.vy<=0)triggered=auto;
   if(auto==='land'&&s.grounded&&!prev.grounded&&!prev.flying&&prev.vy<-.06)triggered=auto;
   if(auto==='hit'&&s.attack===1&&prev.attack===0)triggered=auto;
   if(auto==='step'&&s.stride>.6&&wide(s)>=.90*s.stride&&wide(s)>wide(prev))triggered=auto;
   if(auto==='draw'&&!item.source.uid&&s.action){
    const action=P.heldAction(item.equipped||item.source).name;
    if(s.useTicks===C.motion.ticks(action))triggered=auto;
   }
  }
  edge=copy(s);
  tape[pointer]={time:clock,s:edge};
  pointer=(pointer+1)%limit;capacity=Math.min(limit,capacity+1);
 }
 function seal(){
  // The final sample is the exact visible fraction retained by holdFrame.
  const item=current();
  slots=[];
  for(let i=0;i<capacity;i++){
   const r=tape[(pointer+limit-capacity+i)%limit];
   if(r.time<clock&&clock-r.time<limit)slots.push(r);
  }
  if(item.posed)slots.push({time:clock,s:copy(item.state)});
  cursor=slots.length-1;
  best={};
  const scores={hit:.001,step:.14};
  for(let i=0;i<slots.length;i++){
   const s=slots[i].s;
   if(!s.flying&&!s.grounded){
    const prev=slots[i-1]?.s;
    if(prev&&prev.vy>0&&s.vy<=0)best.apex=i;
   }
   for(const k of ['hit','step']){
    const score=quality(s,k);
    if(score>=scores[k]){best[k]=i;scores[k]=score}
   }
  }
 }
 function continuing(){
  // Do not mix discarded poses from an earlier run into a new jump.
  clear();
 }
 function check(s){
  const f=terrain(),[x,y,z]=s.pos,[x0,x1,z0,z1]=f.bounds;
  if(x<x0||x>=x1||z<z0||z>=z1||y<f.voidY||y>f.ceiling||
      f.solid(x,y,z,s.r,height(s)))throw Error(t('这个位置已被方块挡住。','A block now occupies this position.'));
 }
 function seek(index){
  if(!alive()||!locked()||!Number.isInteger(index)||!slots[index])return false;
  const r=current(),s=copy(slots[index].s);
  if(s.pos.some((v,i)=>v!==r.state.pos[i]))check(s);
  cursor=index;
  // The scene is not rewound. In particular, never replay a block or
  // damage input while choosing an earlier position of the character.
  r.state=s;stamp();draw();return true;
 }
 function arm(mode){
  if(!['','apex','land','hit','step','draw'].includes(mode))return;
  auto=mode;triggered='';
 }
 function consume(){
  if(!triggered)return '';
  const name=triggered;arm('');return name;
 }
 return {advance,seal,continuing,seek,clear,begin,check,arm,consume,
  get auto(){return auto},get slow(){return slow},set slow(v){slow=!!v},
  indicate(i){cursor=slots[i]?i:-1},
  preceding(n){
   if(cursor<1)return [];
   const now=slots[cursor].time;
   return slots.slice(Math.max(0,cursor-n),cursor).reverse().map(o=>({age:now-o.time,s:copy(o.s)}));
  },
  trail(n){return cursor<1?[]:slots.slice(Math.max(0,cursor-n),cursor).map(o=>copy(o.s))},
  get cursor(){return cursor},get count(){return slots.length},
  get best(){return best},get offset(){return cursor<0?0:(slots[cursor].time-clock)*1000/E.HZ},
  get samples(){return slots.map(({s})=>({air:!s.grounded&&!s.flying,hit:!!hand(s),wide:wide(s)}))}
 };
};
})();
