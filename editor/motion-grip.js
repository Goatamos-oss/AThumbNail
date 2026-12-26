/* Convert third-person item centres and axes to our editable wrist sliders.
   Poses store the fitted numbers, so an orbit or a different camera cannot
   turn the blade. The conventional cover grips remain unchanged elsewhere. */
(()=>{
'use strict';
const C=window.CoverStudio,M=C.motion;
const {basis,angles,mul,inv,map,plus,diff,times,round}=M.math;
const palm=[[-1,0,0],[0,0,1],[0,1,0]],wrist=[0,-8.6,.35];
const rest=[0,-10,2];
const handMap=(x,y,z)=>mul(palm,inv(basis([-x,-y,-z])));
const convert=v=>plus(rest,map(palm,v));
const write=(h,frame,point,size=100)=>{
 const [pitch,yaw,roll]=angles(frame);
 const [x,y,z]=diff(point,wrist).map(n=>round(C.clamp(n,-16,16)));
 Object.assign(h,{pitch,yaw,roll,x,y,z,scale:round(size)});
 return true;
};
function board(a,h,sign,raised){
 // The grip and board have different origins. Translate from the centre
 // of the item model to the centre of the plate before choosing a pivot.
 const axes=raised?handMap(45,155*sign,0):handMap(0,90*sign,0);
 const place=raised?(sign===1?[-3.49,11,-2]:[-11.51,7,2.5]):[10*sign,6,sign===1?-4:12];
 const plate=plus(convert(place),map(axes,[-8,-8,-6.5]));
 const normal=axes[2];
 const room=Math.abs(normal[0])*(a.slim?1.66:2.16)+Math.abs(normal[1])*(normal[1]>0?2.1:1.55)+Math.abs(normal[2])*2.15;
 const socket=diff(plate,times(normal,3.5+Math.max(0,room+.14-3)));
 const brace=mul(basis([74,0,0]),basis([0,-sign*58,0]));
 return write(h,mul(axes,inv(brace)),socket,100/.72);
}
function optic(a,h,sign){
 const j=C.actorAngles(a),arm=basis(sign===1?j.ra:j.la),head=basis(j.head);
 const atEye=plus(plus([0,2,0],C.jointOffset(a,'head')),map(head,[-sign*2.5,3.5,10]));
 const pupil=diff(atEye,plus([-sign*(a.slim?5.5:6),0,0],C.jointOffset(a,sign===1?'ra':'la')));
 const axis=mul(mul(inv(arm),head),basis([12,0,0]));
 return write(h,axis,map(inv(arm),pupil),85);
}
M.grip=(a,side,h,key,group,profile)=>{
 const d=a.motionFrame||(a.clipFrame&&C.clips.use(a.clipFrame));
 if(!d||!M.valid(d)||group==='model'||group==='lamp')return false;
 const sign=side==='right'?1:-1,active=side===d.side;
 if(group==='empty')return true;
 if(group==='shield')return board(a,h,sign,active&&d.action==='guard');
 if(group==='block'){
  const axes=handMap(75,45*sign,0),rot=basis([12,sign*31,0]);
  const rotation=mul(axes,inv(rot));
  return write(h,rotation,diff(convert([0,2.5,0]),map(rotation,[0,.55,3.15])));
 }
 if(group==='trident'){
  const axes=handMap(0,60*sign,0),base=basis([84,-sign*68,0]);
  if(active&&d.action==='trident'){
   // The raised arm has already rolled the hand over. Aim the fork's
   // local +Y along gaze +Z in the torso frame, then undo the arm and
   // atlas bases once. Orbiting the camera cannot change this grip.
   const j=C.actorAngles(a),arm=basis(sign===1?j.ra:j.la);
   const aim=mul(mul(basis(j.head),basis([90,0,0])),basis([0,sign*60,0]));
   return write(h,mul(mul(inv(arm),aim),inv(base)),wrist,100/.82);
  }
  const center=plus(convert(sign===1?[11,17,-2]:[-3,17,12]),map(axes,[-8,-8,-8]));
  return write(h,mul(axes,inv(base)),center,100/.82);
 }
 if(key==='item/spyglass')return active&&d.action==='scope'?optic(a,h,sign):write(h,basis([12,0,0]),[0,-9,4],83);
 if(!key.startsWith('item/')||key.endsWith('_spear'))return false;
 const [width,u,v,x,y,z]=profile(key,C.tex?.(key));
 const flip=key.includes('crossbow')?-1:1;
 const origin=mul(basis([x,y*sign,z*sign]),[[0,0,flip],[0,1,0],[sign,0,0]]);
 let rot=handMap(0,0,0),center=convert([0,3,1]),size=8.8;
 if(group==='mace'||C.itemAxis(key)){
  rot=handMap(0,-90,55);center=convert([0,4,group==='mace'?1:.5]);size=group==='mace'?16:13.6;
 }else if(group==='bow'){
  rot=handMap(-80,sign===1?260:280,-40);center=convert([-sign,-2,2.5]);size=14.4;
 }else if(key.includes('crossbow')){
  rot=handMap(-90,0,sign===1?-60:-30);center=convert([sign*2,.1,-3]);size=14.4;
 }else if(key==='item/brush'){
  rot=handMap(0,0,45);center=convert([0,4,0]);size=14.4;
 }else if(key==='item/goat_horn'){
  rot=handMap(0,sign===1?180:0,0);
 }else if(/(?:fishing_rod|_on_a_stick)$/.test(key)){
  rot=handMap(0,90,55);center=convert([0,4,2.5]);size=13.6;
 }
 if(active&&d.raise&&(d.action==='eat'||d.action==='drink')){
  const t=M.state(d).t,lift=Math.min(1,6*t,6*(1-t));
  center=plus(center,[0,2.1*lift,-3.3*lift]);rot=mul(basis([0,0,sign*lift*28]),rot);
 }
 // Extrusion is symmetric. Preserve face texture axes and the winding of
 // each hand by flipping only the thickness coordinate when necessary.
 rot[2]=times(rot[2],-sign*flip);
 const pivot=diff(center,map(rot,[(.5-u)*size,(v-.5)*size,0]));
 return write(h,mul(rot,inv(origin)),pivot,size*100/width);
};
M.bowTexture=(a,side,key)=>{
 const d=a.motionFrame||(a.clipFrame&&C.clips.use(a.clipFrame));
 if(!d||d.side!==side)return key;
 const stage=d.frame/M.frames(d.action);
 if(d.action==='bow'&&key==='item/bow'&&stage>0)return 'item/bow_pulling_'+(stage<.65?0:stage<.9?1:2);
 if(key==='item/crossbow'||key==='item/crossbow_standby'){
  if(d.action==='aim'||d.action==='charge'&&stage>=1)return 'item/crossbow_arrow';
  if(d.action==='charge')return 'item/crossbow_pulling_'+(stage<.58?0:stage<.9?1:2);
 }
 return key;
};
// Bite fragments occupy the same depth buffer as the character. Use the
// selected texture and deterministic positions so a frozen frame is still.
M.bites=(a,head,box)=>{
 const d=a.motionFrame;
 if(!d?.crumbs||d.action!=='eat'||d.frame<32||!a[d.side]||a[d.side]==='none')return;
 const tex=C.tex(a[d.side]);
 if(!tex?.p)return;
 const scale=(a.headScale??100)*.01;
 for(let i=0;i<8;i++){
  const t=((d.frame-32+i*7)%32)/32;
  if(d.frame<32+i*2||t<.05||t>.9)continue;
  const sx=Math.floor(tex.width*(.28+.066*i)),sy=Math.floor(tex.height*(.25+(i*7%11)*.045)),idx=4*(sx+sy*tex.width);
  const rgba=tex.p.subarray(idx,idx+4);
  if(rgba[3]<88)continue;
  const ink=C.swatch('#'+Array.from(rgba.slice(0,3),c=>c.toString(16).padStart(2,'0')).join(''));
  const w=(.53+.25*(i%2))*(1-.42*t)/scale;
  const pos=[Math.sin(i*12+1)*(.8+3*t),1.45+2*t-6*t*t,4.48+t*(2+i%3)];
  box(head,pos,[w,w,w],ink,0,0,{repeat:true,prop:true});
 }
};
})();
