/* Manual studies. Bounds are in 320 × 180 source coordinates. The project
   receives independent editable text layers. No raster is embedded. */
(()=>{
'use strict';
const C=window.CoverStudio,materials=C.titleMaterials={},studies=C.typeStudies=[];
const fonts=C.coverFonts||{};
C.coverFontsReady=Promise.all(Object.entries(fonts).map(async([id,encoded])=>{
 try{
  const bytes=fflate.gunzipSync(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)));
  const font=new FontFace('Cover-'+id,bytes,{weight:['outfit','montserrat'].includes(id)?'100 900':'900'});
  document.fonts.add(await font.load());
 }catch(e){console.warn('Font unavailable',id,e.message)}
}));
delete C.coverFonts;
const W='ffffff',B='09090b',Y='ffeb00',R='ed0808';
function type(key,ref,name,sample,font,top=W,bt=top,stroke=0,depth=0,side=B,drop=32,extra={}){
 const edge=extra.edge||B;
 materials[key]={font,face:font?'heavy':'brick',weight:font?0.5:0,tracking:-3,...extra};
 C.depthRecipes[key]=[name,sample,'#'+top,'#'+bt,'#'+edge,'#'+side,stroke,depth,extra.vanish||0,extra.lean||0,drop,0];
 materials[key].ref=ref;
}
C.typeGradient=(g,d,m,y,h)=>{
 const grad=g.createLinearGradient(0,y,0,y+h);
 grad.addColorStop(0,d.color);grad.addColorStop(1,d.bottom);return grad;
};
const M='montserrat',A='anton',O='outfit',L='lilitaone',K='barlowcondensed',U='russoone';
type('sky','XPV019','空岛战争立体字','SKYWARS',U,'fff2f8','decfd6',1,9,'887891',65,{lip:1,tracking:1,edge:'453247'});
type('tips','XPV019','蓝色斜体副标题','TIPS & TRICKS','bangers','78eeff','0077e8',4,4,'011442',64,{lean:-12,tracking:3,edge:'101b36'});
type('controller','XPV002','手柄 PvP 标题','CONTROLLER PVP',A,'82fdff','04b4ff',6,4,'061324',60,{lean:-8,tracking:2});
type('tutorial','XPV002','白色窄体字','TUTORIAL',A,W,'f0f1f3',6,4,'080912',63,{lean:-8,tracking:2});
type('fight','XPV024','深蓝对战标题','FIGHT',L,'4337ff','1714b6',.5,7,'090559',58,{lip:1.3,edge:'171594'});
type('wave','XPV041','橙色排名','#ONE',L,'ffac4f','fa8e13',1.4,7,'b65411',64,{edge:'ffd492',lip:1});
type('top','XPV058','白色立体 TOP','TOP',L,W,'f4f3f3',0,7,'b0b2bb',52,{lip:1.2});
type('one','XPV058','蓝色立体 ONE','ONE',L,'21edff','00a4ef',0,8,'00558e',64,{lip:1});
type('hours','XPV051','时长标题','HOURS',M,W,'eeeeee',0,4,'4d5669',43,{boldness:900});
type('versus','XPV046','起床战争排名','#1 BW',M,W,W,0,0,B,0,{tracking:-2});
type('swing','XPV105','绿色胜场数','WINS',L,'25ca0b','079100',0,7,'010703',43,{slip:5,tracking:0});
type('high','XPV151','红色渐变斜体','HIGH',M,'fff6ee','ff2e27',2,5,'460303',86,{lean:-18,tracking:-2});
type('tier','XPV151','金色渐变斜体','TIER 1',M,'ffff63','ffb809',2,6,'734500',81,{lean:-18});
type('bridge','XPV149','搭路技巧标题','GODBRIDGER',A,'166b09','38ff04',4,0,B,55,{lean:-12,tracking:4});
type('days','XHC070','金色生存天数','2000 DAYS',K,'fffde5','ffbd18',5,2,'281304',58,{tracking:-1});
type('film','XHC070','完整版副标题','FULL MOVIE',K,W,'f5f5f5',5,0,B,48,{tracking:1});
type('compare','XHC027','天数对比','DAY 100',K,W,W,4,0,B,10,{tracking:2});
type('round','XHC005','圆体天数','15,000 Days',O,W,W,5,6,B,68,{slip:2});
type('list','XHC068','挑战条件列表','no mods',O,W,W,0,0,B,0,{boldness:700,tracking:-1});
type('isle','XHC085','手写天数','DAY 100','bangers',W,W,3,0,B,25,{tracking:6});
type('roof','XBD001','屋顶教程标题','ROOFS',U,'ffdf00','ffdb04',2,1,'6a4000',55,{tracking:1});
type('ideas','XBD015','白色大号数字','25',O,W,W,0,0,B,33,{boldness:800,tracking:-1});
type('mini','XBD019','迷你建筑标题','MINI',O,'ffe144','ffb300',0,6,'281100',60,{boldness:800,tracking:-5,slip:3});
type('aqua','XBD053','水族馆细体字','AQUARIUM',O,W,W,0,0,B,22,{weight:0,boldness:300,tracking:5});
type('swap','XBD029','白边粉色字','BUILD',L,'ffb9ff','fa3ac4',6,7,'9a0f74',37,{tracking:0,edge:'ffffff'});
type('count','XBD036','金色数字 150+','150+',L,'fff009','ff9900',4,3,B,64,{tracking:-1});
type('village','XBD091','村庄改造标题','MAKEOVER',L,'ffeb05','ff8d00',6,2,'4f202d',42,{edge:'52192a',rim:'#ffffff'});
type('base','XBD063','围墙设计标题','20 WALL DESIGNS',M,W,W,5,0,B,2,{tracking:-2,boldness:800});
type('xp','XRS001','刷金塔标题','GOLD + XP FARM',O,W,W,1.5,3,'24211a',40,{boldness:700,tracking:0});
type('farms','XRS002','农场教程标题','ULTIMATE GUIDE',L,Y,Y,6,3,B,73,{tracking:1});
type('basics','XRS018','红石教程标题','BASICS',O,W,W,4,0,B,0,{boldness:800});
type('instant','XRS037','白色分行标题','INSTANT',M,W,W,0,0,B,28,{tracking:-1});
type('raid','XRS045','袭击塔标题','RAID FARM!',K,W,W,7,3,B,20,{tracking:1});
type('plugin','XMD002','紫色立体数字','15',null,'9386ff','4420c1',6,12,'18092a',25,{slip:3});
type('custom','XMD004','青绿色方块字','FUN & COOL',null,'fcffff','1af3aa',4,18,'005539',40,{lip:1,vanish:6});
type('modpack','XMD009','黑边橙色字','MODPACKS',M,'ffbc20','ff6300',7,0,B,30);
type('simple','XMD024','白色方块字','SIMPLY',null,W,W,6,21,'53535b',50,{vanish:4});
type('crafted','XMD024','金色方块副标题','CRAFTED',null,'fffca3','ffba26',5,6,'6c150b',68,{edge:'561612',vanish:5});
type('addons','XMD033','附加包标题','ADDONS',L,'c9ff00','84ed08',6,2,B,70,{tracking:1});
type('packs','XMD032','材质包标题','BEST',M,'ff0000','f60600',0,1,'aa1300',51,{tracking:-4});
type('low','XMD142','光影推荐标题','SHADERS',A,'92fb06','4df402',2,0,B,50,{tracking:0});
type('frames','XPV133','像素帧率数字','2974 FPS',null,W,W,0,9,'20150b',16,{slip:8});
const red={color:'#ff1515',bottom:'#da0505'},white={color:'#ffffff',bottom:'#ffffff'},gold={color:'#fff643',bottom:'#ffd200'},black={color:'#09090c',bottom:'#060607'};
function a(ref,name,lines,bands=[],main=0){
 const data={ref,name,lines,bands,main};
 studies.push(data);
}
a('XPV001','玩了 5 年矿车 PvP',[['foil','5 YEARS',117,59,184,35],['ruby','CART',144,103,121,35]]);
a('XMD001','我的世界绿幕素材包',[['brick','GREEN',5,49,128,28,-5.5],['brick','SCREEN',8,78,153,29,-5.5],['brick','PACK',43,109,78,23,-5.5,{color:'#fff5ff',bottom:'#ffdcfa',sideColor:'#865983'}]]);
a('USER','中文宽幅白字',[['prism','免费做MC封面',11,9,298,43]]);
a('XPV002','基岩版手柄 PvP 教程',[['controller','CONTROLLER PVP',42,45,233,38,-7],['tutorial','TUTORIAL',87,86,153,46,-7]]);
a('XPV019','Hypixel 空岛战争单挑技巧',[['film','DUELS',114,10,93,31,0,{border:0}],['sky','SKYWARS',37,50,262,44],['tips','Tips & Tricks',24,96,286,39]],[],1);
a('XPV024','Mole FIGHT',[['top','MACE',37,6,245,79],['fight','FIGHT',16,79,289,90]],[],1);
a('XPV041','Top 1（IGNSwight）',[['top','INNA',10,4,302,79],['wave','#ONE',17,91,288,82,-2]],[],1);
a('XPV058','1.21+ PvP 第一名集锦',[['top','TOP',127,7,180,74],['one','ONE',122,91,184,74]]);
a('XPV035','起床战争的 10 个进阶技巧',[['hours','10 TIPS',52,8,218,46,-.7]]);
a('XPV046','挑战起床战争第一名',[['versus','#1 BW',139,46,174,43,0,black],['versus','PLAYER',139,98,175,35]],[[137,44,181,49,'#fff'],[137,94,181,44,'#e10000']]);
a('XPV105','起床战争怎么多赢几局',[['swing','MORE',83,19,130,35,0,white],['swing','WINS',88,64,120,33]],[[76,9,145,99,'#000a',10]],1);
a('XPV151','HT1 重锤 PvP 集锦',[['high','HIGH',177,45,127,35],['tier','TIER 1',172,97,128,33]]);
a('XPV149','Godbridge 搭路教程',[['bridge','3',34,6,24,41,0,gold],['bridge','GODBRIDGER',75,6,238,41]],[],1);
a('XPV133','30 分钟 Telly 搭路 ASMR',[['frames','2974 FPS',14,11,196,30]],[[9,7,205,40,'#0005']]);
a('XHC070','极限生存 2000 天完整版',[['film','FULL MOVIE',78,121,164,25],['days','2000 DAYS',91,150,137,26]],[],1);
a('XHC027','当掠夺者生存 100 天',[['compare','DAY 1',37,146,90,30],['compare','DAY 100',180,146,135,30]]);
a('XHC005','参观我的生存基地',[['round','15,000 Days',34,70,254,39]]);
a('XHC068','真的只有一个方块',[['list','no mods',17,27,149,29],['list','no items',17,73,149,30,0,{color:'#ff9898',bottom:'#ff8888'}],['list','1,490 days',16,119,188,34,0,red]]);
a('XHC085','基岩版荒岛生存 100 天',[['isle','DAY 1',5,147,98,30],['isle','DAY 100',151,147,141,30]]);
a('XBD001','5 种屋顶的搭法',[['base','HOW TO BUILD',110,37,196,20],['roof','ROOFS',21,127,274,46]],[],1);
a('XBD010','50 个室内装修点子',[['ideas','INTERIOR',80,29,209,34],['ideas','50',26,76,121,74],['ideas','IDEAS',157,80,132,32]],[],1);
a('XBD015','25 种靠垫设计',[['ideas','CUSHION',70,33,218,34],['ideas','25',36,76,116,75],['ideas','IDEAS',161,84,128,33]],[],1);
a('XBD019','20 多个迷你建筑点子',[['mini','20',16,4,43,32,0,white],['mini','MINI',71,4,75,32],['mini','BUILDS',171,4,139,32,0,white]],[],1);
a('XBD053','现代水族馆建造教程',[['aqua','AQUARIUM',44,129,230,31]]);
a('XBD029','交换建筑挑战',[['swap','BUILD',88,49,143,41,-1],['swap','SWAP!',89,93,142,40,1]]);
a('XBD036','150 多种建筑设计',[['count','150+',10,10,122,42,-4],['count','BUILDS!',16,52,132,29,-4,white]]);
a('XBD043','新手和高手搭奥利奥小屋',[['versus','NOOB',27,3,102,23],['versus','PRO',206,3,69,23],['base','VS',139,150,42,25,0,red]],[[0,0,157,29,'#ef0500'],[163,0,157,29,'#ef0500']]);
a('XBD063','20 种围墙设计',[['base','20 WALL DESIGNS',21,4,277,22]]);
a('XBD091','我改造了整座村庄',[['village','VILLAGE',90,121,121,24,0,white],['village','MAKEOVER',80,149,144,21]],[],1);
a('XRS001','Java 版刷金经验塔教程',[['xp','GOLD + XP FARM',6,8,307,30],['xp','26.3',17,124,50,20,-7],['xp','UPDATED',14,147,65,12,-7]]);
a('XRS002','Java 版 25 种农场教程',[['farms','TOP',34,6,75,37,0,white],['farms','25',119,6,45,37],['farms','FARMS',175,6,119,37,0,white],['farms','ULTIMATE GUIDE',31,142,270,32]],[],3);
a('XRS005','25 个常用红石电路',[['ideas','25',5,59,97,72],['ideas','CIRCUITS',106,111,123,20],['ideas','YOU NEED',5,138,265,37]]);
a('XRS018','红石入门',[['basics','REDSTONE',91,10,137,21],['basics','BASICS',34,43,256,59]],[],1);
a('XRS037','快速搭建凋灵骷髅塔',[['instant','INSTANT',63,5,194,31],['instant','WITHER',71,51,175,31],['instant','SKELETON',49,96,217,31],['instant','FARM',98,142,122,30]]);
a('XRS045','简易袭击塔教程',[['raid','NEW',6,5,83,32,0,gold],['raid','RAID FARM!',96,5,217,32]],[],1);
a('XMD002','15 个免费服务器插件',[['plugin','15',34,63,95,71],['simple','FREE',139,61,148,46,0,{depth:5}],['prism','PLUGINS',139,115,148,25,0,{titleFont:'song',border:4,depth:2}]]);
a('XMD004','5 个好玩的插件',[['custom','FUN & COOL',32,39,254,34],['custom','PLUGINS',45,95,232,34,0,{color:'#f3a4dc',bottom:'#fff8fe',sideColor:'#62134c'}]]);
a('XMD009','5 款科技整合包',[['modpack','BEST TECH',48,16,224,28],['modpack','MINECRAFT',23,58,272,31,0,white],['modpack','MODPACKS',52,104,214,28],['modpack','2024',120,145,79,20,0,white]]);
a('XMD024','Vanilla+ 整合包体验',[['simple','SIMPLY',43,39,229,46],['crafted','CRAFTED',55,112,211,30]]);
a('XMD032','3 款起床战争材质包',[['packs','BEST',39,47,137,38],['packs','Packs',13,91,187,38,0,white]]);
a('XMD033','10 款基岩版附加包',[['addons','TOP',44,5,81,29,0,white],['addons','10',136,5,46,29,0,gold],['addons','BEST',192,5,102,29,0,white],['addons','ADDONS',87,46,139,27]],[],3);
a('XMD142','低配电脑能用的 3 款光影',[['low','LOW',63,4,36,21,0,red],['low','END',106,4,32,21,0,white],['low','PC',146,4,26,21,0,gold],['low','SHADERS',178,4,81,21]],[[54,0,211,29,'#010101',6]],3);
C.studyById=Object.fromEntries(studies.map(p=>[p.ref,p]));
C.studyLabel=(line,text)=>{
 const [key,sample,x,y,w,h,angle=0,props={}]=line;
 const l=C.labelLayer('font-'+key,{...C.titleRecipe(key,text||sample),...props,angle,x:(x+w/2)*4,y:(y+h/2)*4,width:w*4});
 // Use cap height and visual bounds. Compensate for the renderer's
 // transparent shadow gutters so the ink lands inside the measured box.
 const f=materials[key],pad=l.border+(f?.weight??2)+7+13*l.drop/100+(f?.rim?3:0)+Math.abs(f?.slip||0);
 const span=90,dy=span+pad*2+l.depth+l.drop*.05;
 const aspect=w/h,k=(text&&text!==sample)?Math.max(.55,Math.min(1.8,Array.from(text).reduce((n,c)=>n+(c.charCodeAt(0)>255?1.25:.86),0)/Math.max(1,sample.length))):1;
 const dw=(w+2*h*pad/span)*4;
 l.width=Math.min(1450,dw*Math.min(k,1.15));l.aspect=C.clamp((aspect*span*k+2*pad)/dy,.15,36);
 if(text&&text!==sample){
  l.width=Math.min(l.width,Math.max(100,2*Math.min(l.x,1280-l.x)+8*h*pad/span),480*l.aspect);
 }
 return l;
};
})();
