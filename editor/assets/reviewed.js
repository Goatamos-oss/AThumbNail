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
  // FlameFrags 越过白线，ClownPierce 斜持木盾。两边底部的雾随分界线移动。
  Object.assign(a[0],{angles:{body:[3.27,-6.86,5.72],head:[-9.07,0.64,-11.23],ra:[-71.31,16.49,-23.21],la:[-13,8,-1],rl:[-46,-10,-16],ll:[23,6,15]},yaw:19.61,pitch:7.26,roll:-3.36,x:209.33,y:847.68,size:714.09,right:'item/iron_sword',rim:36,headScale:114.77,brimDepth:1,perspective:6,lensShift:0.03,rimColor:'#fc9e34',exposure:134,faceExposure:127,contrast:92,saturation:108,offsets:{ra:[0.61,0.25,0.72],head:[0.26,-0.52,0.07],la:[-1,-0.7,-2.2]}});
  Object.assign(a[0].hands.right,{scale:149.85,pitch:31.96,yaw:13.36,roll:68.07,x:1.24,y:-0.22,z:1.38,shine:157,halo:54,depth:93,facet:-40,edgeLight:56,gradient:99,endTint:'#ffad21',profileWidth:49,tip:117,armWidth:116,twist:30,brightness:132,tint:'#e7b894'});
  Object.assign(a[0].hands.left,{twist:3});
  Object.assign(a[1],{angles:{body:[-4.04,5.66,10.54],head:[3.75,-17.04,-8.24],la:[-49.87,25.03,-33.52],ra:[-84.95,-31.68,23.16],ll:[26,0,-20],rl:[-29,0,13]},yaw:331.45,pitch:1.76,roll:7.14,x:1041.78,y:931.43,size:794.24,rim:41,headScale:96.65,perspective:35.35,lensShift:-0.01,rimWidth:4.5,rimColor:'#ffc9cd',exposure:115,faceExposure:108,contrast:103,saturation:103,shieldPattern:'wood',offsets:{la:[-3,0.02,-1.27],ra:[-1.57,1.22,-1.14],head:[-0.31,0.23,-0.24],ll:[-0.3,-0.6,0.12]},shield:'#732425'});
  Object.assign(a[1].hands.right,{scale:135.94,pitch:70.66,yaw:47.36,roll:67.52,x:-0.32,y:-1.16,z:-0.62,shine:49,halo:22,depth:80,facet:-22,edgeLight:45,gradient:84,endTint:'#fff4d5',tip:38,armWidth:100,twist:-81,brightness:110,tint:'#290d15'});
  Object.assign(a[1].hands.left,{scale:108.03,pitch:107.76,yaw:-29.62,roll:-203.16,x:-1.4,y:-3.92,z:5.58,profileWidth:81,shieldHeight:101.91,twist:-54,brightness:68});
  Object.assign(s.labels[0],{x:5,y:-27});
  Object.assign(s.labels[1],{x:-21,y:-25});
  Object.assign(s.fx[0],{y:348,width:384,opacity:72});
  Object.assign(s.fx[1],{x:253,y:387,width:329,opacity:63,angle:12});
  Object.assign(s.fx[2],{y:705,opacity:67});
  Object.assign(s.fx[3],{color:'#b91428',x:1039,y:665,width:890,opacity:90});
  s.fx.push(C.fxLayer('air-02',{x:1076,y:697,width:985,color:'#ed1a3c',opacity:86,angle:0,behind:false}));
  s.fx.push(C.fxLayer('air-02',{x:232,y:723,width:752,color:'#ff6508',opacity:84,angle:0,behind:false}));
  Object.assign(s.light,{ambient:89,key:83,vignette:11,contrast:101,bloom:20});
  Object.assign(s.duel,{cross:'left',style:'embers',left:'#eb5207',right:'#8f2638',haze:86});
  break;
 case 'SH006':
  // 两侧不同高度的斜线和冷暖交界，前臂不遮住脸。
  Object.assign(a[0],{angles:{head:[1.34,-6.33,-1.05],ra:[-42.55,10.97,-22.65],la:[-22.49,3.09,-8.32],body:[5.03,-1.7,1.77],rl:[22,3,-20],ll:[-39,-4,6]},yaw:23.05,pitch:0.09,roll:2.01,x:264.93,y:946.45,size:829.56,rim:66,headScale:100.6,cape:'solid',capeLift:102,capeSwing:-8,capeCurve:98,capeText:'',capeColor:'#1c030d',capeInk:'#b10a19',perspective:31.86,lensShift:-0.31,rotation:1.3,rimColor:'#ff8140',exposure:111,faceExposure:145,contrast:107,saturation:128,offsets:{ra:[-0.42,0.02,1.66],head:[0.25,-0.45,0.11],la:[0.88,3,-0.07]},lowerShade:26});
  Object.assign(a[0].hands.right,{scale:154.81,pitch:1.28,yaw:15.09,roll:40.98,x:0.03,y:0.64,z:1.58,shine:85,halo:65,depth:99,facet:-24,edgeLight:96,gradient:94,endTint:'#ffd140',profileWidth:46,tip:53,twist:-15,brightness:82,tint:'#784220'});
  Object.assign(a[0].hands.left,{twist:10.98});
  Object.assign(a[1],{angles:{head:[19.98,-1.57,1.15],ra:[-41.32,3.68,-9.5],la:[-8.76,-4.38,-2.08],body:[-5.09,-4.13,-0.15],rl:[-26,1,1],ll:[43,0,5]},yaw:347.63,pitch:-1.67,roll:-2.6,x:971.83,y:954.76,size:827.53,left:'item/netherite_sword',rim:54,headScale:102.16,cape:'solid',capeLift:103,capeSwing:-17,capeCurve:98,capeText:'',capeColor:'#301f5b',capeInk:'#738aff',perspective:38.31,lensShift:-1.19,rotation:-1.3,rimColor:'#76dfff',exposure:97,faceExposure:106,saturation:99,offsets:{ra:[-0.23,-0.42,2.9],head:[-0.57,-0.37,-0.09],la:[0.07,-0.41,-0.52]}});
  Object.assign(a[1].hands.right,{scale:109.14,pitch:41.28,yaw:12.07,roll:51.98,x:-0.71,y:-0.63,z:0,shine:67,halo:46,depth:97,facet:-23,edgeLight:82,gradient:97,endTint:'#9beaff',profileWidth:47,tip:41,twist:-41,brightness:89,tint:'#453284'});
  Object.assign(a[1].hands.left,{scale:82,pitch:-30.75,yaw:-27.41,roll:150.32,x:0.07,y:-0.3,z:0.44,glint:true,shine:78,halo:3,depth:110,facet:22,profileWidth:53,twist:-10.85,brightness:71,ownTint:true,tint:'#552789'});
  Object.assign(s.labels[0],{x:-12,y:-38});
  Object.assign(s.labels[1],{x:2,y:-48});
  Object.assign(s.fx[2],{x:856,y:482,width:209,opacity:36});
  Object.assign(s.fx[4],{x:1042,y:615,opacity:34});
  Object.assign(s.fx[6],{x:876,y:457,width:307});
  s.fx.push(C.fxLayer('glow-25',{x:572,y:347,width:457,color:'#ff9f29',opacity:73,angle:-19,behind:false}));
  s.fx.push(C.fxLayer('glow-26',{x:941,y:465,width:405,color:'#7af5ff',opacity:68,angle:8,behind:false}));
  Object.assign(s.light,{vignette:19,contrast:103,bloom:14});
  Object.assign(s.duel,{cross:'left',style:'frost',left:'#b10712',right:'#048bbf',center:50.2,haze:31});
  break;
 case 'SH030':
  // 保留 conexion 的面部与衣服，切换金发外层。双方都持盾，右侧斧面朝外。
  Object.assign(a[0],{headOverlay:'sharpnessyt',angles:{body:[11.69,-14.16,3.73],head:[-22.81,4.09,-4.29],ra:[-87.1,0.42,-46.11],la:[-13.76,-4.93,10.01],rl:[13,0,-6],ll:[-24,0,1]},yaw:28.64,pitch:14.22,roll:-2.31,x:236.44,y:922.56,size:868.57,left:'item/shield',rim:95,headScale:87,perspective:45.99,lensShift:0.65,rimColor:'#ffb849',exposure:72,faceExposure:173,saturation:131,shieldPattern:'plain',offsets:{la:[-2.18,-0.75,-1.36],head:[-0.28,-1,0.28],ra:[1.27,0.72,0.52]},shield:'#270d17'});
  Object.assign(a[0].hands.right,{scale:108.18,pitch:16.47,yaw:-20.21,roll:24.29,x:0.61,y:-0.29,z:1.38,shine:220,halo:81,depth:80,facet:-32,edgeLight:94,gradient:66,endTint:'#fff1d1',profileWidth:49,tip:66,armWidth:98,twist:10,brightness:240,tint:'#ff6744'});
  Object.assign(a[0].hands.left,{auto:false,scale:78,pitch:47.25,yaw:-100.68,roll:-151.07,x:-0.64,y:1.99,z:-0.66,shieldHeight:105,twist:-29,brightness:31,brace:true});
  Object.assign(a[1],{angles:{head:[16.92,5.38,4.94],body:[-14.68,-3.19,-4.51],ra:[-3.72,29.45,-3.93],la:[-26.31,9.02,7.85],rl:[-24,3,-9],ll:[38,0,9]},yaw:350.13,pitch:-13.99,roll:1.87,x:975.57,y:926.16,size:829.22,rim:58,headScale:105.54,perspective:49.55,lensShift:-1.21,rotation:-1.12,rimColor:'#93edff',exposure:103,faceExposure:112,offsets:{ra:[0.03,0.82,1.11],la:[-0.1,0.07,-1.64],head:[-0.28,-0.2,0.02]}});
  Object.assign(a[1].hands.right,{scale:95,pitch:-51.85,yaw:21.77,roll:134,x:-1.03,y:-0.61,z:0.05,shine:86,halo:62,depth:93,facet:23.1,profileWidth:94,twist:-34,brightness:134});
  Object.assign(a[1].hands.left,{scale:131.5,pitch:-68.64,yaw:-26.83,roll:-40.48,x:-2.48,y:-3.13,z:-0.04,shieldHeight:69.16,twist:8.25,brightness:96});
  Object.assign(s.labels[0],{x:24,y:-37});
  Object.assign(s.labels[1],{x:-12,y:-69});
  Object.assign(s.fx[5],{opacity:10});
  Object.assign(s.fx[7],{x:667,y:462,width:314,opacity:64});
  Object.assign(s.fx[11],{opacity:10});
  Object.assign(s.duel,{style:'storm',left:'#ec242e',right:'#156999',width:26,center:46.4,tint:70,haze:79});
  break;
 case 'T016':
  // 两人错步前进。披风向身后弯曲，右侧双斧分开朝向，苹果留在画内。
  Object.assign(a[0],{pose:'run',angles:{body:[1,-3,1],head:[3.29,1.49,-4.15],ra:[-43.14,-29.3,-0.86],la:[-9,-1,-3],rl:[32,1,-16],ll:[-43,2,10]},yaw:22.33,pitch:1.63,roll:3.95,x:346.77,y:950.17,size:813.13,rim:23,headScale:106.41,uniform:true,uniformColor:'#fffaff',brim:0.62,capHeight:3.92,brimHeight:4.64,brimDepth:1.1,hatColor:'#ffffff',cape:'solid',capeLift:98,capeSwing:-14,capeCurve:91,capeText:'',capeColor:'#422112',perspective:14.67,lensShift:0.03,rotation:-0.47,rimColor:'#ffd5ab',exposure:84,faceExposure:137,offsets:{ra:[-1.63,1.81,0],head:[0.28,0.14,0.13],la:[0.26,-0.96,0.05]}});
  Object.assign(a[0].hands.right,{scale:167,pitch:27.72,yaw:78.36,roll:53.05,x:0.54,y:-0.72,z:-0.19,shine:94,halo:26,depth:93,facet:31,gradient:84,endTint:'#cf42f9',profileWidth:60,tip:111,armWidth:95,twist:-3.65,brightness:181,tint:'#531398'});
  Object.assign(a[0].hands.left,{scale:106,pitch:-156.92,yaw:189.21,roll:-6.53,x:0.7,y:-0.54,z:1.63,depth:113,twist:-11.2,brightness:153});
  Object.assign(a[1],{pose:'run',angles:{body:[3.05,5.15,0.76],head:[3.7,4.41,0.82],ra:[-52,7,-1],la:[-82,12,4],rl:[-36,2,-21],ll:[45,-3,18]},yaw:342.98,pitch:8.01,roll:0.21,x:1072.27,y:970.46,size:879.96,right:'item/netherite_axe',left:'item/golden_axe',rim:43,headScale:94.99,cape:'solid',capeLift:95,capeSwing:17,capeCurve:87,capeText:'',capeColor:'#39154c',perspective:26.6,lensShift:-0.3,rotation:-2.25,rimColor:'#ffcbfd',exposure:96,faceExposure:128,offsets:{la:[0.05,-0.07,1.23],head:[0.28,-0.53,-0.13],ra:[1.62,-0.93,0.4]}});
  Object.assign(a[1].hands.right,{scale:83,pitch:-60,yaw:20,roll:136,x:-0.2,y:-1.1,z:-0.42,glint:true,shine:77,depth:125,facet:12.72,twist:4.62,brightness:89,ownTint:true,tint:'#b12a22'});
  Object.assign(a[1].hands.left,{scale:103,pitch:90,yaw:33,roll:-133,x:-1.26,y:-0.63,z:0.15,shine:94,halo:11,facet:69,profileWidth:100,tip:0,twist:3,brightness:103,tint:'#fe8b1e'});
  Object.assign(s.fx[1],{x:923,y:434,width:289,opacity:81});
  Object.assign(s.fx[2],{color:'#e4c9fa',y:92,opacity:71});
  Object.assign(s.fx[4],{x:30,y:-11,width:360,opacity:97});
  Object.assign(s.fx[5],{width:309,opacity:27});
  Object.assign(s.fx[6],{visible:false});
  Object.assign(s.fx[7],{opacity:62});
  Object.assign(s.fx[8],{opacity:23});
  Object.assign(s.light,{contrast:103,bloom:16});
  Object.assign(s.duel,{cross:'left',style:'nebula',left:'#c16c07',right:'#463268',width:22,center:49.5,angle:-14.4,sparks:45,haze:21});
  break;
 case 'P001':
  // 两侧前臂粗细不一，碰撞点被宽色块盖住。统一头身和手臂，保留交点。
  adjust(0,{headScale:100,perspective:42,size:1100,y:1198},{},{armWidth:99,scale:80,profileWidth:79});
  adjust(1,{headScale:100,perspective:42,pitch:-16.4,y:1199},{},{armWidth:99,scale:78,profileWidth:79});break;
 case 'T005':
  // 从近处手臂和后脑校准过肩机位，远处的盾与两只手分别定姿。
  Object.assign(a[0],{angles:{body:[23.63,10.65,-1.09],head:[-18.01,-4.5,1.93],la:[-18.5,-11.15,67.39],ra:[39,-2,14],rl:[-54,-5,10],ll:[42,-3,-8]},yaw:228.58,pitch:9.61,roll:-0.82,x:1225.91,y:1037.92,size:947.61,rim:41,headScale:105,brim:0.59,capHeight:3.59,brimHeight:4.7,brimDepth:1.22,perspective:86,lensShift:9.33,rotation:0.84,rimColor:'#bbf1ff',exposure:109,faceExposure:105,offsets:{la:[5.33,-2.64,-5.1],ra:[-0.78,0.6,3],head:[0.24,0.23,0.26],rl:[0.4,1.9,-2.3]}});
  Object.assign(a[0].hands.right,{armWidth:100,twist:12});
  Object.assign(a[0].hands.left,{scale:72,pitch:-144.06,yaw:88.47,roll:-159.66,x:2.22,y:-0.1,z:1.99,shine:146,halo:43,depth:157,facet:13,edgeLight:92,gradient:49,endTint:'#df15fe',profileWidth:138,tip:101,armWidth:125.11,twist:-24.6,brightness:169,tint:'#0497f0'});
  Object.assign(a[1],{angles:{body:[6.16,-21.96,4.13],head:[-6.97,17.43,-3.67],ra:[-31.91,-16.84,-55.03],la:[-26.91,-20.96,16.19],rl:[30,0,-5],ll:[-33,0,1]},yaw:16.95,pitch:9.04,roll:2.87,x:465.42,y:590.73,size:502.71,rim:51,headScale:107.36,perspective:52.38,lensShift:0.02,rotation:-1.26,rimColor:'#fffcea',exposure:108,faceExposure:102,offsets:{ra:[-0.08,1.43,-1.37],la:[0.68,0.57,0.6],head:[-0.19,0.28,0.05]}});
  Object.assign(a[1].hands.right,{scale:113.71,pitch:-39.06,yaw:51.96,roll:139.65,x:-0.72,y:-0.65,z:0.58,shine:162,halo:38,depth:144,facet:11,edgeLight:67,gradient:65,endTint:'#ff79fc',profileWidth:107,tip:92,twist:17.31,brightness:175,tint:'#0a4ac0'});
  Object.assign(a[1].hands.left,{scale:144.06,pitch:-55.43,yaw:-36.33,roll:-19.83,x:2.69,y:-1.21,z:-0.1,shieldHeight:98,twist:1.23,brightness:134});
  Object.assign(s.fx[0],{x:75,y:96,width:265,opacity:61});
  Object.assign(s.fx[4],{color:'#b760ff',x:224,y:458,width:346,opacity:37});
  Object.assign(s.fx[5],{opacity:10});
  Object.assign(s.fx[6],{opacity:18});
  Object.assign(s.fx[12],{x:-141,y:-82,width:493,opacity:89});
  Object.assign(s.fx[13],{x:-174,y:-99,width:520,opacity:71});
  Object.assign(s.fx[15],{x:-1,y:14,opacity:68});
  break;
 case 'T028':
  // 脚步交错，近处后腿在前。跳起的人左腿先出、右脚收后，握点留在腕部。
  Object.assign(a[0],{angles:{ra:[-83.43,-7.62,24.74],rl:[39,-32,0],ll:[-31,-36,-6],head:[-4.85,-7.25,4.32],body:[3.8,19.15,-5.7],la:[43.63,6.11,8.04]},yaw:113.39,pitch:-3.3,roll:0.88,x:281.07,y:711,size:618,rim:39,uniform:true,uniformColor:'#fafbff',brimHeight:4.88,brimDepth:1.18,hatColor:'#d5e4e8',capeLift:33,capeSwing:-3,perspective:75.7,lensShift:12.74,rimColor:'#bcf8ff',exposure:91,contrast:98,offsets:{ra:[1.37,1.02,1.19],head:[-0.01,0.28,-0.68],la:[-0.43,0.8,-2.26]},helmetBand:true});
  Object.assign(a[0].hands.right,{scale:113.2,pitch:-4.29,yaw:-28.12,roll:-33.54,x:0.09,y:-0.34,z:0.32,shine:94,depth:133,facet:-18,edgeLight:44,profileWidth:86,twist:1,brightness:112});
  Object.assign(a[0].hands.left,{scale:110.07,pitch:-37.99,yaw:-24.69,roll:79.07,x:0.12,y:-0.92,z:0.78,twist:33.15,brightness:79});
  Object.assign(a[1],{angles:{body:[1.95,0.85,0.34],head:[9.8,9.66,0.42],ra:[-87.18,4.5,0.59],la:[39.77,-6.44,0.32],rl:[37.24,-2.63,4.19],ll:[-47.76,-1.34,2]},yaw:330.82,pitch:-7.39,roll:1.79,x:1013.28,y:539,size:504.88,rim:52,headScale:102,perspective:59.47,lensShift:-1.45,rimColor:'#d7fcff',faceExposure:116,offsets:{ra:[-1.28,0.2,0.36],ll:[0.15,0.55,0.6],head:[0.16,0.18,-0.15],la:[0.69,0.29,-0.62]}});
  Object.assign(a[1].hands.right,{scale:85.05,pitch:-41.6,yaw:12.79,roll:101.08,x:-0.31,y:-0.62,z:0.73,depth:103,facet:-16,profileWidth:83,twist:-27.67,brightness:113});
  Object.assign(a[1].hands.left,{scale:89,pitch:7.54,yaw:-18.92,roll:-4.97,x:0.84,y:-1.45,z:0.87,depth:99,twist:-3.34,brightness:99});
  Object.assign(s.fx[0],{x:1238,y:46});
  Object.assign(s.light,{contrast:97,bloom:7});
  Object.assign(s.background,{brightness:104,blur:1.92,saturation:97});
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
  // 保留极限模式红心，近景长矛与右脚前伸，后排倒地者侧身落在草上。
  Object.assign(a[0],{angles:{ra:[-62,-3,-123],la:[-55.73,-8.78,76],head:[16,0,20],ll:[45,7,9],body:[5.1,4.1,1.7],rl:[-26,-1,-7]},yaw:10,pitch:-6.3,roll:-10.5,x:665.74,y:699.42,size:607.044,rim:58,headScale:109,perspective:85.56,lensShift:7.885,rimColor:'#ffe2c5',exposure:79,shadow:112,offsets:{head:[-0.36,-0.61,0],ra:[-0.47,0,0.23],la:[0.16,0.1,0.92],ll:[0,0.97,0]}});
  Object.assign(a[0].hands.right,{armWidth:100});
  Object.assign(a[0].hands.left,{scale:145,pitch:-32,yaw:38.05,roll:-132.07,x:-1.5,y:0.67,z:0.53,shine:82,depth:103,facet:2.12,profileWidth:105,tip:36,armWidth:118,twist:10,brightness:123,tint:'#5c0fb7'});
  Object.assign(a[1],{angles:{body:[-15,6,-5],head:[-6,-5,11],ra:[3,9,-39],la:[-19,2,34],rl:[-8,-3,5],ll:[12,0,17]},x:430.54,y:561.7,size:354,perspective:56.7,exposure:104,faceExposure:68});
  Object.assign(a[1].hands.right,{scale:76.97,pitch:16.76,yaw:-21.77,roll:34.28,x:-0.13,y:0.5,z:-0.06,depth:114,facet:21,profileWidth:94,brightness:132});
  Object.assign(a[2],{angles:{head:[22,-4,-23],ra:[8.31,4.42,-57.5],body:[-17,-12,-2],la:[-63,-4,36],ll:[-92,5,18],rl:[-3,-2,18]},headScale:100,perspective:67.18,exposure:101,faceExposure:127,offsets:{ra:[-1.31,1.38,-0.06]}});
  Object.assign(a[2].hands.right,{scale:49.6,pitch:84.75,yaw:-60.53,roll:-14.23,x:-0.06,y:-0.83,z:-0.02,facet:12,brightness:134});
  Object.assign(a[3],{angles:{ra:[-8,0,-145],la:[-1,5,5],body:[-8,-2,-2],head:[-1,2,2],rl:[1,0,-5],ll:[2,0,2]},pitch:11,roll:-3,x:162.34,y:473,size:218,exposure:82});
  Object.assign(a[3].hands.left,{scale:81});
  Object.assign(s.fx[4],{x:1149,width:324,opacity:91});
  Object.assign(s.fx[13],{x:1117,y:383,width:323,opacity:44});
  Object.assign(s.background,{brightness:102,blur:1});
  break;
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
