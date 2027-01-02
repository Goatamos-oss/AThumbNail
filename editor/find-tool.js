// Both workspaces use this launcher. Keep search read-only. Only Enter
// or a click on a result may change the user's scene or open a picker.
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,esc,icon,btn}=A;
A.focusSpaceTool=key=>{
 if(!A.space)return;
 if(key==='block')A.studioSpace?.showPane('assets');
 if(['outliner','focus','team','erase','air','build'].includes(key))A.studioSpace?.showPane('properties');
 if(key==='render'||key==='output')A.space.renderPanel?.show(key==='output'?'output':'preview');
 else if(key==='outliner')A.space.outliner?.open();
 else if(key==='team')A.space.staging.openTeams();
 else if(key==='erase')A.space.staging.openBuild(null,'erase');
 else if(key==='air'||key==='build')A.space.staging.openBuild(key==='air'?'air':'surface');
 else if(key==='keys')$('flight-config').click();
 else if(key==='focus')$('focus-pick')?.focus();
 else if(key==='quality')A.studioSpace.reveal('preview-quality');
 else if(key==='graphics')A.studioSpace.reveal('preview-backend');
 else if(key==='block'){
  document.querySelector('#space-categories [data-shelf="block"]')?.click();
  $('space-search').focus();
 }
};
// Rank the idle search list only. Never store searches, item names or project data.
function frequent(scene){
 const key='athumbnail.shortcuts.'+(scene?'3d':'2d'),start=['旋转关节与姿势','导入玩家皮肤','手持物附魔','装备与手持物品',
  '浏览动作库','3D 标题','扮演','定位选中对象','2D 光影与特效','项目库'];
 let last=[];
 try{
  const saved=JSON.parse(localStorage.getItem(key));
  if(Array.isArray(saved))last=saved.filter(s=>typeof s==='string'&&s.length<64).slice(0,48);
 }catch{}
 const score=new Map(start.map((name,i)=>[name,1-i/start.length]));
 last.forEach((name,i)=>score.set(name,(score.get(name)||0)+2-i/48));
 return {
  rank:(a,b)=>(score.get(b.name)||0)-(score.get(a.name)||0),
  add(name){try{localStorage.setItem(key,JSON.stringify([name,...last.slice(0,47)]))}catch{}}
 };
}
function shortcuts(d){
 const list=[];
 const add=(group,name,glyph,hint,words,action,arg='')=>{
  const aliases=[words,group,hint].join(' ').split(/\s+/);
  const translated=aliases.map(k=>C.i18n.englishLabel(k)).filter((v,i)=>v!==aliases[i]);
  const terms=C.searchTerms(name,[...aliases,...translated]);
  list.push({name,group,hint,glyph,terms,exec:typeof action==='function'?action:()=>A.run(action,arg)});
 };
 add('功能','快捷键设置','tune','自定义按键 · 2D 和 3D','hotkey shortcut 快捷键 自定义 键盘 热键 快捷键设置 按键设置','key-settings');
 add('功能','通过 MCP 连接 AI','spark','本机动作控制','MCP AI connect 配对 人物 骨骼 姿势 动作','mcp');
 add('功能','软件图标','paint','外观 → 软件图标','图标 桌面 快捷方式 任务栏 应用程序图标 更换图标 app icon shortcut',()=>A.openAppearance({icons:true}));
 add('功能','隐私与流量','lock','外观 → 隐私与流量','隐私 统计 遥测 节省流量 隐私设置 privacy usage analytics telemetry data saver',()=>A.openAppearance({privacy:true}));
 add('功能','外观','paint','选择界面风格和配色','主题 自定义 换色 主题色 界面皮肤 调色 外观设置 浅色 深色 ore classic UI skin color themes palette','appearance');
 const pane=key=>()=>d?A.run('finder-pane',key):A.openSpace(key);
 const shelf=key=>()=>{
  A.run('finder-pane','stage');
  document.querySelector('#space-categories [data-shelf="'+key+'"]')?.click();
  $('space-search').focus();
 };
 const hasPlayer=d?d.draft.actors.some(a=>a.id===d.staging.id()):A.selection==='army'||!!A.actor();
 const pose=translate=>()=>{
  if(!hasPlayer&&!A.mobTarget()){
   if(d)return shelf('player')();
   A.run('add-actor');
  }
  A.run('pose-studio');
  if(translate)document.querySelector('#rig-editor [data-rig="translate"]')?.click();
 };
 add('角色','手持物附魔','box',d?'布景 → 左右手 · 附魔':'人物 → 装备 · 附魔',
  '附魔书 父模 附魔效果 风暴 风爆 激流 横扫之刃 火焰附加 发光 光泽 药水箭 箭矢 图腾 enchant enchantment fire aspect riptide wind burst fumo',()=>{
   if(!d&&!A.actor())A.run('add-actor');
   if(d)A.run('finder-pane','stage');
   const a=d?d.draft.actors.find(a=>a.id===d.staging.id()):A.actor();
   if(!a||a.uid){if(d)shelf('player')();return}
   const sides=['right','left'];
   const side=sides.find(k=>C.perform.itemEffect(a[k]))||sides.find(k=>a[k]&&a[k]!=='none')||'right';
   if(!a[side]||a[side]==='none'){A.run('hand',side);return}
   if(!d){A.run('actor-tab','gear');A.run('active-hand',side)}
   const group=document.querySelector(d?'#lens details[data-section="hand-'+side+'"]':'.item-enchant input[data-field],.item-enchant select[data-field]')?.closest('details');
   // The stage creates hand controls on the details toggle event.
   const reveal=()=>requestAnimationFrame(()=>{
    if((A.space||null)!==(d||null)||group&&(!group.open||!group.isConnected))return;
    const field=(group||document).querySelector('.item-enchant :is(select,input)');
    if(field){field.scrollIntoView({block:'center'});field.focus({preventScroll:true})}
   });
   if(group&&!group.open){
    group.addEventListener('toggle',reveal,{once:true});
    group.open=true;
   }else reveal();
  });
 if(d&&document.getElementById('perform-open'))add('角色','扮演','play','布景 → 扮演','物品栏 持物 表演 重锤 风爆 动作 定格 perform act inventory',()=>$('perform-open')?.click());
 add('角色','生物骨骼与动作','bone','选择生物后打开 3D 动作编排','动物 骨架 怪物 翅膀 触手 尾巴 关节 预设 保存动作 mob bones creature',()=>A.mobTarget()?A.mobStudio():d?shelf('mob')():A.run('actor-tab','mob'));
 const actorHelp=hasPlayer?'动作编排':d?'先在左侧选玩家并点地面放置':'添加一个人物并打开动作编排';
 add('角色','绘制皮肤','paint','皮肤 → 绘制与表情','表情 绘制皮肤 画笔 外形 像素 皮肤编辑器 paint skin editor face expressions','skin-studio');
 add('角色','浏览动作库','maximize','按动作类别、来源或作者查找','动作预设 收藏 平视 推荐机位 动作库 导入动作 播放 定格 关键帧 poses browser library dongzuoku miframes mine-imator blockbench bbmodel geckolib emotecraft player animations',()=>{
  if(!A.currentPlayer()&&(d||A.selection!=='army')){
   if(d)return shelf('player')();
   A.run('add-actor');
  }
  A.run('pose-browser');
 });
 add('布景','绘制 3D 人群','users','地面画笔 · 路线 · 方阵 · 围圈 · 单独编辑队员','军队 士兵 部队 阵容 队伍 画笔 包围 散布 朝向队员 3d人群 crowd renqun',()=>d?d.staging.openTeams():A.openSpace('stage','','team'));
 add('布景','天空与天气','sun',d?'天空 · 维度、云层与环境光':'3D 布景 → 天空','维度 环境 切换维度 主世界 下界 地狱 末地 末地闪光 末地天幕 星空亮度 末地天空 end_flash end_sky DIM1 下界荒地 绯红森林 诡异森林 灵魂沙峡谷 环境雾 nether dimension overworld end 换天 换天空 云 方块云 体积云 时间 日夜 钟表 太阳 月亮 月相 星空 雪 雷暴 雨 天气 sky weather yuntian tiankong',pane('sky'));
 if(!d){
  add('角色','添加第一人称动作','camera','角色 → 动作 · 独立前景','第一人称 POV first person 手持 手臂 持剑 挥剑 格挡 瞄准 视角手 fps','label','first-person');
  add('后期','背景滤镜','paint','换背景 → 背景滤镜','背景蓝色滤镜 冰蓝 单色 调色 纯色叠加 蓝色染色 tint filter','bg-tones');
  add('素材','导入图片元素','image','加元素 → 2D 元素 → 图片','图片 相片 截图 上传 画中画 素材 picture image photo overlay','image-label');
  add('后期','图片处理','image','选择图片 → 圆角与边框','圆边 原边 圆角 画中画 卡片 阴影 投影 描边 边框 相框 裁剪 裁切 混合模式 图片滤镜 头像 crop frame round radius corners shadow photo border image','picture-tools');
  add('素材','添加瞄准环','focus','加元素 → 箭头与标注','准星 红色 十字 aim guide crosshair reticle','label','aim-ring');
  add('后期','标题穿插','type','选择标题 → 元素内容 · 没有标题时添加一个','标题遮挡 人物压字 文字穿插 手臂 武器 手持物 遮住字 抠图 蒙版 标题前后关系','title-overlap');
  add('素材','3D 标题','type','画布工具栏 → 字效 → 3D 标题','3d字体 3d标题 立体字 三维文字 方块字 title generator extrude 字效','open-title3d');
  add('素材','立体标题与光效','type','预览工具栏 → 字效','3d字 3D字体 立体文字 标题 金红 渐变 字效 光影 特效 像素方砖 霓虹 打字','open-looks');
  add('素材','像素字体与名牌','type','素材库 → 像素字体','字体 文字 像素字 像素风 玩家名牌 昵称 对白 字幕 聊天 字效 font pixel ziti','vault','fonts');
  add('素材','绘制像素对象','pixel','画笔、填色、取色、对称绘制 · B','画板 画图 像素画 自定义图标 pixel draw','pixel-open');
  add('后期','钢笔蒙版','pen','绘制路径、镂空和边缘羽化','遮挡 遮腿 抠图 剪切 羽化 曲线 钢笔工具 蒙板 进阶设置 mengban mask pen','advanced');
 }
 add('角色','自由移动肢体','move',actorHelp+(hasPlayer?' → 自由移动 · G':''),'脱离肢体 分离 手臂分开 手脚 arm 手臂位置 拉开 平移 移动关节 pose offset limb',pose(true));
 add('编辑','构图辅助线开关','grid','显示或隐藏已选辅助线','显示 隐藏 网格线 打开 关闭 开关 grid guides toggle',()=>d?$('space-grid').click():A.run('grid'));
 add('编辑','构图辅助','grid',d?'辅助线 · 安全区 · 时长占位':'三分线 · 吸附 · 安全区','对齐 磁吸 辅助线 网格 缩略图 视频时长 黄金分割 参考线 guide composition snap 安全框 居中','composition-guide');
 if(!d)add('编辑','多屏构图','split','添加、等分或合并分隔线','PVP 双人 左右 分屏 对比 对决 分割线 隔断 split duel','canvas-split');
 if(!d)add('素材','游戏界面','screen','编辑原版按钮、菜单和容器','工作台 配方书 自动匹配成品 自定义合成 合成表 recipe crafting 铁砧 难度 游戏菜单 按钮 生物群系 物品栏 gui ui','vault','game-ui');
 add('工程','项目库','folder','浏览、打开和新建封面','工程库 最近文件 首页 保存位置 文件夹 project library home recent','project-home');
 add('工程','工程设置','tune','调整画幅、构图和导出分辨率','画布 尺寸 画幅 比例 横屏 竖屏 横版 竖版 裁剪 裁切 16:9 4:3 1:1 3:4 9:16 ratio','project-settings');
 add('布景','另存为新版世界','download','存档取景 · Java 1.13 之前','存档转换 转换器 低版本 旧地图 升级 世界 存档 转版 Java Chunker zip mca mcr legacy convert world upgrade','java-upgrade');
 if(!d)add('布景','导入世界存档','folder','换背景 → 存档取景 · 本机读取','我的世界 压缩包 文件 世界 区块 导入地图 存档上传 world cun dang cundang Java ZIP mcworld 基岩版 手机版 bedrock db jiyan','world');
 else add('布景','取景键位设置','tune','支持自定义 Shift 下降','向下 按键 快捷键 改键 控制 飞行 下降 下蹲 shift ctrl wasd jianwei',()=>$('flight-config').click());
 if(d)add('布景','调整移动速度','move','飞行时滚轮调速 · 室内慢速','灵敏度 飞行速度 滚轮 快速 慢速 走路 前进 建筑 室内 speed',()=>{if(d.pane==='light')A.run('finder-pane','stage');if($('rate-menu').hidden)$('fly-rate').click()});
 add('布景',d?'镜头与取景':'重新取景','camera',d?'取景 · 角度和视野':A.canReframe(A.s.background)?'保留上次的机位、光照和站位':'选择可转动的 3D 世界','摄影机 相机 自由飞行 镜头 透视 机位 视角 视野 FOV camera qujing',pane('camera'));
 add('镜头','镜头效果','camera','旋转模糊、变焦模糊、方向模糊、移轴和色散','运动 动感 径向 旋转 模糊 推拉 速度线 镜头 虚化 色差 spin motion zoom blur tilt shift lens chromatic aberration',()=>A.openLens());
 if(!d)add('后期','2D 天气','weather','风雪、斜雨、雷暴、雾、落樱与余烬','天气 原版天气 原版降雪 原版下雨 原版雷雨 vanilla snow rain 下雪 暴风雪 轻雪 大雪 雪花 风向 下雨 暴雨 斜雨 雷暴 闪电 晨雾 飘花 落樱 余烬 飘雪 weather snow rain storm lightning fog petal ember',()=>A.openWeather());
 if(d)add('布景','希区柯克变焦','camera','固定主体大小，改变背景透视','镜头 变焦 推拉 希区柯克 dolly zoom vertigo hitchcock',()=>A.openLens('dolly'));
 if(d)add('布景','放置摄像机','camera','复制当前视角，设为 2D 输出镜头','机位 相机 摄像机 镜头 焦距 监看 多机位 camera',()=>d.cameras.command('add'));
 add('布景','景深与点选对焦','camera','取景 → 景深 · 跟随角色或锁定方块','景深 背景虚化 焦点 景深模糊 跟焦 镜头 对焦 depth of field DOF focus jing shen duijiao',()=>{
  if(d){A.run('finder-pane','camera');A.focusSpaceTool('focus')}else A.openSpace('camera','','focus');
 });
 add('后期','侧逆光','sun','从侧后方照亮角色和模型','侧光 背光 彩色 灯 补光 光源 轮廓光 侧逆光 red accent kicker rim light',()=>{
  if(d)A.run('finder-pane','light');else A.run('look');
  const item=document.querySelector(d?'#kick-panel':'#properties details[data-id="侧逆光"]');
  if(item){item.open=true;item.scrollIntoView({block:'nearest'})}
 });
 add('后期','导入光影包与 LUT','sun',d?'光影 → 导入光影':'光影效果 → 导入光影','光影包 光影 导入光影 调色 预设 参数 zip Iris OptiFine shader shaderpacks bsl complementary photon .cube lut guangying','import-look');
 add('布景','3D 显卡加速','screen',d?'画面下方 · 自动或仅 CPU':'3D 布景 → 画面下方的加速选项','gpu cpu webgl 硬件加速 兼容模式 处理器 xian ka jia su 掉帧 黑屏 卡顿',()=>{
  if(d)A.focusSpaceTool('graphics');else A.openSpace('camera','','graphics');
 });
 add('布景','3D 光影与渲染','sun',d?'光影 · 原版、增强、光源方向':'3D 布景 → 光影','保存天气 光影方案 原版 光源 太阳高度 方向 打光 光线 阴影 逆光 渲染模式 增强 vanilla light guangying',pane('light'));
 add('素材','导入模组模型','box','导入模型 · Blockbench / Blender / OBJ / FBX / glTF / JAR','blockbench bbmodel .bbmodel bb blender .blend obj .obj fbx .fbx glb .glb gltf .gltf mtl 工程 模型导入 导入模型 mod model jar geckolib 物品模型 方块模型 自定义模型 模组 moxing','mod-library');
 add('编辑','选择与框选','cursor','按住 Shift 多选 · Ctrl+A 全选','选中 多选 选择模式 框选 批量',()=>d?document.querySelector('[data-stage-tool="select"]').click():A.run('canvas-select'));
 if(d)add('编辑','整格与自由摆放','magnet','自由放置 · N 切换','吸附 半格 非整格 坐标 网格 对齐',()=>{A.run('finder-pane','stage');$('stage-snap').click()});
 add('角色','关节图层','layers',d?'动作编排 → 关节图层':'姿势 → 关节图层','手臂 左腿 右腿 内部 排序 远近 关节 遮挡 坐骑 骑马 穿插 关节层级 joint layers rider order',()=>{
  if(d){
   pose(false)();
   const section=$('rig-depth')?.closest('details');
   if(section){section.open=true;section.scrollIntoView({block:'nearest'})}
  }else A.run('joint-layers');
 });
 add('角色','旋转关节与姿势','user',actorHelp,'动作编排 动作窗口 pose studio posestudio 关节 摆动作 保存动作 动作模板 dongzuo',pose(false));
 add('角色','原版动作定格','play','播放玩家行为，截取一帧','逐帧 原版动画 播放 动作 截图 定格 蹲下 趴下 挥剑 挥砍 挥锤 格挡 行走 进食 拉弓 vanilla player actions freeze frame pose walk swing block eat',()=>{
  if(!A.currentPlayer()){
   if(d)return shelf('player')();
   A.run('add-actor');
  }
  A.run('motion-picker');
 });
 add('编辑','界面语言','tune','简体中文 / English','英文 中文 切换语言 language english chinese locale',()=>C.i18n.show());
 if(d){
  add('布景','移动预览分辨率','screen','自动、完整、1/2 或 1/4','性能模式 画质 模糊 清晰度 移动时掉分辨率 卡顿 帧率 低配 流畅 quality fps',()=>A.studioSpace.reveal('preview-quality'));
  add('布景','放置对象与站位','feet','布景 · 放置和拖动角色','地面 脚底 落脚 站脚 站不稳 朝向 朝向点 高度 位置 坐标 透视 选择对象',pane('stage'));
  add('角色','添加生物','users','左侧 → 生物','怪物 动物 幻翼 乐魂 村民 苦力怕 怪物 mob animal shengwu',shelf('mob'));
  add('角色','添加玩家','user','左侧 → 玩家','角色 人物 皮肤 玩家 steve player skin',shelf('player'));
  add('素材','方块与半砖','box','放入方块后，在布景里选上半砖或下半砖','方块形状 半方块 下半砖 上半砖 台阶 脚下 支撑 站脚平台 slab block fangkuai',()=>{
   const a=d.draft.labels.find(a=>a.uid===d.staging.id());
   if(!C.isStageBlock(a))return shelf('block')();
   A.run('finder-pane','stage');document.querySelector('#lens [data-setting="blockCut"]')?.focus();
  });
  add('素材','添加道具','sticker','左侧 → 道具','物品 立体 item wupin',shelf('item'));
  add('工程','保存 3D 工程','save','保留机位和站位 · Ctrl S','保存工程 存档为 打包 项目 save project','space-save');
  add('工程','3D 工程另存为','copy','另存为 · Ctrl+Shift+S','副本 其他位置 save as','space-save-as');
  add('工程','回到 2D 画布','image','应用机位后继续后期制作','切换 2d 布局 后期 蒙版 文字 字体 贴纸 元素 图层 名牌 特效 标注 人群 画布','use-view');
  if($('save-view')&&!$('save-view').disabled)add('工程','保存场景 PNG','download','当前 3D 取景','图片 导出 保存 png export','save-view');
 }else{
  add('素材','添加站脚平台','feet','加元素 → 3D 对象 · 可改长宽和纹理','落脚 站脚点 地面 站台 站立 脚下 平台 zhanjiao pingtai platform','label','platform');
  add('角色','添加生物','users','角色 → 生物','迷你生物 动物 幻翼 乐魂 怪物 苦力怕 mob shengwu','actor-tab','mob');
  add('角色','我的角色','user','查看保存在本机的角色搭配','保存角色 角色库 自定义角色 搭配 外观 人设 衣柜 closet','closet');
  add('后期','2D 光影与特效','sun','光影效果 · 光源、粒子和辉光','光影 后期 光效 特效 打光 光源 渲染 阴影 曝光 粒子 辉光 光晕 跟随 颜色 light guangying','look');
  if(hasPlayer)add('后期','局部补光','brush','在人物身上画高光、暗部和反光','画笔 盔甲 亮部 阴影 光影 上色 补光 局部 brush shade relight paint highlight dodge burn',()=>A.openRelight());
  add('布景','3D 布景','box','转动镜头，把人物放到方块上','3d 切换3d 3d布局 编辑器 透视 点击放人 布置场景 站位 3d世界','space');
  if(A.canvasStand.available())add('编辑','在画布调整 3D 站位','feet','按 G · 贴地、等距平移或升降','移动 3d图层 2d 坐标 站位 解锁 位置 拖动 调整 高度 平移',()=>{if(!A.canvasStand.active())A.run('canvas-stand')});
  add('布景','取景键位设置','tune','3D 布景 → 键位设置','向下 按键 快捷键 改键 控制 飞行 下降 下蹲 shift ctrl wasd jianwei',()=>A.openSpace('camera','','keys'));
  add('布景','移动预览分辨率','screen','3D 布景 → 移动预览','性能模式 画质 模糊 清晰度 移动时掉分辨率 卡顿 帧率 低配 流畅 quality fps',()=>A.openSpace('camera','','quality'));
  add('布景','方块与半砖','box','3D 布景 → 方块 · 放入后选方块形状','方块形状 半方块 下半砖 上半砖 台阶 支撑 slab block fangkuai',()=>A.openSpace('stage','','block'));
  add('素材','浏览封面参考库','library','按作者或编号找原图和可用模板','参考图 参考封面 样本 油管 视频封面 原封面 原图 youtube 2814 2815 灵感 pvp 竞技对战 极限生存 建筑改造 红石机械 模组材质','ideas');
  add('素材','完整素材库','layers','大屏浏览 · 支持拼音和模糊搜索','元素 贴纸 收藏 最近使用 图标 爱心 标注 箭头 极限模式 心心 血量 素材库 大屏 vault sucai','vault');
  add('角色','添加人物','plus','新建一个独立角色','玩家 新人物 主角 新角色 添加角色 player','add-actor');
  add('角色','添加或编辑人群','users','人物 → 人群队列 · 阵型、朝向与消失点','军队 军团 方阵 人群朝向 对撞 相撞 观众 目标 消失点 army renqun','army');
  const have=!!A.actor(),tab=(name,glyph,hint,words,key)=>add('角色',name,glyph,have?hint:'添加一个人物并打开'+name,words,()=>{if(!have)A.run('add-actor');A.run('actor-tab',key)});
  tab('导入玩家皮肤','user','人物 → 皮肤 · 玩家名或 PNG','用户名 名字 查询 导入皮肤 换肤 上传皮肤 皮肤包 skin id pifu','skin');
  tab('装备与手持物品','box','人物 → 装备','手持物 微调 道具 盔甲 主手 副手 盾牌 附魔 左手 右手 装备 armor item','gear');
  add('角色','头部佩戴','box','人物 → 装备 · 试戴物品','头戴 头饰 帽子 南瓜头 雕刻南瓜 末地烛 独角兽 原版彩蛋 头颅 head hat end rod pumpkin',()=>{
   if(!have)A.run('add-actor');A.run('actor-tab','gear');A.run('head-picker');
  });
  tab('盔甲纹饰','paint','人物 → 纹饰 · 图案和材料','锻造 装饰 纹饰材质 trim wenshi','trim');
  tab('动作与镜像','mirror','人物 → 动作 · 按 M 镜像选中对象','左右翻转 翻面 镜像 朝向 姿势 动作库 摆动作 站稳 mirror flip','pose');
  add('布景','维度示例地形','sun','保留当前图层，打开末地或下界地形','虚空长桥 熔岩山脊 末地地图 地狱地图 下界地形 示例场景 realm examples',()=>A.run('examples-3d'));
  add('布景','建筑蓝图','box','3D 布景 → 16 个建筑，可重新取景','建筑存档 房子 建筑库 蓝图 建筑物 castle build',()=>A.run('buildings-3d'));
  add('布景','背景库','mountain','换背景 · 图片和内置场景','背景图 地形 建筑 现成背景 自然地形 background','step','backgrounds');
  add('素材','切换材质包','paint','原版资源或自己的 ZIP','资源包 材质 纹理 贴图 vanilla texture pack caizhi','pack');
  add('素材','创意工坊','users','浏览和套用作品','社区 点赞 分享 投稿 举报 github workshop chuangyi gongfang','workshop');
  add('工程','本机方案与对比','split','工程 → 本机方案','历史 多个版本 备选 方案对比 比较 草稿','variants');
  add('工程','新建工程','plus','选择 2D 画布或 3D 布景','新项目 新布局 新文件 new','new-document');
  add('工程','打开工程','folder','选择工程文件','项目 打开文件 .athumb open','open-project');
  add('工程','保存工程','save','保存为 .athumb · Ctrl S','保存项目 打包 save','save-project');
  add('工程','工程另存为','copy','另存为 · Ctrl+Shift+S','保存到其他位置 新文件 save as','save-project-as');
  add('工程','导出封面','export','PNG、JPG 或 WebP','导出图片 保存图片 成品 png jpg webp export','export');
  if(A.desktop)add('工程','桌面与打开方式','screen','快捷方式与工程文件关联','默认打开方式 桌面图标 文件关联','desktop');
  add('工程','检查更新','redo','查看版本与下载选项','升级 版本 下载 update','update');
  add('工程','更新公告','info','版本记录与本次改动','历史版本 新功能 更新内容 gengxin gonggao whats new what’s new release notes changelog','whats-new');
 }
 const reveal=(field,section)=>()=>{
  let target;
  if(d){
   const a=d.draft.actors.find(a=>a.id===d.staging.id())||d.draft.actors.find(a=>d.stands.some(p=>p.id===a.id&&p.dim===C.sceneDimension(d.data)));
   if(!a)return shelf('player')();
   d.staging.choose(a.id);
   target=$('lens').querySelector('[data-section="'+section+'"] summary');
  }else{
   if(!A.actor())return A.run('actor-tab','skin');
   if(A.desk.active())A.playerView='appearance';
   A.run('select',A.actor().id);
   $('editor').classList.remove('no-right');
   target=$('properties').querySelector('[data-field="a.'+field+'"]')?.closest('details')?.querySelector('summary');
  }
  if(!target)return;
  target.parentElement.open=true;
  target.focus({preventScroll:true});target.scrollIntoView({block:'center'});
 };
 const stageTool=key=>()=>d?A.focusSpaceTool(key):A.openSpace('stage','',key);
 add('构图','图层列表','layers','显示、锁定、重命名或编组图层','图层锁 文件夹 组 折叠 编组 层级 ctrl g layers groups folders lock','layer-list');
 add('构图','对照图','layers','导入参考图，叠加、差值或左右对比','临摹 复刻 对照图层 参考图 透明度 融合方式 混合模式 差值 正片叠底 跟图 原图 参考线 tracing overlay reference','trace-layer');
 add('布景','连续搭建方块','box','3D 布景 → 搭建 · B','存档 放置 搭方块 铺路 平台 笔刷 拉墙 直线 围框 擦除 替换 还原 建造 build blocks',stageTool('build'));
 add('布景','破坏方块','box','3D 布景 → 方块 → 破坏','挖方块 挖掉 拆除 拆方块 删方块 删除方块 擦除 移除方块 破坏地形 存档 delete remove erase dig mine break blocks',stageTool('erase'));
 add('布景','悬空放置方块','box','搭建 → 悬空 · 滚轮调距离','凭空 空中 浮空 方块 高度 定高 fangkuai air',stageTool('air'));
 add('角色','交换左右手物品','swap','选中一位玩家 · X','快速换手 互换 切换左右手 主手 副手 手持物品 交换武器 huanshou swap hands','swap-hands');
 add('角色','受击变红','heart','玩家 → 受击帧与强度','受伤 掉血 红闪 红色 伤害 变色 hurt damage hit hong shouji',reveal('hurt','hurt'));
 add('角色','死亡倒地','move','玩家 → 选择方向、播放或定格','死亡动画 死亡姿势 倒下 横躺 倒地帧 躺下 death fall siwang',reveal('dying','death'));
 add('素材','原版粒子','sun','监守者音波 · 图腾 · 选帧与轨迹','粒子效果 粒子动画 游戏粒子 发射器 选择帧 动画帧 轨迹 跟随 particles particle lizi',d?shelf('particle'):()=>{A.run('step','elements');A.run('element-mode','particle')});
 add('布景','场景对象管理器','layers','3D 布景 → 场景对象','大纲视图 物体列表 重命名 批量 锁定 隔离 单独显示 始终渲染 隐藏 参与渲染 摄像机可见性 outliner',stageTool('outliner'));
 add('布景','渲染设置','tune','3D 右上角 · 实时预览','性能优先 均衡模式 质量优先 距离 受光 遮挡 接触阴影 雾化 render',stageTool('render'));
 add('布景','摄像机输出设置','camera','3D 右上角 · 摄像机输出','输出质量 最终渲染 场景效果 透明遮挡 投影 分辨率 export render output',stageTool('output'));
 if(d){
  const outfit=tab=>()=>{
   const actor=d.draft.actors.find(a=>a.id===d.staging.id())||d.draft.actors.find(a=>d.stands.some(p=>p.id===a.id&&p.dim===C.sceneDimension(d.data)))||d.draft.actors[0];
   if(!actor){shelf('player')();A.toast('先从左侧添加一位玩家，再调整外观。');return}
   d.staging.choose(actor.id);d.staging.openWardrobe(tab);
  };
  add('角色','导入玩家皮肤','user','布景 → 皮肤 · 玩家名或 PNG','用户名 名字 查询 导入皮肤 换肤 上传皮肤 皮肤包 skin id pifu 经典 细手臂 皮肤外层 头部外层 隐身',outfit('skin'));
  add('角色','我的角色','user','查看保存在本机的角色搭配','保存角色 角色库 自定义角色 搭配 外观 人设 衣柜 closet','closet');
  add('角色','装备与手持物品','box','布景 → 装备','左右手 道具 护甲 盔甲 手持 装备 披风 鞘翅 附魔 armor item',outfit('gear'));
  add('角色','头部佩戴','box','布景 → 装备 · 试戴物品','头戴 头饰 帽子 南瓜头 雕刻南瓜 末地烛 独角兽 原版彩蛋 头颅 head hat end rod pumpkin',()=>{
   outfit('gear')();if(A.currentPlayer())A.run('head-picker');
  });
  add('角色','盔甲纹饰','paint','布景 → 纹饰 · 图案和材料','锻造 装饰 纹饰材质 trim wenshi',outfit('trim'));
  add('布景','定位选中对象','cursor','将视角移向当前选择 · F','查找玩家 看清 聚焦 找回 居中 跳转 focus',()=>d.staging.frame());
 }
 return list;
}
// Breadcrumbs are based on the visible workspace, independent of ranking.
// Resolve only the visible rows, never scan every texture on each keystroke.
function routes(scene){
 const desk=A.desk.active(),d=!!scene;
 const top='顶部',extra=d?'更多取景工具':'更多画布工具',more=desk?'更多选项':top;
 const cast=d?'布景 / 玩家':'角色',gear=cast+' / 装备',pose=cast+' / 动作';
 const resources=desk?'资源':top,edit=desk?'特效':'画布工具栏';
 const view=d&&desk?extra:'画布底部',flight=desk?'3D 布景 / ?':'3D 布景 / 画面下方';
 const paths={},targets={};
 const set=(names,path,target)=>{
  for(const key of names.split('|')){paths[key]=path;if(target)targets[key]=target}
 };
 set('快捷键设置',desk?more+' / 快捷键设置':'全局搜索 / 快捷键','#tool-keys,#space-more,#desk-more');
 set('构图辅助线开关',view+' / 构图辅助线',d?'#space-grid,#space-extra':'[data-action=grid]');
 set('构图辅助',d?(desk?extra:'取景工具栏')+' / 构图':(desk&&!document.querySelector('.preview-tools [data-action=composition-guide]')?.offsetWidth?extra:view)+' / 构图',d?'#space-extra,.composition-menu':'[data-action=composition-guide],#desk-extra');
 set('对照图',view+' / 对照图',d?'#space-extra,#space-trace-tool':'#trace-tool');
 set('软件图标',more+' / 外观 / 软件图标','#desk-more,#space-more,#appearance');
 for(const k of ['外观','界面语言','检查更新','更新公告'])set(k,more+' / '+k,'#desk-more,#space-more,#appearance');
 set('导入图片元素',(desk?'资源 / 我的资源':'元素 / 2D')+' / 导入图片','#desk-extra,[data-action=image-label]');
 set('绘制像素对象',(desk?'资源 / 我的资源':'画布工具栏')+' / 像素画','[data-action=pixel-open],#desk-extra');
 set('图片处理','选中图片 / 当前对象 / 圆角与边框','#properties');
 set('背景滤镜',(desk?edit:'背景')+' / 背景滤镜','#desk-effects,[data-action=bg-tones]');
 set('2D 天气',edit+' / 天气','#cover-weather,#desk-effects');
 set('镜头效果',d?'3D 布景 / 摄像机 / 镜头效果':edit+' / 镜头效果',d?'[data-action=finder-pane][data-val=camera]':'#desk-effects,#cover-lens');
 set('3D 标题','画布工具栏 / 字效 / 3D 标题','[data-action=open-looks]');
 set('立体标题与光效','画布工具栏 / 字效','[data-action=open-looks]');
 set('标题穿插','选中标题 / 当前对象 / 元素内容','#properties');
 set('添加瞄准环','元素 / 2D / 箭头与标注');
 set('钢笔蒙版',(desk?more:'当前对象')+' / 钢笔蒙版','#advanced,#desk-more');
 set('游戏界面',resources+' / 素材库 / 游戏界面','[data-action=vault]');
 set('像素字体与名牌',resources+' / 素材库 / 像素字体','[data-action=vault]');
 set('多屏构图','画布工具栏 / 分屏','[data-action=canvas-split]');
 set('选择与框选','画布工具栏 / 选择','[data-action=canvas-select],[data-stage-tool=select]');
 set('放置对象与站位','3D 布景 / 放置','[data-stage-tool=place]');
 set('在画布调整 3D 站位','画布工具栏 / 站位','[data-action=canvas-stand]');
 set('整格与自由摆放','3D 布景 / 整格','#stage-snap');
 set('我的角色',cast+' / 皮肤 / 我的角色','[data-action=closet]');
 set('导入玩家皮肤',cast+' / 皮肤 / 上传 PNG 皮肤','[data-action=skin-file],#player,#stage-player');
 set('绘制皮肤',cast+' / 皮肤 / 绘制与表情','[data-action=skin-studio]');
 set('外形与表情','选中生物 / 外形与表情','[data-action=skin-studio]');
 set('添加第一人称动作',pose+' / 添加第一人称动作','[data-action=label][data-val=first-person]');
 set('装备与手持物品',gear+' / 手持物品','[data-action=actor-tab][data-val=gear]');
 set('头部佩戴',gear+' / 头部佩戴','[data-action=head-picker]');
 set('交换左右手物品',gear+' / 交换左右手物品','[data-action=swap-hands]');
 set('盔甲纹饰',cast+' / 纹饰','[data-action=actor-tab][data-val=trim]');
 set('动作与镜像',pose+' / 左右镜像','[data-action=mirror]');
 set('关节图层',pose+' / 关节图层','#properties [data-depth-owner],#rig-depth');
 set('旋转关节与姿势',pose+' / 动作编排','[data-action=pose-studio]');
 set('自由移动肢体',pose+' / 动作编排 / 自由移动','[data-rig=translate]');
 set('原版动作定格',pose+' / 原版动作定格','[data-action=motion-picker]');
 set('浏览动作库',pose+' / 动作库','[data-action=pose-browser]');
 for(const k of ['受击变红','死亡倒地'])set(k,(d?'布景':desk?'当前对象 / 特殊状态':'当前对象')+' / '+k);
 set('局部补光','当前对象 / 局部补光');
 set('添加或编辑人群','图层 / 添加人群','#add-army');
 set('图层列表','图层 / 图层列表','#layer-open');
 set('添加人物','图层 / 添加人物','[data-action=add-actor]');
 set('添加生物',d?'3D 布景 / 生物':'角色 / 生物','[data-shelf=mob],[data-action=actor-tab][data-val=mob]');
 set('添加玩家','3D 布景 / 玩家','[data-shelf=player]');
 set('添加道具','3D 布景 / 道具','[data-shelf=item]');
 set('原版粒子',d?'3D 布景 / 粒子':'元素 / 粒子 / 原版粒子','[data-shelf=particle],[data-action=element-mode][data-val=particle]');
 set('侧逆光',(d?'3D 布景 / 光影':desk?'属性栏 / 全局光影':'属性栏 / 光影效果')+' / 侧逆光',d?'#kick-panel':'#properties details[data-id="侧逆光"]');
 set('2D 光影与特效','属性栏 / '+(desk?'全局光影':'光影效果'),'#right-switch [data-action=look]');
 set('3D 布景','顶部 / 3D 布景','[data-action=space]');
 set('3D 光影与渲染','3D 布景 / 光影','[data-action=finder-pane][data-val=light]');
 set('导入光影包与 LUT',(d?'光影':'光影效果')+' / 导入光影','[data-action=import-look]');
 set('取景键位设置|调整移动速度',flight+' / 灵敏度与键位','#desk-keys,#flight-config');
 set('移动预览分辨率',flight+' / 移动预览','#preview-quality');
 set('3D 显卡加速',flight+' / GPU 加速','#preview-backend');
 set('天空与天气','3D 布景 / 天空','[data-action=finder-pane][data-val=sky]');
 set('镜头与取景','3D 布景 / 摄像机','[data-action=finder-pane][data-val=camera]');
 set('放置摄像机','3D 布景 / 摄像机 / 放置摄像机');
 set('景深与点选对焦','3D 布景 / 摄像机 / 景深','#focus-pick,#space-dof');
 set('希区柯克变焦','3D 布景 / 摄像机 / 镜头效果 / 希区柯克变焦');
 set('绘制 3D 人群','3D 布景 / 人群','[data-stage-tool=team]');
 set('场景对象管理器','3D 布景 / 布景 / 场景对象');
 set('定位选中对象','3D 布景 / 场景对象 / 定位对象');
 set('渲染设置','3D 布景 / 渲染设置');
 set('摄像机输出设置','3D 布景 / 渲染设置 / 摄像机输出');
 set('添加站脚平台','元素 / 3D / 站脚平台');
 set('方块与半砖','3D 布景 / 方块 / 方块形状','[data-shelf=block]');
 set('连续搭建方块','3D 布景 / 搭建','[data-stage-tool=build]');
 set('悬空放置方块','3D 布景 / 搭建 / 悬空','[data-stage-tool=build]');
 set('破坏方块','3D 布景 / 搭建 / 破坏','[data-stage-tool=build]');
 set('项目库','顶部 / AThumbNail / 项目库','[data-action=project-home]');
 set('工程设置',(desk?(d?more:'画布底部'):top)+' / 工程设置','.frame-settings');
 set('导入世界存档','背景 / 存档取景','[data-action=world]');
 set('另存为新版世界','背景 / 存档取景 / 另存为新版世界','[data-action=java-upgrade],[data-action=world]');
 set('重新取景','画布工具栏 / 重新取景','#reframe,#desk-extra');
 set('回到 2D 画布','3D 布景 / 2D 画布','#accept-view');
 set('保存场景 PNG','3D 布景 / 保存 PNG','#save-view');
 set('保存 3D 工程',(desk?more:top)+' / 保存工程');
 set('3D 工程另存为',(desk?more:top)+' / 工程另存为');
 set('导出封面','顶部 / 导出封面','[data-action=export]');
 set('桌面与打开方式',more+' / 检查更新 / 桌面与打开方式');
 set('维度示例地形','背景 / 3D 布景 / 维度示例');
 set('建筑蓝图','背景 / 3D 布景 / 建筑');
 set('背景库','背景 / 背景库');
 for(const k of ['新建工程','打开工程','保存工程','工程另存为'])set(k,(desk?more:'工程')+' / '+k,'#desk-more');
 for(const [k,v] of Object.entries({'浏览封面参考库':'封面参考库','完整素材库':'素材库','切换材质包':'材质包','创意工坊':'创意工坊','本机方案与对比':'我的方案','导入模组模型':'导入模型','分享可编辑模板':'分享可编辑模板'}))set(k,d&&k==='导入模组模型'?'3D 布景 / 导入模型':resources+' / '+v,desk?'[data-action=step][data-val=resources]':'#host');
 const cn={'画布底部':'Canvas footer','画布工具栏':'Canvas toolbar','更多画布工具':'More canvas tools','取景工具栏':'Scene toolbar','更多取景工具':'More scene tools','更多选项':'More options','顶部':'Top bar','画面下方':'Below preview','选中标题':'Select title','选中图片':'Select image','选中生物':'Select mob','属性栏':'Inspector','快捷键设置':'Keyboard shortcuts','手持物品':'Held items','灵敏度与键位':'Camera settings','绘制与表情':'Paint & expressions','原版动作定格':'Freeze animation','显示位置':'Location','分享可编辑模板':'Share template','官方示例':'Samples','悬浮界面':'Floating UI','GPU 加速':'GPU acceleration'};
 function place(o){
  const stage=d&&!o.flat;
  if(o.kind==='commands')return paths[o.name]||o.group+' / '+o.name;
  const asset=o.asset,facet=asset&&C.assetFacet(asset);
  const group=stage?'3D 布景 / ':'元素 / ';
  return ({
   templates:'模板 / '+(C.templateById[o.id]?.group||'全部模板')+' / '+o.id,
   places:'背景 / '+(o.hint||'').split(' · ')[0],players:stage?'3D 布景 / 玩家':'角色 / 皮肤',poses:pose+' / 动作库',
   objects:stage?'3D 布景 / 布景 / 场景对象':'画布底部 / 图层',
   mob:stage?'3D 布景 / 生物':'角色 / 生物',particle:group+'粒子',block:group+(stage?'方块':'3D / 方块'),
   item:group+(stage?'道具':'3D / 物品'),ideas:resources+' / 封面参考库',
   font:'元素 / 2D / '+(asset?.group||'像素字体'),fx:(stage?'3D 布景 / 光影':'光影效果')+(o.hint?' / '+o.hint:''),
   label:group+(stage?'道具':asset?.type==='light-element'?'2D':asset&&C.isSpatial(asset)?'3D':'2D')
  })[o.kind]+(facet?' / '+facet:'');
 }
 return o=>{
  if(o.location)return o.location;
  const steps=place(o).split(' / ').filter((v,i,a)=>v&&v!==a[i-1]);
  const parts=steps.map(v=>C.i18n.english?(cn[v]||C.i18n.englishLabel(v)):v);
  const hot=o.kind==='commands'?A.keymap.forName(o.name):null;
  const label=hot?A.keymap.label(hot.id):({'保存工程':'Ctrl+S','保存 3D 工程':'Ctrl+S','工程另存为':'Ctrl+Shift+S','3D 工程另存为':'Ctrl+Shift+S'})[o.name]||'';
  return o.location={parts,label,id:hot?.id,selector:o.kind==='commands'?targets[o.name]:'',text:parts.join(' › ')};
 };
}
let cue=null;
function guideUser(path){
 cue?.();
 let count=0,mark=null,chip=null,timer,frame;
 const remove=()=>{clearTimeout(timer);cancelAnimationFrame(frame);mark?.classList.remove('route-mark');chip?.remove();cue=null};
 cue=remove;
 const show=()=>{
  if(document.querySelector('#tool-search'))return remove();
  const dialog=document.querySelector('dialog[open]');
  if(!$('busy').hidden&&count++<90){frame=requestAnimationFrame(show);return}
  const visible=n=>n?.getClientRects().length&&n.offsetWidth&&!n.closest('[hidden],[inert]');
  if(path.selector)mark=Array.from((dialog||document).querySelectorAll(path.selector)).find(visible);
  if(!mark&&dialog)mark=dialog.querySelector('#modal-name');
  if(!mark&&visible(document.activeElement)&&document.activeElement!==document.body&&document.activeElement.matches('summary,[data-field],[data-setting]'))mark=document.activeElement;
  mark?.classList.add('route-mark');
  chip=document.createElement('div');chip.className='route-cue';chip.role='status';chip.translate=false;
  const label=document.createElement('b');label.textContent=C.i18n.english?'Location':'位置';
  chip.append(label,document.createTextNode(path.text));(dialog||document.body).append(chip);
  timer=setTimeout(remove,3700);
 };
 frame=requestAnimationFrame(show);
}
function launch(options={}){
 const scene=A.space;
 if(!A.s||scene?.loading||scene?.staging.busy()||!$('busy').hidden||document.querySelector('dialog[open]'))return;
 scene?.nav.release();
 cue?.();
 const tools=shortcuts(scene),kinds={'all':'全部',...A.searchKinds},where=routes(scene);
 const usage=frequent(scene);
 const mode=scene?'3D 布景':'2D 画布';
 const all=A.searchCatalog(scene,tools);
 const primary=Object.hasOwn(kinds,options.kind)?options.kind:'all';
 A.modal('全局搜索 · '+mode,`<div id="tool-search">
  <label class="tool-input">${icon('search')}<input type="search" spellcheck="false" autocomplete="off" id="tool-query" aria-label="搜索功能、对象和素材" maxlength="75" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="tool-list" placeholder="搜索素材、功能、图层… 支持拼音、首字母和英文 ID"><kbd>Esc</kbd></label>
  <div class="tool-locate"><div id="tool-route" role="status" aria-live="polite"></div><button type="button" id="tool-keys">${icon('tune')}<span>快捷键</span></button></div>
  <div class="tool-layout">
   <nav class="tool-kind scroll" aria-label="搜索范围">${Object.entries(kinds).map(([id,name])=>`<button type="button" data-kind-filter="${id}"><span>${name}</span><small></small></button>`).join('')}</nav>
   <div class="tool-results">
    <div id="tool-groups" aria-label="功能分类">${['全部',...new Set(tools.map(x=>x.group))].map(g=>`<button type="button" data-tools="${g}">${g}</button>`).join('')}</div>
    <div class="tool-summary" role="status" aria-live="polite"></div>
    <div id="tool-list" role="listbox" aria-label="搜索结果" class="scroll"></div>
   </div>
  </div>
 </div>`,`<small class="tool-foot">↑ ↓ 选择　Enter 打开　Esc 返回</small><span class="fill"></span><div id="tool-extra"></div>`+btn('close','取消'),816);
 const root=$('tool-search'),input=$('tool-query'),list=$('tool-list'),groups=$('tool-groups'),tabs=root.querySelector('.tool-kind');
 const extra=$('tool-extra'),foot=document.querySelector('.tool-foot'),summary=root.querySelector('.tool-summary');
 let kind=primary,group='全部',results=[],active=-1,total=[],prev=null,first=-1,batch=0;
 const rowH=54,bar=$('tool-route'),keyButton=$('tool-keys');
 function locate(i){
  bar.replaceChildren();
  const o=results[i];if(!o){keyButton.removeAttribute('data-bind-key');return}
  const target=where(o),caption=document.createElement('strong');
  caption.textContent=C.i18n.english?'Location':'位置';bar.append(caption);
  target.parts.forEach((step,j)=>{
   if(j){const sep=document.createElement('i');sep.textContent='›';bar.append(sep)}
   const item=document.createElement('span');item.textContent=step;bar.append(item);
  });
  if(target.label){const key=document.createElement('kbd');key.textContent=target.label;bar.append(key)}
  keyButton.dataset.bindKey=target.id||'';
 }
 keyButton.onclick=()=>A.keymap.open(keyButton.dataset.bindKey);
 let over=-1;
 list.onpointermove=e=>{
  if(e.pointerType==='touch')return;
  const r=e.target.closest('[data-command]');if(!r||Number(r.dataset.command)===over)return;
  over=Number(r.dataset.command);locate(over);
 };
 list.onpointerleave=e=>{if(over!==-1&&!keyButton.contains(e.relatedTarget)){over=-1;locate(active)}};
 const row=(o,i)=>{
  const path=where(o);
  const thumb=o.name==='手持物附魔'?A.thumb('item','item/enchanted_book',44,44):o.photo?`<img alt="" loading="lazy" src="${esc(o.photo)}">`:o.preview?A.thumb(...o.preview,82,74):icon(o.glyph);
  return `<div id="tool-${i}" role="option" data-command="${i}" data-result-kind="${o.kind}" data-result-id="${esc(o.id||'')}" aria-posinset="${i+1}" aria-setsize="${results.length}" aria-selected="${active===i}">
    <div class="tool-thumb">${thumb}</div><span title="${esc(o.hint||'')}"><b class="cut">${esc(o.name)}</b><small class="cut tool-path">${esc(path.text)}</small></span>${path.label?`<kbd class="tool-shortcut">${esc(path.label)}</kbd>`:''}<small class="tool-bucket">${esc(o.group)}</small>
    ${o.equip?`<div class="tool-hands" aria-hidden="true"><small data-pick-hand="left">左手</small><small data-pick-hand="right">右手</small></div>`:''}<small class="tool-verb">${o.verb}</small>${icon('next')}</div>`;
 };
 function paint(force=false){
  const n=results.length;
  if(!n)return;
  // Keep the list bounded even when a texture pack has thousands of items.
  const start=Math.max(0,Math.floor(list.scrollTop/rowH)-6);
  if(start===first&&!force)return;
  first=start;
  const end=Math.min(n,first+Math.max(24,Math.ceil(list.clientHeight/rowH)+12));
  list.innerHTML=`<div role="presentation" style="height:${first*rowH}px"></div>`+
   results.slice(first,end).map((v,i)=>row(v,i+first)).join('')+`<div role="presentation" style="height:${(n-end)*rowH}px"></div>`;
  if(active>=first&&active<end)input.setAttribute('aria-activedescendant','tool-'+active);
  else input.removeAttribute('aria-activedescendant');
  clearTimeout(batch);batch=setTimeout(()=>{if(root.isConnected)A.previews(list)},65);
 }
 function actions(){
  const o=results[active];
  const hand=name=>`<button type="button" data-hold="${name}" title="放到「${esc(o.equip.name)}」的${name==='right'?'右':'左'}手">${name==='right'?'右':'左'}手持有</button>`;
  extra.innerHTML=(o?.solid?'<button type="button" data-hold="solid">添加立体模型</button>':'')+(o?.equip?hand('right')+hand('left'):'');
  foot.hidden=!!extra.firstChild;
 }
 function select(i){
  $('tool-'+active)?.setAttribute('aria-selected','false');
  active=i;over=-1;locate(i);
  if(!results[i]){input.removeAttribute('aria-activedescendant');actions();return}
  if(i*rowH<list.scrollTop)list.scrollTop=i*rowH;
  else if((i+1)*rowH>list.scrollTop+list.clientHeight)list.scrollTop=(i+1)*rowH-list.clientHeight;
  paint();
  $('tool-'+i)?.setAttribute('aria-selected','true');
  input.setAttribute('aria-activedescendant','tool-'+i);actions();
 }
 function refresh(){
  const query=input.value.trim();
  if(query!==prev){
   total=query?C.findEntries(all,query,x=>x.terms).concat(A.ideaHits(query)):all;
   prev=query;
  }
  const counts={};
  for(const x of total)counts[x.kind]=(counts[x.kind]||0)+1;
  if(!query)counts.ideas=C.ideaIndex.length;
  for(const b of tabs.children){
   const key=b.dataset.kindFilter;
   b.setAttribute('aria-pressed',String(key===kind));
   b.lastChild.textContent=key==='all'?'':counts[key]||'0';
  }
  groups.hidden=kind!=='commands'&&(kind!=='all'||!!query);
  for(const b of groups.children)b.setAttribute('aria-pressed',String(b.dataset.tools===group));
  results=kind==='all'?(query?total:total.filter(x=>x.kind==='commands')):
   kind==='ideas'&&!query?A.ideaHits(''):total.filter(x=>x.kind===kind);
  if(group!=='全部')results=results.filter(r=>r.group===group);
  if(!query&&group==='全部'&&['all','commands'].includes(kind))results=[...results].sort(usage.rank);
  if(/^(?:附魔(?:书|效果)?|父模|fumo|enchant(?:ment)?s?)$/i.test(query)){
   const gear=results.findIndex(x=>x.kind==='commands'&&x.name==='手持物附魔');
   if(gear>0)results=[results[gear],...results.slice(0,gear),...results.slice(gear+1)];
  }
  const n=results.length;
  summary.textContent=!query&&kind==='all'?'常用功能':
   n?`${kinds[kind]} · ${n.toLocaleString('zh-CN')} 项`:'没有匹配的结果';
  if(query&&!scene&&(kind==='all'||kind==='commands'&&group==='素材'))results=results.concat({
   name:'在素材库搜「'+query+'」',kind:'commands',group:'素材库',glyph:'search',verb:'浏览',hint:'大屏查看、收藏或导出单个素材',
   exec:()=>A.run('vault','query:'+query)
  });
  list.scrollTop=0;first=-1;active=-1;
  if(results.length)select(0);
  else{
   list.innerHTML=`<div class="tool-empty">${icon('search')}<p>试试更短的词或英文 ID</p><button type="button" data-reset-scope>${kind!=='all'&&total.length?'搜索全部分类':'清空搜索'}</button></div>`;
   select(-1);
  }
 }
 function choose(i,sub){
  const result=results[i];
  if(!result||A.space!==scene)return;
  const use=sub==='solid'?result.solid:sub&&result.equip?()=>A.prepareHand(sub,result.id):result.exec;
  if(result.kind==='commands'&&tools.some(tool=>tool.name===result.name))usage.add(result.name);
  A.close();
  try{
   Promise.resolve(use()).catch(A.warn);
   if(!result.flat||!scene)guideUser(where(result));
  }catch(e){A.warn(e)}
 }
 tabs.onclick=e=>{
  const tab=e.target.closest('[data-kind-filter]');if(!tab)return;
  kind=tab.dataset.kindFilter;group='全部';refresh();input.focus();
 };
 groups.onclick=e=>{const g=e.target.dataset.tools;if(g){kind='commands';group=g;refresh();input.focus()}};
 list.onscroll=()=>paint();
 list.onclick=e=>{
  if(e.target.closest('[data-reset-scope]')){
   if(!total.length||kind==='all')input.value='';
   kind='all';group='全部';refresh();input.focus();return;
  }
  const r=e.target.closest('[data-command]');if(r)choose(+r.dataset.command,e.target.closest('[data-pick-hand]')?.dataset.pickHand);
 };
 extra.onclick=e=>{const sub=e.target.closest('[data-hold]')?.dataset.hold;if(sub)choose(active,sub)};
 // Chromium can commit text while the last input event is still composing.
 // oncompositionend is an expando on some versions of WebView2.
 const commitQuery=()=>{if(input.value.trim()!==prev)refresh()};
 input.addEventListener('input',e=>{if(!e.isComposing)commitQuery()});
 input.addEventListener('compositionend',commitQuery);
 input.addEventListener('search',commitQuery);
 input.onkeydown=e=>{
  if(e.isComposing||e.keyCode===229)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();A.close();return}
  if(!results.length)return;
  if(e.key==='Enter'){e.preventDefault();if(!e.repeat)choose(active)}
  if(['ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault();select((active+(e.key==='ArrowDown'?1:-1)+results.length)%results.length);
  }
 };
 input.value=options.query||'';
 A.disposePanel=()=>{clearTimeout(batch);list.onscroll=null};
 refresh();input.focus();
 if(primary!=='all')tabs.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
}
A.toolCommands=shortcuts;
A.findActions={'find-tool':launch,'key-settings':()=>A.keymap.open(),'mcp':()=>A.mcp.open()};
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.altKey||!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=='k'||!A.s)return;
 if(document.querySelector('dialog[open]')&&!$('tool-search'))return;
 e.preventDefault();
 if(e.repeat)return;
 if($('tool-search'))A.close();
 else if(A.space||A.canOpenProject())A.run('find-tool');
},true);
})();
