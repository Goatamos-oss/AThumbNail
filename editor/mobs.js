/* Still poses built from Java entity atlases. The player and entity views
   share the same UV sampler, depth buffer, shadow map and lighting. */
(() => {
'use strict';
const C=window.CoverStudio;
C.mobs={
 'cave-mob':['苦力怕','creeper/creeper',185],
 hen:['鸡','chicken/chicken_temperate',134],
 'mob-pig':['猪','pig/pig_temperate',224],
 'mob-zombie':['僵尸','zombie/zombie',205],
 'mob-skeleton':['骷髅','skeleton/skeleton',192],
 'mob-wither-skeleton':['凋灵骷髅','skeleton/wither_skeleton',205],
 'mob-enderman':['末影人','enderman/enderman',149],
 'mob-blaze':['烈焰人','blaze/blaze',239],
 'mob-wither':['凋灵','wither/wither',391],
 'mob-slime':['史莱姆','slime/slime',172],
 'mob-cow':['牛','cow/cow_temperate',242],
 'mob-sheep':['绵羊','sheep/sheep',233],
 'mob-villager':['村民','villager/villager',189],
 'mob-evoker':['唤魔者','illager/evoker',194],
 'mob-iron-golem':['铁傀儡','iron_golem/iron_golem',289],
 'mob-snow-golem':['雪傀儡','snow_golem/snow_golem',240],
 'mob-ghast':['恶魂','ghast/ghast',309],
 'mob-happy-ghast':['快乐恶魂（乐魂）','ghast/happy_ghast',284],
 'mob-phantom':['幻翼','phantom/phantom',455],
 'mob-squid':['鱿鱼','squid/squid',225],
 'mob-spider':['蜘蛛','spider/spider',355],
 'mob-magma':['岩浆怪','slime/magmacube',197],
 'mob-drowned':['溺尸','zombie/drowned',184],
 'mob-husk':['尸壳','zombie/husk',196],
 'mob-bee':['蜜蜂','bee/bee',182],
 'mob-warden':['监守者','warden/warden',299]
};
const looks={
 'mob-pig':{warm:['温暖群系','pig/pig_warm'],cold:['寒冷群系','pig/pig_cold']},
 hen:{warm:['温暖群系','chicken/chicken_warm'],cold:['寒冷群系','chicken/chicken_cold']},
 'mob-cow':{warm:['温暖群系','cow/cow_warm'],cold:['寒冷群系','cow/cow_cold']},
 'mob-spider':{cave:['洞穴蜘蛛','spider/cave_spider']},
 'mob-squid':{glow:['发光鱿鱼','squid/glow_squid']},
 'mob-bee':{angry:['生气','bee/bee_angry'],nectar:['携带花粉','bee/bee_nectar'],angryNectar:['携粉 · 生气','bee/bee_angry_nectar']},
 'mob-ghast':{fire:['张嘴','ghast/ghast_shooting']},
 'mob-evoker':{vindicator:['卫道士','illager/vindicator'],pillager:['掠夺者','illager/pillager']}
};
// Gradient-map the user's current atlas into a separate surface. A pack
// switch, local paint or a second actor never mutates the source pixels.
const spectres={
 hydra:['七首幽林','#00121f','#05695e','#31f5c9','#ff0049'],
 grove:['幽林守卫','#03101c','#0f7772','#47f2ca','#ff1059'],
 ember:['熔岩骸骨','#1b0717','#932113','#ffa23e','#fff69c'],
 eclipse:['月蚀之影','#090928','#3a219a','#ac65ff','#a5fdff']
};
looks['mob-wither']={...looks['mob-wither'],...Object.fromEntries(Object.entries(spectres).map(([id,[title]])=>[id,[title,'wither/wither']]))};
const spectrePaint=new WeakMap();
function spectre(src,key){
 let copies=spectrePaint.get(src);if(!copies)spectrePaint.set(src,copies=new Map());
 if(copies.has(key))return copies.get(key);
 const {width:w,height:h}=src,out=C.readPixels(src.image),data=out.p;
 const [black,mid,light,eye]=spectres[key].slice(1).map(C.rgb);
 for(let j=0;j<data.length;j+=4){
  if(data[j+3]===0)continue;
  const u=Math.floor(j/4%w*64/w),v=Math.floor(j/4/w*64/h);
  const head=v<16&&(u<32||v<12);
  const mask=u>=8&&u<16&&v>=8&&v<16||u>=38&&u<44&&v>=6&&v<12;
  const value=(.3*data[j]+.59*data[j+1]+.11*data[j+2]);
  const row=v-(u<32?8:6),lit=mask&&row<=4&&value>136;
  const t=C.clamp(value/121+(head&&(v<(u<32?8:6))?.23:0)-.15*Number(mask));
  for(let i=0;i<3;i++)data[j+i]=lit?eye[i]:mask&&row>=5&&value>136?mid[i]*.2:t<.5?
   black[i]+(mid[i]-black[i])*2*t:mid[i]+(light[i]-mid[i])*(t-.5)*2;
 }
 out.image.getContext('2d').putImageData(new ImageData(data,w,h),0,0);
 copies.set(key,out);return out;
}
C.rideable=d=>d.id==='row-boat'||/^mob-(?:(?:zombie-|skeleton-)?horse|donkey|mule|camel|pig|strider|(?:trader-)?llama)$/.test(d.id);
C.mobLooks=id=>({classic:'原版',...Object.fromEntries(Object.entries(looks[id]||{}).map(([k,[name]])=>[k,name]))});
C.harnessColors={blue:'蓝色',light_blue:'淡蓝色',cyan:'青色',purple:'紫色',magenta:'品红色',pink:'粉色',red:'红色',orange:'橙色',yellow:'黄色',green:'绿色',lime:'黄绿色',brown:'棕色',black:'黑色',gray:'灰色',light_gray:'淡灰色',white:'白色'};
const details=['phantom/phantom_eyes',...Object.keys(C.harnessColors).map(d=>'equipment/happy_ghast_body/'+d+'_harness'),'enderman/enderman_eyes','spider/spider_eyes','villager/type/plains','sheep/sheep_wool','zombie/drowned_outer_layer','warden/warden_heart'];
C.expandMobs(C.mobs,looks,details);
looks['mob-horse'].frostbound=['踏雪马具','horse/horse_chestnut'];
details.push('horse/frostbound_tack');
C.mobTiles=new Set([...Object.values(C.mobs).map(v=>v[1]),...Object.values(looks).flatMap(table=>Object.values(table).map(v=>v[1])),...details].map(k=>'entity/'+k));
C.mobPoses={idle:'静止',stride:'行走',dash:'奔跑',look:'回头'};
C.mobMoves=id=>{
 const actions=C.speciesMotions(id);if(actions)return actions;
 if(id==='mob-phantom')return {idle:'滑翔',stride:'振翅',dash:'俯冲'};
 if(id==='mob-happy-ghast')return {idle:'悬停',stride:'漂浮',dash:'舒展触须'};
 if(id==='mob-bee')return {idle:'收翅',stride:'飞行',dash:'振翅'};
 if(id==='mob-squid'||id==='mob-ghast')return {idle:'悬停',stride:'游动',dash:'舒展触须'};
 if(id==='mob-magma'||id==='mob-slime')return {idle:'静止',bounce:'弹跳'};
 if(id==='mob-warden'||id==='mob-enderman')return {...C.mobPoses,roar:'怒吼'};
 if(id==='mob-villager'||id==='mob-evoker'||id==='mob-iron-golem')return {...C.mobPoses,raise:'举起双手'};
 if(id==='mob-cow'||id==='mob-sheep'||id==='mob-pig'||id==='hen')return {...C.mobPoses,graze:'低头觅食'};
 return C.mobPoses;
};
C.mobStates=id=>id==='cave-mob'?{idle:'正常',hurt:'受伤',flash:'爆炸前闪白'}:{idle:'正常',hurt:'受伤'};
C.usesEyeLight=d=>Object.hasOwn(C.eyeLayers,d.id)&&(d.id!=='mob-wither'||d.mobLook==='hydra');
C.eyeLayers={'mob-wither':110,'mob-enderman':80,'mob-ender-dragon':90,'mob-spider':80,'mob-breeze':80,'mob-phantom':90};
C.flightDefaults={
 ...Object.fromEntries(Object.entries(C.eyeLayers).map(([id,eyeLight])=>[id,{eyeLight}])),
 'mob-happy-ghast':{harness:'blue',goggles:'lowered',riders:0,riderSkin:'steve',riderArmor:'diamond',riderScale:58,mobPitch:2,mobYaw:346},
 'mob-phantom':{eyeLight:C.eyeLayers['mob-phantom'],mobPose:'stride',phase:53,mobPitch:7,mobYaw:8}
};
C.mobDefaults={...Object.fromEntries(Object.entries(C.mobFields).map(([k,v])=>[k,v[3]])),mobGlow:0,mobLight:100,mobCast:true,gazeTarget:'',mobLook:'classic',mobState:'idle',mobTint:58,mobYaw:26,mobPitch:9,headTurn:0,headNod:0,mobPose:'idle',phase:18,exposure:101,depthBlur:0,softShadow:0};
C.mobActor=d=>{
 const entry=C.mobs[d.id];
 if(!entry||!C.tex('entity/'+entry[1]))return null;
 const v={...C.mobDefaults,...C.flightDefaults[d.id],...d};
 const actor=Object.assign(C.blankActor(),{
  mob:d.id,mobLook:v.mobLook,mobBones:v.mobBones,mobState:v.mobState,mobTint:v.mobTint,pose:'calm',headTurn:v.headTurn,headNod:v.headNod,mobPose:v.mobPose,phase:v.phase,
  ...Object.fromEntries(Object.keys(C.flightDefaults[d.id]||{}).map(k=>[k,v[k]])),
  ...Object.fromEntries(Object.keys(C.mobFields).map(k=>[k,v[k]])),
  mobGlow:v.mobGlow,mobLight:v.mobLight,...(v.mobCast===false?{shadow:0}:{}),
  paintFile:v.paintFile,faceParts:v.faceParts,mobShape:v.mobShape,
  yaw:v.mobYaw,pitch:v.mobPitch,exposure:v.exposure,rim:12,rimWidth:2,perspective:0
 });
 return actor;
};
C.mobScreenMarks=d=>{
 const actor=C.mobActor(d);if(!actor)return {};
 actor.mobHandles=true;
 const sprite=C.actorRender(actor,256,{...C.defaultLight,skipProjection:true});
 const angle=d.angle*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
 const pos=(pt,fallback)=>{
  const [x,y]=pt||fallback,u=(x-sprite.w/2)*d.width/sprite.w*(d.flip?-1:1),v=(y-sprite.h/2)*d.width/sprite.w;
  return [d.x+c*u-s*v,d.y+s*u+c*v];
 };
 const joint=name=>sprite.anchors[Object.keys(sprite.anchors).find(k=>k.startsWith('joint:'+name+':'))];
 const w=sprite.w,h=sprite.h;
 return {center:pos(joint('body'),[w/2,h*.46]),head:pos(null,[w/2,0]),feet:pos(null,[w/2,h]),
  face:pos(joint('head'),[w/2,.2*h]),right:pos(joint('rightArm'),[w*.21,h*.45]),left:pos(joint('leftArm'),[w*.79,h*.45])};
};
// Grounded species get an independent ground switch. Authored template
// positions can depict a midair subject, so keep those as placed.
C.mobGroundDefault=id=>!['air','water'].includes(C.mobGroup[id])&&
 !['mob-ender-dragon','mob-wither'].includes(id);
C.defaultMobGround=layer=>{
 if(C.byLabel[layer.id]?.type==='mob'&&layer.mobGround==null)
  layer.mobGround=!layer.bind&&layer.mobCast!==false&&C.mobGroundDefault(layer.id);
};
C.mobSprite=(d,width,light=C.defaultLight,mode='',interactive=false)=>{
 const actor=C.mobActor(d);if(!actor)return null;
 if(mode){
  actor.mobFeet=true;
  // The compositor mirrors the image after rasterisation. Reflect the
  // projection ray as well, so the sun stays on the same side of the scene.
  if(mode==='cast'&&d.flip){
   const [x,y,z]=light.castDir||light.dir,t=actor.pitch*Math.PI/180;
   const castDir=light.castDir?[-x,y,z]:[-x,y*Math.cos(t)+z*Math.sin(t),z*Math.cos(t)-y*Math.sin(t)];
   light={...light,castDir};
  }
 }
 // Tall mobs need fewer samples per model unit. Tiny figures still get
 // enough resolution for the head, feet and one-texel accessories.
 const factor={'mob-ender-dragon':.28,'mob-tadpole':5,'mob-endermite':5,'mob-silverfish':3.6,'mob-cod':4,'mob-pufferfish':4.5,'mob-salmon':2.5,'mob-bat':3,'mob-tropical-fish':4,'mob-axolotl':2.4,'mob-allay':4,'mob-vex':4,'mob-parrot':3.7,'mob-ravager':1.1,'mob-sniffer':1.05,'mob-camel':1.2,'mob-camel-husk':1.2,'mob-phantom':1.14,'mob-happy-ghast':2.54,'mob-warden':1.2,'mob-iron-golem':1.28,'mob-spider':1,'mob-bee':2.2,'mob-magma':4,'mob-villager':2.3,'mob-enderman':2.5,'mob-wither':1.08,'mob-slime':4,hen:3.3,'mob-pig':1.9}[d.id]||2;
 const nominal=C.clamp(Math.round(width*factor),d.id==='mob-ender-dragon'?40:138,d.id==='mob-slime'?3360:1910);
 // Reuse the full sprite on translation. Only a cache miss (pose change,
 // point light or scale) needs a smaller raster while a control is held.
 return C.actorRender(actor,interactive?Math.min(nominal,416):nominal,
  {...light,skipProjection:mode!=='cast'},interactive);
};
C.mobImage=(d,width,light)=>C.mobSprite(d,width,light)?.img||null;
// Freeze the chosen reaction in a single frame. Operate on the lit pixels
// before the sprite is composited so a flash never washes out the background.
C.mobReaction=(a,rgba)=>{
 const flash=a.mobState==='flash'&&a.mob==='cave-mob';
 if(!flash&&a.mobState!=='hurt')return;
 const strength=C.clamp((a.mobTint??58)/100,0,1);
 const r=flash?255:245,g=flash?255:31,b=flash?255:22;
 for(let i=0;i<rgba.length;i+=4)if(rgba[i+3]){
  rgba[i]+=(r-rgba[i])*strength;
  rgba[i+1]+=(g-rgba[i+1])*strength;
  rgba[i+2]+=(b-rgba[i+2])*strength;
 }
};
const tackCache=new WeakMap();
C.mobTexture=(key,look)=>{
 const src=C.tex('entity/'+(looks[key]?.[look]?.[1]||C.mobs[key][1]))||C.tex('entity/'+C.mobs[key][1]);
 if(key==='mob-wither'&&src&&Object.hasOwn(spectres,look))return spectre(src,look);
 if(key==='mob-horse'&&look==='frostbound'&&src){
  const trim=C.tex('entity/horse/frostbound_tack');
  if(trim){
   if(tackCache.get(src)?.trim!==trim)tackCache.set(src,{trim,paint:C.paintBitmap(src,trim.image)});
   return tackCache.get(src).paint;
  }
 }
 return key==='mob-tropical-fish'?C.fishSkin(src,look==='b'):src;
};
C.mobGeometry=(a,view,part,emitBox,passengers,anchors={},probe)=>{
 const key=a.mob,family=C.mobFamily[key],src=C.skinSurface(a,C.mobTexture(key,a.mobLook));
 const id=({squid:'mob-squid',spider:'mob-spider',bovine:'mob-cow',villager:'mob-villager',evoker:'mob-evoker',zombie:'mob-zombie',skeleton:'mob-skeleton'})[family]||key;
 if(id==='cave-mob'&&a.mobState==='flash'){
  // Model the wider silhouette in 3D, including the feet and turned head.
  const camera=view;
  view=([x,y,z])=>camera([x*1.24,y*1.12,z*1.24]);
 }
 const clock=a.phase*Math.PI/50;
 const run=a.mobPose==='dash',swing=Math.sin(clock)*(run?40:a.mobPose==='stride'?23:0);
 const roar=a.mobPose==='roar',graze=a.mobPose==='graze';
 const gaze=[a.headNod+(graze?39+12*Math.sin(clock):roar?-18:0),a.headTurn+(a.mobPose==='look'?47:0),0];
 if(id==='mob-slime'&&a.mobPose==='bounce'){
  const base=view,h=1+Math.sin(clock)*.3,r=1/Math.sqrt(h);
  view=([x,y,z])=>base([x*r,y*h,z*r]);
 }
 const {root,joint,branch,place:box,side,legKey,resize}=C.mobSkeleton(a,view,part,emitBox,anchors,probe);
 const cube=(bone,mid,sz,u,v,option={})=>box(bone,mid,sz,src,u,v,option);
 function limb(at,angle,size,u,v,mirror=false,name=legKey(at[0],at[2])){
  cube(joint(at,[angle,0,0],name),[0,-size[1]/2,0],size,u,v,{mirror});
 }
 const rig={a,root,id,src,clock,swing,gaze,joint,cube,limb,part:branch,box,passengers,side,legKey,family,species:C.mobSpecies[key]};
 if(C.wildGeometry?.(rig)||C.extraMobGeometry(rig))return;
 if(id==='cave-mob'){
  cube(joint([0,18,0],gaze,'head'),[0,4,0],[8,8,8],0,0);
  cube(root,[0,12,0],[8,12,4],16,16);
  for(const x of [-1,1])for(const z of [-1,1])limb([2*x,6,4*z],x*z*swing,[4,6,4],0,16,x<0);
 }else if(id==='hen'){
  const head=joint([0,9,4],gaze,'head');
  cube(head,[0,2,1],[4,6,3],0,0);
  if(a.mobLook==='cold'){
   cube(head,[0,5.5,.6],[6,3,4],44,0);
   cube(head,[0,4,1],[4,4,3],50,25,{pad:.1});
  }
  cube(head,[0,2,3.5],[4,2,2],14,0);
  cube(head,[0,0,3.5],[2,2,2],14,4);
  if(a.mobLook==='cold')cube(head,[0,.6,2.75],[5,3,0.1],0,0,{tiles:{side:[38,14,5,3]},faces:['front','back']});
  cube(joint([0,6,0],[90,0,0],'torso'),[0,0,0],[6,8,6],0,9);
  for(const x of [-1,1]){
   cube(joint([3*x,8,0],[0,0,run?x*66:0],side(x,'Wing')),[x*.5,-2,0],[1,4,6],24,13,{mirror:x<0});
   // The vanilla atlas encodes a single line on the back of the leg box.
   // Keep that texel visible from the front when back faces are culled.
   const leg=joint([1.5*x,5,-.2],[x*swing,0,0],side(x,'Leg'));
   cube(leg,[0,-2.45,0],[.6,4.9,.6],0,0,{tiles:{side:[36,3,1,5]}});
   cube(leg,[0,-4.91,.9],[3,.18,3],0,0,{tiles:{side:[32,0,3,3]}});
  }
 }else if(id==='mob-pig'){
  const head=joint([0,12,8],gaze,'head');
  cube(head,[0,0,2],[8,8,8],0,0);
  cube(head,[0,-1.5,6.5],[4,3,1],16,16);
  const body=joint([0,10,0],[90,0,0],'torso');
  cube(body,[0,0,0],[10,16,8],28,8);
  if(a.mobLook==='cold')cube(body,[0,0,0],[10,16,8],28,32,{pad:.5});
  for(const x of [-1,1])for(const z of [-1,1])limb([3*x,6,5*z],swing*x*z,[4,6,4],0,16,x<0);
 }else if(id==='mob-slime'){
  const body=joint([0,4,0],gaze,'head');
  cube(body,[0,0,0],[6,6,6],0,16);
  cube(body,[-2,1,2.78],[2,2,2],32,0);
  cube(body,[2,1,2.78],[2,2,2],32,4);
  cube(body,[0,-1.5,3.2],[1,1,1],32,8);
  cube(body,[0,0,0],[8,8,8],0,0);
 }else if(id==='mob-wither'&&a.mobLook==='hydra'){
  // A branching rig for a wide still. Each head swivels about its own
  // collar, including when a whole neck is moved or mirrored.
  const base=joint([0,8,0],[0,swing*.16,0],'spine');
  const solid=(bone,at,size,col,power=0)=>box(bone,at,size,C.swatch(col),0,0,{repeat:true,luminous:power});
  solid(base,[0,4,0],[15,17,11],'#08373c');
  solid(base,[0,11,-1],[24,10,8],'#0f5553');
  const branchHead=(sign,i,x,y,z,reach,lean,tilt)=>{
   const start=i===3?7:i===2?13:15,dx=x*sign,dy=y-start;
   const len=Math.hypot(dx,dy),roll=-Math.atan2(dx,dy)*180/Math.PI;
   const neck=branch(base,[0,start,z],[0,0,roll],sign?side(sign,'Neck',i):'neck');
   const count=Math.ceil(len/4);
   for(let j=0;j<count;j++){
    const w=6.2-1.9*j/count,section=len/count;
    solid(neck,[0,section*(j+.5),0],[w,section+.12,w],j%2?'#075a55':'#0b4243');
    solid(neck,[0,section*(j+.74),-.2],[w+.4,section*.21,w+.25],'#176962');
   }
   const nod=gaze[0]+lean+Math.sin(clock+sign*i)*swing*.19;
   const skull=branch(neck,[0,len,0],[nod,gaze[1]-sign*12,-roll+tilt*sign],sign?side(sign,'HeadSide',i):'head');
   const frame=resize(skull,reach);
   cube(frame,[0,4,0],[8,8,8],0,0);
   solid(frame,[0,2.94,4.05],[8.17,4.1,.45],'#061931');
   solid(frame,[0,1.21,3.8],[8.48,1.05,2.34],'#047573');
   for(const s of [-1,1])solid(frame,[s*1.9,3.41,4.41],[1.65,.97,.25],'#ff0646',a.eyeLight??110);
  };
  branchHead(0,0,0,31,0,.98,8,0);
  for(const sign of [-1,1]){
   branchHead(sign,1,11,25.6,-1,.93,9,7);
   branchHead(sign,2,21,17.8,2,1.18,6,12);
   branchHead(sign,3,22,6.6,4,.83,1,4);
  }
 }else if(id==='mob-wither'){
  cube(root,[0,20,0],[20,3,3],0,16);
  const trunk=joint([0,19,0],[run?-22+Math.sin(clock)*9:16+Math.sin(clock)*12,swing,0],'spine');
  cube(trunk,[0,-5,0],[3,10,3],0,22);
  for(const k of [0,1,2])cube(trunk,[0,-1-k*3,0],[11,2,2],24,22);
  cube(branch(trunk,[0,-10,0],[-43,0,0],'tail'),[0,-3,0],[3,6,3],12,22);
  cube(joint([0,21.5,0],gaze,'head'),[0,4,0],[8,8,8],0,0);
  for(const x of [-1,1])cube(joint([x*8,21.5,0],[gaze[0],gaze[1]*.45+(run?4:21)*x+swing*.7,0],side(x,'HeadSide')),[0,3,0],[6,6,6],32,0);
 }else if(id==='mob-blaze'){
  cube(joint([0,21,0],gaze,'head'),[0,4,0],[8,8,8],0,0);
  for(let i=0;i<12;i++){
   const tier=i>>2,r=9-tier*2+(run?2.6:0),t=(clock+(run?1.08:a.mobPose==='stride'?.6:0))*(tier===1?-1:1)+i*Math.PI/2+tier*.92;
   cube(joint([Math.cos(t)*r,20-tier*7+Math.sin(t*2)*1.2,Math.sin(t)*r],[swing*Math.cos(t),0,swing*Math.sin(t)],'blade'+(i+1)),[0,0,0],[2,8,2],0,16);
  }
 }else{
  const tall=id==='mob-enderman',thin=id.includes('skeleton')||tall;
  const arm=thin?2:4,len=tall?30:12;
  const head=joint([0,len+12,0],gaze,'head'),center=[0,4,0],size=[8,8,8];
  cube(head,center,size,0,0);
  if(tall){
   // The open area below the eyes is filled by the separate jaw layer.
   cube(head,roar?[0,1.7,0]:center,size,0,16,{pad:.016});
   const eyes=C.tex('entity/enderman/enderman_eyes');
   if(eyes&&a.eyeLight>0)box(head,center,size,eyes,0,0,{pad:.035,luminous:a.eyeLight});
  }else if(id==='mob-zombie')cube(head,center,size,32,0,{pad:.4});
  cube(root,[0,len+6,0],[8,12,4],tall?32:16,16);
  for(const x of [-1,1]){
   const raise=a.mobPose==='raise'?-142+x*17*Math.sin(clock):id==='mob-zombie'||id==='mob-husk'?-84+swing*.18*x:roar?-26:swing*x;
   limb([x*(4+arm/2),len+12,0],raise,[arm,len,arm],tall?56:40,tall?0:16,x>0,side(x,'Arm'));
   limb([2*x,len,0],-swing*x,[arm,len,arm],tall?56:0,tall?0:16,x>0,side(x,'Leg'));
  }
 }
};
})();
