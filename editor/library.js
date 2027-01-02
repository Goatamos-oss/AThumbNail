/* Large local asset browser. Everything used for a preview is also available
   to the compositor. Keep typography styles editable after insertion. */
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,esc,icon,btn,act,search}=A;
const typeGroup='像素字体',titleGroup='标题字效',itemGroup='物品图标',blockGroup='方块贴图';
const fonts=d=>d.group===typeGroup||d.group===titleGroup;
const fontKind=d=>d.id==='font-mono'?'数字与段位':d.type==='title'?'大字标题':
 ['talk','notify','cannot','difficulty','hidden-talk','vip-chat'].includes(d.id)?'像素对白':
 ['rank','level','ht','ht-red','price','time','level-number','prize','vip-board','creator-board','tier-tag'].includes(d.id)?'数字与段位':'玩家名牌';
const aliases={
 [typeGroup]:'像素风 MC 字体与文字 文字 字体 字型 文案 字幕 pixel ziti wenzi font type text typography',
 [titleGroup]:'封面标题 大字 字体 文字 标题字效 字幕 花字 title caption',
 玩家名牌:'昵称 玩家名 玩家ID 名字 姓名 标签 名字牌 名字框 头衔 id name tag nametag player mingpai',
 大字标题:'大字 标题 加粗 headline title biaoti 描边',
 像素对白:'像素字 像素风 提示 对话 聊天 字幕 pixel chat duibai',
 数字与段位:'数字 段位 等级 排名 级别 score level number rank',
 爱心与血量:'生命 心心 血条 红心 血量 爱心 生命值 hp hearts health aixin xinxin xueliang',
 箭头与标注:'标记 指示 聚焦 注释 arrow jiantou',
 游戏界面:'物品栏 游戏ui 准星 hud gui game 原版界面',
 原版粒子:'动画帧 特效 粒子 发射器 particle lizi',
 生物:'实体 怪物 动物 mob mobs shengwu',
 状态图标:'状态 buff 药水 effect potion status',
 场景道具:'场景 建筑 道具',
 [itemGroup]:'物品 道具 图标 材料 item items icon wupin',
 [blockGroup]:'方块 材质 贴图 block blocks texture fangkuai'
};
const keywords={
 'first-person':'第一人称 主视角 视角手 手臂 手持 武器 持剑 挥剑 格挡 瞄准 pov first person fps',
 'aim-ring':'准星 瞄准 圆圈 红色 十字 pvp aim guide crosshair reticle',
 'gui-craft':'工作台 合成表 合成界面 自定义合成 配方书 自动匹配成品 recipe book crafting bench gongzuotai peifangshu','gui-anvil':'铁砧 重命名 anvil tiezhen',
 'gui-biome':'生物群系 选项 按钮 问号 biome','gui-difficulty':'和平 简单 普通 困难 难度按钮 difficulty nandu',
 'gui-main':'开始界面 标题画面 主菜单 menu','gui-pause':'退出游戏 暂停游戏 返回菜单 esc menu',
 'gui-chest':'箱子 容器 chest','gui-tooltip':'物品 名称 信息 提示 说明 tooltip',
 player:'玩家名 半透明 名牌 昵称 头顶',talk:'对白 说话 bubble',hardcore:'极限模式 爱心 心心 hardcore jixian',
 'mob-creeper':'苦力怕 爬行者 绿皮 kulipa creeper', 'mob-enderman':'末影人 小黑 enderman',
 'mob-happy-ghast':'乐魂 快乐恶魂 happy ghast le hun','mob-phantom':'幻翼 huanyi phantom',
 platform:'脚下 站台 脚底 站脚平台 地面 平台 立足 落脚 zhanjiao pingtai'
};
const clean=C.searchKey;
// Use identifiers rather than translated names for material filters. A pack
// may change the names or add textures without changing the UI vocabulary.
const itemFacets=[
 ['装备与工具',/_(helmet|chestplate|leggings|boots|sword|axe|pickaxe|hoe|shovel|spear|armor|harness)$|^(elytra|trident|shield|mace|bow|crossbow|arrow|totem|shears|flint_and_steel|fishing_rod|brush|spyglass|compass|clock|lead|saddle|bundle|spectral_arrow|tipped_arrow|recovery_compass|goat_horn|carrot_on_a_stick|warped_fungus_on_a_stick)/],
 ['食物与药水',/(?:^|_)(apple|carrot|potato|beef|porkchop|chicken|rabbit|mutton|salmon|cod|pufferfish|tropical_fish|cake|honey_bottle|milk_bucket|bread|cookie|melon_slice|beetroot|stew|soup|berries|chorus_fruit|spider_eye|pie|potion|bottle|popped_chorus_fruit|rotten_flesh|dried_kelp|honeycomb)(?:_|$)/],
 ['生物与召唤',/spawn_egg$|_bucket$|^egg$|_egg$|^name_tag$|scute/],
 ['载具与装饰',/music_disc|boat|raft|minecart|painting|_sign$|dye$|banner_pattern|pottery_sherd|armor_trim|smithing_template|firework|decorated_pot/],
 ['材料与其他',null]
];
const blockFacets=[
 ['自然地形',/grass_block|dirt|gravel|^sand$|^red_sand$|sandstone|clay$|tuff|netherrack|deepslate$|^stone$|^end_stone$|basalt|soul_sand|soul_soil|obsidian|^mud$|^snow|packed_ice|^ice$|blue_ice|bedrock|amethyst|cobblestone|andesite|granite|diorite|^water|^lava|podzol|mycelium|^calcite|dripstone/],
 ['树木与植物',/sapling|leaves|stem|log|wood$|roots|moss|azalea|bush|flower|tulip|grass|fern|poppy|dandelion|orchid|bamboo|cactus|vine|lily|crop|kelp|wheat|carrot|potato|beetroot|mushroom|melon|pumpkin|cocoa|petal|vines|coral|fungus/],
 ['建筑材料',/planks|bricks?|stair|slab|quartz|pillar|tiles?|glass|wool|carpet|terracotta|concrete|fence|door|purpur|polished|prismarine|resin|bars|wall|chiseled|copper/],
 ['矿石与金属',/_ore|(?:iron|gold|emerald|diamond|lapis|coal|netherite|raw_.*)_block/],
 ['照明与红石',/torch|lamp|light|lantern|glowstone|fire|redstone|piston|lever|rail|hopper|power|sensor|repeater|comparator|observer|tnt|candle|beacon|magma/],
 ['功能与其他',null]
];
function facet(d){
 if(fonts(d))return fontKind(d);
 if(d.type==='particle')return C.particleCategory(d);
 if(d.type==='mob')return C.mobGroups[C.mobGroup[d.id]];
 if(d.type!=='resource')return '';
 const kinds=d.id.startsWith('item/')?itemFacets:blockFacets,id=d.id.split('/').at(-1);
 return kinds.find(([,re])=>!re||re.test(id))[0];
}
C.assetFacet=facet;
C.facetOptions=group=>{
 const choices=group===itemGroup?itemFacets:group===blockGroup?blockFacets:null;
 if(choices)return ['',...choices.map(([name])=>name)];
 if(group===typeGroup)return ['','玩家名牌','像素对白','数字与段位'];
 if(group==='原版粒子')return Object.keys(C.particleOptions());
 if(group==='生物')return ['',...Object.values(C.mobGroups)];
 return [];
};
// Source titles are offline metadata. Never copy a reference title into user text.
const elementVideos={
 "A110":{"author":"Savo Demon","id":"FLcfQfKTp1k","title":"I Challenged This Deadliest Player For PVP | Ft. @SenpaiSpider","short":"挑战 SenpaiSpider"},
 "C58":{"author":"Dream","id":"OSZrwB5pujk","title":"XRAY Hacker VS Fly Hacker","short":"透视挂 vs 飞行挂"},
 "D12":{"author":"thewaterbottle","id":"PfUPMHWe81g","title":"TryH4rdd (HT1) vs coldified in Sword l PvPHQ Ranked","short":"TryH4rdd vs coldified"},
 "D14":{"author":"FictioneClips","id":"ex0w9iWmHN8","title":"(PvpHQ HT1 DiaSMP Final) Coldified Vs ImMixed | Final 1v1 for HT1","short":"HT1 决赛"},
 "F004":{"author":"FlameFrags","id":"h68WUZ8b0O0","title":"Searching for a Vault that Doesn't Exist","short":"寻找不存在的宝库"},
 "F046":{"author":"FlameFrags","id":"E4FCGpXigs0","title":"I Took Over an SMP on 1 Heart","short":"靠一颗心接管生存服"},
 "F056":{"author":"FlameFrags","id":"zvJ9Dr3Yp_k","title":"FlameFrags VS ClownPierce","short":"FlameFrags VS ClownPierce"},
 "F058":{"author":"FlameFrags","id":"yrmXaT_6SEc","title":"I Reached 20 Hearts on the Lifesteal SMP","short":"Lifesteal 的 20 颗心"},
 "F068":{"author":"FlameFrags","id":"4Yn4o6xOe-0","title":"How I Lost My Immortality","short":"我失去了不死之身"},
 "G114":{"author":"planetlord","id":"D257ERt48jU","title":"How I Almost Got Banned on this SMP","short":"我差点被封禁"},
 "G42":{"author":"XNKMS // Collie","id":"4T41Er_755I","title":"I Survived 100 Days on a Mushroom Island in Minecraft... Heres What Happened!","short":"蘑菇岛生存 100 天"},
 "G52":{"author":"Fru","id":"aOw1teDYoGA","title":"100 Days, But I Can't Leave This ISLAND!","short":"100 天不能离开这座岛"},
 "G68":{"author":"Flow Locked Gaming","id":"dVTxWfEmwQk","title":"I Survived 1000 Days in Minecraft Hardcore! Full Movie","short":"极限生存 1000 天"},
 "G96":{"author":"LifeSteal SMP Clips","id":"qESBU4fABVc","title":"ClownPierce bans Parrot from Lifesteal","short":"ClownPierce 封禁了 Parrot"},
 "J010":{"author":"Jaden-MAN","id":"RntfFsMVVgo","title":"I Collected a God Trident","short":"我拿到了神级三叉戟"},
 "J012":{"author":"Jaden-MAN","id":"WgWowgoNZxo","title":"I Collected Minecraft's Strongest Weapons","short":"收集最强武器"},
 "J013":{"author":"Jaden-MAN","id":"62Ty4QBFZJc","title":"I Built Minecraft's Most Secret Base","short":"我建了座秘密基地"},
 "J016":{"author":"Jaden-MAN","id":"V21LktOZVRY","title":"My Quest for Minecraft's Greatest Wish","short":"我的世界里最大的愿望"},
 "J019":{"author":"Jaden-MAN","id":"KF1IosIlfhU","title":"How I Became King of a Youtuber SMP","short":"我成了生存服的国王"},
 "J026":{"author":"Jaden-MAN","id":"jCLHVP9U2Jk","title":"I Used 1000 LEVELS To Kill This Minecraft Player...","short":"用 1000 级经验击败对手"},
 "J028":{"author":"Jaden-MAN","id":"l1ENOirZuVg","title":"Minecraft, But There Are Custom LUCKY Hearts","short":"自定义幸运爱心"},
 "J031":{"author":"Jaden-MAN","id":"Qg6urD0AePg","title":"TERORRIZING My Friends In PROXIMITY Voice Chat Minecraft...","short":"用近距离语音吓朋友"},
 "J036":{"author":"Jaden-MAN","id":"ZbNfnzmgLy0","title":"If You Beat Me You Get $100, Minecraft 1v1","short":"单挑赢我拿 100 美元"},
 "PL004":{"author":"planetlord","id":"fVTWm6WdKl0","title":"Using Dumb Strategies to Beat a Minecraft Pro","short":"用笨办法挑战高手"},
 "SB030":{"author":"SB737","id":"aSsvVCyaGtM","title":"I Started a Brand New Hardcore World, With Half a Heart","short":"半颗心开局的极限生存"},
 "T003":{"author":"Flowtives","id":"4juk0Gy9Sok","title":"i deathbanned a youtuber smp with 0 effort","short":"生存服的死亡封禁"},
 "T012":{"author":"Flowtives","id":"uHXeKMLOtF8","title":"I Got 20 Hearts on the Lifesteal SMP","short":"我拿到了 20 颗心"},
 "T015":{"author":"Flowtives","id":"6uQM80pJ_wQ","title":"using fake armor to kill smp youtubers","short":"用假盔甲对付视频博主"},
 "T024":{"author":"Flowtives","id":"NFbr6KXdY64","title":"when a top ranked player joins your smp...","short":"当顶尖玩家加入生存服"},
 "T026":{"author":"Flowtives","id":"p39As2Tyr6U","title":"Guess The Secret Minecraft Pro Player","short":"猜猜哪位是高手"},
 "T027":{"author":"Flowtives","id":"A2o-Lw9mFCM","title":"never let a top player on your smp","short":"别让高手进你的生存服"},
 "T030":{"author":"Flowtives","id":"p5Io6blJlow","title":"this pvp method is too unfair...","short":"这招 PvP 太不公平了"},
 "T045":{"author":"Flowtives","id":"YK9884purWk","title":"I Stole Money from Minecraft Youtubers","short":"我偷了视频博主的钱"},
 "T058":{"author":"Flowtives","id":"iIrhnpA0kS4","title":"I Fought Every UHC PvP Tier","short":"挑战 UHC 各段位玩家"},
 "T061":{"author":"Flowtives","id":"3UixUbTsaQk","title":"Flowers VS pvp streamers","short":"Flowers vs PvP 主播"},
 "T072":{"author":"Flowtives","id":"y05OEFFCdj8","title":"I Became The #1 Hoplite Player","short":"我成了 Hoplite 第一名"},
 "T076":{"author":"Flowtives","id":"A4QKIaYSrlM","title":"I Fought Europe's Best Minecraft Player","short":"挑战欧洲最强玩家"},
 "XBD001":{"author":"KD Plays","id":"sBS84l4qgAo","title":"5 Roof Designs You Should Know | Minecraft How To Build","short":"5 种屋顶的搭法"},
 "XBD010":{"author":"soujju","id":"HXh1taa_bkc","title":"50 Minecraft Interior Designs & Furniture Ideas","short":"50 个室内装修点子"},
 "XBD015":{"author":"soujju","id":"B6B9JtahXNk","title":"25 Minecraft Cushion Build Ideas","short":"25 种靠垫设计"},
 "XBD019":{"author":"Lomby","id":"RfFQh0v_cE4","title":"Minecraft: 20+ MINI Build Hacks & Ideas!","short":"20 多个迷你建筑点子"},
 "XBD029":{"author":"Katherine Elizabeth","id":"0kJw7qe_igM","title":"💜Minecraft BUILD SWAP w/ Lizzie, Shubble + Gem!","short":"交换建筑挑战"},
 "XBD036":{"author":"BlueNerd","id":"PMUOXfElN04","title":"Complete Minecraft Build Ideas Compilation | 150+ Designs","short":"150 多种建筑设计"},
 "XBD043":{"author":"Milo and Chip","id":"cqhTuHDfLQ8","title":"NOOB vs PRO: OREO House Build Challenge in Minecraft","short":"新手和高手搭奥利奥小屋"},
 "XBD053":{"author":"PixieBuild","id":"v65l8C4ztbQ","title":"Minecraft: Modern Aquarium Tutorial (Simple Build)","short":"现代水族馆建造教程"},
 "XBD063":{"author":"Cryptozoology","id":"LFQ8fFAlegE","title":"20 Must Know Minecraft Wall Designs! (Tutorial)","short":"20 种围墙设计"},
 "XBD091":{"author":"LostInMC","id":"VnuBfgT2F3Q","title":"I transformed an ENTIRE Village | Minecraft Timelapse (+FREE World Download)","short":"我改造了整座村庄"},
 "XHC005":{"author":"Ecolyo","id":"-j9x-_XoqmI","title":"World Tour of my Survival Base (Minecraft 1.20.2)","short":"参观我的生存基地"},
 "XHC027":{"author":"Corinthius","id":"6jopkSJlyOA","title":"I Survived 100 Days as a PILLAGER in Hardcore Minecraft... Minecraft Hardcore 100 Days","short":"当掠夺者生存 100 天"},
 "XHC068":{"author":"Beppo","id":"KGBGXZTQ_KI","title":"One Block (literally)","short":"真的只有一个方块"},
 "XHC070":{"author":"Chaza","id":"SUcUi3fEOa8","title":"I Survived 2000 Days in Hardcore Minecraft [FULL MOVIE]","short":"极限生存 2000 天完整版"},
 "XHC085":{"author":"BowsMC","id":"GVbmkAmQA0o","title":"100 Days on a Deserted Island in Minecraft Bedrock","short":"基岩版荒岛生存 100 天"},
 "XMD001":{"author":"10BGamerYT","id":"LXSn2KVg1hw","title":"This Minecraft Green Screen Pack is Insane","short":"我的世界绿幕素材包"},
 "XMD002":{"author":"KasaiSora","id":"_Lhve1jOAkU","title":"Top 15 AWESOME FREE Minecraft Plugins For Your Server","short":"15 个免费服务器插件"},
 "XMD004":{"author":"KasaiSora","id":"V1L5_NopURg","title":"5 Fun & Cool Minecraft Plugins 5.0","short":"5 个好玩的插件"},
 "XMD009":{"author":"DanFam","id":"jz4U2W47TvI","title":"Best Tech Minecraft Modpacks! (Top 5 Tech Minecraft Modpacks)","short":"5 款科技整合包"},
 "XMD024":{"author":"Gorillo","id":"LpmFbgmWwTM","title":"This Vanilla+ Modpack Makes Minecraft Feel Brand New","short":"Vanilla+ 整合包体验"},
 "XMD032":{"author":"Algorithmics","id":"iazpPbBnjms","title":"Top 3 BEST Texture Packs for BEDWARS! (FPS BOOST) (ASMR)","short":"3 款起床战争材质包"},
 "XMD033":{"author":"SwiftySloth","id":"StnEDLABQos","title":"Top 10 BEST Minecraft Bedrock Addons To Make The ULTIMATE World!","short":"10 款基岩版附加包"},
 "XMD142":{"author":"NotVroxy","id":"UwJL_Dg36LE","title":"Top 3 shaders for low end pc | Best shaders For Minecraft java edition Low end edition","short":"低配电脑能用的 3 款光影"},
 "XPV001":{"author":"Ventit","id":"frdyEqEuRdE","title":"[HT1] 5 Years of CartPvP","short":"玩了 5 年矿车 PvP"},
 "XPV002":{"author":"Xoop","id":"Au8kTE_7jEI","title":"HOW TO PVP USING A CONTROLLER // TUTORIAL (Minecraft Bedrock Edition)","short":"基岩版手柄 PvP 教程"},
 "XPV019":{"author":"DiscordLink","id":"QFE5O5wgLG4","title":"Full Hypixel SkyWars Duels Tips and Tricks (Master Rank)","short":"Hypixel 空岛战争单挑技巧"},
 "XPV024":{"author":"Chimo","id":"SWuhrsdftOE","title":"Mole FIGHT | Minecraft pvp montage","short":"Mole FIGHT"},
 "XPV035":{"author":"BanjeeRL","id":"QHXAnzTt3ds","title":"10 HIGH LEVEL Tips & Tricks for Hypixel Bedwars! (2025 Guide)","short":"起床战争的 10 个进阶技巧"},
 "XPV041":{"author":"Navkaran","id":"lEcar_8hAcg","title":"Top 1 | Minecraft 1.21+ PvP Montage ft. @IGNSwight","short":"Top 1（IGNSwight）"},
 "XPV046":{"author":"qBedwars","id":"9oxliZvGRzw","title":"Fighting the #1 Minecraft Bedwars Player","short":"挑战起床战争第一名"},
 "XPV051":{"author":"Cheetahh","id":"c5iqIjjmHOI","title":"What 1000 Hours of Minecraft Bridge Looks Like.","short":"玩了 1000 小时的 The Bridge"},
 "XPV058":{"author":"Swelting","id":"wIASSjSQ1_Q","title":"[Top 1] | Minecraft 1.21+ PvP Montage","short":"1.21+ PvP 第一名集锦"},
 "XPV105":{"author":"Crispy Thyme","id":"JFp5lcri3FU","title":"How to Win More Bedwars Games (17 Pro Tips & Techniques)","short":"起床战争怎么多赢几局"},
 "XPV133":{"author":"ixc","id":"noLL5xy0UnU","title":"30 Minutes (Telly Bridging) Bedwars ASMR Keyboard & Mouse Sounds | Hypixel Bedwars","short":"30 分钟 Telly 搭路 ASMR"},
 "XPV149":{"author":"Cinavar","id":"MZsBiiGFW-Q","title":"GODBRİDGE NASIL YAPILIR ? w/ Mergen Kitor chickenHolmes","short":"Godbridge 搭路教程"},
 "XPV151":{"author":"Rappture","id":"9IOAgkivoP4","title":"High Tier 1 - Minecraft Mace PvP Montage","short":"HT1 重锤 PvP 集锦"},
 "XRS001":{"author":"RasberryGum","id":"hVvrIel0n-o","title":"NEW UPDATED Minecraft Java 26.3 Gold XP Farm Tutorial | Easy Gold Farm","short":"Java 版刷金经验塔教程"},
 "XRS002":{"author":"BlazedMC - Java","id":"Tk5ZeLNnDwo","title":"TOP 25 BEST FARMS Minecraft Java 1.21+ (FULL TUTORIALS)","short":"Java 版 25 种农场教程"},
 "XRS005":{"author":"Mumbo Jumbo","id":"yhbvmbaIvcY","title":"25 Minecraft Redstone Circuits YOU SHOULD KNOW!","short":"25 个常用红石电路"},
 "XRS018":{"author":"mattbatwings","id":"BH0j4qQORqE","title":"The Basics of Redstone - LRR #1","short":"红石入门"},
 "XRS037":{"author":"ianxofour","id":"ixGwh1pJb9o","title":"Minecraft Elegance: Instant Wither Skeleton Farm, No Spawn-proofing 135 skulls/hr (Java 1.16+)","short":"快速搭建凋灵骷髅塔"},
 "XRS045":{"author":"ReytGood","id":"1qSUlgW5f8E","title":"EASY Raid Farm in Minecraft 26.4+ (INSANE LOOT)","short":"简易袭击塔教程"}
};
const earlierNames={
 "font-sky":"天战 · 珠白 Sky · Pearl",
 "font-tips":"天战 · 蓝斜体 Sky · Italic",
 "font-controller":"手柄 · 青蓝 Pad · Cyan",
 "font-tutorial":"教程 · 窄体 Guide · Narrow",
 "font-fight":"对战 · 深蓝 PvP · Navy",
 "font-wave":"段位 · 暖橙 Rank · Orange",
 "font-top":"冠军 · 白瓷 Win · White",
 "font-one":"冠军 · 湛蓝 Win · Blue",
 "font-hours":"时长 · 白字 Time · White",
 "font-versus":"榜首 · 色带 Top · Ribbon",
 "font-swing":"连胜 · 绿字 Streak · Green",
 "font-high":"高段 · 红渐变 Rank · Red",
 "font-tier":"高段 · 金渐变 Rank · Gold",
 "font-bridge":"速搭 · 绿渐变 Bridge · Green",
 "font-days":"生存 · 金色天数 Days · Gold",
 "font-film":"生存 · 电影 Days · Film",
 "font-compare":"生存 · 天数对照 Days · Split",
 "font-round":"生存 · 圆黑体 Survival · Round",
 "font-list":"挑战 · 左对齐 Challenge · Left",
 "font-isle":"海岛 · 手写 Island · Script",
 "font-roof":"建筑 · 方黑体 Build · Block",
 "font-ideas":"室内 · 数字排版 Room · Digits",
 "font-mini":"迷你建筑 · 金黄 Mini build · Gold",
 "font-aqua":"水族馆 · 细体 Aquarium · Thin",
 "font-swap":"互换 · 粉白 Swap · Pink",
 "font-count":"建筑 · 数量 Build · Count",
 "font-village":"村庄 · 翻新 Village · Remodel",
 "font-base":"墙面 · 黑边 Wall · Outline",
 "font-xp":"经验 · 几何体 XP · Geometry",
 "font-farms":"农场 · 圆粗体 Farm · Round",
 "font-basics":"电路 · 黑白 Circuit · Mono",
 "font-instant":"瞬时 · 四行 Instant · Stack",
 "font-raid":"农场 · 黑描边 Farm · Outline",
 "font-plugin":"插件 · 紫数字 Plugin · Violet",
 "font-custom":"模组 · 青方块 Mod · Cyan",
 "font-modpack":"模组 · 橙黑 Mod · Orange",
 "font-simple":"材质 · 方块字 Pack · Pixel",
 "font-crafted":"材质 · 副标 Pack · Subtitle",
 "font-addons":"模组 · 青柠 Mod · Lime",
 "font-packs":"材质 · 红白 Pack · Red",
 "font-low":"光影 · 竖黑体 Shader · Tall",
 "font-frames":"帧率 · 像素 FPS · Pixel",
 "yt-vs-pixel":"VS · 全黄像素 VS · Yellow pixel",
 "yt-vs-stroke":"VS · 金色笔锋 VS · Gold brush",
 "yt-vs-rim":"VS · 黑边 VS · Black rim",
 "yt-tier":"排名 · 金标 Gold tier",
 "yt-heart-day":"极限生存 · 计时 Hardcore clock",
 "yt-journey":"天数对照箭头 Day comparison",
 "yt-follow":"目标红圈 Target ring",
 "yt-ban":"封禁提示 Ban notice",
 "yt-leave":"离开服务器 Left the game",
 "hardcore":"极限模式 Hardcore",
 "double-life":"双排二十心 20 hearts",
 "hard-life":"极限十心 10 hardcore hearts",
 "last-life":"百心剩半 Half of 100",
 "mystery-life":"未知血量 Unknown health",
 "focus-life":"极限模式放大框 Hardcore inset",
 "almost":"残血 Low health",
 "five":"五心挑战 Five hearts",
 "hundred":"百心上限 100 hearts",
 "lifewall":"极限红心墙 Hardcore wall",
 "goldwall":"金心墙 Gold wall",
 "mythwall":"红心墙 Heart wall",
 "rank":"方括号排名 Rank brackets",
 "forward":"右倾玩家名 Tilt right",
 "backward":"左倾玩家名 Tilt left",
 "level":"荧光等级 Neon level",
 "ht":"黄色段位框 Gold rank",
 "ht-red":"红色段位框 Red rank",
 "youtube":"频道头衔 Channel rank",
 "cannot":"状态对白 Status chat",
 "price":"像素价格 Pixel price",
 "notify":"聊天记录 Chat log",
 "difficulty":"灰色难度牌 Gray badge",
 "mystery-user":"隐藏身份 Hidden identity",
 "prize":"荧光价格 Neon price",
 "tier-tag":"发光段位 Glowing rank",
 "hidden-talk":"红字遮挡 Red cover",
 "vip-chat":"私聊消息 Whisper",
 "vip-board":"金色排行榜 Gold ranking",
 "creator-board":"红色排行榜 Red ranking",
 "pixel-green":"绿字立体 3D green",
 "pixel-gold":"金字立体 3D gold",
 "countdown":"天数 Days",
 "unknown":"疑问 Question",
 "focus":"红圈指示 Red circle",
 "identify":"高亮选区 Highlight",
 "corner":"四角定位 Corners",
 "experience":"经验进度 XP progress",
 "jump":"跳跃进度 Jump power",
 "vault-core":"遗迹秘匣",
 "hinged-chest":"可开合宝箱",
 "inventory-grid":"物品背包 Inventory",
 "sample-earth":"大地 Earth",
 "sample-diamond":"钻石 Diamond",
 "sample-shadow":"暗影 Shadow",
 "sample-flat":"纯红 Solid red",
 "sample-plain":"普通 Normal",
 "hp-absorbing":"吸收红心",
 "hp-frozen":"冰冻红心",
 "hp-poisoned":"中毒红心",
 "hp-withered":"凋零红心",
 "ui-air_empty":"空氧气 No oxygen",
 "ui-armor_full":"护甲 Armor",
 "ui-armor_half":"半甲 Half armor",
 "ui-armor_empty":"空甲 No armor",
 "ui-food_full":"饱食 Full hunger",
 "ui-food_half":"饱食一半 Half food",
 "ui-food_empty":"饥饿 Hunger",
 "ui-food_half_hunger":"饥饿半格 Half hunger",
 "ui-food_full_hunger":"饥饿效果 Hunger effect",
 "ui-hotbar_offhand_left":"左侧副手 Left offhand",
 "ui-hotbar_offhand_right":"右侧副手 Right offhand",
 "font-impact":"冲击斜体 Action italic",
 "font-island":"方块立体 3D blocks",
 "font-ice":"冰蓝切面 Ice cut",
 "font-print":"预告衬线 Trailer serif",
 "pointer-red":"红粗箭头",
 "pointer-red-arc":"红弧线箭头",
 "pointer-red-slim":"红细箭头",
 "pointer-white":"白粗箭头",
 "pointer-white-arc":"白弧线箭头",
 "pointer-white-slim":"白细箭头",
 "pointer-amber":"黄粗箭头",
 "pointer-amber-arc":"黄弧线箭头",
 "pointer-amber-slim":"黄细箭头",
 "pointer-teal":"青粗箭头",
 "pointer-teal-arc":"青弧线箭头",
 "pointer-teal-slim":"青细箭头",
 "pointer-lime":"绿粗箭头",
 "pointer-lime-arc":"绿弧线箭头",
 "pointer-lime-slim":"绿细箭头"
};
const videoRef=d=>d?.ref||(d?.id?.startsWith('font-')?C.titleMaterials?.[d.style]?.ref:'');
C.elementVideo=d=>elementVideos[typeof d==='string'?d:videoRef(d)];
C.elementVideoHint=d=>{
 const v=C.elementVideo(d);
 return v?' · '+v.author+' · '+v.title:'';
};
const tokens=new WeakMap();
function terms(d){
 if(tokens.has(d))return tokens.get(d);
 const sub=d.type==='mob'&&C.mobGroup[d.id]==='boss'?'首领 boss':facet(d);
 const v=C.elementVideo(d);
 const extra=[d.id,earlierNames[d.id],videoRef(d),v?.id,v?.author,v?.title,v?.short,C.badgeCanvas?.art[d.id]?.keywords,d.id.split('/').at(-1),d.group,sub,d.text,d.ref,C.elementSources[d.ref]?.[0],d.icon,d.type,typeof d.keywords==='string'&&d.keywords,aliases[d.group],aliases[sub],keywords[d.id],C.blockAliases?.(d.id),d.type==='particle'?C.particleInfo[C.particleKey(d)].search:'',
  d.type==='name'?'像素字体':d.type==='arrow'?'箭头':'',
  d.icon==='hardcore'?'极限模式 hardcore jixian':null,d.id.includes('diamond')?'钻石 钻 zuanshi':null,
  d.id.includes('netherite')?'下界合金 xiajiehejin':null,d.name.includes('玩家')?'玩家 wanjia':null];
 const labels=[...new Set(extra.filter(Boolean).flatMap(t=>[clean(t),...t.split(/[\s_\/-]/).map(clean)]).filter(Boolean))];
 const val=C.searchTerms(d.name,labels,d.id.replace(/^(particle-|mob-|item\/|block\/)/,''));
 tokens.set(d,val);return val;
}
C.findElements=(list,query)=>C.findEntries(list,query,terms);
C.assetTerms=terms;
const pref='athumbnail.vault.';
function get(key,fallback){
 try{const v=JSON.parse(localStorage.getItem(pref+key));if(Array.isArray(v)&&v.every(t=>typeof t==='string'))return v.slice(0,1800)}catch{}
 return fallback;
}
function save(key,v){try{localStorage.setItem(pref+key,JSON.stringify(v))}catch{}}
const starred=new Set(get('stars',[]));
let recent=get('recent',[]);
A.rememberElement=key=>{recent=[key,...recent.filter(x=>x!==key)].slice(0,48);save('recent',recent)};
const glyphs={[typeGroup]:'type',[titleGroup]:'paint',爱心与血量:'heart',箭头与标注:'move',生物:'users',场景道具:'mountain',游戏界面:'screen',状态图标:'sun',[itemGroup]:'sticker',[blockGroup]:'box'};
// These are objects to add to the composition. Keep their original FX
// representation for hand attachment, relighting and old projects.
const lightGroup='魔法与光效';
glyphs[lightGroup]='orb';
const lights=new Map(['orb','glow-13','glow-14','glow-23','glow-25','glow-26'].map(id=>
 [id,{...C.fxById[id],type:'light-element',group:lightGroup}]));
C.lightElement=id=>lights.get(id);
C.elementChoices=three=>{
 const items=C.labels.filter(d=>C.isSpatial(d)===three&&C.availableLabel(d));
 return three?items:[...lights.values(),...items];
};
let cached;
function collection(){
 if(cached?.pack===C.pack&&cached.items===C.paletteItems&&cached.labelCount===C.labels.length)return cached;
 const seen=new Set(),resources=[];
 for(const key of [...C.paletteItems,...C.pack.names.filter(k=>k.startsWith('block/'))]){
  if(seen.has(key)||!C.resourcePattern.test(key))continue;
  seen.add(key);
  resources.push({id:key,name:C.resourceName(key),group:key.startsWith('item/')?itemGroup:blockGroup,type:'resource'});
 }
 const popular=['player','hardcore','pointer-red','platform','talk','double-life','mob-happy-ghast','focus-life','rank','font-metal','mob-enderman','floating-crystal','font-impact','font-island','font-ice','font-print','font-mono'];
 const entries=[...popular.map(k=>C.byLabel[k]).filter(Boolean),...lights.values(),...C.labels.filter(d=>!popular.includes(d.id)),...resources].filter(C.availableLabel);
 return cached={pack:C.pack,labelCount:C.labels.length,items:C.paletteItems,entries,byId:new Map(entries.map(d=>[d.id,d]))};
}
// Older template layers keep their exact original look. In the browser each
// title preset has a distinct treatment even with identical trial copy.
const titleLooks={
 dmg:{style:'impact',color:'#ff7d7d',bottom:'#fa2747',edge:'#2b0010',depth:5,border:7},
 infty:{style:'print',color:'#f7faff',bottom:'#a2c1ff',edge:'#254ea6',depth:1,border:4},
 immortal:{style:'island',color:'#ffffff',bottom:'#d5dfea',edge:'#12161b',depth:12,border:12},
 unknown:{style:'metal',color:'#fff3fd',bottom:'#ef6bff',edge:'#4f1d80',depth:6,border:8}
};
C.searchLibrary=collection;
C.searchResource=id=>{
 const {byId}=collection();
 if(!byId.has(id))byId.set(id,{id,name:C.resourceName(id),group:id.startsWith('item/')?itemGroup:blockGroup,type:'resource'});
 return byId.get(id);
};
// Yield between chunks so opening an old project is never blocked by
// indexing two thousand texture names on the first Ctrl+K.
let warm;
C.prepareSearch=()=>{
 if(!C.pack||warm===C.pack)return;
 const pack=warm=C.pack;
 let i=0;
 const idle=window.requestIdleCallback||((fn)=>setTimeout(()=>fn({timeRemaining:()=>5}),16));
 function batch(time){
  if(warm!==pack||C.pack!==pack||!C.paletteItems)return;
  const {entries}=collection();
  for(let n=0;i<entries.length&&n<96&&time.timeRemaining()>1;n++,i++)terms(entries[i]);
  if(i<entries.length)idle(batch);
 }
 idle(batch);
};
C.defaultTitle=id=>({...titleLooks[id]});
const memo={group:'',sub:'',key:'',query:'',size:get('size',['medium'])[0],matte:get('matte',['grid'])[0]};
function vault(origin){
 const {entries,byId}=collection();
 let dimension=origin==='sidebar'?A.elementMode:origin==='solid'?'3d':'all';
 const solid=d=>d.type==='resource'&&(d.id.startsWith('item/')||C.handBlock(d.id));
 const matches=d=>dimension==='all'||C.isParticle(d)||(dimension==='3d'?C.isSpatial(d)||solid(d):!C.isSpatial(d));
 const groups=[typeGroup,titleGroup,lightGroup,...C.labelGroups.filter(n=>![typeGroup,titleGroup].includes(n)),itemGroup,blockGroup];
 const categories=[['','全部素材','grid'],['star','我的收藏','star'],['recent','最近使用','clock'],...groups.map(k=>[k,k,glyphs[k]||'layers'])];
 let {group,sub,key,query,size,matte}=memo;
 if(origin==='particles'||origin==='sidebar'&&A.elementMode==='particle'){group='原版粒子';sub=A.particleGroup||'';query=A.query;dimension='all'}
 if(origin==='solid'){group=blockGroup;sub='';query=''}
 if(origin==='sidebar'&&A.elementMode!=='particle'){
  group='';sub='';query='';
  if(A.query||A.category){query=A.query;group=groups.includes(A.category)?A.category:'';sub=''}
 }
 if(origin?.startsWith('ref:')){group=typeGroup;sub='';query=origin.slice(4)}
 if(origin?.startsWith('query:')){group=sub='';query=origin.slice(6,81)}
 if(origin==='fonts'){group=typeGroup;sub='';query=''}
 if(origin==='game-ui'){group='游戏界面';sub='';query='';dimension='2d'}
 if(!['small','medium','large'].includes(size))size='medium';
 if(!['grid','dark','light'].includes(matte))matte='grid';
 const sizes={small:'小图',medium:'中图',large:'大图'};
 A.modal('素材库',`<div class="vault" id="vault">
  <aside class="vault-nav scroll" id="vault-nav" aria-label="素材分类"></aside>
  <section class="vault-main">
   <div class="vault-tools">${search('搜索名称、拼音、首字母或 ID',query,'vault-search')}
   <div class="bar" aria-label="卡片大小">${Object.entries(sizes).map(([v,n])=>`<button data-size="${v}">${n}</button>`).join('')}</div></div>
   <div id="vault-sub" class="vault-sub"></div>
   <label id="vault-try" hidden>${icon('type')}<input type="text" maxlength="48" id="vault-sample" aria-label="试写文字" placeholder="试写一段文字，在所有样式上同时预览"><button class="flat" data-cleartext>还原示例</button></label>
   <div id="vault-scroll" class="scroll"><div id="vault-grid"></div><div id="vault-next"></div></div>
  </section>
  <aside class="vault-peek scroll">
   <div class="vault-mattes"><strong>预览</strong><span class="fill"></span>${['grid','dark','light'].map((m,i)=>`<button class="matte" data-matte="${m}" aria-label="${['透明棋盘','深色底','浅色底'][i]}" title="${['透明棋盘','深色底','浅色底'][i]}"></button>`).join('')}</div>
   <div id="vault-big"></div>
   <div id="vault-info"></div>
   <div id="vault-status" role="status"></div>
   <div class="fill"></div>
   <button class="primary" id="vault-add">${icon('plus')}添加到画布</button>
   <label class="vault-stay"><input type="checkbox" id="vault-keep">添加后留在素材库</label>
   <button id="vault-png">${icon('download')}保存透明 PNG</button>
  </aside>
 </div>`,`<span class="vault-hint">双击卡片快速添加　·　方向键选择　·　Enter 添加</span><span class="fill"></span>${btn('close','返回编辑')}`,1680);
 const root=$('vault'),grid=$('vault-grid'),list=$('vault-scroll'),peek=$('vault-big'),sample=$('vault-sample'),q=$('vault-search');
 let results=[],shown=0,busy=false,preview=0,scheduled=0;
 const last=()=>byId.get(key);
 const copyFor=d=>{
  if(d.type==='resource')return {resource:d.id,solid:dimension==='3d'};
  const text=sample.value.replace(/[<>]/g,'').trim().slice(0,48);
  return {...titleLooks[d.id],...(fonts(d)&&text?{text}:{})};
 };
 const layerFor=d=>C.labelLayer(d.type==='resource'?'resource-icon':d.id,copyFor(d));
 const raster=(d,width)=>lights.has(d.id)?C.effectImage(C.fxLayer(d.id),width):C.labelPNG(layerFor(d),width);
 async function render(canvas,d){
  if(d.type==='resource')await C.loadTexture(d.id);
  if(!canvas.isConnected)return;
  const width=canvas.width;
  const src=d.type==='resource'&&dimension!=='3d'?C.resourceIcon(d.id):raster(d,width);
  if(!src)throw Error('当前材质包没有这张贴图');
  const g=canvas.getContext('2d'),k=.82*Math.min(width/src.width,canvas.height/src.height);
  g.imageSmoothingEnabled=d.type!=='resource'&&(d.type!=='name'||k<1);
  g.drawImage(src,(width-k*src.width)/2,(canvas.height-k*src.height)/2,k*src.width,k*src.height);
 }
 function failed(c){if(c.isConnected)c.replaceWith(document.createTextNode('未载入'))}
 const observer=new IntersectionObserver(changes=>{
  for(const ch of changes)if(ch.isIntersecting){
   const el=ch.target;observer.unobserve(el);
   if(el.isConnected)render(el,byId.get(el.dataset.asset)).catch(()=>failed(el));
  }
 },{root:list,rootMargin:'130px'});
 const state=(el,yes)=>el.setAttribute('aria-pressed',String(yes));
 const isStar=d=>starred.has(d.id);
 function favorite(d,large=false){
  const label=(isStar(d)?'取消收藏':'收藏')+d.name;
  return `<button class="vault-star ${large?'':'icon'}" data-star="${esc(d.id)}" aria-pressed="${isStar(d)}" aria-label="${esc(label)}" title="${esc(label)}">${icon('star')}</button>`;
 }
 function tally(){
  const counts=new Map();
  const visible=entries.filter(matches);
  for(const d of visible)counts.set(d.group,(counts.get(d.group)||0)+1);
  counts.set('',visible.length);counts.set('recent',recent.filter(k=>byId.has(k)&&matches(byId.get(k))).length);
  counts.set('star',visible.filter(isStar).length);
  const dims=[['all','全部'],['3d','3D'],['2d','2D']];
  $('vault-nav').innerHTML='<div class="bar vault-dim">'+dims.map(([key,name])=>`<button data-dimension="${key}" aria-pressed="${key===dimension}">${name}</button>`).join('')+'</div>'+
  categories.filter(([k],i)=>i<3||counts.get(k)).map(([k,title,ic],i)=>
   (i===3?'<div class="vault-separator">分类</div>':'')+
   `<button data-group="${esc(k)}" aria-pressed="${group===k}">${icon(ic)}${esc(dimension==='3d'&&k===itemGroup?'立体物品':dimension==='3d'&&k===blockGroup?'立体方块':title)}<small>${counts.get(k)||0}</small></button>`).join('');
 }
 function settings(){
  root.dataset.size=size;root.dataset.background=matte;
  root.querySelectorAll('[data-size]').forEach(b=>state(b,b.dataset.size===size));
  root.querySelectorAll('[data-matte]').forEach(b=>state(b,b.dataset.matte===matte));
 }
 function detail(){
  const d=last(),load=++preview;
  const video=C.elementVideo(d),ref=videoRef(d);
  const source=video?[video.author,video.id]:C.elementSources[ref];
  for(const k of ['vault-add','vault-png'])$(k).disabled=!d||busy;
  $('vault-status').textContent='';
  peek.replaceChildren();
  if(!d){$('vault-info').innerHTML=A.note('选中素材后在这里看大图');return}
  const img=C.canvas(610,510);img.ariaLabel=d.name;peek.append(img);
  render(img,d).catch(e=>{if(preview===load){failed(img);$('vault-status').textContent=e.message}});
  $('vault-info').innerHTML=`<div><b>${esc(d.name)}</b>${favorite(d,true)}</div>
   <small>${esc(d.group)}${facet(d)?' · '+esc(facet(d)):''}</small>
   ${source?`<a class="vault-origin" title="${esc(video?.title||source[0])}" href="https://www.youtube.com/watch?v=${source[1]}" target="_blank" rel="noopener noreferrer">参考封面 · ${esc(ref)} · ${esc(source[0])} ↗${video?`<span class="cut" style="display:block" translate="no">${esc(video.title)}</span>`:''}</a>`:''}
   <p>${esc(fonts(d)?'添加后可以修改文字、颜色和大小。':d.type==='resource'?d.id:d.type==='mob'?'添加后可以调整生物的姿势和视角。':d.id==='platform'?'自动对齐选中人物的脚底，支持更换方块。':'添加后可以调整位置、大小和角度。')}</p>`;
 }
 function append(){
  if(shown>=results.length)return;
  const batch=results.slice(shown,shown+60),fragment=document.createDocumentFragment();
  for(const d of batch){
   const el=document.createElement('div');el.className='vault-card';
   el.innerHTML=`<button data-asset-id="${esc(d.id)}" aria-pressed="${d.id===key}" title="${esc(d.name+C.elementVideoHint(d))}"><canvas width="336" height="188" data-asset="${esc(d.id)}"></canvas><span>${esc(d.name)}${d.ref?`<small>${esc(d.ref)}</small>`:''}</span></button>${favorite(d)}`;
   observer.observe(el.querySelector('canvas'));fragment.append(el);
  }
  shown+=batch.length;grid.append(fragment);
  $('vault-next').innerHTML=shown>=results.length?'':'<button data-more>显示更多</button>';
 }
 function nearEnd(){if(list.scrollHeight-list.scrollTop-list.clientHeight<245)append()}
 function select(id,focus=false){
  if(!byId.has(id))return;
  key=id;detail();
  for(const el of grid.querySelectorAll('[data-asset-id]')){
   const chosen=el.dataset.assetId===key;state(el,chosen);
   if(focus&&chosen){el.focus({preventScroll:true});el.scrollIntoView({block:'nearest'})}
  }
 }
 function refresh(){
  const pool=group==='star'? entries.filter(isStar):group==='recent'?recent.map(id=>byId.get(id)).filter(Boolean):group?entries.filter(d=>d.group===group):entries;
  const found=C.findElements(pool.filter(matches),query);
  const slices=C.facetOptions(group);
  if(!slices.includes(sub))sub='';
  results=sub?found.filter(d=>facet(d)===sub):found;
  const tabs=slices.length?slices.map(v=>`<button data-sub="${v}" aria-pressed="${sub===v}">${v||'全部'}</button>`).join(''):`<strong>${esc(query?'搜索结果':categories.find(v=>v[0]===group)?.[1]||'全部素材')}</strong>`;
  $('vault-sub').classList.toggle('vault-particles',group==='原版粒子');
  $('vault-sub').innerHTML=tabs+`<small>${results.length} 项</small>`;
  $('vault-try').hidden=!(group===typeGroup||results.some(fonts)&&(sample.value||results.every(fonts)));
  if(!results.some(d=>d.id===key))key=results[0]?.id||'';
  tally();settings();observer.disconnect();grid.replaceChildren();list.scrollTop=0;shown=0;
  $('vault-next').innerHTML='';append();
  if(!results.length)grid.innerHTML=`<div class="vault-blank">${icon('search')}<b>${!query&&group==='star'?'还没有收藏，点卡片上的星标试试':!query&&group==='recent'?'添加到画布的素材会出现在这里':'没有找到匹配的素材'}</b><button data-reset>${query&&group?'在全部素材里搜索':'浏览全部素材'}</button></div>`;
  detail();requestAnimationFrame(nearEnd);
 }
 function tryText(){
  cancelAnimationFrame(scheduled);
  scheduled=requestAnimationFrame(()=>{
   if(!root.isConnected)return;
   for(const c of grid.querySelectorAll('canvas')){
    if(!fonts(byId.get(c.dataset.asset)))continue;
    observer.unobserve(c);
    const blank=c.cloneNode(false);c.replaceWith(blank);observer.observe(blank);
   }
   detail();
  });
 }
 async function use(download=false){
  const d=last();if(!d||busy)return;
  busy=true;
  const opts=copyFor(d),keep=$('vault-keep').checked;
  try{
   if(d.type==='resource')await C.loadTexture(d.id);
   if(!root.isConnected)return;
   if(d.type==='resource'&&!C.resourceIcon(d.id))throw Error('这张贴图暂时无法读取');
   if(download){
    const width=d.type==='resource'?Math.max(1,C.resourceIcon(d.id).width):1080;
    const file=await C.toBlob(raster(d,width));
    if(root.isConnected)C.download(file,d.name+'.png');
   }else{
    if(lights.has(d.id)){
     if(A.s.fx.length>=C.effectLimit)throw Error('最多叠加 '+C.effectLimit+' 个效果');
     A.run('fx',d.id);
    }else A.placeLabel(d.type==='resource'?'resource-icon':d.id,false,opts);
    if(!keep){A.close();return}
    if(group==='recent')refresh();else tally();
    $('vault-status').textContent='已添加「'+d.name+'」';
   }
  }catch(e){if(root.isConnected)$('vault-status').textContent=e.message}
  finally{busy=false;if(root.isConnected)for(const k of ['vault-add','vault-png'])$(k).disabled=!last()}
 }
 function toggleStar(id){
  if(starred.has(id))starred.delete(id);else starred.add(id);
  save('stars',[...starred]);
  if(group==='star'){refresh();return}
  tally();
  for(const b of root.querySelectorAll('[data-star]'))if(b.dataset.star===id){
   state(b,starred.has(id));b.title=(starred.has(id)?'取消收藏':'收藏')+byId.get(id).name;b.ariaLabel=b.title;
  }
 }
 root.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const v=b.dataset;
  if(v.dimension!=null){dimension=v.dimension;group='';sub='';refresh()}
  else if(v.group!=null){group=v.group;sub='';query=q.value='';refresh()}
  else if(v.sub!=null){sub=v.sub;refresh()}
  else if(v.assetId)select(v.assetId);
  else if(v.star)toggleStar(v.star);
  else if(v.matte){matte=v.matte;save('matte',[matte]);settings()}
  else if(v.size){size=v.size;save('size',[size]);settings();nearEnd()}
  else if(v.more!=null)append();
  else if(v.cleartext!=null){sample.value='';tryText();sample.focus()}
  else if(v.reset!=null){dimension='all';if(!group)query=q.value='';group='';refresh()}
  else if(b.id==='vault-add'||b.id==='vault-png')use(b.id==='vault-png');
 });
 root.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  const keyName=e.key,edit=e.target.matches('input'),selected=e.target.closest('[data-asset-id]');
  if((e.ctrlKey||e.metaKey)&&keyName.toLowerCase()==='f'){e.preventDefault();q.focus();q.select();return}
  if(keyName==='Enter'&&(edit||selected)&&!e.repeat){e.preventDefault();use();return}
  if(keyName==='ArrowDown'&&edit&&results.length){e.preventDefault();select(results[0].id,true);return}
  if(!selected||!/^Arrow(Left|Right|Up|Down)$/.test(keyName))return;
  e.preventDefault();
  const cols=getComputedStyle(grid).gridTemplateColumns.split(' ').length;
  const index=results.findIndex(d=>d.id===selected.dataset.assetId);
  const next=index+({ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols})[keyName];
  if(next>=shown)append();
  if(results[next])select(results[next].id,true);
 });
 grid.addEventListener('dblclick',e=>{if(e.target.closest('[data-asset-id]'))use()});
 q.addEventListener('input',()=>{query=q.value;refresh()});
 sample.addEventListener('input',tryText);
 list.addEventListener('scroll',nearEnd,{passive:true});
 A.disposePanel=()=>{
  cancelAnimationFrame(scheduled);observer.disconnect();
  Object.assign(memo,{group,sub,key,query,size,matte});
 };
 refresh();q.focus({preventScroll:true});
}
A.vaultActions={vault};
})();
