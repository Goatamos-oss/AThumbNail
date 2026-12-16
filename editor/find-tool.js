// Both workspaces use this launcher. Keep search read-only. Only Enter
// or a click on a result may change the user's scene or open a picker.
(()=>{
'use strict';
const C=window.CoverStudio,A=C.app,{$,esc,icon,btn}=A;
A.focusSpaceTool=key=>{
 if(!A.space)return;
 if(key==='team')A.space.staging.openTeams();
 else if(key==='keys')$('flight-config').click();
 else if(key==='focus')$('focus-pick')?.focus();
 else if(key==='quality')$('preview-quality').focus();
 else if(key==='graphics')$('preview-backend').focus();
 else if(key==='block'){
  document.querySelector('#space-categories [data-shelf="block"]')?.click();
  $('space-search').focus();
 }
};
function shortcuts(d){
 const list=[];
 const add=(group,name,glyph,hint,words,action,arg='')=>{
  const terms=C.searchTerms(name,[words,group,hint].join(' '));
  list.push({name,group,hint,glyph,terms,exec:typeof action==='function'?action:()=>A.run(action,arg)});
 };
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
 add('角色','生物骨骼与动作','bone','选择生物后打开 3D 动作编排','动物 骨架 怪物 翅膀 触手 尾巴 关节 预设 保存动作 mob bones creature',()=>A.mobTarget()?A.mobStudio():d?shelf('mob')():A.run('actor-tab','mob'));
 const actorHelp=hasPlayer?'动作编排':d?'先在左侧选玩家并点地面放置':'添加一个人物并打开动作编排';
 add('布景','绘制 3D 人群','users','地面画笔 · 路线 · 方阵 · 围圈 · 单独编辑队员','军队 士兵 部队 阵容 队伍 画笔 包围 散布 朝向队员 3d人群 crowd renqun',()=>d?d.staging.openTeams():A.openSpace('stage','','team'));
 add('布景','天空与天气','sun',d?'天空 · 云层、日月与降水':'3D 布景 → 天空','换天 换天空 云 方块云 体积云 时间 日夜 钟表 太阳 月亮 月相 星空 雪 雷暴 雨 天气 sky weather yuntian tiankong',pane('sky'));
 if(!d){
  add('素材','立体标题与光效','type','预览工具栏 → 字效','3d字 3D字体 立体文字 标题 金红 渐变 字效 光影 特效 像素方砖 霓虹 打字','open-looks');
  add('素材','像素字体与名牌','type','素材库 → 像素字体','字体 文字 像素字 像素风 玩家名牌 昵称 对白 字幕 聊天 字效 font pixel ziti','vault','fonts');
  add('素材','绘制像素对象','pixel','画笔、填色、取色、对称绘制 · B','画板 画图 像素画 自定义图标 pixel draw','pixel-open');
  add('后期','钢笔蒙版','pen','进阶设置 · 遮住不该露出的部分','遮挡 遮腿 抠图 剪切 羽化 曲线 钢笔工具 蒙板 mengban mask pen','advanced');
 }
 add('角色','自由移动肢体','move',actorHelp+(hasPlayer?' → 自由移动 · G':''),'脱离肢体 分离 手臂分开 手脚 arm 手臂位置 拉开 平移 移动关节 pose offset limb',pose(true));
 add('编辑','构图辅助','grid',d?'辅助线 · 安全区 · 时长占位':'三分线 · 吸附 · 安全区','对齐 磁吸 辅助线 网格 缩略图 视频时长 黄金分割 参考线 guide composition snap 安全框 居中','composition-guide');
 if(!d)add('编辑','多屏构图','split','添加、等分或合并分隔线','PVP 双人 左右 分屏 对比 对决 分割线 隔断 split duel','canvas-split');
 if(!d)add('素材','游戏界面','screen','编辑原版按钮、菜单和容器','工作台 合成 铁砧 难度 游戏菜单 按钮 生物群系 物品栏 gui ui','vault','game-ui');
 add('工程','工程设置','tune','调整画幅、构图和导出分辨率','画布 尺寸 画幅 比例 横屏 竖屏 横版 竖版 裁剪 裁切 16:9 4:3 1:1 3:4 9:16 ratio','project-settings');
 if(!d)add('布景','导入存档 ZIP','folder','换背景 → 存档取景 · 本机读取','我的世界 压缩包 文件 世界 区块 导入地图 存档上传 world cun dang cundang','world');
 else add('布景','取景键位设置','tune','画面下方 · 支持 Shift 下降','向下 按键 快捷键 改键 控制 飞行 下降 下蹲 shift ctrl wasd jianwei',()=>$('flight-config').click());
 if(d)add('布景','调整移动速度','move','飞行时滚轮调速 · 室内慢速','灵敏度 飞行速度 滚轮 快速 慢速 走路 前进 建筑 室内 speed',()=>{if(d.pane==='light')A.run('finder-pane','stage');if($('rate-menu').hidden)$('fly-rate').click()});
 add('布景',d?'镜头与取景':'重新取景','camera',d?'取景 · 角度和视野':A.canReframe(A.s.background)?'保留上次的机位、光照和站位':'选择可转动的 3D 世界','摄影机 相机 自由飞行 镜头 透视 机位 视角 视野 FOV camera qujing',pane('camera'));
 if(d)add('布景','放置摄像机','camera','复制当前视角，设为 2D 输出镜头','机位 相机 摄像机 镜头 焦距 监看 多机位 camera',()=>d.cameras.command('add'));
 add('布景','景深与点选对焦','camera','取景 → 景深 · 跟随角色或锁定方块','景深 背景虚化 焦点 景深模糊 跟焦 镜头 对焦 depth of field DOF focus jing shen duijiao',()=>{
  if(d){A.run('finder-pane','camera');A.focusSpaceTool('focus')}else A.openSpace('camera','','focus');
 });
 add('后期','导入光影包与 LUT','sun',d?'光影 → 导入光影':'光影效果 → 导入光影','光影包 光影 导入光影 调色 预设 参数 zip Iris OptiFine shader shaderpacks bsl complementary photon .cube lut guangying','import-look');
 add('布景','3D 显卡加速','screen',d?'画面下方 · 自动或仅 CPU':'3D 布景 → 画面下方的加速选项','gpu cpu webgl 硬件加速 兼容模式 处理器 xian ka jia su 掉帧 黑屏 卡顿',()=>{
  if(d)A.focusSpaceTool('graphics');else A.openSpace('camera','','graphics');
 });
 add('布景','3D 光影与渲染','sun',d?'光影 · 原版、增强、光源方向':'3D 布景 → 光影','保存天气 光影方案 原版 光源 太阳高度 方向 打光 光线 阴影 逆光 渲染模式 增强 vanilla light guangying',pane('light'));
 add('素材','导入模组模型','box','打开 JAR · 选择静态模型','mod model jar geckolib 物品模型 方块模型 自定义模型 模组 moxing','mod-library');
 add('编辑','选择与框选','cursor','按住 Shift 多选 · Ctrl+A 全选','选中 多选 选择模式 框选 批量',()=>d?document.querySelector('[data-stage-tool="select"]').click():A.run('canvas-select'));
 if(d)add('编辑','整格与自由摆放','magnet','自由放置 · N 切换','吸附 半格 非整格 坐标 网格 对齐',()=>{A.run('finder-pane','stage');$('stage-snap').click()});
 add('角色','旋转关节与姿势','user',actorHelp,'动作编排 动作窗口 pose 关节 摆动作 保存动作 动作模板 dongzuo',pose(false));
 if(d){
  add('布景','移动预览分辨率','screen','画面下方 · 自动、完整、1/2 或 1/4','性能模式 画质 模糊 清晰度 移动时掉分辨率 卡顿 帧率 低配 流畅 quality fps',()=>$('preview-quality').focus());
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
  add('工程','回到 2D 画布','image','应用机位后继续后期制作','切换 2d 布局 后期 蒙版 文字 字体 贴纸 元素 图层 名牌 特效 标注 人群 画布','use-view');
  if($('save-view')&&!$('save-view').disabled)add('工程','保存场景 PNG','download','当前 3D 取景','图片 导出 保存 png export','save-view');
 }else{
  add('素材','添加站脚平台','feet','加元素 → 3D 对象 · 可改长宽和纹理','落脚 站脚点 地面 站台 站立 脚下 平台 zhanjiao pingtai platform','label','platform');
  add('角色','添加生物','users','角色 → 生物','迷你生物 动物 幻翼 乐魂 怪物 苦力怕 mob shengwu','actor-tab','mob');
  add('角色','我的角色','user','查看保存在本机的角色搭配','保存角色 角色库 自定义角色 搭配 外观 人设 衣柜 closet','closet');
  add('后期','2D 光影与特效','sun','光影效果 · 光源、粒子和辉光','光影 后期 光效 特效 打光 光源 渲染 阴影 曝光 粒子 辉光 光晕 跟随 颜色 light guangying','look');
  add('布景','3D 布景','box','转动镜头，把人物放到方块上','3d 切换3d 3d布局 编辑器 透视 点击放人 布置场景 站位 3d世界','space');
  if(A.canvasStand.available())add('编辑','在画布调整 3D 站位','feet','按 G · 贴地、等距平移或升降','移动 3d图层 2d 坐标 站位 解锁 位置 拖动 调整 高度 平移',()=>{if(!A.canvasStand.active())A.run('canvas-stand')});
  add('布景','取景键位设置','tune','3D 布景 → 键位设置','向下 按键 快捷键 改键 控制 飞行 下降 下蹲 shift ctrl wasd jianwei',()=>A.openSpace('camera','','keys'));
  add('布景','移动预览分辨率','screen','3D 布景 → 移动预览','性能模式 画质 模糊 清晰度 移动时掉分辨率 卡顿 帧率 低配 流畅 quality fps',()=>A.openSpace('camera','','quality'));
  add('布景','方块与半砖','box','3D 布景 → 方块 · 放入后选方块形状','方块形状 半方块 下半砖 上半砖 台阶 支撑 slab block fangkuai',()=>A.openSpace('stage','','block'));
  add('素材','浏览封面参考库','library','按作者或编号找原图和可用模板','参考图 参考封面 样本 油管 视频封面 原封面 原图 youtube 2814 灵感 pvp 竞技对战 极限生存 建筑改造 红石机械 模组材质','ideas');
  add('素材','完整素材库','layers','大屏浏览 · 支持拼音和模糊搜索','元素 贴纸 收藏 最近使用 图标 爱心 标注 箭头 极限模式 心心 血量 素材库 大屏 vault sucai','vault');
  add('角色','添加人物','plus','新建一个独立角色','玩家 新人物 主角 新角色 添加角色 player','add-actor');
  add('角色','添加或编辑人群','users','人物 → 人群队列 · 阵型、朝向与消失点','军队 军团 方阵 人群朝向 对撞 相撞 观众 目标 消失点 army renqun','army');
  const have=!!A.actor(),tab=(name,glyph,hint,words,key)=>add('角色',name,glyph,have?hint:'添加一个人物并打开'+name,words,()=>{if(!have)A.run('add-actor');A.run('actor-tab',key)});
  tab('导入玩家皮肤','user','人物 → 皮肤 · 玩家名或 PNG','用户名 名字 查询 导入皮肤 换肤 上传皮肤 皮肤包 skin id pifu','skin');
  tab('装备与手持物品','box','人物 → 装备','手持物 微调 道具 盔甲 主手 副手 盾牌 附魔 左手 右手 装备 armor item','gear');
  tab('盔甲纹饰','paint','人物 → 纹饰 · 图案和材料','锻造 装饰 纹饰材质 trim wenshi','trim');
  tab('动作与镜像','mirror','人物 → 动作 · 按 M 镜像选中对象','左右翻转 翻面 镜像 朝向 姿势 动作库 摆动作 站稳 mirror','pose');
  add('布景','建筑蓝图','box','3D 布景 → 16 个建筑，可重新取景','建筑存档 房子 建筑库 蓝图 建筑物 castle build',()=>A.run('buildings-3d'));
  add('布景','背景库','mountain','换背景 · 图片和内置场景','背景图 地形 建筑 现成背景 自然地形 background','step','backgrounds');
  add('素材','切换材质包','paint','原版资源或自己的 ZIP','资源包 材质 纹理 贴图 vanilla texture pack caizhi','pack');
  add('素材','创意工坊','users','浏览和套用作品','社区 点赞 分享 投稿 举报 github workshop chuangyi gongfang','workshop');
  add('工程','本机方案与对比','split','工程 → 本机方案','历史 多个版本 备选 方案对比 比较 草稿','variants');
  add('工程','新建工程','plus','选择 2D 画布或 3D 布景','新项目 新布局 新文件 new','new-document');
  add('工程','打开工程','folder','选择工程文件','项目 打开文件 .athumb open','open-project');
  add('工程','保存工程','save','保存为 .athumb · Ctrl S','保存项目 打包 另存为 save','save-project');
  add('工程','导出封面','export','PNG、JPG 或 WebP','导出图片 保存图片 成品 png jpg webp export','export');
  if(A.desktop)add('工程','桌面与打开方式','screen','快捷方式与工程文件关联','默认打开方式 桌面图标 文件关联','desktop');
  add('工程','检查更新','redo','查看版本与下载选项','升级 版本 下载 update','update');
 }
 return list;
}
function launch(){
 const scene=A.space;
 if(!A.s||scene?.loading||!$('busy').hidden||document.querySelector('dialog[open]'))return;
 scene?.nav.release();
 const all=shortcuts(scene);
 A.modal('找功能',`<div id="tool-search">
  <label class="tool-input">${icon('search')}<input type="text" autocomplete="off" id="tool-query" aria-label="搜索功能" maxlength="75" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="tool-list" placeholder="${scene?'搜半砖、换天、键位、性能…':'搜动作、字体、蒙版、存档…'}"><kbd>Esc</kbd></label>
  <div id="tool-groups" aria-label="功能分类">${['全部',...new Set(all.map(x=>x.group))].map(g=>`<button type="button" data-tools="${g}">${g}</button>`).join('')}</div>
  <div class="tool-summary" role="status" aria-live="polite"></div>
  <div id="tool-list" role="listbox" aria-label="匹配的功能" class="scroll"></div>
 </div>`,`<small class="tool-foot">↑ ↓ 选择　Enter 打开　Esc 返回</small><span class="fill"></span>`+btn('close','取消'),630);
 const root=$('tool-search'),input=$('tool-query'),list=$('tool-list'),groups=$('tool-groups');
 let group='全部',results=[],active=0;
 function select(i){
  list.children[active]?.setAttribute('aria-selected','false');
  active=i;
  const row=list.children[i];
  if(!row){input.removeAttribute('aria-activedescendant');return}
  row.setAttribute('aria-selected','true');input.setAttribute('aria-activedescendant',row.id);
  row.scrollIntoView({block:'nearest'});
 }
 function refresh(){
  const query=input.value.trim();
  for(const b of groups.children)b.setAttribute('aria-pressed',String(b.dataset.tools===group));
  results=C.findEntries(all.filter(x=>group==='全部'||x.group===group),query,x=>x.terms);
  const n=results.length;
  root.querySelector('.tool-summary').textContent=n?(!query&&group==='全部'?'常用功能优先 · '+(scene?'3D 布景':'2D 画布'):`找到 ${n} 个功能`):'没找到对应功能，试试更短的词';
  if(query&&!scene&&(group==='全部'||group==='素材')){
   results.push({name:'在素材库搜「'+query+'」',group:'素材',glyph:'search',hint:'查找名称、英文 ID 或拼音',exec:()=>A.run('vault','query:'+query)});
  }
  list.innerHTML=results.map(({name,hint,group,glyph},i)=>`<div id="tool-${i}" role="option" data-command="${i}" aria-selected="false">
   ${icon(glyph)}<span><b class="cut">${esc(name)}</b><small class="cut">${esc(hint)}</small></span><small>${group}</small>${icon('next')}</div>`).join('');
  list.scrollTop=0;select(0);
 }
 function choose(i){
  const result=results[i];
  if(!result||A.space!==scene)return;
  A.close();
  try{Promise.resolve(result.exec()).catch(A.warn)}catch(e){A.warn(e)}
 }
 groups.onclick=e=>{const g=e.target.dataset.tools;if(g){group=g;refresh();input.focus()}};
 list.onclick=e=>{const row=e.target.closest('[data-command]');if(row)choose(+row.dataset.command)};
 input.oninput=refresh;
 input.onkeydown=e=>{
  if(e.isComposing||e.keyCode===229||!results.length)return;
  if(e.key==='Enter'){e.preventDefault();if(!e.repeat)choose(active)}
  if(['ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault();select((active+(e.key==='ArrowDown'?1:-1)+results.length)%results.length);
  }
 };
 refresh();input.focus();
}
A.findActions={'find-tool':launch};
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.altKey||!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=='k'||!A.s)return;
 if(document.querySelector('dialog[open]')&&!$('tool-search'))return;
 e.preventDefault();
 if(e.repeat)return;
 if($('tool-search'))A.close();
 else if(A.space||A.canOpenProject())A.run('find-tool');
},true);
})();
