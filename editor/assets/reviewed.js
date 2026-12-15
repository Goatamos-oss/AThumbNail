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
  // 左臂像一块大色板，右侧面具和前臂挤在一起。收窄双臂并重新分离面部与手部。
  adjust(0,{headScale:102,perspective:32,size:800,y:966,x:169,yaw:39,pitch:0,faceExposure:156},{head:[3,-12,0],ra:[-63,2,-9]},{armWidth:100,scale:122,brightness:146});
  adjust(1,{perspective:30,size:798,y:947,x:1125,pitch:0,faceExposure:135},{ra:[-73,7,-6],head:[3,-12,-1]},{armWidth:100,scale:111},{scale:79});
  light(3,{opacity:78});break;
 case 'SH006':
  // 两人的手压在胸口，蓝侧前臂过于抢眼。放平蓝侧双肩并重新控制双手高度。
  adjust(0,{pitch:1,headScale:100,perspective:26,rotation:0,x:291,y:972,size:841},{ra:[-58,13,-9],la:[-7,0,5],head:[3,-21,0]},{scale:123,brightness:124,halo:116});
  adjust(1,{pitch:3,headScale:99,perspective:28,rotation:0,x:1013,y:992,size:846},{ra:[-67,24,-5],la:[-18,4,9]},{scale:94,halo:131,brightness:122});
  light(2,{opacity:83});break;
 case 'SH030':
  // 左边抬臂遮住半张脸，右侧盾牌吃掉身体。放低前臂并缩小前景遮挡。
  adjust(0,{pitch:3,yaw:25,headScale:96,perspective:22,x:272,y:1004,size:845,faceExposure:158},{ra:[-58,9,-8],la:[-25,7,2],head:[-1,-9,-3]},{armWidth:98,scale:102});
  adjust(1,{yaw:351,rotation:0,perspective:26,x:993,faceExposure:114},{la:[-43,5,22]},{scale:95},{scale:109});break;
 case 'T016':
  // 右侧人物仰头过度、头大且前倾，左手道具太靠近脸。校平视线，缩小头部并放松肩线。
  adjust(0,{headScale:100,pitch:-1,perspective:25,rotation:0,yaw:16,x:284,size:838,y:961,exposure:127},{la:[-12,1,9],ra:[-33,-7,-9]},{armWidth:99,scale:130});
  adjust(1,{headScale:98,size:821,y:936,x:1020,yaw:345,pitch:4,perspective:24,rotation:-1},{head:[1,6,5],la:[-65,13,12],ra:[-15,-10,-2]},{scale:76},{scale:81});break;
 case 'P001':
  // 两侧前臂粗细不一，碰撞点被宽色块盖住。统一头身和手臂，保留交点。
  adjust(0,{headScale:100,perspective:42,size:1100,y:1198},{},{armWidth:99,scale:80,profileWidth:79});
  adjust(1,{headScale:100,perspective:42,pitch:-16.4,y:1199},{},{armWidth:99,scale:78,profileWidth:79});break;
 case 'T005':
  // 前景手臂宽达标准的 148%，头顶被裁掉，近大远小太强。调回常规手臂并后撤前景。
  adjust(0,{headScale:100,perspective:54,pitch:7,size:933,y:966,x:1103,rotation:0},{head:[-12,-6,0],la:[-6,-4,71]},{armWidth:100},{armWidth:100,scale:83});
  adjust(1,{headScale:100,rotation:0,x:460,perspective:47,y:622,size:560},{ra:[-21,-37,-54]},{scale:96},{scale:120});break;
 case 'T028':
  // 左侧头盔遮掉面部，右侧几乎站直，起跳感弱。转头露出侧脸，抬起前膝。
  adjust(0,{perspective:39,headScale:100,yaw:119,x:264,pitch:-5,exposure:99},{head:[-4,-23,5],ra:[-79,12,-21],rl:[-38,0,-4],ll:[33,3,1]},{scale:97});
  adjust(1,{pitch:-6,yaw:319,faceExposure:139},{rl:[-48,0,5],ll:[14,0,0],ra:[-62,-6,-64]},{scale:88});break;
 case 'T034':
  // 左边更像直立迈步，右侧跳跃幅度太小，水晶过分端正。加大跨步，倾斜水晶。
  adjust(0,{yaw:114,pitch:-11,size:622,x:225,exposure:99},{head:[9,-4,-2],rl:[-43,2,1],ll:[43,0,1],la:[36,0,-6]});
  adjust(1,{headScale:100,rotation:-4,pitch:-6,size:368},{rl:[-54,4,1],ll:[43,3,1]});
  props(1,{angle:11,width:292,y:244});break;
 case 'T031':
  // 头部达到 131% 和 134%，手臂最粗 153%，俯视又放大上半身。恢复骨架比例并减弱透视。
  adjust(0,{headScale:100,perspective:49,pitch:17,lensShift:4,size:605,x:252,y:707,yaw:144},{ra:[-25,-9,-7]},{armWidth:100},{armWidth:100});
  adjust(1,{headScale:100,perspective:49,pitch:17,lensShift:-4,size:605,x:1012,y:707,yaw:217},{la:[-24,1,8]},{armWidth:100},{armWidth:100});
  crowd({pitch:27,size:84,top:39});break;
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
 case 'F027':
  // 前排的盾面盖到脸，空中人物过于平飞，主角头部贴上边。降低盾面并拉开前后景。
  adjust(0,{perspective:37,yaw:143,pitch:6,size:888,y:1001},{head:[-4,1,-4]},{scale:62});
  a.slice(1).forEach((t,i)=>{t.pitch=23;t.roll=i%2?9:-10;t.y+=5});
  crowd({size:270,spread:124,columns:7,pitch:8,shieldTurn:42,shieldBrightness:105,variation:18});break;
 case 'S003':
  // 两人背向观众、站姿僵直，手中道具比手掌大得多。改回斜侧身并增加平台俯角。
  adjust(0,{x:287,yaw:125,pitch:19,roll:10,perspective:41,rotation:0},{head:[-11,-10,1],ra:[-23,0,-6]},{scale:99});
  adjust(1,{x:974,yaw:240,pitch:19,roll:-12,perspective:41,headScale:100},{head:[-10,19,0],la:[-27,6,6]},{},{scale:86});
  props(0,{tilt:29,brightness:113});props(1,{tilt:29});crowd({gap:111,variation:14,pitch:24});break;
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
 case 'F047':
  // 围观人群像一堵竖墙，主角正面过于明亮。提高俯拍角并向中心收拢外圈。
  adjust(0,{pitch:41,perspective:57,yaw:15,exposure:64,headScale:100},{head:[-39,-10,0],la:[-22,5,-4]},{},{yaw:-51,scale:90});
  a.slice(1).forEach((t,i)=>{t.pitch=44;t.x=640+(t.x-640)*.98;t.y+=i<7?19:8;t.exposure=91;t.angles.head=[8,i%2?5:-4,0]});break;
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
