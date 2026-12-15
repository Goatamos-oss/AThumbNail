/* Visual review of the 50 authored studies. Work in model and camera space
   so all objects still respond to poses, skin replacement and export. */
(()=>{
'use strict';
const C=window.CoverStudio;
C.reviewTemplate=s=>{
 const a=s.actors;
 // Preserve the measured framing when adjusting proportions. The old and
 // new projections differ most for wide angle shots and tight crops.
 const weight=({F056:.39,SH006:.28,SH030:.38,T016:.61,T005:.3,T031:.7,W011:.15,W034:.15,F015:.18,T024:.18,S034:.21,J028:.22,J006:.28,J005:.23,AC003:1})[s.ref]??.42;
 const blend=(old,n,w)=>Math.round((old+(n-old)*w)*1000)/1000;
 const merge=(obj,values,k=weight)=>{
  for(const [name,v] of Object.entries(values)){
   let w=k;
   if(['armWidth','headScale','brim','capHeight','brimHeight','hatColor','disperse','disperseReach'].includes(name))w=1;
   if(name==='scale'&&['T007','P048','SH030','J010','T024'].includes(s.ref))w=.84;
   if(name==='yaw'&&Math.abs(obj[name]-v)>180)w=1;
   obj[name]=Number.isFinite(v)&&Number.isFinite(obj[name])?blend(obj[name],v,w):v;
  }
 };
 function adjust(i,fields={},bones={},r={},l={}){
  const t=a[i];if(!t)return;
  merge(t,fields);
  const joints=C.actorAngles(t);
  for(const [key,angles] of Object.entries(bones))t.angles[key]=angles.map((n,j)=>blend(joints[key][j],n,Math.max(.24,weight)));
  merge(t.hands.right,r);merge(t.hands.left,l);
 }
 const props=(i,fields)=>merge(s.labels[i],fields);
 const crowd=fields=>{merge(s.army,fields,.26);for(const k of ['rows','columns','blockCols','blockRows'])if(k in fields)s.army[k]=Math.round(s.army[k])};
 const light=(i,fields)=>merge(s.fx[i],fields,.55);
 switch(s.ref){
 case 'F056':
  // 火光越过分割线。右侧人物伸出盾臂，另一只手留在面具下方。
  Object.assign(a[0],{angles:{body:[2,-5,2],head:[3,-10,-1],ra:[-60,8,-8],la:[-9,6,5],rl:[-22,-7,-5],ll:[14,2,4]},yaw:32,pitch:1,roll:-5,x:163.42,y:959.24,size:810,headScale:102,perspective:37.49,faceExposure:147.46,offsets:{ra:[0.5,0.8,0.45]}});
  Object.assign(a[0].hands.right,{scale:145,pitch:23,yaw:4,roll:37,shine:102,profileWidth:54,armWidth:100,brightness:141});
  Object.assign(a[1],{angles:{body:[-5,5,2],head:[1,-13,-1],ra:[-57,7,-2],la:[-52,6,-1],rl:[17,0,-3],ll:[-78,14,12]},yaw:321,pitch:-2,roll:6,x:1258.62,y:962.14,size:815,perspective:36.71,faceExposure:134.39,offsets:{la:[1,2,1],ll:[1.75,1,4.3],ra:[-1,-0.95,-1.6]},shield:'#61241a'});
  Object.assign(a[1].hands.right,{scale:113,pitch:35,yaw:-5,roll:18,armWidth:100,brightness:115});
  Object.assign(a[1].hands.left,{scale:90,pitch:78,yaw:-34,roll:-161,x:0.8,z:2,shieldHeight:74,brightness:88});
  Object.assign(s.labels[0],{x:21,y:-46});
  Object.assign(s.labels[1],{x:-49,y:-53});
  Object.assign(s.fx[3],{opacity:72.15});
  Object.assign(s.duel,{cross:'left',style:'embers',left:'#fa6309',right:'#a71c2b'});
  break;
 case 'SH006':
  // 两侧不同高度的斜线和冷暖交界，前臂不遮住脸。
  Object.assign(a[0],{angles:{head:[-0.5,-26,1],ra:[-57,9,-11],la:[8,0,2],body:[4,-3,-2],rl:[15,0,-13],ll:[-28,-3,4]},yaw:29,pitch:3,x:247.52,y:1002.33,size:860,headScale:100,perspective:36.8,rotation:1.3,offsets:{ra:[-1.35,-1.2,1.85]}});
  Object.assign(a[0].hands.right,{scale:143,pitch:14,yaw:7,roll:40,shine:94,halo:93.68,profileWidth:52,brightness:106});
  Object.assign(a[1],{angles:{head:[1,-14,0],ra:[-73,2,-13],la:[-9,6,5],body:[1,3,2],rl:[-24,3,-4],ll:[21,2,10]},yaw:345,pitch:4,x:1012.79,y:1020.76,size:890,headScale:99,perspective:37.36,rotation:-1.3,offsets:{ra:[-1.6,-0.25,2.7]}});
  Object.assign(a[1].hands.right,{scale:104,pitch:43,yaw:3,roll:46,shine:81,halo:119.48,profileWidth:56,brightness:119});
  Object.assign(s.labels[0],{x:-28,y:-41});
  Object.assign(s.fx[2],{opacity:75.35});
  Object.assign(s.duel,{cross:'left',style:'frost',left:'#b10712',right:'#048bbf'});
  break;
 case 'SH030':
  // 恢复双方的盾和前后手分工。保留金发与双眼前方的空间。
  Object.assign(a[0],{angles:{body:[2,-1,-1],head:[-1,-24,1],ra:[-67,0,-1],la:[-32,-12,9]},yaw:31,pitch:2,x:253.06,y:1013.23,size:863,left:'item/shield',headScale:96,perspective:33.78,faceExposure:133.2,shieldPattern:'plain',offsets:{la:[-2,-1,-1.25]},shield:'#2b161f'});
  Object.assign(a[0].hands.right,{scale:106,pitch:28,yaw:5,roll:43,shine:109,armWidth:98,brightness:139});
  Object.assign(a[0].hands.left,{auto:false,scale:86,pitch:66,yaw:-84,roll:-145,x:0.18,y:0.3,z:0.25,brightness:43,brace:true});
  Object.assign(a[1],{angles:{head:[0,19,2],body:[2,4,1],ra:[-21,6,-22],la:[-51,4,13]},yaw:346,pitch:1,roll:1,x:1024.92,y:995.14,size:858,perspective:35.3,rotation:-1.12,faceExposure:133.22,offsets:{ra:[-1,0,0],la:[-0.8,0,0.2]}});
  Object.assign(a[1].hands.right,{scale:100,pitch:-25,yaw:46,roll:142});
  Object.assign(a[1].hands.left,{scale:120,pitch:-53,yaw:-3,roll:-68});
  Object.assign(s.duel,{style:'storm',left:'#e70819',right:'#10408c'});
  break;
 case 'T016':
  // 两人错步走动。让披风延伸至画面外侧，右侧两件道具不重叠。
  Object.assign(a[0],{pose:'run',angles:{body:[4,-3,1],head:[-3,-10,-1],ra:[-50,9,-14],la:[-14,-16,7],rl:[31,-2,-1],ll:[-38,0,9]},yaw:18,pitch:1,x:312.45,y:996.94,size:867,headScale:100,cape:'number',capeLift:60,capeSwing:41,capeText:'',capeColor:'#461909',perspective:31.24,rotation:-0.47,exposure:121.93,offsets:{ra:[-1.75,0.35,0.4]}});
  Object.assign(a[0].hands.right,{scale:153,pitch:18,yaw:10,roll:44,profileWidth:60,armWidth:99});
  Object.assign(a[0].hands.left,{scale:96,pitch:74,yaw:36,roll:2});
  Object.assign(a[1],{pose:'run',angles:{body:[4,3,-2],head:[-3,12,5],ra:[-21,5,-7],la:[-69,-5,9],rl:[-40,-2,-5],ll:[31,0,4]},yaw:341,x:1032.09,y:994.18,size:884,right:'item/netherite_axe',left:'item/golden_axe',headScale:98,cape:'number',capeLift:66,capeSwing:-42,capeText:'',capeColor:'#2e173e',perspective:30.63,rotation:-2.25,offsets:{la:[1,1.2,1.25]}});
  Object.assign(a[1].hands.right,{scale:90,pitch:-32,yaw:53,roll:161,brightness:112});
  Object.assign(a[1].hands.left,{scale:89,pitch:39,yaw:-19,roll:-56,shine:107,halo:0,facet:0,profileWidth:100,tip:0,brightness:126,tint:'#fe8b1e'});
  Object.assign(s.duel,{cross:'left',style:'nebula',left:'#aa4c06',right:'#58218b'});
  break;
 case 'P001':
  // 两侧前臂粗细不一，碰撞点被宽色块盖住。统一头身和手臂，保留交点。
  adjust(0,{headScale:100,perspective:42,size:1100,y:1198},{},{armWidth:99,scale:80,profileWidth:79});
  adjust(1,{headScale:100,perspective:42,pitch:-16.4,y:1199},{},{armWidth:99,scale:78,profileWidth:79});break;
 case 'T005':
  // 近景伸臂从画面右上引向左下，远景盾面保留完整木纹。
  Object.assign(a[0],{angles:{body:[21,2,-2.5],head:[-19,-10,0],la:[-6,-6,64],ra:[22,-11,-5],rl:[-35,0,5],ll:[58,0,2]},yaw:227,pitch:4,roll:0,x:1137.94,y:1084.23,size:1087,headScale:100,perspective:85,rotation:0.84,offsets:{la:[3.15,-3.1,-4.8],ra:[-0.4,-0.6,1.35]}});
  Object.assign(a[0].hands.right,{armWidth:100});
  Object.assign(a[0].hands.left,{scale:83,x:0.6,y:-0.6,z:1.4,profileWidth:115,armWidth:100});
  Object.assign(a[1],{angles:{body:[6,-10,1],head:[-5,-14,1],ra:[-18.9,-37.7,-54.7],la:[-30,-22,16],rl:[30,0,-5],ll:[-33,0,1]},yaw:35,pitch:4.5,x:460.41,y:657.26,size:575,headScale:100,perspective:68.7,rotation:-1.26,offsets:{ra:[-0.42,1.1,0.55],la:[-0.62,0.45,0.75]}});
  Object.assign(a[1].hands.right,{scale:94,pitch:-38,yaw:23,roll:147});
  Object.assign(a[1].hands.left,{scale:139,pitch:-64,yaw:-46,roll:-14,brightness:112});
  break;
 case 'T028':
  // 前景从肩膀到手腕向右上延伸。空中人物由对侧膝盖带动。
  Object.assign(a[0],{angles:{ra:[-76,2,1],rl:[-36,0,-6],ll:[33,0,3],head:[-3,-9,1],body:[8,7,-5],la:[8,-6,5]},yaw:119,pitch:-4,roll:1,x:265.16,size:627,headScale:100,perspective:47.12,exposure:89.72,offsets:{ra:[-0.35,0.6,1.4]}});
  Object.assign(a[0].hands.right,{scale:98,pitch:-2,yaw:-45,roll:-34,y:0,z:1.4});
  Object.assign(a[1],{angles:{body:[10,3,-6],head:[-2,-2,6],ra:[-98,16,-51],la:[15,11,12],rl:[39,5,7],ll:[-51,5,7]},yaw:321,pitch:-6,x:1024.49,y:536.94,size:479,faceExposure:127.4,offsets:{ra:[-1,1,0.7],ll:[0.15,0.55,0.6]}});
  Object.assign(a[1].hands.right,{scale:88,pitch:-80,yaw:19,roll:127,x:0,y:0.75,z:1.1});
  Object.assign(a[1].hands.left,{scale:102,pitch:31,yaw:-8,roll:7});
  break;
 case 'T034':
  // 左边更像直立迈步，右侧跳跃幅度太小，水晶过分端正。加大跨步，倾斜水晶。
  adjust(0,{yaw:114,pitch:-11,size:622,x:225,exposure:99},{head:[9,-4,-2],rl:[-43,2,1],ll:[43,0,1],la:[36,0,-6]});
  adjust(1,{headScale:100,rotation:-4,pitch:-6,size:368},{rl:[-54,4,1],ll:[43,3,1]});
  props(1,{angle:11,width:292,y:244});break;
 case 'T031':
  // 同一俯拍石台。用帽沿、肩线、手腕与脚底的投影分别校准两人，保持窄臂原宽。
  Object.assign(a[0],{angles:{head:[13.68,9.73,3.38],ra:[-25.77,5.78,-0.53],la:[-8.41,0.18,11.41],body:[0,0,0],rl:[0,0,0],ll:[0,0,0]},offsets:{body:[0,0,0],rl:[0,2.68,0],ll:[0,2.68,0],ra:[-0.32,-0.47,-0.04],la:[0.07,0.48,0.01],head:[0.06,0.25,0.09]},yaw:160.69,roll:1.95,pitch:30.72,x:314.64,y:713.9,size:675.11,headScale:105.85,lensShift:18.34,perspective:73.44,rotation:0,brim:0,brimHeight:4.6,capHeight:0,exposure:118,slim:true});
  Object.assign(a[0].hands.right,{auto:false,scale:126,pitch:9.28,yaw:5.17,roll:-31.61,x:-0.19,y:-0.99,z:0.97,glint:true,shine:149,halo:19,depth:70,facet:26.71,edgeLight:39,profileWidth:79.63,tip:27,armWidth:100,twist:-13.54,brightness:88,ownTint:true,tint:'#8d0aea'});
  Object.assign(a[0].hands.left,{armWidth:100,twist:5.8});
  Object.assign(a[1],{angles:{head:[8.61,-9.11,-5.3],la:[-28.3,-5.2,-1.67],ra:[-9.46,-0.44,-9.04],body:[0,0,0],rl:[0,0,0],ll:[0,0,0]},offsets:{body:[0,0,0],rl:[0,2.68,0],ll:[0,2.68,0],ra:[-0.42,0.21,-0.44],la:[-0.15,-1.26,-0.38],head:[-0.42,-0.06,-0.39]},yaw:205.96,roll:-2.38,pitch:25.99,x:980.6,y:709.63,size:672.96,headScale:105.86,lensShift:-15.94,perspective:76.59,rotation:0,brim:0.12,brimHeight:4.34,capHeight:0,exposure:106,slim:true});
  Object.assign(a[1].hands.left,{auto:false,scale:126,pitch:6.24,yaw:-6.88,roll:32.56,x:0.65,y:-0.61,z:0.98,glint:true,shine:149,halo:19,depth:70,facet:25.47,edgeLight:43,profileWidth:77.37,tip:22,armWidth:100,twist:12.86,brightness:88,ownTint:true,tint:'#8d0aea'});
  Object.assign(a[1].hands.right,{armWidth:100,twist:-6.21});
  Object.assign(s.light,{shadowSoft:0,lowerFade:92,shadowDepth:97,shadowLength:77,bloom:8,contrast:103,ambient:91});
  Object.assign(s.army,{saturation:69,exposure:58,lowerShade:61,y:-349,bottom:413,top:42,rows:15,columns:59,size:114,visor:62,farScale:110,fade:27,spread:90,perspective:30,mask:{mode:'edge',points:[[0,372],[1280,372]],enabled:true,invert:false}});
  break;
 case 'MP011':
  // 两侧头盔被画框裁得过深，交叉物比原图粗，脸只剩一条边。收镜、转脸、降低前景占比。
  adjust(0,{perspective:29,headScale:99,yaw:60,x:237,size:931,y:1007,pitch:-7},{head:[6,-10,2]},{scale:92,profileWidth:78});
  adjust(1,{perspective:29,headScale:99,yaw:301,x:1073,size:931,y:1007,pitch:-7},{head:[6,-10,2]},{scale:94,profileWidth:78});break;
 case 'S001':
  // 方阵前排太大，路面消失，排线没有收向城门。缩小前排并收紧队伍纵深。
  adjust(0,{perspective:61,lensShift:7,pitch:19,size:566,x:247});crowd({size:89,blockCols:8,spread:110,top:215,bottom:619,pitch:28,farScale:79,fade:24});break;
 case 'F001':
  // 紫色队伍近排高，主体右手角度过平。缩小近排并重放主角视线与手腕。
  adjust(0,{pitch:16,perspective:57,lensShift:6,x:273},{head:[4,23,0]},{scale:97,roll:a[0].hands.right.roll+6});
  crowd({size:80,blockCols:8,top:246,bottom:619,pitch:15,fade:42});break;
 case 'W011':
  // 边缘两人的头部被广角拉扯，披风占据右侧过多。四人统一焦距，压回两端。
  [448,822,168,1122].forEach((x,i)=>adjust(i,{x,perspective:56,lensShift:i%2?-6:6,headScale:100,pitch:20},{},{},{scale:i===1||i===3?124:100}));
  crowd({size:58,spread:85,pitch:25});break;
 case 'F014':
  // 三人头小，左右像贴在主角肩上，后排过密。还原头部尺寸并拉开侧翼。
  adjust(0,{headScale:100,perspective:43,rotation:0,pitch:-8,size:544,faceExposure:144});
  adjust(1,{x:409,size:490,yaw:325,pitch:-9,headScale:100,rotation:0},{head:[-6,4,0]});
  adjust(2,{x:867,size:486,yaw:37,pitch:-9,headScale:100},{head:[-4,-7,0]});
  crowd({size:125,fade:30,scatter:53,spread:111});break;
 case 'F017':
  // 盾牌朝内，主体向左歪，左右队列像平墙。摆正身体并降低前排，拉开两翼。
  adjust(0,{yaw:354,rotation:0,perspective:51,pitch:-8,y:679},{la:[-35,4,12]},{scale:76},{scale:112});crowd({size:133,fade:31,spread:111,scatter:53,bank:185});break;
 case 'S003':
  // 由石砖台面的两条内边线反推透视，两队留出同一条向远处收窄的中路。
  Object.assign(a[0],{name:'SpokeIsHere',angles:{body:[3.41,2.77,-3.79],head:[4.39,25.24,1.94],ra:[-17.62,-2.79,-11.93],la:[-7.86,2.9,8.74],rl:[0,0,0],ll:[0,0,0]},yaw:147.92,pitch:34.55,roll:0.73,x:320.04,y:668.73,size:493.69,rim:8,headScale:112.8,perspective:69.45,lensShift:25.51,rotation:-0.7,exposure:137,contrast:104,saturation:144,offsets:{head:[0.08,0.26,0.16],body:[0,0,0],ra:[0.5,0.24,0.11],la:[0.09,-0.24,-0.26],rl:[0,0,0],ll:[0,0,0]}});
  Object.assign(a[0].hands.right,{scale:98,pitch:168,yaw:179,roll:31,x:-1.16,y:-0.43,z:3.95,shine:140,halo:11,gradient:39,endTint:'#df27dc',tip:6,armWidth:107,twist:4.9,brightness:88,tint:'#fd06ec'});
  Object.assign(a[1],{name:'ClownPierce',angles:{body:[-0.86,-9.8,0.82],head:[7.63,-16.89,-6.08],la:[-19.85,-19.04,12.17],ra:[-11.91,-1.32,-7.69],rl:[0,0,0],ll:[0,0,0]},yaw:214.55,pitch:28.39,roll:-2.38,x:955.87,y:667.55,size:478.02,rim:8,headScale:113.72,perspective:86,lensShift:-23.79,exposure:130,contrast:100,saturation:104,offsets:{head:[0,0.16,0.15],body:[0,0,0],ra:[-0.13,0.04,-0.16],la:[-0.06,-0.17,-0.1],rl:[0,0,0],ll:[0,0,0]}});
  Object.assign(a[1].hands.left,{scale:99.7,pitch:-10.76,yaw:60.97,roll:18.54,x:-0.77,y:-1.53,z:-1.33,shine:119,halo:14,depth:107,gradient:68,endTint:'#0cefe9',profileWidth:79,tip:55,armWidth:106,twist:-5,brightness:112,tint:'#082cd7'});
  Object.assign(s.labels[0],{width:744.16,angle:-4.43,rise:4,standU:0.83,standV:0.66,azimuth:10.75,tilt:25.25,convergence:18.58,brightness:96});
  Object.assign(s.labels[1],{flip:true,width:744.17,angle:4.53,span:3,depth:3,rise:4,standU:0.83,standV:0.66,azimuth:11,tilt:25.25,convergence:18.52,brightness:100});
  Object.assign(s.fx[0],{color:'#77daff',x:756,y:349,width:174,opacity:50});
  Object.assign(s.fx[1],{color:'#d763fa',y:52,width:970,opacity:32});
  Object.assign(s.light,{fill:'#dabcff',cool:18,shadowMode:'cast',shadowColor:'#1b1921',shadow:42,shadowSoft:0,shadowDepth:67,shadowLength:62,contact:16,angle:150,ambient:77,key:47,saturation:102,contrast:99,tint:'#faf5ff',bloom:3});
  Object.assign(s.army,{y:4,top:170,pitch:34,rows:59,columns:176,size:89,bank:-5,glintAmount:20,direction:180,gap:186,farScale:109,exposure:92,saturation:84,fade:30,spread:92,perspective:98,variation:12,secondGlintAmount:45});
  break;
 case 'S012':
  // 火把高过眼睛，前排路人挡住主角腿部。降低右臂、减小手持物并下移第一排。
  adjust(0,{pitch:-4,headScale:100,perspective:36,size:571,x:621},{ra:[-78,-18,-11]},{scale:85});
  a.slice(1).forEach(t=>{t.y+=8;t.headScale=100});crowd({size:120,bank:178,fade:40,bottom:650});break;
 case 'J007':
  // 左侧物件太高太大，双手不在一条动作线上。调低左右手并给主体留出轮廓间隙。
  adjust(0,{perspective:39,lensShift:-5,pitch:-7,rotation:0,x:657,size:558},{ra:[-21,12,-7],la:[-21,-16,-3]},{scale:80},{scale:94});
  crowd({size:120,spread:112,scatter:58,fade:28,bank:190});break;
 case 'T046':
  // 三个角色肩线太平，空中生物挤成横排。调开手臂和站位，错开飞行高度。
  adjust(0,{pitch:1,yaw:5,headScale:100,size:488},{ra:[-17,4,-11]});
  adjust(1,{x:367,yaw:3,pitch:-1},{ra:[-27,-9,-18]},{scale:104});
  adjust(2,{x:905,yaw:356,pitch:0,headScale:100},{ra:[-40,-7,-9]},{scale:94});
  [156,222,139,122].forEach((y,i)=>props(i,{y}));crowd({size:111,pitch:6,variation:8});break;
 case 'P006':
  // 人物头部过窄，脚底与平台边缘有偏差。略转头并调整站位和视距。
  adjust(0,{yaw:118,pitch:3,perspective:46,x:217,size:543},{head:[-1,12,0]},{scale:100});break;
 case 'W034':
  // 左侧道具形体抢眼，右侧侧面过宽。拉长焦距并收窄两手的投影。
  adjust(0,{perspective:66,lensShift:17,pitch:-9,size:515,x:274},{},{scale:89},{scale:109,yaw:-12});break;
 case 'F003':
  // 头盔像在水平看墙，缺少仰视城堡的姿态。调整抬头角、侧身与视距。
  adjust(0,{yaw:122,pitch:-14,perspective:34,x:195,roll:-5,rotation:-2},{head:[-17,14,5],ra:[-18,-1,-5]},{scale:93,brightness:128});break;
 case 'W028':
  // 背影略宽，道具发白，远景雾气较薄。收肩、降低局部高光并加厚雾层。
  adjust(0,{headScale:100,perspective:39,pitch:-10,yaw:135},{ra:[-18,6,-4]},{brightness:139,scale:95});light(0,{opacity:64});break;
 case 'P010':
  // 灯笼像一整块方灯，皇冠太小，角色身体歪斜。收灯笼、放平姿态并恢复头部比例。
  adjust(0,{roll:-7,perspective:42,headScale:100,size:476,x:273,rotation:-1},{head:[-11,-8,-9],ra:[-65,4,-7]},{scale:94,brightness:152,roll:-99});break;
 case 'S005':
  // 肩膀离脸太近，左侧轮廓太直，底部雾感不足。调整转身、右臂和雾层。
  adjust(0,{yaw:115,pitch:-8,perspective:42,rotation:0,x:195,roll:-8},{head:[-5,11,-3],ra:[-14,4,0]},{scale:101,brightness:115});light(1,{opacity:73});break;
 case 'J006':
  // 左手方块大到贴边，两只手不在同一个台面。缩小近侧方块，收回肩线并对齐手腕。
  adjust(0,{x:307,y:998,yaw:9,perspective:28,rotation:1},{ra:[-39,8,-7],la:[-34,10,4]},{scale:95,roll:10,brightness:80},{scale:90,roll:-4,brightness:78});break;
 case 'P003':
  // 井口是俯拍，人物却近似直立侧拍，头顶太窄。侧转躯干并抬高观察角。
  adjust(0,{pitch:59,perspective:78,headScale:100,rotation:1,x:274,size:502,roll:10},{head:[9,-15,2],ra:[-40,-1,-13]},{scale:93,yaw:-31});break;
 case 'W007':
  // 消散区域偏短，肩部过斜，脚部太暗。拉长粒子尾部并调直朝向。
  adjust(0,{yaw:4,headScale:100,pitch:1,perspective:18,disperse:45,disperseReach:80,exposure:103,x:649},{ra:[-5,0,-3]});break;
 case 'W044':
  // 右下角人物后仰太多，手持物像短棒。减小倾斜，露出工具侧面。
  adjust(0,{yaw:246,rotation:0,roll:-3,pitch:-9,perspective:37,x:986},{head:[-16,-13,0],la:[-9,1,2]},{},{scale:78,yaw:49});break;
 case 'F015':
  // 中间人物过亮，两边跑步姿态对称得生硬。压低胸甲高光并错开前排步幅。
  adjust(0,{exposure:81,perspective:17,faceExposure:120},{},{scale:100},{scale:110});
  adjust(3,{rotation:-2,yaw:36},{rl:[-41,0,-2],ll:[33,0,3]});
  adjust(4,{rotation:3},{rl:[29,0,2],ll:[-38,0,-3]});break;
 case 'F020':
  // 背景角色的白亮盾面占比太大，人物像被漂白。缩小盾面并降低轮廓光。
  adjust(0,{perspective:48,pitch:-5},{},{scale:78});
  adjust(1,{perspective:34,lensShift:-11,rim:98},{},{scale:115},{scale:124,brightness:101,yaw:-30});break;
 case 'W025':
  // 近处紫色人物背部太宽，手持物被身体遮住。转回斜侧身，分开右臂和躯干。
  adjust(0,{yaw:141,pitch:-4,perspective:50,headScale:100,rotation:0},{ra:[-29,4,-6],la:[-10,0,4]},{scale:99});
  adjust(1,{lensShift:-6,pitch:3},{},{scale:89},{scale:98});break;
 case 'T024':
  // 前后排物件互相穿插，主角胸前的道具太粗。缩小左右前景并拉开后排。
  adjust(0,{perspective:31,pitch:7},{la:[-18,-9,2]},{scale:115},{scale:95});
  adjust(1,{x:447,yaw:17},{ra:[-43,4,-4]},{scale:89});
  adjust(2,{x:949,yaw:350});adjust(3,{},{},{scale:100},{scale:117});adjust(4,{},{},{scale:104},{scale:119});break;
 case 'J004':
  // 高台人物身体僵直，左手低垂，近景肩膀过于整齐。调整主角举臂角度和前排视线。
  adjust(0,{pitch:-19,yaw:338,rotation:0,perspective:43},{ra:[-13,4,-13],head:[12,30,-5]},{scale:86});
  adjust(2,{yaw:161,pitch:-5});adjust(3,{yaw:193,pitch:-9});break;
 case 'J005':
  // 主角盾面挡脸，台下人物头部太靠中间。缩小遮挡并增加仰视角度。
  adjust(0,{pitch:-17,perspective:49,x:637,y:357},{head:[13,34,-4]},{scale:94},{scale:129});
  adjust(2,{x:438,pitch:-7});adjust(3,{x:892,pitch:-10});break;
 case 'T001':
  // 领队人头偏小、白衣缺少帽檐，右侧队员站得过散。恢复领队特有的帽冠，向中央收拢。
  adjust(0,{headScale:100,yaw:343,pitch:-9,size:715,y:778,roll:5,capHeight:3.5,brim:.36,brimHeight:4.75,hatColor:'#fffdfd'},{head:[-7,11,1],la:[-22,4,12]},{},{scale:100,roll:-53});
  adjust(1,{x:431,rotation:3});adjust(2,{x:864,pitch:-10,headScale:100,rotation:-5,exposure:88},{},{scale:100},{scale:123});adjust(3,{headScale:100,x:209});break;
 case 'T007':
  // 右下道具占了近四分之一画面，迈步方向不清。收回前景、减弱广角并拉开双腿。
  adjust(0,{perspective:67,headScale:100,lensShift:6,pitch:-5,x:693,size:606,roll:-10},{la:[-54,-8,71],rl:[-44,0,-5],ll:[39,0,4]},{armWidth:100},{armWidth:100,scale:121,profileWidth:86,brightness:116});
  adjust(1,{perspective:48});adjust(2,{perspective:55,headScale:100});break;
 case 'TB002':
  // 旁观者都只剩头盔和后脑，外圈虚化过重。降低模糊，向上抬头并露出表情。
  adjust(0,{headScale:100,yaw:22,pitch:22,x:586},{ra:[-21,-8,-14]},{scale:90,roll:3});
  a.slice(1).forEach((t,i)=>{t.depthBlur=2.2;t.pitch=21;t.angles.head=[-25,i%2?9:-10,1];t.y+=i<5?14:0});
  light(1,{opacity:67});props(2,{x:887,y:282});break;
 case 'T012':
  // 手臂抬得过直，盾面悬在身体外侧，脚下地面太亮。回调肩肘方向和地板亮度。
  adjust(0,{yaw:340,headScale:100,pitch:4,perspective:22,size:551},{ra:[-89,-25,-24],la:[-9,-4,14]},{scale:100},{scale:99,roll:-111});props(1,{brightness:65});break;
 case 'T085':
  // 左右两格的手持物相差过大，右侧冠顶贴标题。减小前景，恢复平视的头肩关系。
  adjust(0,{pitch:-3,perspective:20,yaw:33},{ra:[-6,-9,-2]},{scale:87,roll:19});
  adjust(1,{pitch:3,headScale:100,yaw:38,size:599,perspective:21},{head:[2,-31,-1]},{scale:124,brightness:158});props(1,{width:527,x:975});break;
 case 'T094':
  // 右侧手持物几乎只剩一条线，底部像素字过高。重设右手展示角度并缩短字行。
  adjust(0,{yaw:356,pitch:2,headScale:100,perspective:18},{},{scale:85,brightness:194});
  adjust(1,{yaw:30,pitch:2,perspective:18},{ra:[-4,1,1]},{scale:85,yaw:15,roll:-9});
  props(0,{width:477,y:663});props(1,{width:486,y:663});break;
 case 'T074':
  // 蓝色辉光盖过主体手部，身体过正，标题离底边太近。降低光团、侧转肩膀并上移标题。
  adjust(0,{yaw:344,perspective:23,rotation:-2,roll:3},{ra:[-6,-12,-2]},{scale:73,brightness:157,halo:36});
  props(1,{y:605,width:1284});light(1,{opacity:32});break;
 case 'S034':
  // 左侧人物手中方块被画面裁掉，物品栏外框略偏。主体右移并恢复平直站姿。
  adjust(0,{headScale:100,x:254,y:859,size:826,perspective:18,rotation:0,yaw:0},{head:[-1,1,0],ra:[0,0,-2]},{scale:111,roll:-2});props(0,{x:890.5,y:402.7});break;
 case 'P048':
  // 右臂被加粗到 151%，工具顶端撞上血条。恢复标准臂宽并缩小近手投影。
  adjust(0,{perspective:30,pitch:17,x:521,y:1079,size:912,rotation:0},{ra:[-84,14,1],la:[-17,11,0]},{armWidth:100,scale:119,pitch:14});
  props(1,{x:520,y:101});break;
 case 'J010':
  // 前景蓝色道具像大色块，遮住胸甲，电光交点偏上。缩短投影并调低手腕。
  adjust(0,{yaw:26,pitch:5,perspective:21,x:636},{head:[-4,-22,-1],ra:[-27,4,8]},{scale:100,crest:172,roll:-144,brightness:72});
  props(1,{brightness:94});break;
 case 'J028':
  // 问号心与经验条间距偏大，指示箭头离目标太远。下移血条和箭头，缩小间隙。
  props(0,{x:635,y:273,width:1170});props(1,{y:411});props(2,{x:1357,y:641});props(3,{x:1065,y:98,width:379});break;
 case 'MP032':
  // 主体后脑被文字盖住，左下物件太突兀。略降人物、缩小手持物并拉开标题。
  adjust(0,{yaw:194,pitch:0,perspective:37,y:1106,size:913,roll:1},{head:[-1,12,-3],la:[-9,-9,0]},{},{scale:69,brightness:68});
  props(1,{y:83,width:1114});break;
 case 'AC003':
  // 岛上角色过小且侧转，视角和脚下平台不一致。转正人物并匹配平台俯角。
  adjust(0,{x:646,y:370,yaw:7,pitch:25,perspective:21,size:304,headScale:100},{head:[-16,-7,0],ra:[-1,0,-4],la:[-1,0,4]});break;
 }
};
})();
