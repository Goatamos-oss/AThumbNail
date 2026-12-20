/* Offline player clips. Default coordinates select a time in the original
   track. They do not override the artist's joint angles. */
(()=>{
'use strict';
const C=window.CoverStudio,K=C.clips,data=C.playerActions;
C.poseFields={vanilla:'原版动作',spa:'Serious Player Animations',emc:'Emotecraft'};
C.poseKinds={w:'移动',f:'战斗',i:'待机',s:'站立',c:'蹲下',z:'躺下',a:'腾空',g:'采集',e:'表情'};
const keywords={
 w:'走路 跑步 奔跑 追逐 walk run sprint movement',
 f:'攻击 防御 打架 格挡 attack defense fight combat pvp',
 i:'休息 坐下 sit rest idle gesture',
 s:'站姿 直立 站着 standing stand upright',
 c:'潜行 蹲伏 半蹲 跪下 shift sneak crouch kneel',
 z:'倒地 躺姿 趴下 睡觉 匍匐 down lying prone sleep fallen crawl',
 a:'飞行 滑翔 跳跃 起跳 空中 下落 air jump flight glide falling',
 g:'工具 挖矿 采矿 钓鱼 生存 survival tools mining',
 e:'姿势 表情 动作 互动 pose emote interaction'
};
C.poseItem=name=>!name||name==='-'?'none':(C.handBlocks.includes(name)?'block/':'item/')+name;
const classicGroups={
 w:'walk run chase balance cover-F015-3 cover-T024-3',
 f:'guard frost dodge together cover-W034-0 cover-F015-0 cover-F020-1',
 i:'point wave cheer surprise sit lost show lift inspect give compare read light salute cover-W025-1',
 s:'calm ready horizon overlook lineup turn look glance sky proud cover-F001-0 cover-P006-0 cover-S001-0 cover-T024-0 cover-J005-0 cover-W011-0',
 c:'landing sneak peek',z:'prone side-rest on-back',a:'leap glide'
};
const oldKinds=Object.fromEntries(Object.entries(classicGroups).flatMap(([k,ids])=>ids.split(' ').map(id=>[id,k])));
const classics=C.poses.map(p=>{
 const kind=oldKinds[p.id]||'s';
 return {...p,group:C.poseKinds[kind],kind,field:'classic',keywords:[keywords[kind],p.group,'经典 classic']};
});
const sword='diamond_sword',pick='diamond_pickaxe',axe='diamond_axe',shovel='diamond_shovel',eat='golden_apple';
// file, movement, translated labels, time in seconds, preview yaw, right
// and left props, playback speed. A negative speed is never implicit.
const spa=[
 ['sword_attack','f','挥剑下劈','Overhead slash',.231,-62,sword,'',1.4],
 ['running','w','疾跑冲刺','Sprint',.70,50,'','',2.5],
 ['shield','f','举盾格挡','Shield block',1.1,14,'shield'],
 ['walking','w','迈步行走','Walk',1.63,-51,'','',8],
 ['bow_idle','f','侧身拉弓','Draw bow',.91,14,'bow'],
 ['idle_creative_flying','a','创造飞行','Creative flight',1.2,40],
 ['pickaxe','g','挥镐挖矿','Mining',.5,-63,pick],
 ['eating_right','s','右手进食','Eat (right)',.12,-83,eat],
 ['idle_sneak','c','潜行待机','Sneak idle',.6,-38],
 ['swimming','w','自由泳','Swim',.22,-30],
 ['sword_attack2','f','横扫挥剑','Sword sweep',.244,42,sword,'',1.4],
 ['falling','a','空中坠落','Falling',.34,-31],
 ['sword_attack_sneak','c','蹲姿下劈','Sneak slash',.232,-64,sword,'',1.4],
 ['sword_attack_sneak2','c','蹲姿横扫','Sneak sweep',.239,42,sword,'',1.4],
 ['shield_sneak','c','蹲姿架盾','Sneak block',.49,8,'shield'],
 ['trident','f','投掷三叉戟','Throw trident',0,48,'trident'],
 ['bow_sneak','c','潜行拉弓','Sneak archery',0,14,'bow'],
 ['walking_sneak','c','潜行前进','Sneak forward',.1,-52,'','',2],
 ['walking_sneak_backwards','c','潜行后退','Sneak back',.6,53,'','',2],
 ['walking_backwards','w','倒退走','Walk backwards',.45,49,'','',2],
 ['axe','g','挥斧伐木','Chop wood',.64,-63,axe],
 ['shovel','g','挥锹挖掘','Dig',.63,-63,shovel],
 ['pickaxe_sneak','c','潜行挖矿','Sneak mining',.5,-63,pick],
 ['axe_sneak','c','潜行伐木','Sneak chopping',.63,-72,axe],
 ['shovel_sneak','c','潜行铲土','Sneak digging',.259,-76,shovel],
 ['eating_left','s','左手进食','Eat (left)',.12,83,'',eat],
 ['eating_right_sneak','c','蹲下进食 · 右','Eat low (right)',.12,-74,eat],
 ['eating_left_sneak','c','蹲下进食 · 左','Eat low (left)',.12,74,'',eat],
 ['crawling','z','向前爬行','Crawl forward',.58,37],
 ['crawling_backwards','z','向后爬行','Crawl back',.35,-125],
 ['idle_crawling','z','匍匐静止','Prone idle',.09,-51],
 ['sleeping','z','躺下睡觉','Sleeping',0,-63],
 ['climbing','w','向上攀爬','Climb up',.29,139],
 ['climbing_backwards','w','下梯子','Climb down',.97,-137],
 ['climbing_sneak','c','潜行攀爬','Climb low',.28,35],
 ['idle_climbing','i','停在梯子上','Pause on ladder',0,-121],
 ['idle_climbing_sneak','c','蹲停梯子','Crouch on ladder',0,25],
 ['horse_running','w','策马疾驰','Gallop',.15,-44],
 ['horse_idle','i','骑乘待机','Horseback idle',.28,47],
 ['horse_pickaxe','g','马背挥镐','Mine on horseback',.5,-63,pick],
 ['boat1','i','坐船','In a boat',.45,-41],
 ['minecart_idle','i','坐矿车','In a minecart',.6,51],
 ['minecart_pickaxe','g','矿车挥镐','Mine from a cart',.5,-63,pick],
 ['elytra','a','鞘翅俯冲','Elytra dive',0,-37],
 ['idle_creative_flying_item','a','悬停持物','Hover with item',1.7,-41,'grass_block'],
 ['idle_in_water','i','水中悬停','Treading water',.8,-31],
 ['up_in_water','w','浮出水面','Swim up',.46,43],
 ['forward_in_water','w','涉水前进','Wade forward',.3,51],
 ['backwards_in_water','w','涉水后退','Wade back',.3,-47],
 ['turn_left','s','左转迈步','Turn left',.45,-34],
 ['turn_right','s','右转迈步','Turn right',.45,34],
 ['idle_standing','i','站立呼吸','Breathe',1.45,-25]
];
const emc=[
 ['campfire_sit1','i','营火边休息','By the campfire',4,49],
 ['hug','e','张开双臂','Open arms',1.5,25],
 ['bend_sit','i','屈膝坐','Bent knees',1.2,-42],
 ['lean','s','倚靠','Lean',1.5,-32],
 ['bow1','e','鞠躬','Bow',1.42,46],
 ['cool_sit','i','随意坐下','Lounging',1.63,-44],
 ['dab','e','Dab','Dab',1.5,12],
 ['grace','e','行礼','Salute',1.4,-24],
 ['item','e','亮出物品','Show item',1.52,-37,'diamond'],
 ['jumping_jacks','a','开合跳','Jumping jacks',.52,-16],
 ['lay_down5','z','躺平休息','Lie down',5.5,-55],
 ['lejat','z','躺卧','Lie back',1.4,55],
 ['make_gestures','e','比划','Gestures',1.6,-29],
 ['meditation_fly','a','悬浮冥想','Meditation',3.2,-39],
 ['meeting','e','打招呼','Greet',1,21],
 ['selfie','e','自拍','Selfie',2.5,34],
 ['sit','i','席地而坐','Sit on floor',1,47],
 ['tpose','s','平举双臂','T-pose',1,-25],
 ['inspect','e','仔细端详','Inspect',1.55,-34,'emerald']
];
C.poseChoices=Object.fromEntries(classics.map(p=>[p.id,p]));
function source(field,[key,kind,name,en,at,yaw,right,left,rate=1]){
 const pack=data[field][key];
 const [clip]=K.decode(field==='spa'?{animations:{[key]:pack}}:pack,key);
 const id=field+'-'+key,group=C.poseKinds[kind],creator=clip.author||'McVader34';
 const file=field==='spa'?key:({inspect:'Inspect',jumping_jacks:'jumping jacks'}[key]||key);
 const p={id,name,en,kind,field,creator,group,clip,at:C.clamp(at,0,clip.length),rate,
  source:data.sources[field].replace('/tree/','/blob/')+'/'+encodeURIComponent(file)+'.json',
  yaw:C.turn(yaw),shot:{pitch:kind==='z'?15:5,roll:0,perspective:28},
  kit:{right,left,wing:key==='elytra'?85:0},
  keywords:[creator,en,keywords[kind],C.poseFields[field],right,left,key,key.replaceAll('_',' ')].filter(Boolean)};
 if(field==='spa'){
  p.sneak=key.includes('sneak');
  p.layer=/^(sword_|shield|bow_|axe|pickaxe|shovel|trident|eating_)/.test(key);
  if(key.startsWith('shield'))p.use='guard';
  if(key.startsWith('bow_'))p.use='bow';
  if(key.startsWith('sword_')){
   const across=key.endsWith('2');
   p.shot.pitch=across?-19:16;p.shot.perspective=55;
   p.step=p.sneak?'walk':'run';p.phase=p.sneak?.23:.63;
  }
  if(key==='trident'){p.step='walk';p.phase=.12;p.shot.pitch=10}
  if(key==='sleeping')p.recumbent=[-90,0];
  if(key.includes('crawling')||key==='elytra'||key==='swimming'){
   p.recumbent=[90,0];p.headPitch=key==='swimming'?-48:-72;
  }
 }
 C.poseChoices[id]=C.poseById[id]=p;return p;
}
const sets=[spa.map(row=>source('spa',row)),emc.map(row=>source('emc',row))];
const library=sets.flat();
for(const p of library){
 const defaults=K.bake({},p);
 p.angles=defaults.angles;p.offsets=defaults.offsets;p.flex=defaults.flex;
}
delete C.playerActions;
// A Vanilla card describes a point in the same Java motion calculator as
// the frame editor. No imported animation data or baked preview is needed.
const nativeKinds={idle:'i',walk:'w',run:'w',strike:'f',mace:'f',punch:'f',guard:'f',mine:'g',place:'g',
 eat:'s',drink:'s',bow:'f',charge:'f',aim:'f',trident:'f',scope:'s',horn:'s',brush:'g'};
const M=C.motion;
function vanilla(id,action,kind,name,opts={}){
 const motion={...M.defaults(action),...opts},prop=M.actions[action][2];
 const profile=kind==='w'||kind==='z'?-58:action==='guard'?30:action==='bow'?20:-37;
 const p={id:'vanilla-'+id,field:'vanilla',kind,name,group:C.poseKinds[kind],motion,yaw:C.turn(profile),
  shot:{pitch:kind==='z'?12:4,roll:0,perspective:23},
  keywords:[keywords[kind],'原版 动作 定格 原版动作 Minecraft Java vanilla frame',action,name,prop,id].filter(Boolean)};
 const sample=M.skeleton(motion,{[motion.side]:M.suggest(action)||'none'});
 p.angles=sample.angles;p.offsets=sample.offsets;
 C.poseChoices[p.id]=C.poseById[p.id]=p;return p;
}
const vanillaPoses=Object.entries(M.actions).map(([id,[name]])=>vanilla(id,id,nativeKinds[id],name));
vanillaPoses.push(
 vanilla('mace-walk','mace','f','行进挥锤',{motion:'walk',phase:350}),
 vanilla('sneak','walk','c','潜行',{posture:'crouch',stride:56}),
 vanilla('crawl','walk','z','匍匐前进',{posture:'prone',stride:70}),
 vanilla('crouch-eat','eat','c','蹲下进食',{posture:'crouch'}),
 vanilla('crouch-guard','guard','c','蹲下举盾',{posture:'crouch'})
);
C.poseKey=a=>{
 const d=a.motionFrame;
 if(!d)return a.pose;
 const exact=vanillaPoses.find(p=>p.motion.action===d.action&&p.motion.posture===d.posture&&p.motion.motion===d.motion);
 return exact?.id||'vanilla-'+d.action;
};
// The compact shelf only paints the first page. Keep frequently used
// stills reachable alongside complete clips, across all nine categories.
const lead=['vanilla-strike','vanilla-walk','vanilla-guard','vanilla-mace-walk','vanilla-eat','vanilla-bow',
 'spa-sword_attack','spa-running','spa-shield','run','spa-bow_idle','spa-elytra',
 'emc-lean','spa-pickaxe','spa-walking_sneak','emc-bend_sit','emc-dab','spa-crawling',
 'walk','spa-trident','together','calm','spa-sword_attack2','emc-meeting'];
const featured=new Set(lead.map(id=>C.poseChoices[id]));
C.poseCatalog=[...featured,...[...vanillaPoses,...library,...classics].filter(p=>!featured.has(p))];
// Imported names are plain text. They never become global IDs or URLs.
// Freeze local clips to the six editable joints under the neutral pose.
K.local=[];
K.formats={mi:'Mine-imator',bb:'Blockbench / GeckoLib',emc:'Emotecraft'};
K.localEntries=clips=>clips.map((clip,i)=>{
 const name=clip.name.replace(/^animation\.(?:player\.)?/i,'')||clip.name;
 const profile=clip.type==='bb'&&C.poseChoices['spa-'+name.toLowerCase()];
 const group=profile?.group||'本次导入',kind=profile?.kind||'';
 const time=clip.times[Math.floor(clip.times.length*.5)];
 return {name,group,kind,id:'local-'+i,clip,field:'local',creator:clip.author||K.formats[clip.type],
  yaw:profile?.yaw??35,shot:profile?.shot,at:Math.min(clip.length,profile?.at??time),rate:profile?.rate||1,
  layer:profile?.layer,step:profile?.step,phase:profile?.phase,kit:profile?.kit,use:profile?.use,
  headPitch:profile?.headPitch,recumbent:profile?.recumbent,sneak:profile?.sneak,
  keywords:[K.formats[clip.type],...(profile?.keywords||[])]};
});
const basic='calm ready walk run sneak guard together leap dodge glide landing wave sit prone'.split(' ');
C.quickPoses=active=>[...new Set([...basic,active])].map(k=>C.poseChoices[k]).filter(Boolean);
C.findPoses=({kind='',field='',query=''}={})=>C.findNamed(C.poseCatalog.filter(p=>
 (!kind||kind==='*'||kind===p.kind||kind===p.group)&&(!field||field===p.field)),query.trim());
C.poseSource=p=>p?.source||'';
C.poseOptions=()=>Object.fromEntries(Object.values(C.poseKinds).flatMap(n=>C.poseCatalog.filter(p=>p.group===n).map(p=>[p.id,p.name])));
C.poseKit=(actor,p)=>{
 const kit=p.kit;if(!kit)return;
 for(const side of ['left','right'])if(kit[side])C.equipHand(actor,side,C.poseItem(kit[side]));
 if(kit.wing){actor.elytra=true;actor.wingSpread=kit.wing}
};
})();
