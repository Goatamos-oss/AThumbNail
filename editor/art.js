/* Field kit. All generated art below uses an original pixel grid. The base
   terrain is mapped from the separately credited CC0 pack in assets/blocks.js. */
(()=>{
'use strict';
const C=window.CoverStudio,{canvas,shade,mix,random}=C,blocks=window.BlockArt;
const L=window.CoverLocal={names:{},plates:[],players:[],packs:{},pool:blocks.data.slice(),defaultVersion:'原野 16×',photos:{},cards:{}};
const pack=L.packs[L.defaultVersion]={};
for(const [name,id] of Object.entries(blocks.names))pack['block/'+name]=id;
const add=(name,pic)=>pack[name]=L.pool.push(pic.toDataURL())-1;
const rect=(g,x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
const pixel=(g,x,y,col)=>rect(g,x,y,1,1,col);
function tile(w,h,paint){
 const c=canvas(w,h),g=c.getContext('2d');g.imageSmoothingEnabled=false;
 paint(g,(x,y,w,h,col)=>rect(g,x,y,w,h,col));return c;
}
function stamp(g,x,y,rows,colors){
 rows.forEach((line,j)=>[...line].forEach((c,i)=>{if(colors[c])pixel(g,x+i,y+j,colors[c])}));
}
function noisy(g,x,y,w,h,col,range,rand){
 for(let j=0;j<h;j++)for(let i=0;i<w;i++)pixel(g,x+i,y+j,shade(col,1+(rand()-.5)*range));
}
const variants={
 diamond:'#4ff4e8',gold:'#ffc341',iron:'#cad5df',netherite:'#463956',copper:'#ed9359',
 emerald:'#52e880',amethyst:'#b379ff',redstone:'#f53337',lapis:'#387eff',quartz:'#fff4d8',resin:'#ff811c'
};
const metals={diamond:'钻石',iron:'铁',gold:'金',netherite:'下界合金',copper:'铜',emerald:'绿宝石'};
const elevated={redstone_block:'#ad121e',magma:'#f97219',sea_lantern:'#b5fff8',glowstone:'#fdcc6b',
 shroomlight:'#ff9651',lava_still:'#fa5921',ochre_froglight_side:'#fff5cf',nether_portal:'#8b36df',
 cherry_planks:'#f9c8c0',dark_oak_planks:'#442830',warped_planks:'#166765',crimson_planks:'#72283e',
 dark_prismarine:'#264c4d',black_concrete:'#23252e',magenta_concrete:'#b64093',pink_wool:'#f782ac',orange_terracotta:'#c56037',
 white_concrete:'#edf3f5',yellow_concrete:'#ffc130',blue_concrete:'#3446a0',lime_concrete:'#76b636',cyan_concrete:'#16798f',purple_concrete:'#722795',
 purpur_block:'#a974a5',prismarine_bricks:'#77c5ad',cut_copper:'#ba6937',oxidized_copper:'#41aa93',nether_bricks:'#391827',red_nether_bricks:'#7c2423',
 water_still:'#398ee4',water_flow:'#418acc',red_sandstone:'#b45c32',end_stone:'#eae4a3',cherry_leaves:'#ff92bd',tnt_side:'#dc4328',tnt_top:'#bc301d',tnt_bottom:'#c74b28',
 furnace_front:'#64677a',furnace_top:'#92949f',crafting_table_front:'#82452e',crafting_table_top:'#a76f42',bookshelf:'#ae7547',barrel_side:'#a37249'};
for(const k of Object.keys(metals))elevated[k+'_block']=variants[k];
const rand=random(62478);
for(const [id,color] of Object.entries(elevated)){
 add('block/'+id,tile(16,16,(g,r)=>{
  const lit=/glowstone|lantern|light|portal|lava|magma/.test(id);
  noisy(g,0,0,16,16,color,lit?.63:id.includes('concrete')?.09:.2,rand);
  if(/_planks|bricks|prismarine/.test(id)){
   for(let i=0;i<4;i++){
    r(0,i*4,16,1,shade(color,.63));r(1,i*4+1,13,1,shade(color,1.13));
    const x=(i%2)*6+1;r(x,i*4,1,4,shade(color,.6));r(x+4,i*4+3,3,1,shade(color,.78));
   }
  }else if(id==='cherry_leaves'){
   for(let i=0;i<75;i++)r(rand()*15|0,rand()*15|0,2,2,['#fff0fc','#f278ae','#ffcfe2','#a74278'][i%4]);
  }else if(id==='water_still'||id==='water_flow'){
   for(let i=0;i<10;i++)r(rand()*16|0,rand()*16|0,2+i%6,1,i%2?'#50b0e5':'#76d8f0');
  }else if(lit&&id!=='sea_lantern'){
   for(let i=0;i<27;i++)r(rand()*14|0,rand()*14|0,2+i%3,1+i%4,i%2?shade(color,id==='magma'?.23:.55):mix(color,'#ffff97',.52));
  }else if(/_block|_copper|sea_lantern/.test(id)){
   for(const [a,b] of [[0,.52],[1,.78],[2,1.12]]){r(a,a,16-2*a,1,shade(color,b));r(a,a,1,16-2*a,shade(color,b));r(a,15-a,16-2*a,1,shade(color,b*.77));r(15-a,a,1,16-2*a,shade(color,b*.71))}
   for(let i=2;i<12;i++)r(i,13-i,2,2,mix(color,'#ffffff',.45));
  }else if(id==='bookshelf'){for(let j=0;j<2;j++){r(0,j*8,16,2,'#5b3525');for(let i=0;i<8;i++)r(i*2,3+j*8,1,5,['#1d524e','#ad303b','#b7984d'][i%3])}}
  else if(id==='tnt_side'){r(0,5,16,6,'#fff6e6');stamp(g,1,6,['333030030333','030033030030','030030330030','030030030030'],{3:'#352028',2:'#49333d'})}
  else if(id==='furnace_front'){r(2,3,12,3,'#262833');r(3,9,10,6,'#28202b');r(4,12,8,2,'#ff832e')}
  else if(id==='crafting_table_top'){for(let i=0;i<4;i++){r(i*5,0,1,16,'#542d23');r(0,i*5,16,1,'#542d23')}}
 }));
}
// Parts share the same stem at the edge of two adjacent blocks.
for(const part of ['top','bottom']){
 add('block/sunflower_'+part,tile(16,16,(g,r)=>{
  const top=part==='top';
  r(7,top?7:0,2,top?9:16,'#457f27');r(8,top?9:0,1,top?7:16,'#97b72e');
  if(top){
   stamp(g,2,0,['....aa.ba...','..a.abaaca..','baaabbbbacca','.abdedddbaa.','.abdfdedbaa.','babdefedbbba','.abdeeedbbaa','.aabdddbba..','..abbbbabaa.','.aababbaba..','....aa.ba...'],{a:'#ffdb2e',b:'#ffa118',c:'#fff4a0',d:'#a94d17',e:'#573421',f:'#30211b'});
   r(10,12,3,1,'#749c1b');r(9,13,3,1,'#357125');
  }else{
   for(let k=0;k<6;k++){
    r(1+k,2+k,2,3,'#599922');r(2+k,3+k,3,1,'#90b831');
    r(9+k,10-k,2,3,'#427f20');r(8+k,9-k,3,1,'#93b932');
   }
  }
 }));
}
for(const [name,col] of [['ice','#86c4f3'],['blue_ice','#5591de'],['packed_ice','#91ccec']]){
 const seq=random(1816);add('block/'+name,tile(16,16,(g,r)=>{
  noisy(g,0,0,16,16,col,.148,seq);
  for(let j=0;j<20;j++){
   const x=seq()*15|0,y=seq()*15|0;
   for(let i=0;i<2+j%4;i++)r(x-i,y+i,2,1,j%2?shade(col,.87):mix(col,'#f5ffff',.36));
  }
 }));
}
add('block/pink_petals',tile(16,16,(g,r)=>{for(const [x,y] of [[3,2],[7,10],[12,6],[2,11]]){r(x-1,y,3,1,'#ff8eac');r(x,y-1,1,3,'#ffcada');r(x,y,1,1,'#ffe5a2')}}));
for(const [id,col] of Object.entries({dirt_path_top:'#be9154',stripped_spruce_log:'#835f3e',stripped_dark_oak_wood:'#624134',stripped_birch_wood:'#e3cb91',stripped_birch_log:'#e7d69d',white_terracotta:'#d8bca7',stripped_crimson_stem:'#982041',light_blue_stained_glass:'#72cbe6',yellow_stained_glass:'#ffde76',smooth_quartz:'#fcf2e5'})){
 const noise=random(887);add('block/'+id,tile(16,16,(g,r)=>{
  noisy(g,0,0,16,16,col,id.includes('glass')?.08:.22,noise);
  if(id.includes('stripped'))for(let x=0;x<16;x++)r(x,noise()*9|0,1,7,shade(col,.83+.22*noise()));
  if(id.includes('glass'))for(let k=0;k<16;k++){r(k,15-k,2,1,mix(col,'#ffffff',.61));r(0,k,1,1,shade(col,.68));r(k,0,1,1,shade(col,.68))}
 }));
}

const blockLabels='stone 石头,grass_block 草方块,stone_bricks 石砖,netherrack 下界岩,snow_block 雪块,deepslate_tiles 深板岩瓦,oak_planks 橡木板,blackstone 黑石,cobblestone 圆石,polished_andesite 平滑安山岩,polished_deepslate 磨制深板岩,end_stone 末地石,dirt 泥土,moss_block 苔藓块,podzol 灰化土,sand 沙子,sandstone 砂岩,red_sandstone 红砂岩,gravel 沙砾,andesite 安山岩,diorite 闪长岩,granite 花岗岩,tuff 凝灰岩,obsidian 黑曜石,bedrock 基岩,bricks 红砖,mossy_stone_bricks 苔石砖,cracked_stone_bricks 裂石砖,polished_blackstone_bricks 磨制黑石砖,nether_bricks 下界砖,red_nether_bricks 红色下界砖,basalt 玄武岩,magma 岩浆块,soul_sand 灵魂沙,quartz_block 石英块,calcite 方解石,smooth_stone 平滑石头,packed_ice 浮冰,blue_ice 蓝冰,prismarine 海晶石,dark_prismarine 暗海晶石,sea_lantern 海晶灯,glowstone 萤石,oak_log 橡木原木,spruce_planks 云杉木板,dark_oak_planks 深色橡木板,cherry_planks 樱花木板,bamboo_planks 竹板,warped_planks 诡异木板,crimson_planks 绯红木板,amethyst_block 紫水晶块,oxidized_copper 氧化铜块,ice 冰,bookshelf 书架,crafting_table 工作台,furnace 熔炉,cherry_leaves 樱花树叶,tnt 炸药方块,lapis_block 青金石块';
for(const str of blockLabels.split(',')){const [id,title]=str.split(' ');L.names['block/'+id]=title}
for(const [id,name] of Object.entries(metals))L.names['block/'+id+'_block']=name+'块';
pack['block/soul_sand']=pack['block/mud'];pack['block/lapis_block']=pack['block/blue_concrete'];


// Java-style UV layout with separate hair, hood, coat and boot overlays.
// Each face design is drawn individually so changing a preset changes its
// silhouette, expression and costume, as well as the palette.
// Palette studies for the reference shots. These are replaceable stand-ins,
// separate from an account's current Mojang profile texture.
const actors=[
 ['steve','Steve · 史蒂夫','steve','#11b8bd','#433bb0','#d8a37f','#b98261','#3d281e','#464db8'],
 ['alex','Alex · 艾利克斯','alex','#77a355','#6a422e','#455c37','#f2c39c','#d5893a','#28692d'],
 ['flamefrags','FlameFrags','fire','#10101a','#13101b','#ffff24','#ffc097','#3f3131','#ff1910'],
 ['clownpierce','ClownPierce','mask','#120e18','#130c15','#d7223b','#fffcef','#1d0e19','#1b0a0d'],
 ['sharpness','Sharpness','blond','#121119','#191622','#ff3316','#ffdab3','#fbcc72','#944725'],
 ['sponker','Sponker','ice','#f1f9ff','#172c49','#52adf2','#f9e7d6','#e4f9ff','#2556a7'],
 ['swight','Swight','ice','#15161d','#13141a','#ff8c35','#fee3c5','#e1efff','#429ac6'],
 ['parrotx2','ParrotX2','bird','#12f23a','#07c9c0','#ffe900','#16b933','#13f42f','#060a12'],
 ['wemmbu','Wemmbu','violet','#9711e1','#850acd','#ffdb16','#bf1dfe','#ab0eff','#280337'],
 ['wmclassic','Wemmbu · 经典','violet','#9700df','#8600ce','#ffcc00','#a911ec','#9300d9','#160432'],
 ['spokeishere','SpokeIsHere','rainbow','#100e15','#120f16','#ff004b','#100d12','#0e0d10','#fff7ec'],
 ['jaden_man','JADEN_MAN','split','#23234f','#101122','#964bff','#ffcc98','#17142a','#ffffff'],
 ['flowclassic','Flowtives · 白帽','white','#fffbf6','#f4edf7','#fffcf9','#945242','#663725','#f9ffff'],
 ['theobald','TheobaldTheBird','birdking','#151416','#17161a','#fff1ab','#f4a831','#ffe17a','#000000'],
 ['manepear','ManePear','orange','#ffa10f','#ff7c10','#ffe135','#ff8223','#ec8420','#fffee4'],
 ['minutetech','MinuteTech','ice','#1a1c29','#141523','#5c62cb','#f2c19b','#75baff','#3b6eaa'],
 ['theg0dofwar','TheG0dOfWar','split','#401759','#251937','#fb7041','#fec396','#352019','#302120'],
 ['lettucek','LettuceK','mask','#201729','#141019','#f52d45','#fffcfa','#201327','#2f8f61'],
 ['sargelaw','SargeLaw','blond','#632453','#251635','#ff8a3d','#c27a55','#efc359','#714329'],
 ['derapchu','Derapchu','ice','#2049ad','#1b2656','#88ddfc','#fac8a9','#f0fbff','#00adbe'],
 ['cookie','Cookie','cookie','#47355f','#f5f3df','#fdc455','#ec8e2c','#b4691e','#371a18'],
 ['glitch','失踪的旅人','screen','#17141d','#15101a','#e726f0','#120e13','#d4ebff','#31d4eb'],
 ['hunter','暗红守卫','warden','#282137','#211e31','#e12533','#201222','#1e111f','#e71720'],
 ['lime','草绿','plain','#5cff59','#5be866','#d0ff28','#51f961','#56ec65','#11371a'],
 ['dusk','冰色兜帽','shade','#18151f','#121119','#496287','#0d111d','#2c4b64','#bddbff'],
 ['crimson','红莲','warden','#1a0919','#180d1c','#e51723','#150b17','#110b13','#ff212a'],
 ['creeper','像素怪脸','creeper','#a8d4ad','#98c89c','#d4ffd6','#a7d9ad','#a5d098','#212722'],
 ['noor','Noor','steve','#da7428','#514248','#e7c86b','#824a38','#261f24','#352225'],
 ['kai','Kai','alex','#654ead','#24253e','#ffdc7c','#bf7b59','#39313c','#522485'],
 ['sunny','Sunny','steve','#f1b74b','#434552','#82422b','#d6915c','#d34f2e','#3b3515']
];
const rainbow=['#00cb3f','#00c5be','#1335de','#8201fe','#fe00b4','#ff122d','#ff8b00','#fff200'];
for(const [id,name,mode,shirt,pants,trim,skin,hair,eye] of actors){
 const img=tile(64,64,(g,r)=>{
  const solid=(x,y,w,h,c,n=.08)=>noisy(g,x,y,w,h,c,n,rand);
  const face=(x,y,w,h,c)=>r(x+8,y+8,w,h,c);
  const black='#0d0912',white='#fffaf5';
  const cloth=(x,y,w,h,c)=>{solid(x,y,w,h,c);r(x,y+h-1,w,1,shade(c,.81))};
  const band=(x,y,w,h)=>{for(let i=0;i<w;i++)r(x+i,y,1,h,rainbow[Math.floor(i*8/w)])};
  solid(8,0,16,8,hair);solid(0,8,32,8,hair);solid(8,8,8,8,skin);
  cloth(20,16,16,4,shirt);cloth(16,20,24,12,shirt);
  for(const [x,y,arm] of [[40,16,true],[32,48,true],[0,16,false],[16,48,false]]){
   const tone=arm?shirt:pants;
   solid(x+4,y,8,4,tone);cloth(x,y+4,16,12,tone);
   if(arm&&['steve','alex','white','cookie','birdking','ice','blond','fire','split','screen'].includes(mode)){
    const start=mode==='steve'?8:mode==='alex'||mode==='cookie'?9:14;
    cloth(x,y+start,16,16-start,skin);
   }else if(!arm&&['steve','alex','cookie','birdking'].includes(mode))cloth(x,y+13,16,3,mode==='birdking'?'#f6e9d8':'#37323a');
   if(mode==='fire'){
    for(let j=0;j<16;j++){
     const h=arm?4+Math.round(Math.cos(2*j)*1.5):1+Math.floor(j/4)%2;
     for(let b=0;b<h;b++)r(x+j,y+(arm?13:15)-b,1,1,['#ffdd07','#ff9d00','#fc4c00','#ef2000','#c91007','#931307'][b]);
    }
    if(arm){r(x,y+5,16,1,'#351e29');r(x+2,y+5,1,3,'#bc2614')}
   }
   if(mode==='rainbow'){
    band(x,y+(arm?12:14),16,2);
    if(arm){r(x+1,y+4,2,5,'#fc0b44');r(x+9,y+4,1,4,'#ff6104');r(x+11,y+4,1,5,'#ffee00')}
   }
   if(mode==='bird'){r(x,y+(arm?4:11),16,4,arm?'#ff8104':'#fbff00');r(x,y+14,16,2,arm?'#08cebd':'#fdf731')}
   if(['mask','split','blond','ice','shade','warden'].includes(mode)){r(x,y+11,16,1,trim);if(arm){r(x,y+5,16,1,trim);r(x,y+7,16,1,shade(trim,.72))}}
   if(mode==='screen')r(x,y+14,16,2,arm?white:'#824e32');
  }
  function normal(){
   face(0,0,8,2,hair);face(0,2,1,2,hair);face(7,2,1,2,hair);
   face(1,4,6,1,white);face(3,4,2,1,skin);
   face(2,4,1,1,eye);face(5,4,1,1,eye);face(3,5,2,1,shade(skin,.8));
   r(22,20,4,1,skin);r(23,21,2,1,skin);
  }
  if(mode==='steve'){
   normal();face(2,6,4,2,shade(hair,1.4));face(3,6,2,1,shade(skin,.92));
   r(20,29,1,3,pants);r(21,30,2,2,pants);r(23,31,2,1,pants);r(27,30,1,2,pants);
   r(21,23,1,4,shade(shirt,.86));r(26,24,1,5,shade(shirt,.85));r(36,22,1,6,shade(shirt,.87));
  }else if(mode==='alex'){
   normal();face(1,1,3,2,hair);r(20,20,2,6,hair);r(21,25,2,3,hair);
   r(32,20,8,4,hair);r(34,24,5,3,hair);r(16,28,24,1,'#55371b');r(23,28,2,1,'#edcf7e');
  }else if(mode==='fire'){
   solid(8,8,8,8,hair,.12);
   for(let x=0;x<32;x++){
    const front=x>=8&&x<16;
    if(x%3===1)r(x,8,1,7,shade(hair,1.28));
    if(x%2===1&&x!==15){
     r(x,11,1,2,front&&x===13?'#ffdb19':x===9?'#ff5214':eye);
     r(x+32,9,1,5,shade(hair,.86));
    }
   }
   for(const x of [20,32]){
    stamp(g,x,21,['...r....','..or.r..','..yorro.','.ryyorro','.oyyyyro','..ooooo.','...rrr..'],{r:'#e81c00',o:'#ff7800',y:'#ffe713'});
   }
   r(16,29,24,1,'#d52910');r(21,29,3,1,'#ffdc06');r(35,29,2,1,'#ffcd11');
  }else if(mode==='rainbow'){
   for(const x of [0,8,16,24])band(x,10,8,2);face(1,4,2,1,white);face(2,3,1,1,white);face(5,4,2,1,white);face(5,3,1,1,white);
   for(const x of [23,35]){r(x,23,1,1,'#0080fe');r(x,24,1,1,'#00ff84');r(x+1,24,1,2,'#ffe701');r(x+1,26,1,1,'#ff0900')}
   band(16,30,24,1);
  }else if(mode==='bird'){
   for(let j=0;j<8;j++)for(let x=0;x<32;x++)r(x,8+j,1,1,mix('#10fb38','#007b81',Math.min(1,j/11+(x>23?.27:0))));
   face(1,2,2,2,white);face(5,2,2,2,white);face(2,3,1,1,black);face(5,3,1,1,black);face(3,4,2,2,'#ffd406');face(3,5,2,1,'#ff9500');
   for(let i=0;i<8;i++)r(16,22+i,24,1,mix('#c1fd21','#05d6b7',i/7));
   stamp(g,32,20,['..rrr...','.rkkrr..','.rwkrry.','..yrroo.','...rrr..','..rryry.','..ryby..','.rybbc..','..bbcc..','.bbcc...','bbc.....','c.......'],{r:'#ed1405',o:'#fe9702',y:'#ffeb07',b:'#164af6',c:'#03becd',w:white,k:black});
   r(32,10,32,1,'#ffa414');r(32,9,32,1,'#ffeb05');for(let k=32;k<64;k+=2)r(k,8,1,1,'#fff12b');
  }else if(mode==='violet'){
   face(1,4,1,1,eye);face(6,4,1,1,eye);face(2,5,1,1,eye);face(5,5,1,1,eye);face(3,6,2,1,eye);
   for(const x of [8,9,10,7,6])r(x,8,1,1,trim);
   r(7,9,2,1,trim);r(6,9,1,1,trim);
  }else if(mode==='mask'){
   face(0,0,8,1,hair);face(0,7,8,1,hair);
   for(const x of [1,5]){face(x,2,2,3,eye);face(x,1,1,1,black)}
   face(2,6,4,1,'#c62131');r(0,11,8,1,trim);r(16,11,16,1,trim);
   for(let i=0;i<3;i++)r(23,22+3*i,1,1,white);
  }else if(mode==='split'){
   normal();face(0,0,4,8,hair);face(1,4,2,1,eye);face(5,4,1,1,hair);face(0,5,8,3,black);r(23,21,2,6,trim);
  }else if(mode==='screen'){
   face(0,0,8,8,'#ddecff');face(1,1,6,5,eye);face(1,2,6,4,black);r(23,20,2,6,trim);r(22,20,4,1,white);
  }else if(mode==='white'){
   r(0,8,32,3,white);r(32,8,32,3,white);r(32,10,32,1,'#eeefff');r(40,0,8,8,white);
   face(1,3,2,1,white);face(5,3,2,1,white);face(2,3,1,1,'#786259');face(5,3,1,1,'#786259');
   face(0,5,8,3,hair);face(3,5,2,1,skin);r(22,20,4,1,skin);
  }else if(mode==='birdking'){
   r(0,10,32,2,black);face(1,4,1,1,eye);face(6,4,1,1,eye);face(2,5,4,2,'#ffb030');
   r(32,9,32,1,'#fab61c');for(let i=0;i<32;i+=3)r(32+i,8,2,1,hair);
   for(let i=0;i<4;i++){r(20+i,20+i,1,1,trim);r(27-i,20+i,1,1,trim)}
   r(23,24,2,2,trim);
  }else if(mode==='creeper'){
   solid(8,8,8,8,skin,.49);face(1,2,2,2,black);face(5,2,2,2,black);face(3,4,2,2,black);face(2,5,1,2,black);face(5,5,1,2,black);
  }else if(mode==='warden'){
   r(0,10,32,1,trim);face(0,2,8,1,skin);face(0,3,3,1,trim);face(5,3,3,1,trim);face(3,5,2,2,trim);
  }else if(mode==='plain'||mode==='shade'){
   face(1,4,1,1,eye);face(6,4,1,1,eye);face(3,5,2,1,eye);
  }else if(mode==='orange'||mode==='cookie'){
   face(0,0,8,8,skin);face(1,3,1,2,eye);face(6,3,1,2,eye);face(2,6,4,1,white);
   for(let i=0;i<7;i++)r(20+(i*5)%8,22+(i*7)%8,1,2,trim);
   if(mode==='cookie')for(const x of [0,8,16,24]){r(x+2,8,1,1,'#9b4823');r(x+5,9,1,1,'#8b5026')}
  }else{
   normal();face(1,1,6,2,hair);face(4,2,2,2,hair);face(1,5,2,1,eye);face(5,5,2,1,eye);
   r(32,8,32,2,hair);r(40,0,8,8,hair);
   r(40,9,1,5,hair);r(47,9,1,5,hair);r(43,10,2,2,hair);
   r(43,10,1,1,mix(white,hair,.3));r(41,9,2,1,shade(hair,.91));r(46,9,1,2,shade(hair,.89));
   r(22,20,4,1,trim);r(23,21,2,4,'#f1f6ff');r(22,28,4,1,trim);
  }
 });
 const texture=add('player/'+id,img);
 L.players.push({id,name,slim:mode==='alex',texture,study:true});
}

const roster=[
 ['flare','烬焰','oni','#e22428','#280f24','#ffc04e','#2d101e','#490b12','#fff7d6'],
 ['nyx','紫夜','mask','#a047fb','#251443','#fcdfff','#211235','#321341','#ff579d'],
 ['sol','曙光','scout','#3f88dc','#192944','#ffe88d','#ffbe8f','#60342a','#40e1fa'],
 ['nova','流星','hood','#d9f6ff','#273b67','#5df4eb','#ffd2aa','#623240','#36e5d6'],
 ['moss','林野','hood','#46995a','#163939','#ffda72','#dda173','#5c332d','#aff464'],
 ['sage','霜行','mask','#45d2e2','#0d314d','#e6fbff','#6de7ff','#102943','#172d4f'],
 ['gold','云冠','king','#fa9e17','#623132','#fff078','#e7aa86','#392023','#61efdc'],
 ['lotus','樱落','scout','#f386aa','#61244d','#ffdfbb','#ffdbba','#7f4956','#b14aa4'],
 ['mint','浅湾','mask','#31e3c2','#11343e','#dbfdf2','#71f2cf','#1b645a','#117565'],
 ['ember','熔火','knight','#ea5925','#28202b','#ffd754','#a03623','#381a27','#fff578'],
 ['void','黑曜','knight','#41325f','#151221','#af71ff','#191229','#170c2d','#ea4aff'],
 ['ocean','深海','oni','#1476ca','#141f4c','#4eeeff','#16265b','#0f1a3c','#dfffff'],
 ['tiger','赤沙','hood','#e78d23','#5b3733','#fff9db','#ffbc8a','#4f282e','#5a9c72'],
 ['echo','青锋','knight','#63c8bf','#192737','#f1ffe4','#153546','#102338','#5afcff'],
 ['ruby','红莲','king','#d13653','#2b1530','#ffd965','#f9b997','#422432','#e13149'],
 ['snow','白露','scout','#a9bceb','#302d4c','#fff8df','#e9aa8f','#e5e7ef','#5c70df']
];
for(const [id,name,style,coat,ink,accent,face,hair,eye] of roster){
 const image=tile(64,64,(g,r)=>{
  const night=shade(ink,.62),hi=mix(coat,'#ffffff',.22),low=shade(coat,.63);
  const masked=['oni','mask','knight'].includes(style);
  const base=masked?ink:hair;
  r(8,0,16,8,base);noisy(g,0,8,32,8,base,.25,rand);
  r(8,8,8,8,face);r(0,14,32,2,ink);
  const map={k:night,d:ink,c:coat,a:accent,h:hair,f:face,l:hi,s:shade(face,.76),w:'#fffafa',e:eye};
  const patterns={
   oni:['kkcccckk','kccddcck','cddccddc','dkddddkd','daekkead','dkddddkd','kdcddcdk','kkdccdkk'],
   mask:['ccaaaaac','caawwaac','aawwawaa','aakcacka','aekaaeka','awaddaaw','caakaaac','cccaaccc'],
   knight:['dlccccld','cllaallc','cldkkdlc','dkkkkkkd','deekkeed','ldkaakdl','cldkkdlc','klcccclk'],
   hood:['cllllllc','lcchhccl','chhhfhhc','chffffhc','cweffewc','ceffffec','dffsfffd','cddccddc'],
   king:['haaacaah','hhhhhhhh','hhfhffhh','hffffffh','fweffewf','feffffef','fffsffff','sffffffs'],
   scout:['hhhhhhhh','hhhhhhhh','hhfhffhh','hffffffh','fweffewf','feffffef','fffsffff','sffffffs']
  };
  stamp(g,8,8,patterns[style],map);
  for(const x of [0,16,24]){
   r(x,8,8,1,masked?coat:base);r(x,13,8,1,masked?low:shade(hair,.83));
   if(masked){r(x+1,9,5,1,coat);r(x+2,10,3,1,low);r(x+3,12,2,1,accent)}
  }
  if(style==='king'){
   r(32,9,32,2,'#f7a92c');r(32,9,32,1,accent);
   for(let i=0;i<32;i+=3)r(32+i,8,1,1,accent);
   r(43,8,2,3,'#e9534c');r(43,8,1,2,'#ffb683');
  }else if(masked){
   r(40,0,8,8,low);r(32,8,32,1,hi);r(32,9,8,1,coat);r(48,9,16,1,coat);
   r(40,9,1,4,low);r(47,9,1,4,low);
   if(style==='oni'){r(40,8,1,2,accent);r(47,8,1,2,accent)}
   if(style==='mask'){r(41,9,2,1,accent);r(45,9,2,1,accent);r(43,8,2,1,'#ffffff')}
  }else{
   const top=style==='hood'?coat:hair;
   noisy(g,40,0,8,8,top,.16,rand);r(32,8,32,2,top);r(32,10,8,4,top);r(48,10,16,4,top);
   r(40,10,1,3,top);r(41,10,2,1,top);r(44,10,1,1,top);r(46,10,2,2,top);
   if(style==='scout'){r(32,9,8,2,ink);r(48,9,16,2,ink);r(41,8,6,2,ink);r(41,9,2,1,hi);r(45,9,2,1,hi)}
  }
  r(20,16,16,4,low);noisy(g,16,20,24,12,ink,.19,rand);
  r(16,20,24,2,coat);r(16,28,24,2,night);r(23,28,2,2,accent);
  for(const x of [20,32]){
   r(x,20,2,8,low);r(x+6,20,2,8,low);r(x+1,20,1,7,coat);r(x+6,20,1,7,coat);
   r(x+2,22,4,1,accent);r(x+3,23,2,2,hi);r(x+3,25,2,1,accent);
   r(x,36,8,2,low);r(x+1,37,6,1,coat);r(x+2,38,4,1,hi);
   r(x,45,2,2,coat);r(x+6,45,2,2,coat);
  }
  if(style==='king'){r(32,36,8,12,coat);r(33,37,6,1,accent);r(35,39,2,6,accent);r(33,41,6,1,accent)}
  if(style==='scout')for(let i=0;i<8;i++){r(27-i,36+i,1,2,'#6e3c2b');r(27-i,36+i,1,1,'#ce8d49')}
  for(const [x,y,X,Y] of [[40,16,40,32],[32,48,48,48]]){
   r(x+4,y,8,4,coat);noisy(g,x,y+4,16,12,ink,.22,rand);
   r(x,y+4,16,3,coat);r(x,y+7,16,1,low);r(x,y+11,16,1,coat);
   r(x,y+12,16,1,accent);r(x,y+13,16,3,masked?low:face);
   r(X+4,Y,4,4,hi);r(X,Y+4,16,3,low);r(X,Y+4,16,1,hi);
   r(X+4,Y+5,3,2,coat);r(X+5,Y+5,2,1,accent);
   if(masked){r(X,Y+9,16,2,low);r(X,Y+9,16,1,coat);r(X,Y+14,16,2,night)}
  }
  for(const [x,y,X,Y] of [[0,16,0,32],[16,48,0,48]]){
   r(x+4,y,8,4,night);noisy(g,x,y+4,16,12,ink,.25,rand);
   r(x,y+10,16,1,night);r(x,y+12,16,1,low);r(x,y+13,16,2,night);r(x,y+15,16,1,hi);
   r(X,Y+11,16,2,low);r(X,Y+11,16,1,coat);r(X+4,Y+10,4,2,coat);r(X+5,Y+11,2,1,accent);
  }
 });
 const texture=add('player/'+id,image);L.players.push({id,name,slim:false,texture});
}
// Independently authored armour and inlay UVs. Trim pigments are separate
// from layout so custom Java resource packs can replace either layer.
const alloy={...variants,chainmail:'#858899',leather:'#bbbbbb'};
for(const [id,col] of Object.entries(alloy)){
 if(!metals[id]&&!['chainmail','leather'].includes(id))continue;
 for(const leggings of [false,true])add('entity/equipment/'+(leggings?'humanoid_leggings/':'humanoid/')+id,tile(64,32,(g,r)=>{
  const dark=shade(col,.44),dim=shade(col,.69),glint=mix(col,'#ffffff',.56),lit=mix(col,'#ffffff',.25);
  function plate(x,y,w,h){
   noisy(g,x,y,w,h,col,.19,rand);
   r(x,y,w,1,lit);r(x,y+h-1,w,1,dark);r(x,y,1,h,dim);
   if(h>=4){r(x+1,y+1,1,h-2,lit);r(x+1,y+1,Math.min(3,w-1),1,glint)}
   if(id==='chainmail')for(let a=0;a<w;a++)for(let b=0;b<h;b++)if((a+b)%2===1)g.clearRect(x+a,y+b,1,1);
  }
  if(leggings){
   for(let x=0;x<16;x+=4){plate(x,20,4,9);r(x,25,4,1,dim)}
   r(4,16,8,4,col);plate(16,30,24,2);r(20,16,16,4,col);
  }else{
   plate(8,0,8,8);plate(0,8,32,8);r(0,9,32,1,lit);r(8,9,8,1,glint);
   g.clearRect(9,11,6,5);g.clearRect(8,15,8,1);r(8,10,8,1,dark);
   r(20,16,16,4,col);plate(16,20,24,10);r(20,28,8,1,dim);
   for(const x of [20,32]){r(x+2,20,4,2,dark);r(x+3,22,2,1,dim);r(x,24,3,1,lit);r(x+5,24,3,1,lit)}
   for(let x=40;x<56;x+=4)plate(x,20,4,5);
   plate(44,16,4,4);r(48,16,4,4,dark);
   for(let x=0;x<16;x+=4)plate(x,28,4,4);
   r(8,16,4,4,dark);
  }
 }));
}

const grays=['#474747','#666666','#808080','#999999','#aaaaaa','#bbbbbb','#dddddd','#eeeeee'];
for(const [id,col] of Object.entries({...variants,trim_palette:'#999999'})){
 const tones=grays.map((t,i)=>id==='trim_palette'?t:i<5?shade(col,.37+i*.16):mix(col,'#ffffff',(i-4)*.21));
 add('trims/color_palettes/'+id,tile(8,1,g=>tones.forEach((c,i)=>pixel(g,i,0,c))));
}
const patterns=['sentry','dune','coast','wild','ward','eye','vex','tide','snout','rib','spire','wayfinder','shaper','silence','raiser','host','flow','bolt'];
const designs=[
 [1,2,2,1],[0,1,2,3],[0,0,1,2],[2,1,3,2],[2,3,3,1],[2,1,0,0],[4,2,1,0],[3,2,1,1],[0,0,3,2],
 [1,3,2,4],[2,3,4,0],[1,2,3,3],[4,3,3,2],[1,4,5,6],[3,2,3,4],[1,4,2,2],[2,0,1,2],[4,4,1,0]
];
patterns.forEach((name,i)=>{
 for(const leggings of [false,true]){
  add('trims/entity/'+(leggings?'humanoid_leggings/':'humanoid/')+name,tile(64,32,(g,r)=>{
   const a=designs[i],line=grays[4],highlight=grays[6];
   if(leggings){
    r(16,30,24,1,line);
    for(let x=0;x<16;x+=4){r(x+a[0]%3,20,1,6,line);r(x,26,4,1,highlight);r(x+a[1]%3,27,2,1,line)}
   }else{
    for(let x=0;x<32;x+=8){
     r(x,8+(i%3===0?2:1),8,1,line);
     r(x+3,8,2,1,highlight);
     if(x!==8){r(x+(i%3),10,1,4,line);r(x+7-i%3,10,1,4,line)}
    }
    for(let x=0;x<16;x+=4){r(x,29,4,1,line);r(x+i%3,28,2,1,highlight)}
    for(const x of [20,32]){
     for(let j=0;j<4;j++)for(const off of [j,7-j]){
      r(x+off,21+a[j],1,i%4===0?2:1,line);r(x+off,27-a[j]%3,1,1,highlight);
      if(i%2)r(x+off,28,1,1,line);
     }
    }
    for(let x=40;x<56;x+=4){r(x,23,4,1,line);r(x+i%3,21,2,2,highlight)}
    if(i%3===2){r(44,16,4,1,line);r(44,19,4,1,line)}
   }
  }));
 }
});
for(const k of ['shield_base','shield_base_nopattern','base','stripe_middle','cross','circle','rhombus','border','gradient','creeper','flower']){
 add('entity/shield/'+k,tile(64,64,(g,r)=>{
  const white='#ffffff';
  if(k.startsWith('shield_')){
   noisy(g,0,0,26,24,'#715143',.25,rand);
   r(1,1,12,22,'#858795');r(1,1,12,1,'#e7e6f0');r(1,1,1,22,'#c0c5d4');
   r(12,1,1,22,'#444355');r(1,22,12,1,'#3c3b4b');
   for(let i=0;i<5;i++)r(2+i*2,2,2,20,i%2?'#855442':'#a77351');
   for(let i=0;i<6;i++)r(14+i*2,1,1,22,'#3a2721');
   r(26,0,16,18,'#654535');
  }else if(k==='base'){r(2,2,10,20,white);r(2,2,10,1,'#eeeeee')}
  else if(k==='stripe_middle')r(2,10,10,4,white);
  else if(k==='border'){r(2,2,10,1,white);r(2,21,10,1,white);r(2,2,1,20,white);r(11,2,1,20,white)}
  else if(k==='cross'){r(5,3,4,17,white);r(2,9,10,3,white)}
  else for(let x=2;x<12;x++)for(let y=3;y<21;y++){
   const u=x-6.5,v=y-11.5;
   if(k==='rhombus'?Math.abs(u)+Math.abs(v)*.6<5:k==='gradient'?rand()<(y-3)/18:k==='circle'?Math.hypot(u,v)<4:Math.abs(u*v)<3)pixel(g,x,y,white);
  }
 }));
}
// Tool sprites are extruded by the editor, including the inner edges.
const makeIcon=(name,label,list,pal)=>{
 const width=Math.max(...list.map(r=>r.length)),x=Math.floor((16-width)/2),y=Math.floor((16-list.length)/2);
 add('item/'+name,tile(16,16,g=>stamp(g,x,y,list,pal)));L.names['item/'+name]=label;
};
const shapes={
 sword:['.............kkk','............khmk','...........khmmk','..........khmdk.','.........khmdk..','........khmdk...','.......khmdk....','......khmdk.....','...k.khmdk......','..kmkhmdk.......','...kghdk........','....kgkmk.......','...kak.kk.......','..kak...........','.kgk............','kkk.............'],
 pickaxe:['......kkk.......','.....khmmkk.....','......kkhmmkk...','........kkhmmk..','.........kgkhmk.','........kak.khmk','.......kak..kmdk','......kak....kmk','.....kak.....kdk','....kak.......k.','...kak..........','..kak...........','.kak............','kgk.............','kk..............'],
 axe:['........kk......','.......khhkk....','......khhmmdk...','.....khhmmdkgk..','.....khmmdkgkk..','......kmdkgkhmk.','.......kkgkkhmk.','.......kak..kk..','......kak.......','.....kak........','....kak.........','...kak..........','..kak...........','.kak............','kgk.............','kk..............'],
 shovel:['............kkk.','...........khhmk','..........khmmmk','.........khmmdk.','.........kmdkk..','........kgkk....','.......kak......','......kak.......','.....kak........','....kak.........','...kak..........','..kak...........','.kak............','kgk.............','kk..............']
};
const colors=(m)=>({k:shade(m,.19),h:mix(m,'#ffffff',.64),m,d:shade(m,.58),a:'#ae6637',g:'#ffe099',w:'#ffffff',b:'#7a4635',r:'#e62c4a',t:'#62ffd0'});
for(const [id,label] of Object.entries({...metals,wooden:'木',stone:'石'})){
 const c=colors(({wooden:'#b58247',stone:'#878896'})[id]||variants[id]);
 for(const [t,n] of Object.entries({sword:'剑',pickaxe:'镐',axe:'斧',shovel:'锹'}))makeIcon((id==='gold'?'golden':id)+'_'+t,label+n,shapes[t],c);
}
const round=['....kkkk....','..kkhhmmkk..','.khwhhhhmmk.','.kwhhmmmmdk.','khhhmmmmmmdk','khhmmmmmmddk','khmmmmmmmddk','kmmmmmmmdddk','.kmmmmddddk.','.kmhddddddk.','..kkdiddkk..','....kkkk....'];
for(const [id,n,c] of [['ender_pearl','末影珍珠','#128c86'],['fire_charge','火焰弹','#ee5622'],['snowball','雪球','#d5e5ff'],['slime_ball','黏液球','#63e553'],['magma_cream','岩浆膏','#fa8230'],['heart_of_the_sea','海洋之心','#1957e5'],['ender_eye','末影之眼','#96c95b'],['compass_16','指南针','#657791'],['clock_00','时钟','#ffbb30']]){
 let ball=round.map(s=>s.replace('i','m'));
 if(id==='compass_16')ball=ball.map((s,y)=>s.split('').map((c,x)=>Math.abs(x+y*.53-8.7)<.9&&y>1&&y<10?(y>5?'w':'r'):c).join(''));
 if(id==='ender_eye')ball.splice(3,6,'.khhkkkmmmk.','khhktktkmmdk','khmktktkmmdk','khmktktkmddk','kmmktktkmddk','.kmmkkkmddk.');
 makeIcon(id,n,ball,colors(c));
}
const gem=['....kkkk....','...khhhmk...','..khwhhmmk..','.khwhhhmmdk.','khwhhmmmmmdk','khhhmmmmmmdk','khhmmmmmmddk','kmmmmmmmdddk','.kmmmmmdddk.','.kkmmddddkk.','..kkhdddkk..','....kkkk....'];
for(const [id,n,col] of [['diamond','钻石',variants.diamond],['emerald','绿宝石',variants.emerald],['amethyst_shard','紫水晶碎片',variants.amethyst],['lapis_lazuli','青金石',variants.lapis],['redstone','红石',variants.redstone],['quartz','下界石英',variants.quartz],['resin_brick','树脂砖',variants.resin]])makeIcon(id,n,gem,colors(col));
for(const [id,n] of Object.entries(metals))if(!['diamond','emerald'].includes(id))makeIcon(id+'_ingot',n+'锭',['.....kkkkkkkk.','....khhhhhhmmk','...khwwwwwhmmk','..khhhhhhmmmdk','.khhhhhhmmmdk.','khmmmmmmdddk..','kdddddddddk...','.kkkkkkkkk....'],colors(variants[id]));
for(const [id,n,c] of [['golden_apple','金苹果','#ffb922'],['apple','苹果','#ec303a'],['enchanted_golden_apple','附魔金苹果','#ee78f9']])makeIcon(id,n,['.......kk....','......kbk....','.....kbk.....','..kkkkk.kkk..','.khhhhkhdmmk.','khwwhhmmmmmdk','khwhmmmmmmmdk','khhmmmmmmmmdk','khmmmmmmmdddk','kmmmmmmdmdddk','.kmmmmmddddk.','.kdmhmmdddk..','..kkdddddkk..','...kkkkkkk...'],colors(c));
makeIcon('totem_of_undying','不死图腾',['.....kkkkk.....','....kghhhmk....','....kgghhmk....','....ktkgktk....','....kghghmk....','kk...kmmmk...kk','khkkkgggggkkkhk','kgghhmmmmmhhggk','.kkgghhhhgggkk.','...kkhmmdkk....','.....khmdk.....','.....kmdk......','....kgggk......','....kmdk.......','.....kk........'],colors('#c19142'));
makeIcon('mace','重锤',['.......kkk......','......khhmkk....','.....khhhhmmkk..','....khwwhhmmmdk.','...khhwwhhmddk..','....khmmmdkkgk..','.....kmdkgkhmk..','......kkgkkmdk..','......kgk..kk...','.....kgk........','....kak.........','...kgk..........','..kgk...........','.kak............','kgk.............','kk..............'],colors('#97acc9'));
makeIcon('lantern','提灯',['....kkk....','...kmhmk...','..kkkkkkk..','.khhhhhhhk.','kmmmmmmmmmk','kkgggggggkk','.kgwhhhhgk.','.kgwgggggk.','.kghgghggk.','.kgggghggk.','kkgggggggkk','kmmmmmmmmmk','.kkkkkkkkk.'],colors('#637190'));
makeIcon('enchanted_book','附魔书',['..kkkkkkkk..','.khhhgrrmmk.','khhhggrrmmmk','khhgttggmmmk','khgttttgmdmk','khhgttgmdmdk','khhhggmmdddk','kggghhhhdddk','kwwwwwwwwgdk','.kggggggggk.','..kkkkkkkk..'],colors('#a22c78'));
makeIcon('map','地图',['.kkkkkkkkkkkk..','khgggggggggggk.','kggtttggtttggk.','.kggttggggtggk.','.kggttttgggggk.','.kggggggrgrggk.','.kgtttgggrgggk.','.kggttggrgrggk.','.kgggggggggggk.','.kghhhhggghhhk.','khhhhhhhhhhhhgk','.kkkkkkkkkkkkk.'],colors('#d8bd80'));
makeIcon('nether_star','下界之星',['......k......','.....khk.....','.....khk.....','....khwhk....','...khwwwhk...','kkkhwwwwwhkkk','.khwwwwwwwhk.','..kkhwwwhkk..','....khwhk....','.....khk.....','.....khk.....','......k......'],colors('#90cafa'));
makeIcon('end_crystal','末地水晶',['......kk......','.....khhk.....','....khwwhk....','...khhmmhhk...','..khhmmmmhhk..','.khhmrhhrmhhk.','khhmrhhhhrmhhk','khhmrhhhhrmhhk','.khhmrhhrmhhk.','..khhmmmmhhk..','...khhmmhhk...','....khhhhk....','.....khhk.....','......kk......'],colors('#f26bfd'));
makeIcon('firework_rocket','烟花火箭',['...........kkkk','...........krrk','.........kkrwkk','........krrwwk.','.......krwwkk..','......kkwwrk...','.......krkk....','......kgk......','.....kgk.......','....kgk........','...kgk.........','..kgk..........','.kgk...........','kgk............','kk.............'],colors('#d2213a'));
makeIcon('spyglass','望远镜',['.........kkkk','........khttk','.......khhtdk','......khhmdk.','.....khgmdk..','....khbmdk...','...khbmdk....','..khbmdk.....','.khgmdk......','kghmdk.......','kdddk........','.kkk.........'],colors('#c87345'));
makeIcon('trident','三叉戟',['........k..k..k','........hk.hk.h','.........hmhmhm','..........hmmmk','.........khmkk.','........khmk...','.......khmk....','......khmk.....','.....khmk......','....khmk.......','...khmk........','..khmk.........','.khmk..........','khmk...........','kkk............'],colors('#48b5b3'));

makeIcon('bow','弓',['....kkkkk....','...khmdddk...','..khmk..dk...','.khmk...k....','khmk....k....','khk.....k....','kdk.....k....','.kdk....k....','..kdk...k....','...kdk..k....','....kdkkk....','.....khdk....','......kkk....'],colors('#ba7137'));
makeIcon('dragon_breath','龙息',['...kkkkkk...','...khmmmk...','...kggggk...','....kwwk....','...khttwk...','..khmrrmwk..','.khhmrrmmwk.','khhmrrrmmmwk','khmrrhhmmmdk','kmmhrrmmmddk','kmrrrrmmmddk','.kmmmdddddk.','..kkkkkkkk..'],colors('#d967f4'));

// Seamless gloss potential, sampled twice in each face's UV coordinates.
for(const type of ['armor','item'])add('misc/enchanted_glint_'+type,tile(96,96,(_,r)=>{
 const tau=Math.PI*2/96;
 for(let y=0;y<96;y++)for(let x=0;x<96;x++){
  const value=(.47+.28*Math.sin(tau*(x*3+y*2)+.4*Math.sin(tau*y*3))+.18*Math.cos(tau*(y*5-x*2))+.07*Math.sin(tau*(x*7+y*5)));
  const n=Math.round(255*(.03+Math.pow(Math.max(0,value),type==='item'?1.7:2.16)*.92));
  r(x,y,1,1,'rgb('+n+','+n+','+n+')');
 }
}));
add('entity/trident/trident',tile(32,32,(_,r)=>{
 r(0,0,32,32,'#357b97');r(0,0,1,32,'#95f5fb');r(1,0,1,32,'#c3ffff');r(2,0,1,32,'#56bfc8');
 r(0,0,31,8,'#73d8e0');r(4,0,6,1,'#ebfbff');r(5,2,3,1,'#1c617a');r(4,4,1,3,'#c9ffff');r(0,29,4,1,'#8ad9df');
}));
add('block/lantern',tile(16,16,(_,r)=>{
 r(0,0,16,16,'#433954');r(1,0,4,1,'#6e719a');r(1,1,4,1,'#d28244');
 r(0,2,6,7,'#382940');r(0,3,6,5,'#ff8b11');r(1,3,4,5,'#ffdf63');r(2,4,2,3,'#fffee3');r(0,7,6,1,'#b36714');
 r(11,1,3,4,'#47405a');
}));
add('item/torch',tile(16,16,(_,r)=>{
 r(7,6,2,10,'#956026');r(8,6,1,10,'#654522');r(7,6,2,3,'#ff9c11');r(7,6,2,1,'#fffde6');r(7,7,1,1,'#ffff51');r(7,12,2,1,'#573423');
}));
// Small HUD, type and life meters share a common nine-pixel rhythm.
const hud='gui/sprites/hud/',hp=hud+'heart/';
const icon9=(rows,pal)=>tile(9,9,g=>stamp(g,0,0,rows,pal));
const outline=['.kkk.kkk.','kdddkdddk','kdddddddk','kdddddddk','kdddddddk','.kdddddk.','..kdddk..','...kdk...','....k....'];
for(const key of ['container','vehicle_container','container_hardcore'])add(hp+key,icon9(outline,{k:'#0d0b14',d:'#312a34'}));
for(const [id,col] of Object.entries({'':'#ed1839',hardcore_:'#ff2536',absorbing_:'#ffb424',frozen_:'#4ed8ff',poisoned_:'#9ccb31',withered_:'#604471',vehicle_:'#df7142'})){
 for(const fill of ['full','half']){
  const art=['.........','.hmm.mmm.','.hmmmmmm.','.mmmmmmm.','.mmmmmmd.','..mmmmd..','...mmd...','....d....','.........'];
  if(id==='hardcore_')art.splice(2,3,'.ahmmmha.','.maamaam.','.dmmaamd.');
  add(hp+id+fill,icon9(art.map(s=>fill==='full'?s:s.slice(0,5)),{h:'#fff4df',m:col,d:shade(col,.52),a:'#49121e'}));
 }
}
for(const [key,rows,col] of [
 ['armor',['.kk...kk.','khmkkkmhk','khhmmmmmk','kkmmmmdkk','.kmmmmdk.','.kmmmmdk.','.kdddddk.','.kkkkkkk.','.........'],'#c8e0ee'],
 ['food',['....kkk..','...khhmk.','..khhmmdk','.khmmmdkk','.kmmmmdk.','..kdddk..','.khkkk...','khk......','kk.......'],'#ec7643'],
 ['air',['...kkk...','..khhmk..','.khmmmdk.','khhmmmmdk','khmmmmmdk','.kmmmdmk.','..kdddk..','...kkk...','.........'],'#71dfff']
]){
 for(const [suffix,limit] of [['full',10],['half',5],['empty',0]]){
  const sprite=icon9(rows.map(s=>s.split('').map((c,i)=>c==='k'||c==='.'||i<limit?c:'a').join('')),{k:'#140e18',h:'#fff9df',a:'#3a3543',m:col,d:shade(col,.59)});
  add(hud+(key==='air'?limit===10?'air':limit===5?'air_bursting':'air_empty':key+'_'+suffix),sprite);
  if(key==='food')add(hud+key+'_'+suffix+'_hunger',icon9(rows.map(r=>r.slice(0,limit)),{k:'#170f13',m:'#a2a229',h:'#faf78d',d:'#60551a'}));
 }
}
for(const bar of ['experience','jump'])for(const part of ['background','progress']){
 const active=part==='progress',col=bar==='jump'?'#4baeff':'#74eb48';
 add(hud+bar+'_bar_'+part,tile(182,5,(_,r)=>{
  r(0,0,182,5,'#0f0e17');r(1,1,180,3,active?col:'#49374a');r(1,1,180,1,active?mix(col,'#ffffff',.4):'#66546a');
  for(let j=9;j<181;j+=9)r(j,1,1,3,active?shade(col,.42):'#251624');
 }));
}
for(const [id,n] of [['hotbar',9],['hotbar_selection',1],['hotbar_offhand_left',1],['hotbar_offhand_right',1]]){
 add(hud+id,tile(20*n+2,22,(_,r)=>{
  const line=id==='hotbar_selection'?'#ffffff':'#b2afbc';
  r(0,0,20*n+2,22,'#0f0c18dc');r(1,1,20*n,20,line);
  for(let j=0;j<n;j++){r(2+20*j,2,18,18,'#393640');r(3+20*j,3,17,17,'#5d5861')}
 }));
}
add(hud+'crosshair',tile(15,15,(_,r)=>{r(7,0,1,15,'#ffffff');r(0,7,15,1,'#ffffff')}));
const font={
 A:'0e11111f111111',B:'1e11111e11111e',C:'0f10101010100f',D:'1e11111111111e',E:'1f10101e10101f',F:'1f10101e101010',G:'0f10101311110f',
 H:'1111111f111111',I:'07020202020207',J:'0701010101110e',K:'11121418141211',L:'1010101010101f',M:'111b1515111111',N:'11111915131111',
 O:'0e11111111110e',P:'1e11111e101010',Q:'0e11111115120d',R:'1e11111e141211',S:'0f10100e01011e',T:'1f040404040404',U:'1111111111110e',
 V:'11111111110a04',W:'1111111515150a',X:'11110a040a1111',Y:'11110a04040404',Z:'1f01020408101f',
 a:'00000e010f110f',b:'10101e1111111e',c:'00000f1010100f',d:'01010f1111110f',e:'00000e111f100f',f:'03040704040404',g:'00000f110f010e',
 h:'10101e11111111',i:'01000101010101',j:'01000101010906',k:'10101214181412',l:'02020202020201',m:'00001a15151515',n:'00001e11111111',
 o:'00000e1111110e',p:'00001e111e1010',q:'00000f110f0101',r:'00001718101010',s:'00000f100e011e',t:'04040f04040403',u:'0000111111110f',
 v:'00001111110a04',w:'0000111115150a',x:'0000110a040a11',y:'000011110f010e',z:'00001f0204081f',
 0:'0e11131519110e',1:'02060202020207',2:'0e11010204081f',3:'1e01010e01011e',4:'02060a121f0202',
 5:'1f10101e01011e',6:'0e10101e11110e',7:'1f010204040404',8:'0e11110e11110e',9:'0e11110f01010e',
 '#':'0a1f0a0a1f0a00','?':'0e110102040004','!':'01010101010001','+':'0004041f040400','-':'0000000f000000','_':'0000000000001f','=':'00001f001f0000',
 '[':'03020202020203',']':'03010101010103',':':'00010000000100','/':'01010204081010','(':'01020202020201',')':'02010101010102',
 "'":'01010000000000','.':'00000000000001',',':'00000000000102','$':'040f140e051e04','%':'18190204081303','<':'01020408040201','>':'08040201020408'
};
add('font/ascii',tile(128,128,g=>{
 for(const [ch,hex] of Object.entries(font)){
  const code=ch.charCodeAt(0),rows=hex.match(/../g).map(a=>parseInt(a,16)),n=Math.ceil(Math.log2(Math.max(...rows)+1));
  rows.forEach((bits,j)=>{for(let i=0;i<n;i++)if(bits&(1<<(n-1-i)))pixel(g,code%16*8+i,Math.floor(code/16)*8+j,'#ffffff')});
 }
}));
})();
