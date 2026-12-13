/* Source-keyed staging recipes. Measures are in 1280 × 720 editor pixels.
   Camera, item placement and ink are saved into ordinary editable layers. */
(()=>{
'use strict';
const C=window.CoverStudio;
const shots=new Map();
function shot(id,actors,props={}){
 if(!C.refIndex[id]||shots.has(id))throw Error('模板编号异常 '+id);
 shots.set(id,{id,plate:id,light:'original',actors,...props});
}
function actor(skin,pose,x,y,size,yaw,right='',extra={}){
 const {armor,helmet,left,...rest}=extra;
 const item=v=>!v?'none':v.includes('/')?v:'item/'+v;
 return {skin,pose,x,y,size,yaw:C.turn(yaw),right:item(right),left:item(left),
  ...(armor?{armor:{...C.armorSet(armor),helmet:helmet??armor}}:{}),...rest};
}
const mark=(id,x,y,width,props={})=>({id,x,y,width,...props});
const txt=(text,x,y,width,color='#ffffff',angle=0)=>mark('power',x,y,width,{color,text,angle,border:7});
const tag=(text,x,y,width,props={})=>mark('player',x,y,width,{text,bg:46,shadow:true,...props});
const pad=(block,width=615,span=4,depth=3,extra={})=>mark('platform',0,0,width,{block,span,depth,bind:'hero',tilt:17,azimuth:23,...extra});
const fx=(id,opacity=70,extra={})=>({id,opacity,...extra});
const glow=(x,y,width,color,opacity=75)=>fx('glow-01',opacity,{x,y,width,color});

const tool=(scale,view=null,tint=null,shine=165,more={})=>({scale,view,...(tint?{tint,glint:true,ownTint:true,shine,halo:53,brightness:118}:{}),...more});
const gear={armor:'netherite',glint:true,glintAmount:99,glintWash:46,glintDetail:39,glintColor:'#7623ff',contrast:111,saturation:112};
const redTrim={...gear,trim:'rib',trimColor:'redstone'};
const blueTrim={...gear,trim:'flow',trimColor:'lapis'};
const red='flamefrags',violet='wemmbu',green='parrotx2',black='spokeishere',jade='jaden_man',white='flowclassic';
const look=(skin,x,y,size,yaw,item,opts={})=>actor(skin,'horizon',x,y,size,yaw,item,{pitch:6,rim:31,perspective:54,...opts});
const star=(x,y,width,color,opacity=72)=>fx('glow-03',opacity,{x,y,width,color,behind:false});
const fog=(x,y,width,color,opacity=56)=>fx('air-02',opacity,{x,y,width,color,behind:false});
const life=(x,y,width,rows,cols,data={})=>mark('mythwall',x,y,width,{rows,cols,fill:rows*cols,angle:0,opacity:90,icon:'normal',behind:true,...data});
const far={shadow:0,rim:80,rimWidth:7,rimSoft:77,rimWrap:26,perspective:41};
const split=(id,plate,left,right,[l,r,line,width,angle,center=50,tint=82,sparks=43],props={})=>{
 shot(id,[{...left,lane:'left',name:'左侧选手'},{...right,lane:'right',name:'右侧选手'}],{
  plate,duel:{...C.defaultDuel(),left:l,right:r,line,width,angle,center,tint,sparks},light:'hero',
  background:{blur:7,brightness:65,saturation:117},
  lighting:{angle:-47,elevation:27,ambient:84,key:102,bloom:27,contrast:118,saturation:124,vignette:29},
  ...props
 });
};
// The two portraits in this category have independent hands and light.
split('F056','P001',
 actor(red,'guard',218,933,747,32,'golden_sword',{...far,roll:-4,pitch:-5,angles:{ra:[-69,8,-11],head:[3,-5,0],la:[-29,0,0]},main:tool(141,[-16,56,3],'#ffb328',204,{profileWidth:64,halo:130}),rimColor:'#ffbe45',rimTint:true}),
 actor('clownpierce','guard',1061,934,742,-38,'iron_sword',{...far,pitch:1,roll:4,mirror:true,left:'shield',shield:'#62191b',shieldInk:'#b53034',angles:{ra:[-66,-3,-13],la:[-53,6,4],head:[3,-15,0]},main:tool(127,[-32,63,0],'#ffab90',134,{profileWidth:55,halo:73}),off:tool(91,[-4,34,29]),rimColor:'#ffc6c5',rimTint:true}),
 ['#ff7707','#c41232','#fffdfc',20,12,50,83,22],{
  labels:[tag('FlameFrags',264,77,432,{slant:.145,bg:51,shadow:false}),tag('ClownPierce',1030,86,410,{slant:-.18,bg:54,shadow:false})],
  fx:[glow(425,390,640,'#ffc03d',86),star(471,347,304,'#ffd58e',67),fog(1072,697,895,'#ff3859',66),fx('dust-01',65,{x:270,width:805})]
 });
split('SH006','P001',
 actor('sharpness','ready',300,927,777,23,'golden_sword',{...far,angles:{ra:[-47,4,-9],head:[-4,-15,1]},main:tool(133,[-28,77,0],'#ffb006',221,{profileWidth:69,halo:114}),rimTint:true,rimColor:'#ff5222'}),
 actor('swight','ready',973,942,802,-19,'diamond_sword',{...far,mirror:true,angles:{ra:[-38,8,-6],head:[-5,-17,0]},main:tool(125,[-9,71,2],'#35baf8',201,{profileWidth:68,halo:126}),rimTint:true,rimColor:'#6be9ff'}),
 ['#d81016','#008bd6','#090510',24,-14,50,78,53],{
  labels:[tag('Sharpness',282,56,478),tag('Swight',1013,58,363)],
  fx:[glow(320,280,731,'#ff3618',86),star(491,388,300,'#ffc945',68),star(935,481,363,'#68fffe',87)]
 });
split('SH030','P001',
 actor('sharpness','ready',238,947,785,24,'iron_sword',{...far,angles:{ra:[-64,19,-2],head:[-2,-9,0]},main:tool(115,[-30,71,4],'#ff442d',215,{profileWidth:66,halo:149}),rimTint:true,rimColor:'#ff3929'}),
 actor('sponker','frost',970,897,734,-18,'diamond_axe',{...far,roll:0,left:'shield',shield:'#188f94',shieldInk:'#60fdfc',shieldPattern:'circle',angles:{head:[3,8,1],la:[-47,11,12],ra:[-51,0,-3]},main:tool(86,[-62,-39,-16],'#00bbff',175),off:tool(89,[0,-4,-43]),rimTint:true,rimColor:'#53e7ff'}),
 ['#fa1526','#0275af','#050410',28,15,45,93,20],{
  labels:[tag('conexion',268,48,388,{angle:2}),tag('Sponker',968,49,376,{angle:-1})],
  fx:[glow(304,261,646,'#ff4532',85),star(437,328,288,'#ffe9dc',96),glow(984,246,730,'#11caff',95)]
 });
split('T016','P001',
 actor(white,'guard',290,936,800,18,'netherite_sword',{...far,left:'golden_apple',angles:{head:[6,-12,0],ra:[-45,8,-8]},main:tool(147,[-29,70,6],'#c119ff',222,{profileWidth:71,halo:137})}),
 actor('swight','ready',975,879,747,-16,'bow',{...far,left:'golden_sword',angles:{head:[4,12,0],la:[-68,-3,-1]},main:tool(116),off:tool(103,[-2,-73,15],'#ff9b12',215)}),
 ['#b75d06','#7c3494','#080410',24,-14,49,60,36],{
  fx:[star(451,425,356,'#dc5dff',88),star(947,487,299,'#ffab1a',87),fog(833,167,997,'#cba3ff',58)]
 });
shot('P001',[
 actor(green,'guard',120,1002,842,68,'netherite_sword',{...far,armor:'diamond',trim:'rib',trimColor:'lapis',pitch:-8,angles:{ra:[-53,-12,-6],head:[2,-30,0]},main:tool(131,[-37,76,0],'#ab52f6',181)}),
 actor('crimson','guard',1160,1006,845,-68,'netherite_sword',{...far,armor:'netherite',mirror:true,trim:'rib',trimColor:'redstone',pitch:-8,angles:{ra:[-53,-12,-6],head:[2,-30,0]},main:tool(131,[-37,76,0],'#f93d55',146)})
],{army:{shape:'ranks',columns:46,rows:9,size:103,y:454,top:517,bottom:693,spread:103,gap:94,pitch:12,secondArmor:'netherite',direction:0,glint:false,skins:['steve']},
 lighting:{ambient:73,key:67,bloom:14,vignette:22,contrast:112,saturation:132},fx:[star(650,197,370,'#ff965e',93),glow(659,241,646,'#ff5490',77)]});
shot('T005',[
 actor(white,'run',1081,1026,874,226,'',{pitch:16,perspective:67,angles:{ra:[12,0,-29],la:[-69,-10,15],head:[4,9,-2]},left:'diamond_sword',off:tool(118,[-23,-68,-4],'#8277ff',180)}),
 actor('theobald','guard',493,556,470,30,'diamond_sword',{pitch:10,roll:-7,left:'shield',shield:'#ab6c32',shieldPattern:'bars',shieldInk:'#845928',angles:{ra:[-56,-6,-17],la:[-54,-6,8],head:[0,-6,1]},main:tool(135,[-41,-68,-6],'#5900ee',121),off:tool(104,[2,18,-16])})
],{lighting:{key:83,ambient:87,saturation:121,contrast:109,bloom:23},fx:[glow(223,299,497,'#cc43ff',42),star(419,470,359,'#9af9ff',73)]});
shot('T028',[
 actor(white,'run',227,704,599,125,'diamond_sword',{armor:'diamond',angles:{ra:[-61,8,-7],rl:[-29,0,4],ll:[40,0,-5],head:[-13,-19,0]},main:tool(114,[-42,75,0]),pitch:-7,perspective:53}),
 actor('dusk','leap',991,528,443,-41,'diamond_sword',{armor:'diamond',left:'golden_apple',angles:{ra:[-83,5,-9],la:[-12,0,16],head:[14,14,1]},pitch:-4,main:tool(94,[-40,-66,0]),off:tool(140),shadow:0})
],{light:'hero',lighting:{angle:42,key:72,ambient:75,saturation:113,contrast:111,bloom:11},fx:[star(1229,53,439,'#ffffff',87)]});
shot('T034',[
 actor(white,'run',228,659,572,111,'netherite_sword',{left:'end_crystal',angles:{ra:[-48,0,-3],la:[40,-4,9],head:[-6,-25,0]},main:tool(108,[-49,74,0],'#bf00ff',197),off:tool(120,[-58,60,0],'#dd14ff',121),pitch:-7}),
 actor('derapchu','run',1104,459,331,-48,'netherite_sword',{left:'golden_apple',pitch:-8,main:tool(116,[-68,-76,0],'#d012ff',164),shadow:0})
],{labels:[pad('obsidian',269,1,1,{x:742,y:429,bind:'',azimuth:7,tilt:6,brightness:90}),mark('floating-crystal',740,255,286,{angle:29})],
 lighting:{ambient:88,key:75,shadowMode:'contact',contrast:108,bloom:21},fx:[glow(748,283,511,'#ef66ff',85)]});
shot('T031',[
 look('dusk',238,710,573,149,'netherite_sword',{pitch:19,main:tool(92,[-35,72,2],'#ab13ea',165)}),
 look(white,1033,713,581,205,'',{pitch:19,left:'netherite_sword',off:tool(92,[-35,-72,2],'#ab13ea',165)})
],{army:{shape:'ranks',x:640,y:-201,top:96,bottom:379,size:99,rows:15,columns:61,gap:0,pitch:33,spread:95,lowerShade:36,skins:['steve','alex']},
 lighting:{ambient:81,key:67,vignette:28,contrast:108,shadowMode:'round',shadow:89},fx:[fx('air-10',67)]});
shot('MP011',[
 actor('manepear','walk',231,925,796,58,'netherite_axe',{...far,armor:'diamond',trim:'rib',trimColor:'copper',angles:{ra:[-37,6,-6],head:[1,-12,1]},main:tool(149,[-43,78,0],'#7d25d9',197)}),
 actor('manepear','walk',1057,927,796,-58,'diamond_axe',{...far,...gear,mirror:true,trim:'rib',trimColor:'gold',angles:{ra:[-37,6,-6],head:[1,-12,1]},main:tool(149,[-43,78,0],'#9d5ff5',178)})
],{light:'hero',lighting:{ambient:92,key:65,contrast:111,saturation:116,bloom:13},fx:[star(638,173,388,'#c69fff',65)]});

// Arrays of people. A bank lifts the two outer flanks on a sloped stand.
const ranks=(rows,columns,size,top,bottom,bank,opts={})=>({
 shape:'ranks',x:640,y:Math.min(231,top-170),top,bottom,size,rows,columns,bank,spread:112,pitch:6,gap:19,lowerShade:25,
 skins:['steve','alex','sunny'],fade:20,perspective:60,...opts
});
const valley=(bank=191)=>ranks(11,32,127,429,683,bank,{x:640,y:302,gap:99,pitch:5,variation:4,spread:118,cast:11});
const battleLight={angle:38,elevation:31,ambient:81,key:87,shadowMode:'contact',shadow:64,shadowLength:28,bloom:17,contrast:115,saturation:121,vignette:20};
shot('F014',[
 actor(red,'proud',643,683,545,0,'',{...redTrim,rim:41,pitch:-9,lensShift:4,angles:{head:[3,-4,0],body:[0,3,0],ra:[8,0,-6],la:[4,0,7]}}),
 actor('manepear','ready',440,667,489,-27,'mace',{...gear,pitch:-8,trim:'rib',trimColor:'gold',angles:{head:[0,-6,1],ra:[-47,11,2]},main:tool(106,[-6,62,0],'#7707c5',158)}),
 actor('clownpierce','ready',856,671,485,34,'',{...gear,pitch:-7,left:'netherite_sword',angles:{head:[0,7,-3],la:[-39,-1,5]},off:tool(92,[-19,-63,0],'#b14bff',149)})
],{army:valley(),lighting:battleLight,fx:[glow(641,238,750,'#ffbb11',79),fog(618,631,1208,'#ffcb80',30)]});
shot('F017',[
 actor(red,'frost',638,677,532,8,'netherite_sword',{...redTrim,pitch:-10,left:'shield',shield:'#8d0580',shieldInk:'#eb5774',shieldPattern:'skull',roll:0,rim:57,angles:{head:[2,-8,0],ra:[-44,-2,-19],la:[-48,0,0]},main:tool(115,[-30,-66,0],'#ba1eff',114),off:tool(111,[-11,37,12])})
],{army:valley(173),light:'ice',lighting:{...battleLight,angle:46,saturation:109,shadowMode:'contact'},fx:[glow(640,286,661,'#baeaff',67),fog(717,680,1453,'#bbebff',72),fx('dust-12',29)]});
const aerial=[614,842,1049,1235,735,1157].map((x,i)=>actor('hunter','glide',x,[160,98,168,74,214,234][i],[88,117,90,121,93,67][i],312+i*5,'netherite_sword',{...gear,shadow:0,name:'空中队员 '+(i+1),glintAmount:72,rim:0,roll:(i%3-1)*11}));
shot('F027',[
 look(red,236,851,741,136,'diamond_sword',{pitch:10,slim:true,main:tool(109,[-25,65,0],'#1162ff',115),angles:{ra:[-8,-6,-1],head:[1,-9,0]}}),
 ...aerial
],{army:ranks(6,11,219,408,672,60,{x:987,y:215,armor:'netherite',glint:true,glintAmount:71,pose:'run',left:'item/shield',item:'item/netherite_sword',shield:'#662c8a',direction:331,variation:11,gap:0,spread:120,fade:23,skins:['steve','hunter']}),lighting:{...battleLight,contrast:102,saturation:107,bloom:4,shadowMode:'round'}});
shot('S003',[
 look(black,259,671,524,128,'totem_of_undying',{pitch:19,main:tool(121,[-62,20,1],'#ff33ad',180)}),
 look('crimson',1037,673,528,231,'',{pitch:20,left:'diamond_sword',off:tool(109,[-23,-63,-3],'#02cdff',109)})
],{army:ranks(44,90,54,188,750,0,{y:102,shift:0,columns:136,gap:95,pitch:27,perspective:65,secondArmor:'netherite',glint:true,glintAmount:85,spread:91,cast:0,skins:['steve']}),lighting:{...battleLight,key:85,angle:7,shadowMode:'round',bloom:13,vignette:28},fx:[glow(570,170,1010,'#ff5bf5',59),star(802,319,224,'#8fe8ff',60)]});
shot('S012',[
 actor(black,'lift',634,686,576,8,'torch',{pitch:-7,perspective:42,angles:{head:[6,0,0],ra:[-111,8,-18],la:[6,0,6]},main:tool(96,[-10,16,0]),rimColor:'#ffad26',rimTint:true,rim:49}),
 ...[112,329,937,1158].map((x,i)=>actor('steve','calm',x,830,371,i<2?22:-22,'',{pitch:-16,angles:{head:[-12,i<2?18:-18,0]},name:'前排观众 '+(i+1),shadow:0}))
],{army:ranks(15,31,182,425,671,213,{armor:'none',skin:'steve',skins:['steve'],pitch:0,gap:79,lowerShade:35,y:282,spread:93,cast:0}),lighting:{...battleLight,ambient:65,key:91,tint:'#ffbf67',angle:-46,vignette:24,saturation:110},fx:[glow(548,64,389,'#ffab00',92),star(546,53,159,'#fff0a3',99),fog(608,549,1238,'#f3cb8a',44)]});
shot('J007',[
 actor(jade,'cover-W025-1',636,681,550,351,'mace',{...blueTrim,pitch:-10,roll:1,perspective:50,left:'trident',rim:42,rimColor:'#fff3a5',rimTint:true,main:tool(102,[-32,-64,4],'#7813ef',152),off:tool(137,null,'#5590ff',90,{pitch:3,yaw:-10,roll:-44,y:-.9,z:-.3})})
],{army:valley(172),lighting:{...battleLight,tint:'#ffecce',vignette:12,shadowMode:'round'},fx:[glow(635,180,713,'#ffcf3b',65),fog(675,618,1438,'#ffec8a',29)]});
shot('T046',[
 actor(white,'calm',628,689,492,2,'trident',{pitch:1,angles:{ra:[-41,5,-7]},main:tool(83,[-32,-43,0],'#25c4ff',132),rim:60}),
 actor('lime','calm',406,670,443,346,'diamond_sword',{pitch:1,angles:{ra:[-26,-11,-6]},main:tool(102,[-49,-68,-4],'#91ff17',180),rim:54}),
 actor('derapchu','calm',888,673,451,17,'netherite_sword',{pitch:4,main:tool(81,[-60,-72,0],'#f800ea',245),rim:59}),
 ...[210,1063,541].map((x,i)=>actor('dusk','glide',x,[256,252,220][i],[211,194,151][i],[-12,10,3][i],'',{name:'空中队员 '+(i+1),armor:'iron',shadow:0,pitch:15}))
],{army:ranks(8,47,132,283,491,0,{gap:0,pitch:12,spread:87,skins:['steve'],cast:0}),lighting:{...battleLight,key:65,ambient:107,bloom:25,shadowMode:'round',vignette:4},fx:[glow(580,328,508,'#06efff',82),glow(882,399,405,'#f712ff',85),glow(381,385,439,'#20ff4a',77),star(428,400,284,'#f5ffff',81)]});

// Architectural views use the terrain in the clean plate. No extra block
// is drawn over an existing ledge.
const dusk={angle:83,elevation:38,ambient:72,key:85,contrast:119,saturation:114,bloom:13,vignette:20};
shot('F003',[
 actor(red,'cover-F001-0',233,848,688,124,'diamond_sword',{...far,armor:'diamond',trim:'rib',trimColor:'redstone',pitch:-13,roll:-3,slim:true,rimTint:true,rimColor:'#fe2c23',rim:28,glint:true,glintWash:3,glintAmount:85,main:tool(119,[-10,66,8],'#1108fb',174)})
],{lighting:{...dusk,fill:'#0273f2',cool:47,key:78,tint:'#ffc1ac'},fx:[glow(785,439,500,'#fb1010',68),fog(740,687,1484,'#811123',30)]});
shot('W028',[
 look(violet,178,699,493,134,'mace',{pitch:-4,shadow:70,main:tool(81,[-32,59,-7],'#7242fe',170),angles:{ra:[-25,0,-4],head:[-10,-8,0]}})
],{lighting:{...dusk,ambient:88,key:66,vignette:5,saturation:95,shadowMode:'contact'},fx:[fog(689,575,825,'#edfdff',53),glow(911,291,555,'#ffefbc',59)]});
shot('P010',[
 look(green,279,682,479,117,'lantern',{pitch:-1,roll:-1,angles:{body:[-5,-4,0],head:[-16,-8,0],ra:[-64,0,-3]},main:tool(113,[0,18,2]),rimTint:true,rimColor:'#a1d7ff',rim:36,slim:true})
],{lighting:{...dusk,elevation:62,angle:34,key:101,ambient:66,fill:'#8dc8f0',shadowLength:93,shadowMode:'cast'},fx:[glow(429,465,482,'#ff7e00',77),star(443,483,156,'#ffcf5b',72),fog(903,617,879,'#c2edff',35)]});
shot('S005',[
 look(black,211,848,721,132,'diamond_sword',{pitch:-8,roll:-3,rim:19,slim:true,angles:{head:[-9,-5,-1],ra:[-26,1,1],body:[2,-3,0]},main:tool(124,[-12,66,0],'#0024fa',185)})
],{lighting:{...dusk,tint:'#ffc9fc',fill:'#d323fd',cool:53,saturation:132,bloom:14},fx:[glow(795,103,664,'#ff9dfd',70),fog(630,678,1269,'#dd0892',68),fx('dust-03',38,{color:'#2d0027'})]});
shot('J006',[
 actor(jade,'give',257,970,813,10,'block/diamond_block',{...blueTrim,pitch:5,roll:-4,perspective:45,left:'block/diamond_block',angles:{ra:[-53,4,-4],la:[-52,-4,4],head:[4,-7,-6]},main:tool(120),off:tool(120)})
],{lighting:{...dusk,key:74,ambient:90,vignette:7,contrast:109},fx:[glow(709,304,587,'#ffde51',69)]});
shot('P003',[
 look(green,227,688,463,145,'diamond_pickaxe',{outer:false,pitch:43,roll:6,perspective:81,lensShift:10,angles:{head:[17,-11,0],ra:[-29,0,-3]},main:tool(116,[-44,66,0],'#2608cf',161),rimColor:'#e276ff',rimTint:true,rim:41})
],{lighting:{...dusk,key:107,tint:'#f6c3ff',shadowMode:'cast',shadowLength:61},fx:[glow(684,489,599,'#fc3bff',67),fx('dust-02',44,{x:675,y:451,width:676,color:'#ffdcff'})]});
shot('W007',[
 actor('glitch','calm',637,594,288,15,'',{pitch:2,rim:53,rimColor:'#ffca88',rimTint:true,shadow:87})
],{lighting:{...dusk,ambient:64,key:61,bloom:18,vignette:36,tint:'#ffc27e',shadowMode:'cast',shadowLength:116},fx:[fx('dust-05',81,{x:710,y:434,width:376,color:'#291525'}),glow(717,350,376,'#ff5c4e',57)]});
shot('W044',[
 look(violet,990,810,490,243,'',{pitch:-6,angles:{head:[-25,6,1],la:[-13,6,1]},left:'diamond_pickaxe',off:tool(111,[-6,-67,0],'#1e11e5',169),shadow:0})
],{lighting:{...dusk,angle:-64,ambient:83,key:75,contrast:104,vignette:9,bloom:8},fx:[fog(406,387,789,'#ffffff',47)]});

// Close groups use individual actors. The near and far rows can overlap the
// person in the middle and every member can still be picked in the layer bar.
shot('T001',[
 actor(white,'proud',646,612,527,334,'diamond_sword',{pitch:-19,roll:3,perspective:58,rim:75,angles:{ra:[-29,0,-11],head:[10,6,0]},main:tool(137,[-9,73,0],'#0055ce',73)}),
 actor(red,'ready',376,689,477,339,'golden_sword',{pitch:-17,angles:{ra:[-18,8,-12],head:[8,-17,-3]},main:tool(119,[-16,-69,-2]),rim:69}),
 actor('cookie','ready',905,684,464,27,'bow',{pitch:-18,helmet:'gold',equipment:{helmet:'gold'},angles:{head:[4,-9,0]},rim:75}),
 actor('sponker','lift',145,768,506,348,'mace',{pitch:-19,angles:{ra:[-91,7,-12]},main:tool(116),rim:52}),
 actor('swight','walk',1132,768,491,29,'bow',{pitch:-13,angles:{ra:[-34,1,1]},main:tool(119,[-49,58,0],'#bf2dff',169),rim:64})
],{labels:[pad('deepslate_tiles',1522,5,5,{x:638,y:682,bind:'',azimuth:45,tilt:-7,convergence:8,brightness:78})],
 lighting:{...battleLight,key:116,ambient:95,bloom:28,vignette:14},fx:[glow(626,240,913,'#fffaeb',59),fx('dust-07',41)]});
const encircled=[];
for(const [y,positions] of [
 [290,[-14,159,335,542,771,992,1206]],[444,[40,264,497,873,1135,1378]],[621,[7,240,985,1258]],[825,[80,417,892,1180]],[995,[320,658,1004]]
]){
 for(const x of positions){
  const i=encircled.length,angle=Math.atan2(654-x,572-y)*180/Math.PI;
  encircled.push(actor('hunter','lineup',x,y,320+y*.14,angle,'',{...redTrim,name:'围观者 '+(i+1),pitch:36,shadow:0,glintAmount:39,exposure:84,rim:8,trim:'rib',angles:{head:[-5,0,0]}}));
 }
}
shot('F047',[
 actor(red,'guard',676,738,570,17,'netherite_sword',{...gear,equipment:{chest:'diamond'},pitch:27,perspective:72,angles:{head:[-34,-16,0],la:[-26,6,5]},glintAmount:54,left:'shield',shield:'#8063bc',off:tool(94),rim:51}),...encircled
],{lighting:{...dusk,key:76,ambient:76,angle:32,fill:'#a762ff',cool:45,vignette:43,bloom:20},fx:[glow(586,390,618,'#00e9ff',61),fx('air-07',36)]});
shot('T007',[
 actor(white,'run',698,685,579,22,'',{...gear,trim:'silence',trimColor:'diamond',pitch:5,roll:-8,angles:{ra:[-108,0,-62],la:[-41,6,21],head:[1,-23,6],ll:[-28,4,0]},left:'mace',off:tool(138,[-35,71,0],'#ef35ff',212),rim:61,rimColor:'#ffc7ff',rimTint:true}),
 actor(red,'surprise',427,557,377,317,'diamond_sword',{armor:'diamond',roll:12,rotation:12,main:tool(98,[-23,-69,-3])}),
 actor('dusk','landing',284,483,267,22,'diamond_sword',{armor:'diamond',pitch:-4,rotation:22}),
 actor('steve','calm',61,408,249,344,'',{armor:'diamond',rotation:99,shadow:0})
],{labels:[mark('single',84,315,82),mark('single',278,203,92),mark('single',495,107,105)],
 lighting:{...battleLight,key:100,angle:-24,bloom:18,shadowMode:'round',shadow:87},fx:[star(1098,381,422,'#ff5efd',83),glow(778,281,855,'#f547e1',54),fx('motion-05',33,{width:879,x:625,y:412,color:'#88fffd'})]});
const ring=[];
for(let i=0;i<15;i++){
 const t=i*Math.PI*2/15;
 const x=640+620*Math.sin(t),y=607-341*Math.cos(t);
 if(x>394&&x<879&&y<400)continue;
 ring.push(actor('steve','calm',x,y,228+.19*y,178-i*24,'diamond_sword',{name:'围观者 '+(i+1),armor:'diamond',pitch:31,roll:2,angles:{head:[-18,0,0]},rim:6,exposure:86,main:tool(76,[-25,50,0],'#312bc2',62)}));
}
shot('TB002',[
 actor('theobald','calm',581,554,463,8,'diamond_sword',{pitch:21,angles:{head:[-24,-9,0],ra:[-14,-4,-9]},main:tool(126,[-17,-64,0],'#1a18c7',175),outline:4,shadow:124,stroke:'#fffbee',exposure:126}),...ring
],{labels:[pad('stone_bricks',609,2,2,{x:584,y:478,bind:'',azimuth:44,tilt:27,rise:2,brightness:80}),txt('#1',970,125,271,'#ffffff',6),mark('pointer-red-arc',925,289,226,{angle:165,border:5,edge:'#0b0b13'})],
 lighting:{...dusk,ambient:82,key:84,shadowMode:'cast',angle:62,vignette:26},fx:[glow(571,213,580,'#ceec66',44)]});

// The challenge shots separate UI from lighting. Moving an arrow never
// changes the count, character or time-of-day.
shot('T012',[
 actor(white,'lift',649,705,556,340,'diamond_sword',{armor:'diamond',pitch:9,angles:{ra:[-97,4,-23],la:[-18,8,6],head:[3,8,0]},main:tool(114,[-89,89,2],'#ae18ff',213),left:'shield',shield:'#a77c44',shieldPattern:'bars',shieldInk:'#875934',off:tool(93,[-8,16,14]),rim:48})
],{labels:[life(640,146,1277,2,10,{opacity:70})],lighting:{...battleLight,ambient:99,key:57,vignette:23,bloom:23,shadowMode:'contact'},fx:[star(482,96,244,'#cd17ff',88),glow(601,327,677,'#682ea2',24),fx('dust-03',29,{width:538,x:605,y:295,color:'#ffffff'})]});
const versus=(id,first,second,angle,labels)=>split(id,id,first,second,['#43a6fb','#ffc0e3','#ffffff',17,angle,50,0,0],{
 background:{brightness:100,saturation:100,blur:0},lighting:{ambient:87,key:66,angle:33,elevation:48,shadowMode:'round',shadow:89,contrast:106,saturation:110,vignette:4,bloom:5},labels
});
versus('T085',
 actor(white,'calm',289,699,548,22,'iron_sword',{equipment:{boots:'gold'},pitch:-1,main:tool(101,[-5,66,-7])}),
 actor(white,'calm',932,698,555,27,'golden_sword',{armor:'diamond',helmet:'gold',equipment:{boots:'netherite'},pitch:-1,main:tool(151,[-7,74,0],'#ff9f07',88)}),8,
 [txt('Game: 4',317,63,482),txt('Game: 39',952,63,561),txt('#5',99,650,191)]);
versus('T094',
 actor(white,'calm',324,686,576,13,'golden_sword',{armor:'diamond',helmet:'none',pitch:2,main:tool(90,[11,-31,-5])}),
 actor(white,'calm',967,674,588,346,'diamond_sword',{pitch:2,main:tool(92,[20,64,1])}),12,
 [tag('GAME 11',275,647,498,{bg:0,shadow:true}),tag('GAME 20',952,647,501,{bg:0,shadow:true}),tag('P2',1135,61,141,{bg:0,shadow:true})]);
shot('T074',[
 actor(red,'ready',631,589,546,15,'diamond_sword',{pitch:-1,main:tool(115,[-49,-74,0]),rim:45,rimTint:true,rimColor:'#124f93',shadow:0})
],{labels:[life(640,336,1312,5,9,{opacity:100,icon:'flat'}),mark('immortal',632,598,1296,{text:'IMMORTAL',border:5,edge:'#0c0c16'})],
 lighting:{...battleLight,ambient:95,key:73,contrast:104,vignette:9,bloom:27},fx:[glow(664,379,525,'#040520',53),fx('air-10',50)]});
shot('S034',[
 actor(black,'calm',242,759,712,0,'block/tnt',{pitch:4,perspective:23,angles:{head:[0,0,0],ra:[-9,-3,-3]},main:tool(124),rim:12})
],{labels:[mark('inventory-grid',987,446,1103,{angle:-5})],lighting:{ambient:87,key:54,angle:11,contrast:109,bloom:6,vignette:5}});
shot('P048',[
 actor(green,'lift',568,1089,891,19,'diamond_pickaxe',{outer:false,armor:'diamond',helmet:'none',pitch:11,angles:{ra:[-64,-12,-19],head:[2,-5,0]},main:tool(126,[-69,-76,-33]),shadow:0,rim:9})
],{labels:[mark('cave-mob',1148,626,277,{angle:-8}),mark('almost',552,104,803,{fill:1,angle:3.8})],lighting:{ambient:73,key:57,angle:-35,contrast:101,saturation:92,bloom:3,vignette:27}});
shot('J010',[
 actor(jade,'guard',616,671,559,23,'trident',{...gear,trim:'rib',trimColor:'amethyst',pitch:4,angles:{head:[2,-11,-1],ra:[-41,-2,-8]},main:tool(150,[-30,61,-5],'#b031ed',183),rim:41,rimColor:'#9c3bf1',rimTint:true})
],{plate:'T012',labels:[life(640,266,1275,4,10,{opacity:72,icon:'absorbing'})],lighting:{...battleLight,angle:15,key:88,ambient:79,bloom:22,vignette:40,shadowMode:'round'},fx:[glow(501,414,467,'#a515f4',57),star(767,253,299,'#cc3af9',86)]});
shot('J028',[],{labels:[mark('mystery-life',624,258,1198,{angle:2.2}),mark('experience',1265,386,2441,{angle:2.2,amount:0}),mark('held-bar',1444,646,2890,{angle:2.2}),mark('pointer-red',1056,78,333,{angle:146,border:0})],
 lighting:{ambient:80,contrast:103,saturation:107,bloom:8,vignette:9},background:{blur:1,brightness:91}});
shot('MP032',[
 look('manepear',663,1122,903,186,'',{left:'diamond_sword',pitch:7,shadow:0,off:tool(71,[-23,-72,-7],'#632bd0',103),rim:9})
],{labels:[life(641,479,1592,3,8,{opacity:100,wide:false}),mark('power',637,95,1172,{text:'20 Hearts',border:1,edge:'#113553'})],
 lighting:{contrast:106,bloom:6,vignette:12,saturation:119,key:50,ambient:93}});
shot('AC003',[
 actor('cookie','calm',644,357,250,8,'',{pitch:25,angles:{head:[-28,-8,0]},rim:17,perspective:31})
],{labels:[
 mark('island-frame',643,424,728,{behind:true}),
 ...[['sand',522,275],['blue_ice',759,275],['grass_block',641,341],['magma',520,409],['dirt',760,409]].map(([block,x,y])=>pad(block,243,1,1,{bind:'',x,y,tilt:34,azimuth:45,convergence:0,brightness:113})),
 mark('hen',499,218,62),...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,y])=>mark('pointer-red',641+x*248,413+y*225,133,{angle:Math.atan2(y*.73,x)*180/Math.PI,border:0})),txt('DAY 67',1045,74,461)
],lighting:{ambient:95,key:72,angle:-45,shadowMode:'contact',contrast:112,bloom:12,saturation:122,vignette:5}});

function character(raw,stand,i,plate){
 const [x,y,size,yaw]=stand;
 const {skin='steve',suit,trims,left,right,...view}=structuredClone(raw||{});
 const title=i?(plate?.ref==='J005'?'观众 ':'队友 ')+i:'主角';
 const a=C.blankActor(i?'actor'+i:'hero',title,skin);
 Object.assign(a,{pose:'calm',...view,x,y,size,yaw:C.turn(yaw)});
 const pose=C.featuredPoses.find(p=>p.ref===plate?.ref&&p.index===i);
 if(pose){a.pose=pose.id;a.angles={}}
 if(suit)a.armor=C.armorSet(suit);
 for(const slot in trims){
  Object.assign(a.trims[slot],trims[slot]);
  if(trims[slot].trim==='inherit')a.trims[slot].trimColor='inherit';
 }
 for(const [side,item] of [['right',right],['left',left]])if(item){
  a[side]='item/'+item[0];
  Object.assign(a.hands[side],item[1]);
 }
 return a;
}
function calibrated(ref){
 const plate=C.plateByRef[ref];
 const key=plate?.ref||'',setup=C.coverSetups[key]||{};
 const coords=plate?.stands||[[635,662,510,15]];
 const positions=key==='J005'?[...coords,...C.audience]:coords;
 const actors=positions.map((point,i)=>character(setup.cast?.[i],point,i,plate));
 const light=C.plateLight(plate);
 const labels=(setup.labels||[]).map(({id,...values})=>C.labelLayer(id,values));
 const fx=(setup.fx||[]).map(([type,x,y,width,color,opacity])=>C.fxLayer(type,{x,y,width,color,opacity,behind:true}));
 return {version:1,renderVersion:4,name:plate?.name||'我的封面',ref:key,background:{kind:plate?'plate':'empty',ref:key,...C.backdropDefaults(key)},
  actors,army:C.newCrowd(plate),labels,light,fx};
};

function createActor(a,i){
 const {main,off,equipment,...options}=a;
 const item=C.blankActor(i?'actor'+(i+1):'hero',i?'角色 '+(i+1):'主角',a.skin);
 C.changePose(item,a.pose,true);
 Object.assign(item,options);
 if(equipment)Object.assign(item.armor,equipment);
 for(const [side,adjust] of [['right',main],['left',off]]){
  C.fitHand(item,side);
  if(!adjust)continue;
  const {view,...rest}=adjust;
  const h=item.hands[side];
  if(view)[h.pitch,h.yaw,h.roll]=C.wristRotation(item,side,view,item[side]==='item/shield');
  Object.assign(h,rest,{auto:false});
 }
 C.syncActorFacing(item);return item;
}
C.templateOptions=C.references.map(t=>{
 const def=shots.get(t.id),plate=def?.plate||(t.id==='J004'?'J005':t.id);
 if(!def&&!C.coverSetups[plate])throw Error('缺少构图 '+t.id);
 const keywords=[t.title,t.videoId,t.reason,def?.duel?'分屏 对战':null,...(def?.actors||[]).flatMap(a=>[a.skin,C.poseById[a.pose].name])].filter(Boolean).join(' ');
 return {...t,plate,keywords};
});
C.templateById=Object.fromEntries(C.templateOptions.map(r=>[r.id,r]));
C.referenceFor=state=>Object.hasOwn(C.templateById,state.ref)?C.templateById[state.ref]:null;
C.template=request=>{
 const id=Object.hasOwn(C.templateById,request)?request:C.templateOptions[0].id;
 if(id==='J004')return C.redValley();
 if(C.coverSetups[id])return calibrated(id);
 const def=structuredClone(shots.get(id)),plate=C.plateByRef[def.plate];
 const actors=def.actors.map(createActor),army=C.newCrowd();
 if(def.army){
  C.setFormation(army,def.army.shape||'blocks');Object.assign(army,def.army,{show:true});
 }
 const labels=(def.labels||[]).map(l=>C.labelLayer(l.id,l));
 if(['F056','SH006','SH030'].includes(id))labels.filter(l=>l.id==='player').forEach((d,i)=>{
  const a=actors[i];if(!a)return;
  d.bind=a.id;d.playerName=true;const [x,y]=({F056:[[267,145],[1020,145]],SH006:[[304,114],[963,104]],SH030:[[245,124],[969,130]]})[def.id][i];
  d.x-=x;d.y-=y;
 });
 return {version:1,renderVersion:4,ref:id,name:C.refIndex[id].name,
  background:{kind:'plate',ref:def.plate,...C.backdropDefaults(),...def.background},
  actors,army,labels,
  light:{...C.plateLight(plate),...C.lightPresets.find(p=>p.id===def.light),...def.lighting},
  fx:(def.fx||[]).map(l=>C.fxLayer(l.id,l)),...(def.duel?{duel:def.duel}:{})
 };
};
})();
