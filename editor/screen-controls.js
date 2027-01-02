/* Screen presets operate on the existing projective image layer.
   No import or preview rewrites the original PNG or fetches a thumbnail. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,S=C.screens,{btn,line,note,esc}=A;
const L=(zh,en)=>C.i18n.english?en:zh;
const input='image/png,image/jpeg,image/webp';
const current=()=>A.selected().kind==='label'&&A.selected().obj.id==='file'&&!C.placedStand(A.s.background,A.selected().obj)?A.selected().obj:null;
function picture(key){
 return {id:'file',uid:C.uid(),x:640,y:360,width:600,visible:true,bind:'',angle:0,opacity:100,color:'#ffffff',flip:false,behind:false,
  ...(key?{file:key}:{placeholder:{w:640,h:348,color:'#e3edff'}})};
}
// Position the wings in the actual export frame. A filled source slot and
// a blank glass layer are both conventional pictures with independent IDs.
function place(d,right,frame){
 const size=Math.min(648,frame.width*.472),cx=frame.x+frame.width/2;
 d.width=Math.round(size);d.x=Math.round(cx+size*.528*(right?1:-1));d.y=270;d.angle=0;d.flip=false;d.behind=true;
 S.apply(d,right?'foldRight':'foldLeft');
 d.picture.ratio='custom';d.picture.aspect=Math.round(C.clamp(160*frame.width/1280,78,160));
}
function pair(from){
 const state=A.s;
 if(state.labels.length+(from?1:2)>120)return A.toast(L('请为双屏保留两个图层的位置','Make room for both screen layers'),true);
 A.pick(input,async files=>{
  if(files.length!==(from?1:2))throw Error(from?L('为另一侧选一张图片','Choose one picture for the other side'):L('请同时选择两张图片','Select two pictures together'));
  const ids=[];
  let used=false;
  try{
   for(const f of files)ids.push(await C.imageFile(f,'label'));
   if(A.s!==state||A.space||state.labels.length+(from?1:2)>120||from&&(current()!==from||A.locked(from.uid)))return;
   const left=from||picture(ids[0]),right=picture(ids.at(-1)),frame=C.platformBounds(state);
   A.change(()=>{
    if(from){left.bind='';delete left.lane;delete left.slant}
    else state.labels.push(left);
    state.labels.push(right);
    place(left,false,frame);place(right,true,frame);A.selectObject(right.uid,false);
   },false);used=true;
   A.toast(L('双屏已放到人物后方，选中任意一侧可独立换图、裁切和拖角','Both screens are behind the characters. Select either to replace, crop or drag its corners.'));
  }finally{if(!used)for(const id of ids)C.discardImage(id)}
 },{multiple:!from});
}
function glass(){
 const layer=picture(),frame=C.platformBounds(A.s);
 layer.width=Math.round(frame.width*.61);layer.x=Math.round(frame.x+frame.width/2);
 S.apply(layer,'glass');A.addLabel(layer);
}
Object.assign(A.planeActions,{
 'screen-pair':v=>{
  const from=v==='selected'?current():null;
  if(v==='selected'&&(!from||A.locked(from.uid)))return;
  pair(from);
 },
 'screen-glass':glass,
 'screen-look':id=>{
  const d=current();if(!d||A.locked(d.uid)||(!Object.hasOwn(S.looks,id)&&id!=='flat'&&id!=='plain'))return;
  A.editPlane='';A.change(()=>S.apply(d,id));A.inspector(true);
 }
});
A.quickScreens=()=>line(btn('screen-pair',L('双屏取图','Dual screens'),'screen','', '',L('同时选两张图片，分别放在人物左右后方','Select two pictures for left and right screens')),
 btn('screen-glass',L('毛玻璃','Frosted glass'),'layers'));
A.screenControls=d=>{
 if(!current())return '';
 const o=d.floatPanel;
 let credit='';
 const face=o?.points||C.floatPlanes.presets.flat;
 const shapes=S.shapes.map(id=>{
  const [name,en,key,points]=S.looks[id]||['正面','Flat','',C.floatPlanes.presets.flat];
  const selected=face.every((n,i)=>n===points[i]);
  if(selected)credit=key;
  return '<button type="button" data-action="screen-look" data-val="'+id+'" aria-pressed="'+selected+'">'+
   '<svg viewBox="-55 -55 110 110" aria-hidden="true"><polygon points="'+points.join(' ')+'" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-width="7"/></svg>'+L(name,en)+'</button>';
 }).join('');
 const grid=Object.entries(S.looks).filter(([id])=>!S.shapes.includes(id)).map(([id,[name,en,key,,tint,,,,,glass]])=>{
  const selected=!!o&&o.tint===tint&&!!o.glass===!!glass;
  if(selected)credit=key;
  const title=L(name,en);
  return '<button type="button" data-action="screen-look" data-val="'+id+'" aria-pressed="'+selected+'" title="'+esc(title)+'">'+
   '<canvas data-preview="screen-look" data-key="'+id+'" width="198" height="126"></canvas><span>'+title+'</span></button>';
 }).join('');
 return '<div class="screen-shape" role="group" aria-label="'+L('透视','Perspective')+'">'+shapes+'</div>'+
  '<div class="screen-material">'+L('材质','Surface')+(o?btn('screen-look',L('清除材质','Clear surface'),'undo','plain'):'')+'</div>'+
  '<div class="screen-looks screen-surfaces" role="group" aria-label="'+L('材质','Surface')+'">'+grid+'</div>'+
  (!d.placeholder&&!d.bind&&!d.mask&&!d.occlusion?btn('screen-pair',L('用作左屏，选择右图','Use as left and pick right'),'screen','selected','wide'):'')+
  (credit?A.studyLinks(credit):'')+
  (o?.glass?note(L('玻璃会模糊下方图层。单独导出透明素材时只保留表面和边框。','Blurs the layers below. An isolated PNG retains only the surface and rim.')):'');
};
// Thumbnails share the actual source without evicting the full-size crop
// cache whenever the property panel refreshes.
const thumbs=new WeakMap();
A.screenPreview=(g,key)=>{
 const d=current(),src=d&&C.pictureSource(d);if(!src)return;
 let im=thumbs.get(src);
 if(!im){
  const k=Math.min(1,320/Math.max(src.width,src.height));
  im=C.canvas(Math.max(1,Math.round(src.width*k)),Math.max(1,Math.round(src.height*k)));
  const t=im.getContext('2d');t.imageSmoothingQuality='high';t.drawImage(src,0,0,im.width,im.height);thumbs.set(src,im);
 }
 const demo={id:'file',placeholder:d.placeholder,floatPanel:d.floatPanel};
 S.apply(demo,key);
 demo.picture.ratio='16:9';
 const {width:w,height:h}=g.canvas;
 const paper=g.createLinearGradient(0,0,w,h);
 paper.addColorStop(0,'#061424');paper.addColorStop(.43,'#263860');paper.addColorStop(1,'#0d1627');
 g.fillStyle=paper;g.fillRect(0,0,w,h);
 if(demo.floatPanel.glass||d.placeholder){
  const scene=A.frame?.canvas||A.background;
  if(scene?.width&&scene?.height)g.drawImage(scene,0,0,w,h);
  else if(!d.placeholder)g.drawImage(im,0,0,w,h);
  else {
   g.fillStyle='#59bdff';g.fillRect(12,5,73,h);
   g.fillStyle='#fbdc74';g.fillRect(0,34,w,26);
  }
 }
 const image=C.pictures.render(im,demo.picture,170);
 g.save();g.translate(w/2,h/2);
 C.floatPlanes.paint(g,demo,image,157,88,1,true);g.restore();
};
})();
