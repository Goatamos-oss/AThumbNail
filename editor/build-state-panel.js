/* State controls are local to the block inspector, not extra toolbar modes. */
(()=>{
'use strict';
const C=window.CoverStudio,S=C.blockStates,A=C.app;
const names={
 sticky_piston:'黏性活塞',piston_head:'活塞头',moving_piston:'移动中的活塞',redstone_wire:'红石线',
 zombie_head:'僵尸的头',skeleton_skull:'骷髅头颅',wither_skeleton_skull:'凋灵骷髅头颅',dragon_head:'龙首',
 creeper_head:'苦力怕的头',piglin_head:'猪灵的头',player_head:'玩家的头',light:'光源方块',structure_void:'结构空位',
 end_gateway:'末地折跃门',end_portal:'末地传送门',bubble_column:'气泡柱',tall_seagrass:'高海草',tall_grass:'高草丛',
 attached_melon_stem:'结果的西瓜茎',attached_pumpkin_stem:'结果的南瓜茎',cobweb:'蜘蛛网'
};
const aliases={
 cobweb:'蜘蛛丝 蛛网 网子 zhizhuwang zzw web string',piston:'普通活塞 活塞底座 huosai hs',
 sticky_piston:'粘性活塞 黏性活塞 粘液活塞 nianxinghuosai zhanxinghuosai nxhs zxhs slime piston',
 piston_head:'活塞头 活塞杆 huosaitou hst',redstone_wire:'红石粉 红石线 hongshifen hongshixian hsf hsx dust',
 lever:'拉杆 开关 lagan lg',repeater:'中继器 zhongjiqi zjq delay',comparator:'比较器 bijiaoqi bjq',
 slime_block:'史莱姆块 黏液块 粘液块 nianyekuai zhanyekuai nyk',light:'隐形光源 lightguangyuan',
 barrier:'屏障 隐形方块 pingzhang',water:'水方块 流水',lava:'岩浆 熔岩',dispenser:'发射器 fasheqi fsq'
};
const props={
 snowy:'覆雪',axis:'轴向',stage:'阶段',age:'生长阶段',hanging:'悬挂',waterlogged:'含水',level:'等级',dusted:'清扫阶段',
 distance:'距离',persistent:'持久',facing:'朝向',triggered:'已触发',instrument:'乐器',note:'音高',powered:'通电',
 occupied:'占用',part:'部位',shape:'形状',extended:'伸出',half:'半部',short:'短杆',type:'类型',unstable:'不稳定',
 side_chain:'相连书架',east:'东',west:'西',north:'北',south:'南',up:'上',down:'下',creaking_heart_state:'核心状态',
 natural:'自然生成',power:'强度',moisture:'湿润度',lit:'点亮',rotation:'旋转',hinge:'门轴',open:'打开',attached:'已连接',
 face:'安装面',layers:'层数',has_record:'放入唱片',bites:'已吃掉',delay:'延迟',locked:'锁定',in_wall:'嵌入墙体',
 has_bottle_0:'左侧药瓶',has_bottle_1:'中间药瓶',has_bottle_2:'右侧药瓶',eye:'末影之眼',disarmed:'已拆除',
 conditional:'条件制约',mode:'模式',inverted:'反转',enabled:'启用',eggs:'蛋数量',hatch:'孵化阶段',hydration:'吸水程度',
 pickles:'数量',leaves:'叶片',drag:'向下吸引',bottom:'底部',has_book:'放置书本',attachment:'固定方式',
 signal_fire:'信号火',orientation:'朝向',honey_level:'蜂蜜量',charges:'充能',candles:'蜡烛数量',potent_sulfur_state:'硫磺状态',
 sculk_sensor_phase:'感测阶段',bloom:'开花',can_summon:'允许召唤',shrieking:'尖啸中',copper_golem_pose:'铜傀儡姿势',
 thickness:'粗细',vertical_direction:'伸展方向',berries:'结出果实',flower_amount:'花朵数量',segment_amount:'数量',
 tilt:'倾斜',cracked:'裂纹',crafting:'合成中',ominous:'不祥',trial_spawner_state:'刷怪笼状态',vault_state:'宝库状态',tip:'末端'
};
const labels={
 true:'开',false:'关',north:'北 · −Z',east:'东 · +X',south:'南 · +Z',west:'西 · −X',up:'上',down:'下',
 x:'X · 东西',y:'Y · 垂直',z:'Z · 南北',top:'上半',bottom:'下半',lower:'下半',upper:'上半',normal:'普通',sticky:'黏性',
 unconnected:'断开',right:'右',center:'中间',left:'左',uprooted:'未激活',dormant:'休眠',awake:'苏醒',
 foot:'床尾',head:'床头',straight:'直形',inner_left:'左内角',inner_right:'右内角',outer_left:'左外角',outer_right:'右外角',
 single:'单个',none:'无',side:'侧接',floor:'地面',wall:'墙面',ceiling:'天花板',double:'双层',low:'低',tall:'高',
 compare:'比较',subtract:'减法',small:'小',large:'大',single_wall:'单面墙',double_wall:'双面墙',load:'载入',
 save:'保存',corner:'角落',data:'数据',start:'开始',log:'记录',fail:'失败',accept:'接受',dry:'干燥',wet:'潮湿',
 erupting:'喷发',continuous:'持续',inactive:'未激活',active:'激活',cooldown:'冷却',standing:'站立',sitting:'坐下',
 running:'奔跑',star:'星形',tip:'尖端',tip_merge:'连接尖端',frustum:'过渡段',middle:'中段',base:'底部',
 unstable:'不稳',partial:'部分',full:'完全',waiting_for_players:'等待玩家',waiting_for_reward_ejection:'等待奖励',
 ejecting_reward:'弹出奖励',unlocking:'解锁中',ejecting:'弹出中',north_south:'南北',east_west:'东西',north_east:'东北',
 north_west:'西北',south_east:'东南',south_west:'西南',ascending_north:'向北上坡',ascending_south:'向南上坡',
 ascending_east:'向东上坡',ascending_west:'向西上坡',harp:'竖琴',basedrum:'底鼓',snare:'小军鼓',hat:'踩镲',
 bass:'贝斯',flute:'长笛',bell:'铃铛',guitar:'吉他',chime:'风铃',xylophone:'木琴',iron_xylophone:'铁琴',
 cow_bell:'牛铃',didgeridoo:'迪吉里杜管',bit:'方波',banjo:'班卓琴',pling:'电子琴',trumpet:'小号',
 zombie:'僵尸',skeleton:'骷髅',creeper:'苦力怕',dragon:'末影龙',wither_skeleton:'凋灵骷髅',piglin:'猪灵',custom_head:'自定义头颅'
};
const english=()=>!!C.i18n?.english;
const words=k=>k.replaceAll('_',' ').replace(/^\w/,a=>a.toUpperCase());
const t=(zh,en)=>english()?en:zh;
const title=n=>names[n]||n.includes('_wall_')&&names[n.replace('_wall_','_')]&&'墙上的'+names[n.replace('_wall_','_')];
C.blockLabel=key=>key.startsWith('block/')?title(key.slice(6)):null;
C.blockAliases=key=>key.startsWith('block/')?aliases[key.slice(6)]:null;
const order='facing axis rotation face extended open half hinge type shape powered power delay mode lit layers level age'.split(' ');
function label(k,v){
 if(k==='rotation')return Number(v)*22.5+'°';
 if(k==='delay')return v+t(' 档',' ticks');
 if(english())return words(v);
 if(v.startsWith('trumpet_'))return {trumpet_exposed:'斑驳小号',trumpet_oxidized:'氧化小号',trumpet_weathered:'锈蚀小号'}[v];
 return labels[v]||v.split('_').map(s=>props[s]||s).join(' · ');
}
const meta=/^(?:occupied|unstable|distance|persistent|triggered|instrument|note|natural|has_record|disarmed|enabled|signal_fire|drag|waterlogged|locked|bottom|can_summon)$/;
function render(value,point){
 const row=S.parse(value);
 if(!row)return '';
 const {name,props:p,manual}=row,domain=S.fields(name),links=S.connectors(name);
 const fields=Object.keys(domain);
 const motionFree=S.invisible(name);
 if(!fields.length&&!motionFree)return '';
 const pieces=[],more=[];
 const opt=(k,selected,vals)=>'<select data-state="'+k+'" aria-label="'+A.esc(fieldName(k))+'">'+
  vals.map(v=>'<option value="'+v+'"'+(v===selected?' selected':'')+'>'+A.esc(label(k,v))+'</option>').join('')+'</select>';
 const fieldName=k=>t(k==='level'&&name==='light'?'亮度':k==='level'&&/water|lava/.test(name)?'液位':
   k.startsWith('slot_')?'书槽 '+(Number(k[5])+1):props[k]||words(k),words(k));
 const rank=k=>order.includes(k)?order.indexOf(k):order.length;
 for(const k of fields.sort((a,b)=>rank(a)-rank(b))){
  if(links?.includes(k)&&!manual)continue;
  const values=domain[k],flag=values.length===2&&values.includes('true');
  const disabled=flag&&p[k]==='true'&&!S.hasShape(name,{...p,[k]:'false'});
  const input=flag?'<input type="checkbox" role="switch" data-state="'+k+'" '+(p[k]==='true'?'checked':'')+(disabled?' disabled':'')+'>':
   opt(k,p[k],name==='pitcher_crop'&&k==='half'&&+p.age<3?['lower']:values);
  const list=meta.test(k)&&fields.length>3||k==='half'&&domain[k].includes('lower')||k==='part'?more:pieces;
  list.push('<label class="build-attribute" title="'+k+'"><span>'+A.esc(fieldName(k))+'</span>'+input+'</label>');
 }
 if(links){
  const auto='<label class="build-attribute"><span>'+t('自动连接','Auto-connect')+'</span><input data-auto-link type="checkbox" role="switch" '+(manual?'':'checked')+'></label>';
  pieces.splice(Math.max(0,pieces.length-(manual?links.length:0)),0,auto);
 }
 const info=S.mate(row)?t('占两格，放置时自动配对','Places two linked blocks'):
  motionFree?t('出图时隐形，中键可取样','Invisible in output. Middle-click to sample.'):
  name==='moving_piston'?t('静帧显示活塞头','Static piston head'):'';
 const apply=point?'<button id="build-revise" type="button" title="'+point.join(', ')+'">'+t('应用到取样位置','Update sampled block')+'</button>':'';
 return '<div class="build-group build-state"><div class="build-state-top"><b>'+t('方块状态','Block state')+'</b>'+
  (fields.length?'<button type="button" class="flat" data-state-reset>'+t('重置','Reset')+'</button>':'')+'</div>'+
  pieces.join('')+(more.length?'<details><summary>'+t('更多属性','Other properties')+'</summary>'+more.join('')+'</details>':'')+
  (info?'<small>'+info+'</small>':'')+apply+'</div>';
}
function change(value,el){
 const {name,props,manual}=S.parse(value);
 if(el.hasAttribute('data-state-reset'))return name;
 if(el.hasAttribute('data-auto-link')){
  const p={...props};
  if(el.checked)for(const k of S.connectors(name))p[k]=S.standard(name)[k];
  return S.encode(name,p,!el.checked);
 }
 const k=el.dataset.state,v=el.type==='checkbox'?String(el.checked):el.value;
 const p={...props,[k]:v};
 return S.encode(name,p,manual);
}
C.buildStatePanel={render,change};
})();
