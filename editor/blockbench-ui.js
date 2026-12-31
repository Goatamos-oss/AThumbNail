/* One importer for held, worn and free-standing props. All preview edits
   live in this dialog until the user presses Add or Apply. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,btn,esc,icon}=A;
const L=(zh,en)=>C.i18n.english?en:zh;
function pick(where){
 A.pick('.bbmodel,.blend,.glb,.gltf,.fbx,.obj,.mtl,.bin,.png,.jpg,.jpeg,.webp',files=>A.openBlockbench(files,where),{multiple:true});
}
A.openBlockbench=async(files,where='label')=>{
 const list=Array.from(files),models=list.filter(C.modelFile);
 if(models.length!==1){A.warn(L('请选择一个模型，可同时选择材质、贴图和 BIN 文件。','Pick one model and any materials, textures or BIN files.'));return}
 const task=new AbortController(),scene=A.space;
 A.modal('导入模型',A.note(L('正在读取模型…','Reading model…')),btn('close','取消'),415);
 A.disposePanel=()=>task.abort();
 try{
  const read=/\.bbmodel$/i.test(models[0].name)?C.readBlockbench:C.readMeshModel;
  const pack=await read(models[0],list,task.signal);
  if(task.signal.aborted||scene!==A.space)return;
  browse({pack,where});
 }catch(e){if(!task.signal.aborted){A.close();A.warn(e)}}
};
function edit(side){
 const scene=A.space,actor=A.currentPlayer();
 const layer=scene?scene.draft.labels.find(o=>o.uid===scene.staging.id()):A.selected().obj;
 const hand=['left','right'].includes(side)&&actor?.hands?.[side]?.cuboids?.bb;
 const obj=hand?actor:layer;
 const cuboids=hand?actor.hands[side].cuboids:obj?.cuboids,file=hand?actor[side]:obj?.file;
 if(!cuboids?.bb||!C.images.has(file))return;
 if(!scene&&A.locked(hand?obj.id:obj.uid)){A.layerTree.note();return}
 browse({edit:{file,cuboids,obj,side:hand?side:''}});
}
function browse({pack,where,edit}){
 const scene=A.space,actor=A.currentPlayer(),base=edit&&C.images.get(edit.file);
 const choices={label:'作为独立元素',...(actor?{right:'放到右手',left:'放到左手',head:'佩戴在头部'}:{})};
 const use=Object.hasOwn(choices,where)?where:'label';
 const slots=edit?structuredClone(edit.cuboids.surfaces):pack.slots;
 let asset,drag,revision=0,pending,ticket=0,closed=false,applying=false;
 const front=edit?.cuboids.front??pack?.front??0;
 const startYaw=edit?.obj.modelYaw??(pack?.name==='Creator-Desk'?338:front),startPitch=edit?.obj.modelPitch??12;
 let yaw=startYaw,pitch=startPitch;
 const combo=pack?.clips.length?'<label>'+L('定格动作','Pose')+'<select id="bb-clip"><option value="-1">'+L('初始姿势','Rest pose')+'</option>'+
  pack.clips.map((c,i)=>'<option value="'+i+'">'+esc(c.name)+'</option>').join('')+'</select></label>'+
  '<div id="bb-timeline" hidden><input aria-label="'+L('定格帧','Frame')+'" id="bb-time" type="range" min="0" value="0"><output id="bb-frame"></output></div>':'';
 const tools=edit?'':btn('bb-file','换模型','folder',use,'flat')+'<span class="fill"></span>'+
  '<select id="bb-use" aria-label="添加方式">'+A.option(choices,use)+'</select>';
 A.modal(edit?'编辑模型贴图':(pack.format||'Blockbench')+' · '+pack.name,
  '<div id="bb-browser"><div class="bb-view">'+
  '<canvas width="660" height="510" id="bb-preview" aria-label="模型预览，左右拖动旋转"></canvas>'+
  '<div class="bb-angles"><span>'+L('拖动预览旋转','Drag to rotate')+'</span>'+
  '<button id="bb-front">'+L('正面','Front')+'</button><button id="bb-back">'+L('背面','Back')+'</button>'+
  '<button id="bb-reset">'+L('复位','Reset')+'</button></div></div>'+
  '<div class="bb-settings">'+combo+
  (!edit&&!pack.meshFaces?'<label class="bb-hidden"><input type="checkbox" id="bb-hidden">'+L('包含隐藏部件','Include hidden parts')+'</label>':'')+
  '<div class="bb-top"><strong>'+L('贴图','Textures')+'</strong><small id="bb-info"></small></div>'+
  '<div id="bb-tiles" class="scroll"></div>'+
  '<div role="status" id="bb-state" class="caption"></div></div></div>',
  tools+(edit?btn('close','取消'):'')+'<button class="primary" id="bb-add" disabled>'+L(edit?'应用修改':scene?'添加到布景':'添加到封面',edit?'Apply':scene?'Add to scene':'Add to cover')+'</button>',860);
 const root=$('bb-browser'),canvas=$('bb-preview'),ctx=canvas.getContext('2d'),add=$('bb-add'),state=$('bb-state'),tiles=$('bb-tiles');
 const clip=$('bb-clip'),time=$('bb-time'),hidden=$('bb-hidden'),info=$('bb-info');
 const tmp='file-bb-'+C.uid();
 A.disposePanel=()=>{closed=true;revision++;ticket++;cancelAnimationFrame(pending);C.removeImage(tmp)};
 const live=()=>!closed&&root.isConnected&&scene===A.space&&!scene?.loading;
 const status=(s,bad=false)=>{state.classList.toggle('error',bad);state.textContent=s};
 function draw(){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  if(!asset)return;
  const d=C.labelLayer('atlas-model',{file:tmp,cuboids:asset.cuboids,modelYaw:yaw,modelPitch:pitch,modelRoll:edit?.obj.modelRoll||0});
  const img=C.atlasImage(d,drag?260:465);
  const f=Math.min(610/img.width,462/img.height);
  ctx.imageSmoothingEnabled=f<1;
  ctx.drawImage(img,(660-img.width*f)/2,(510-img.height*f)/2,img.width*f,img.height*f);
 }
 function update(){
  if(!live()||applying)return;
  revision++;add.disabled=true;asset=null;C.removeImage(tmp);
  try{
   if(edit){
    const cuboids=structuredClone(edit.cuboids);
    let image=base;
    slots.forEach((s,i)=>{
     cuboids.surfaces[i].lit=s.lit;
     if(s.override)image=C.retextureModel(cuboids,image,i,s.override);
    });
    if(image===base){
     image=C.canvas(base.width,base.height);image.getContext('2d').drawImage(base,0,0);
    }
    asset={image,cuboids};
   }else{
    const index=Number(clip?.value??-1),take=pack.clips[index];
    const seconds=take?Math.min(take.duration,+time.value/take.fps):0;
    if(take)$('bb-frame').textContent=time.value+' / '+time.max+' · '+seconds.toFixed(2)+'s';
    asset=C.blockbenchAsset(pack,{clip:index,time:seconds,includeHidden:hidden?.checked});
   }
   C.images.set(tmp,asset.image);draw();
   info.textContent=asset.cuboids.blocks.length+L(' 方块',' cubes')+' · '+asset.cuboids.triangles.length+L(' 三角面',' tris');
   if(asset.cuboids.rig)info.textContent+=' · '+asset.cuboids.rig.bones.length+L(' 骨骼',' bones');
   const missing=slots.filter(s=>s.missing).length;
   status(missing?L('未找到的贴图暂以纯色显示。点击色块补图。','Missing textures use solid colors. Select a swatch to replace it.'):
    pack?.warnings.size?[...pack.warnings].join(' '):L('点击缩略图替换贴图。屏幕可开启自发光。','Select a texture to replace it. Enable emission for screens.'));
   add.disabled=false;
  }catch(e){asset=null;draw();info.textContent='';status(e.message,true)}
 }
 let rebuild=false;
 const schedule=full=>{
  rebuild||=full;
  cancelAnimationFrame(pending);
  pending=requestAnimationFrame(()=>{if(live())rebuild?update():draw();rebuild=false});
 };
 if(clip){
  clip.onchange=()=>{
   const take=pack.clips[+clip.value];
   $('bb-timeline').hidden=!take;
   time.value=0;if(take)time.max=Math.ceil(take.duration*take.fps);
   update();
  };
  time.oninput=()=>{add.disabled=true;schedule(true)};
 }
 if(hidden)hidden.onchange=update;
 for(const [i,s] of slots.entries()){
  const row=document.createElement('div');row.className='bb-tile';
  row.innerHTML='<button type="button" class="bb-map" title="'+esc(s.name)+'"><canvas width="88" height="72"></canvas>'+
   '<span><strong></strong><small></small></span></button><label><input type="checkbox">'+L('自发光','Unlit')+'</label>';
  const paint=row.querySelector('canvas').getContext('2d'),button=row.querySelector('button'),lit=row.querySelector('input');
  row.querySelector('strong').textContent=s.name;
  lit.checked=s.lit;lit.onchange=()=>{s.lit=lit.checked;update()};
  function show(){
   const image=s.override||s.image||base;
   const [x,y,w,h]=!s.override&&edit?s.rect:[0,0,image.width,image.height],k=Math.min(88/w,72/h);
   paint.clearRect(0,0,88,72);paint.imageSmoothingEnabled=k<1;
   paint.drawImage(image,x,y,w,h,(88-w*k)/2,(72-h*k)/2,w*k,h*k);
   row.querySelector('small').textContent=s.missing?L('选择贴图','Locate'):L('更换贴图','Replace');
   row.classList.toggle('missing',!!s.missing);
  }
  button.onclick=()=>A.pick('image/png,image/webp,image/jpeg',async([file])=>{
   const n=++ticket;
   add.disabled=true;
   try{
    const image=await C.blockbenchTexture(file);
    if(!live()||n!==ticket||applying)return;
    if(edit)s.override=image;else s.image=image;
    s.missing=false;show();update();
   }catch(e){if(live()&&n===ticket){add.disabled=!asset;status(e.message,true)}}
  });
  tiles.append(row);show();
 }
 $('bb-front').onclick=()=>{yaw=front;pitch=0;draw()};
 $('bb-back').onclick=()=>{yaw=180-front;pitch=0;draw()};
 $('bb-reset').onclick=()=>{yaw=startYaw;pitch=startPitch;draw()};
 canvas.onpointerdown=e=>{
  if(e.button!==0||!asset)return;
  canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId};
 };
 canvas.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  yaw=C.turn(yaw+(e.clientX-drag.x)*.65);pitch=C.clamp(pitch+(e.clientY-drag.y)*.55,-90,90);
  drag.x=e.clientX;drag.y=e.clientY;schedule(false);
 };
 canvas.onlostpointercapture=()=>{drag=null;schedule(false)};
 add.onclick=async()=>{
  if(!live()||!asset||add.disabled||applying)return;
  const current=revision,valid=()=>live()&&current===revision;
  applying=true;add.disabled=true;
  if(!edit){
   try{await A.placeModelAsset({asset,add,actor,scene,side:$('bb-use').value,yaw,pitch,name:pack.name,root,valid})}
   finally{applying=false;if(live())add.disabled=!asset}
   return;
  }
  const {obj,side}=edit;
  let id;
  try{
   id=await C.registerImage(asset.image.toDataURL(),'item');
   const active=side?A.currentPlayer()===obj:scene?scene.staging.id()===obj.uid&&scene.draft.labels.includes(obj):A.selected().obj===obj;
   if(!valid()||!active||(side?obj[side]:obj.file)!==edit.file){C.discardImage(id);return}
   const apply=()=>{
    if(side){obj[side]=id;obj.hands[side].cuboids=asset.cuboids}
    else{obj.file=id;obj.cuboids=asset.cuboids}
   };
   A.close();
   if(side){if(!A.editPlayer(obj,apply))C.discardImage(id)}
   else if(scene){scene.history.flush();apply();scene.staging.update();scene.history.flush()}
   else A.change(apply);
  }catch(e){if(id)C.discardImage(id);A.warn(e)}
  finally{applying=false;if(live())add.disabled=!asset}
 };
 update();
}
Object.assign(A.modActions,{'bb-file':pick,'bb-materials':edit,'bb-example':where=>A.openBlockbench([C.creatorDeskModel()],where)});
})();
