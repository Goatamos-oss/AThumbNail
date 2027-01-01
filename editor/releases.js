'use strict';
// Each version is listed once. Use a public release date (Asia/Shanghai)
// or name the release that included a local build. Newest is selected
// from the signed-off build number in release.json, never from this order.
((records)=>{
 if(typeof module==='object'&&module.exports)module.exports=records;
 else window.CoverStudio.releases=records;
})({
 '0.6.27':{
  date:'2027-01-02',title:['扮演与模板修复','Act and template fixes'],
  items:[
   ['按 E 选择不死图腾与「激活」，右键定格。','Press E, equip a totem and select Activate. Right-click to freeze.','diamond','图腾','Totem'],
   ['火焰附加从受击者脚下燃起，随角色移动。','Fire Aspect now starts at the feet and follows the target.','grass','火焰附加','Fire Aspect'],
   ['修复「冷焰与水晶」「红蓝换边」无法套用的问题。','Fixed two split-screen compositions in Inspiration.','diamond','灵感','Inspiration'],
   ['分享模板时保留人物的局部补光。','Workshop templates retain local lighting strokes.','grass','创意工坊','Workshop']
  ],
  details:[
   ['修复发光球影响人物轮廓透明度的问题。','Lighting from an orb no longer alters silhouette opacity.'],
   ['切换粒子分布后立即刷新预览。','Changing particle distribution refreshes the preview.'],
   ['编辑器和工具箱登录后免费使用。桌面版每次启动需联网。','Sign in for free editing and tools. Desktop checks your session online at launch.'],
   ['部分模板仍在打磨，当前预览不代表最终成品质量。','Some templates are still in progress.']
  ]
 },
 '0.6.26':{
  date:'2027-01-02',title:['社区更新','Community update'],
  items:[
   ['首页新增推荐、精选和热门作品。点「＋ 创作」新建工程或投稿。','Browse community posts. Use Create to start a project or submit a cover.','grass','创作首页','Home'],
   ['3D 布景新增「扮演」。按 E 选物品和附魔，命中后可编辑定格动作。','Use Act in 3D. Press E to equip an item and edit the impact pose.','diamond','扮演','Act'],
   ['网页版、桌面版和工具箱登录后免费使用。桌面版每次启动需联网。','Sign in to use the desktop app, web editor and toolbox for free. Desktop needs internet at launch.','diamond','统一登录','Sign-in'],
   ['导入 Java 存档时，可在俯视图框选区域，或输入 X、Y、Z 范围。','Select an area on a map or enter XYZ bounds when importing a Java world.','grass','存档导入','World import']
  ],
  details:[
   ['作品显示具体发布时间。投稿超时后保留表单。','Posts show their publication time. A timeout no longer clears the submission form.'],
   ['对战封面可以分别导入左右背景，或使用两个 3D 场景。','Use a separate image or 3D scene on each side of a duel cover.'],
   ['在「个性化」中可更换字体、调整动效或关闭开场动画。','Change fonts, adjust motion or turn off the intro in Appearance.'],
   ['可按文件名或路径查找导入的音效，同名文件分别显示。','Find imported sounds by name or path, including files with identical names.'],
   ['「更多选项」新增本机 MCP 连接。默认只读，允许修改后可调整玩家动作。','Pair a local MCP client under More. Pose editing requires explicit permission.'],
   ['使用中断网可继续 10 分钟。登录过期后，使用原账号登录可继续当前工程。','A connection drop allows 10 minutes to save. If your session expires, sign back in with the same account to resume.'],
   ['部分模板仍在打磨，当前预览不代表最终成品质量。','Some templates are still in progress.']
  ]
 },
 '0.6.25':{
  date:'2026-12-28',title:['R1 · macOS、动作编排与模型导入','R1 · macOS, poses and model imports'],
  items:[
   ['2D 和 3D 都能打开动作编排。切换 BBS 可拖动骨骼旋转、平移。在右侧调整缩放。','Open Pose Studio in 2D or 3D. In BBS mode drag bones to rotate or move them. Scale on the right.','diamond','动作编排','Pose Studio'],
   ['新增 Kid 小孩模型。Windows 与 macOS 可用个人 API 密钥查找 CurseForge 地图。Mac 支持 Command 快捷键。','Use the Kid model and Mac Command shortcuts. Search CurseForge maps with a personal key on Windows and macOS.','grass','桌面版','Desktop'],
   ['导入静态 OBJ、FBX、GLB、glTF 和部分 Blender 网格。配套材质和贴图请一起选中。','Import static OBJ, FBX, GLB, glTF and supported Blender meshes. Select sidecar files and textures together.','diamond','模型','Models'],
   ['新增 49 套，更新原有 51 套。官网和编辑器都能按名称、作者或编号查找。','49 additions and 51 revisions. Search by name, creator or ID on the website or in the editor.','grass','模板库','Template library'],
   ['在模板库试试 T039 的双锤对决、J016 的开箱场景和 WU011 的成就布局。','Try T039 for a mace duel, J016 for a treasure chest or WU011 for an achievement layout.','diamond','动作和道具','Poses and props'],
   ['网页版按需加载工程。桌面版自带全部 100 份工程。','The web editor loads templates on demand. Desktop builds include all 100 projects.','grass','按需加载','On demand']
  ],
  details:[['部分模板仍在打磨，当前预览不代表最终成品质量。','Some templates are still being refined. These previews do not represent the final quality.']]
 },
 '0.6.24':{
  date:'2026-12-28',title:['红石布景与经典材质','Redstone scenes and classic textures'],
  items:[
   ['打开「3D 布景 → 搭建 → 状态」，点选方块，直接调整朝向、开合、亮度和生长阶段等属性。','Choose 3D → Build → State and click a block to adjust its direction, opening, light level, growth stage and more.','grass','方块状态','Block states'],
   ['点击活塞头或底座，输入 0 到 100 的伸缩百分比。松开滑块就能定格。','Select a piston head or base and set its travel from 0 to 100%. Release the slider to freeze it.','diamond','活塞伸缩','Piston travel'],
   ['在「材质包」中选择 Java 1.8.9 或 1.12.2。首次使用需联网，也可以导入本机对应版本的原版 JAR。','Choose Java 1.8.9 or 1.12.2 in Resource packs. Go online the first time or import a matching local vanilla client JAR.','grass','经典材质','Classic textures']
  ],
  details:[
   ['部分模板仍在打磨，当前预览不代表最终成品质量。','Some templates are still being refined. These previews do not represent the final quality.'],
   ['红石线可以自动转角、分叉和爬坡。也能选中一格，指定形状后旋转。','Dust connects around corners, across junctions and up steps. Pick a shape and rotate it for manual routing.','sun','红石走线','Wire routing'],
   ['在「状态」里切换拉杆或按「按线路更新通电」，查看这段线路的静态效果。','Toggle a lever in State or choose Update signal along wires for a static circuit preview.'],
   ['按 Ctrl+Z 一次撤销这次调整。活塞头需要前方留出一格，避免覆盖场景中的其他方块。','Press Ctrl+Z to undo the edit. Leave an empty cell in front of the piston to protect nearby blocks.'],
   ['连续修改状态时，只给预览补充需要的材质，减少画面停顿。','Consecutive edits send only the missing materials to the live preview.'],
   ['将玩家放入 3D 场景时，保留封面上的动作、握持和画面旋转。转动机位时人物固定在原来的方向。','Players placed in 3D retain the original pose, grip and canvas rotation. Orbit to inspect them from any angle.','hero','人物朝向','Pose and orientation'],
   ['可导入配套光影 ZIP，支持控制光影强度并在工程里保存参数。','Import a compatible lighting ZIP and keep the lighting settings in the project.','sun','光影包','Lighting packs'],
   ['打开「字效 → 3D 标题」，拖动文字检查角度，选择方块纹理和厚度。可添加到画布或单独导出透明 PNG。','Open Type → 3D Title. Drag to orbit and choose a texture and depth. Add editable text or export it as a transparent PNG.'],
   ['选中 3D 人物，打开「位置与大小」单独调整地面投影。不会更改原来 2D 封面的投影强度。','Select a staged player and open Transform to adjust its ground shadow independently.'],
   ['原版旧材质来自相应的 Java 客户端，较新的物品和方块沿用基础材质。','Historic textures come from the selected Java client. Later blocks and items use the base resources.'],
   ['移动镜头时重用模型和材质，停下后恢复精细预览。','The moving view reuses model and texture data. Detailed previews resume when the camera stops.']
  ]
 },
 '0.6.23':{
  date:'2026-12-27',title:['图层顺序修复','Layer order hotfix'],
  items:[
   ['选中文字、图片或其他 2D 元素，点「下移一层」可以移到人物后面。点「上移一层」可以移回前面。','Move text, images and other 2D elements behind a player or bring them forward one layer at a time.','diamond','逐层移动','Move one layer'],
   ['图层列表和底部图层条跟随画面的前后关系更新，组内也会同步。','The layer list, including folder contents, and the bottom strip reflect the new stacking order.','grass','编组顺序','Folder order'],
   ['向左拖动底部图层条中的 2D 元素可后移，向右拖动可前移。锁定图层和 3D 站位仍受保护。','Drag 2D elements left on the strip to move back or right to move forward. Locked layers and 3D positions stay protected.','sun','拖动排列','Drag to reorder']
  ]
 },
 '0.6.21':{
  date:'2026-12-27',title:['账号与游客模式','Accounts and guest access'],
  items:[
   ['桌面版启动时先检查官网版本，发现新版后由你选择立即下载或稍后再说。','At launch, the desktop app checks for a newer version. Download it now or keep working.','sun','新版提醒','Update prompt'],
   ['下载和打开编辑器时可选「使用游客登录」，直接编辑本机工程、使用官方示例和导出。','Continue as a guest to download the app, edit local projects, use samples and export.','sun','游客创作','Guest editing'],
   ['用邮箱验证码或 GitHub 登录，打开其他作者的工程、下载素材和套用主题。','Sign in with email or GitHub to open shared projects, download assets and apply themes.','diamond','共享资源','Shared resources'],
   ['官网和社区右上角的铃铛会提醒你查看评论、点赞、审核结果和精选消息。','The website bell shows new comments, likes, reviews and featured work.','grass','社区通知','Notifications']
  ],
  details:[
   ['桌面版可从官网复制一次性登录码，粘贴回软件即可连接工坊。登录码 5 分钟有效。','Connect your desktop workshop with a one-time code from the website. It expires in 5 minutes.'],
   ['同一次浏览器会话只需选择一次游客模式。桌面版会记住选择直到退出程序。','Guest access lasts for the browser session or until you quit the desktop app.'],
   ['社区资源提供公开预览。登录后可打开工程或下载，工坊本机收藏保存作品链接。','Everyone can preview posts. Sign in to use or download them. Local workshop favorites keep a link to the entry.']
  ]
 },
 '0.6.20':{
  date:'2026-12-27',title:['三代光照与关节图层','Lighting eras and joint layers'],
  items:[
   ['「3D 布景 → 光影 → 原版」可切换 1.8.9、1.12.2 和 1.21+。「材质包」中可单独选择年代。','Switch lighting in 3D → Lighting → Vanilla. Mix it with 1.8.9, 1.12.2 or 1.21+ textures under Resource packs.','sun','光照与材质','Lighting and textures'],
   ['选中人物，在「姿势 → 关节图层」调整手脚与躯干的前后，也可以让一条腿被坐骑挡住。','Select a character and open Pose → Joint layers. Reorder the limbs and torso or tuck one leg behind a mount.','diamond','关节图层','Joint layers'],
   ['3D 布景里打开「方块 → 搭建 → 裂纹」，点选方块调整 10 级裂纹，碎片可单独开关。','In 3D open Blocks → Build → Cracks. Click a block and pick a crack stage from 1 to 10. Toggle debris independently.','grass','方块裂纹','Block cracks']
  ],
  details:[
   ['可以导入本机 Java 版 JAR 或 ZIP 资源包，自动识别旧版方块和物品路径。','Local Java JAR and ZIP resource packs now recognize legacy block and item paths.'],
   ['多组粒子同时入镜时加快移动预览，保留每个独立图层。第一人称增加原版握姿和动作进度。','Moving previews batch particle bursts without flattening layers. First-person hands support a vanilla grip and action progress.'],
   ['光照和材质可以混搭。保存工程后再次打开，会记住所选的内置材质和场景光照。','Mix lighting and textures freely. Projects remember the chosen built-in textures and scene lighting.'],
   ['改善了天光、局部光源和转角处的明暗过渡，让预览和导出更一致。','Smoother skylight, local light and corner shading keep previews and exports consistent.'],
   ['蓄力时三叉戟指向角色的瞄准方向。幻翼振翅时，身体不再跟着翅尖上下跳。','A charged trident follows the character’s aim. Flapping wings no longer move the entire phantom up and down.'],
   ['「踏雪骑战」中远侧腿会被马身挡住。选中坐骑，在「生物动作与外观」里设置骑手。','The mount now hides the rider’s far leg in Snow Rider. Choose a rider in the mount’s pose and appearance settings.'],
   ['年代材质采用原创像素图案，覆盖部分常用方块，其余沿用当前资源。','The original era textures cover selected blocks and fall back to the current resources elsewhere.']
  ]
 },
 '0.6.19':{
  date:'2026-12-26',title:['原版方块与机关布景','Vanilla blocks and redstone scenes'],
  items:[
   ['在「3D 布景 → 方块」搜索名称、拼音首字母或英文 ID。桌面和网页都能放置当前版本的方块。','Search Blocks in 3D by name, pinyin initials or ID. Build with the selected version on desktop and web.','grass','原版方块库','Vanilla block library'],
   ['拉杆能贴墙、装在地面或天花板上。伸出黏性活塞，摆好红石线，透过蜘蛛网还能看到后面的场景。','Mount levers on walls, floors or ceilings. Extend a sticky piston, lay redstone wire and see through cobweb strands.','diamond','机关与透明纹理','Mechanisms and cutouts'],
   ['中键点选一个方块，修改朝向、开关或生长阶段，点「应用到取样位置」原地更新。','Middle-click a block, change its facing, power or growth stage, then update the sampled block in place.','helm','原地调状态','Edit in place'],
   ['栅栏和墙会随相邻方块连接。关闭「自动连接」可自己设置每一侧。','Fences and walls connect to their neighbors. Turn off Auto-connect to adjust each side.','sun','自动连接','Auto-connect']
  ],
  details:[
   ['门、床、伸出的活塞等会同时放好两格。第二格被占用时保留原物。','Doors, beds and extended pistons place both parts together and leave occupied neighbors intact.'],
   ['「仅剩一颗心」模板里的苦力怕现在朝向镜头，保留爆炸前的闪白。','The creeper in One Heart Left now faces the camera and keeps its pre-explosion flash.'],
   ['方块状态用于静态画面。红石信号、活塞运动和流体不会随时间演算。','Block states are for stills. Redstone signals, piston motion and fluids are not simulated over time.']
  ]
 },
 '0.6.18':{
  date:'2026-12-26',title:['旧版存档、Blockbench 模型与图层编组','Legacy worlds, Blockbench models and layer groups'],
  items:[
   ['拖入 .bbmodel 和贴图，选取动画里的一帧。用显示器示例换上自己的截图，单独点亮屏幕。','Drop in a .bbmodel and textures, then choose a frame. Try the monitor example with your own screenshot and light the screen.','helm','Blockbench 模型','Blockbench models'],
   ['打开「光影 → 侧逆光」，用一盏可调颜色和角度的灯照亮人物边缘。关灯就能看到原来的衣服颜色。','Adjust the accent light’s color, direction and intensity. Turn it off to reveal the original clothing colors.','sun','彩色侧逆光','Colored accent lighting'],
   ['选中骑手和战马，按 Ctrl+G 一起移动。锁住背景，双击组里的角色就能单独调动作。','Select rider and horse and press Ctrl+G to move them together. Lock the background and double-click a player to edit their pose.','grass','图层锁与编组','Lock and group layers'],
   ['在「游戏界面」添加成就墙，放到天空层，让树梢挡住徽章。背景也能拆成两张透明 PNG。','Add an advancement grid under Game UI. Place it behind treetops or export sky and terrain as separate PNGs.','diamond','成就墙与天空分层','Advancements and sky layers']
  ],
  details:[
   ['直接打开旧版 Java 地图，支持含数字 ID 的 .mca 和 .mcr。小型空岛自动取景，人物可以站在玻璃上。','Open older Java .mca and .mcr regions with numeric block IDs. Frame small sky islands automatically and place actors on glass.'],
   ['在「存档取景」点「另存为新版世界」，把 1.13 以前的 Java 地图 ZIP 转成 1.21.6 副本。可保留玩家位置、背包和末影箱。','In Load world, choose Convert legacy world to save a pre-1.13 Java ZIP for 1.21.6. Choose whether to retain player data.'],
   ['搭建工具每笔最多 65,536 格，连续铺设最多可保存 1,048,576 格。人物与独立道具分别计数。','Build up to 65,536 cells per stroke and save up to 1,048,576 contiguous edits. Actors and props have separate budgets.'],
   ['成就墙支持替换物品、图标边框、连线、空格和 3D 悬浮面板。','Change advancement icons, frames and connections, leave gaps or place a floating grid in 3D.'],
   ['外观、快捷键和工程设置使用更大的编辑区。外观侧栏可以直达图标、字体和配色。','Appearance, shortcuts and project settings use a larger workspace. Jump to icons, fonts and colors from the sidebar.'],
   ['在官网页脚或网页版「外观 → 隐私与流量」关闭人数统计。桌面活跃统计默认关闭。节省流量会暂停活跃统计，创意工坊点刷新才获取新作品。','Opt out of the site count in the footer or under Appearance → Privacy & data. Desktop activity is opt-in. Data saver pauses activity counting and lets you refresh Workshop manually.'],
   ['Linux 测试版提供 .deb 安装包，支持项目库、打开和保存本机工程。','The Linux beta ships as a .deb with a project library and native file dialogs.'],
   ['修复部分浏览器中人物景深、背景虚化、蒙版羽化与粒子辉光失效的问题。','Restored depth blur, background filters, mask feathering and particle glow on browsers without native canvas filters.'],
   ['「踏雪骑战」加入 PVP 对决。骑手与战马、武器反光、轮廓光、冰雾和逆光已分组。','Snow Rider joins PvP with separate groups for rider and horse, weapon glints, rim lighting, snow mist and backlighting.'],
   ['调整了 T085、J010 和 P010 的人物动作、持物角度，以及提灯、三叉戟和金剑的细节。','Refined poses, grips and prop details in T085, J010 and P010.'],
   ['工程选过位置后，Ctrl+S 保存到同一文件，Ctrl+Shift+S 另存为。自动恢复草稿与手动保存分开。','Ctrl+S saves back to the chosen file where supported. Ctrl+Shift+S saves a copy. Recovery drafts stay separate.'],
   ['修复投稿副本丢失镜头投影，导致烟圈变大、暴击粒子偏移的问题。','Public copies retain the camera projection for smoke rings, critical hits and other particles.'],
   ['工作台、铁砧与成就墙的投稿副本会保留南瓜、床等使用多张纹理的原版方块。','Community copies of crafting grids, anvils and advancements keep built-in blocks such as pumpkins and beds.']
  ]
 },
 '0.6.17':{
  date:'2026-12-20',title:['皮肤绘制、悬浮界面与基岩版存档','Skin painting, floating panels and Bedrock worlds'],
  items:[
   ['给玩家画皮肤，叠上 36 种透明五官。给生物换配色、单独改变头和身体的比例。','Paint a skin, add one of 36 transparent expressions or recolour a mob and reshape its parts.','grass','绘制与表情','Paint and expressions'],
   ['把背包、工作台或图片摆到人物手边。2D 可以拖四角，3D 会随镜头改变透视，也能被场景挡住。','Place a chest, crafting grid or image beside a hand. Drag corners in 2D or use camera perspective and occlusion in 3D.','diamond','悬浮界面','Floating panels'],
   ['在 3D 布景中打开基岩版 .mcworld 或 ZIP 存档。可切换主世界、下界和末地取景。','Open a Bedrock .mcworld or ZIP in the 3D scene. Frame the Overworld, Nether or End.','sun','基岩版世界','Bedrock worlds']
  ],
  details:[
   ['按 Shift+G 切换构图辅助线，按 Shift+K 设置快捷键。搜索结果会显示功能入口。','Press Shift+G for composition guides and Shift+K to edit shortcuts. Search results show the path to each tool.'],
   ['生成投稿副本时，本地皮肤和图片自动换成内置皮肤与纯色占位图。原工程保留。','Create a public copy with bundled skins and solid image placeholders. Your private project stays intact.'],
   ['项目库点加号先选画幅。移入回收站的项目可以恢复，另存的工程文件留在原文件夹。','Choose an aspect ratio when starting a cover. Restore projects from Trash. Separate project files stay in their original folders.'],
   ['动作库增加原版动作定格。2D 天气加入原版风格的雨、雪与雷雨。','Freeze a frame of a vanilla action in the pose library. The 2D weather panel now offers vanilla-style rain, snow and storms.'],
   ['重调「烈焰对小丑」的执盾手和持剑角度，「满血挑战」改为正面构图。','Adjusted the shield arm and sword angles in Flame vs Clown. The player in 20 Hearts now faces forward.'],
   ['外观里可选 12 款图标，Ore 的按钮和滑块也重新设计了。修复中文搜索滞后、灯带跳动、部分生物缺影和斜边锯齿。','Pick one of 12 icons and try the new Ore controls. Fixed stale search results, jumping decorations, missing mob shadows and jagged edges.'],
   ['手机和平板用双指调整画面。Mac 显示 ⌘ 快捷键。网页版能从本机缓存重新打开已加载的编辑器。','Use two fingers to frame a shot. Mac shortcuts show ⌘. The web editor can reopen from its local cache after an outage.'],
   ['Windows 缺少 WebView2 时，可选择安装微软运行时并重试，或直接使用网页版。','If WebView2 is missing on Windows, install Microsoft’s runtime and retry or open the web editor.']
  ]
 },
 '0.6.16':{
  date:'2026-12-20',title:['项目库、镜头透视与光影','Projects, perspective and lighting'],
  items:[
   ['点白色加号新建封面，按缩略图找回工程。桌面版可选默认保存位置。横幅能换本地图片，也能调节飘雪。','Start with the white plus tile or reopen a thumbnail. Choose a save folder on Windows, change the banner and adjust the snowfall.','grass','项目库','Project library'],
   ['在动作编排里选中手臂，点「推向镜头」。把武器拉到前景，单独调整这只手臂的大小。','Select an arm in Pose Studio and choose Push closer. Bring the weapon forward and adjust the size of that arm independently.','diamond','夸张透视','Forced perspective'],
   ['给剑尖加一道反光，或把雾分到人物前后，给脸和武器留出清晰区域。','Add a glint to a sword tip or split mist in front of and behind your subject. Keep faces and weapons clear.','sun','刃口反光与层叠迷雾','Blade glint and layered mist']
  ],
  details:[
   ['默认横幅沿用官网圣诞夜景。点横幅右上角的调色板可换图、调整上下取景或关闭飘雪。外观只存在本机，不会写进封面。','The banner starts with the Christmas scene from our website. Use the palette to replace it, adjust the crop or turn off snow. These preferences stay on your device and out of exports.'],
   ['「光影效果 → 氛围」里有 2D 天气和迷雾。掌心光球归入「元素 → 魔法与光效」，聚光和反光归入「一键打光」。','Open Atmosphere for 2D weather and mist, Elements for the glowing orb, and lighting presets for spotlights and glints.'],
   ['在「外观 → 界面字体」里选择 Minecraft 像素。菜单和按钮换成像素字，封面文字保持原样。','Choose Minecraft Pixel in Appearance → Interface font. Your cover text keeps its own font.'],
   ['Windows 版每次更新后首次打开时显示公告。点「更多 → 更新公告」可离线回看历史版本。','See the changes once after each Windows update. Use More → What’s new to browse previous versions offline.'],
   ['界面字体可以跟随主题 JSON 和工坊主题一起分享，无需另传字体文件。','The pixel font preference travels with theme JSON and Workshop themes. No separate font file is needed.'],
   ['第一次使用时先选语言，再读公告。关闭后会继续打开工程、恢复草稿或显示新建界面。','Choose your language before reading the notes on first launch. Dismiss them to continue to your project, draft or start screen.'],
   ['网页版不会自动弹出公告。新旧界面都可以按 Ctrl+K 搜索「更新公告」。','The web editor opens without a pop-up. In any layout, press Ctrl+K and search for “What’s new”.']
  ]
 },
 '0.6.15':{
  date:'2026-12-20',title:['新工作区、天气与人物打光','New workspace, weather and lighting'],
  items:[
   ['选择界面风格、配色和字体。调大画布的同时，右下角可以检查缩略图。','Choose a style, palette and font. Check the thumbnail while working on the full canvas.','diamond','界面主题','Interface themes'],
   ['从轻雪到雷暴，选好风向和远近层次，播放后停在喜欢的一帧。','Pick a breeze or a blizzard, set the depth and wind, then freeze the frame you like.','grass','2D 天气','2D weather'],
   ['让光球照亮手掌，再沿盔甲和武器刷出亮边。','Light a player’s hands with an orb, then paint highlights on armor and weapons.','sun','掌心光球与局部补光','Orbs and light brush']
  ],
  details:[
   ['网页版和桌面版新增 Studio、Ore+、Paper、Pop、Frost 和 End。右上角「更多 → 外观」可以切回 Classic 或 Ore。','The web editor and desktop app now include Studio, Ore+, Paper, Pop, Frost and End. Use More → Appearance to switch back to Classic or Ore.'],
   ['17 组配色包含圣诞松林。能导入本机字体、交换主题 JSON，也能在创意工坊分享主题。','Choose from 17 palettes including Christmas, import a local font and share a theme via JSON or Workshop.'],
   ['模板悬停预览，分类和收藏放在搜索框下方。右侧可以切换 160 × 90 小图和明暗两种首页卡片。','Hover to preview a template. Filter below search. Check a 160 × 90 thumbnail or preview a light or dark video card on the right.'],
   ['3D 取景时按 ? 查看操作，聚焦画面后按 Tab 进入或退出沉浸构图。','In 3D, press ? for shortcuts. With the view focused, press Tab to hide or restore panels.'],
   ['发作品可以直接选择、拖入或粘贴本地图片。分享工程和素材另有入口。','Select, drop or paste a local image to post artwork. Projects and assets have a separate sharing flow.'],
   ['9 种天气各有 120 帧。可避开人物面部，前景和远景能分别导出透明 PNG。','Each of the nine presets has 120 frames. Keep faces clear and export near and far layers as separate transparent PNGs.'],
   ['雷暴会避开主体寻找落点。拖动预览可以指定闪电位置。','Storms suggest a clear spot for lightning. Drag on the preview to move it.'],
   ['光球的亮芯、光晕、电弧、光芒和反光范围可独立调节。','Adjust the core, halo, arcs, rays and reach of each orb.'],
   ['补光笔支持提亮、压暗、染色和擦除。工程会保存笔触，可以随时重调。','Dodge, burn, tint and erase. Projects save the strokes so you can revisit the lighting.'],
   ['2D 画布新增的陆地生物会随光源投影。旧工程可在生物属性中开启「落地阴影」。','Land mobs added in 2D now cast shadows. Enable ground shadows in the mob properties for older projects.'],
   ['改善 2D 特写里衣袖、武器的阴影和斜边锯齿。','Smoother diagonal edges and finer shadows on sleeves and weapons in 2D close-ups.'],
   ['修正提灯握姿、素材库搜索范围和复制粒子 ID 时多出的空格。','Fixed lantern grips, search scope in the library and trailing spaces in copied particle IDs.']
  ]
 },
 '0.6.14':{
  date:'2026-12-19',title:['动作定格、图片工具与社区','Actions, images and community'],
  items:[
   ['挥锤、进食或举盾，停在想用的那一帧。另有 71 个社区动作可供选择。','Freeze a swing, a bite or a block. Choose from 71 more community clips and poses.','diamond','18 种原版行为','18 vanilla actions'],
   ['粘贴图片就能做封面卡片，拖动取景，调圆角、描边和阴影。','Paste a picture, drag to reframe it and adjust the corners, border and shadow.','grass','圆角图片卡片','Picture cards'],
   ['看精选封面，打开作者分享的工程。动作、模型和文字样式也能直接套用。','Explore featured covers, open shared projects and try poses, models and text styles.','sun','精选作品与工坊','Gallery and Workshop']
  ],
  details:[
   ['从本机导入 Mine-imator、Blockbench 和 Emotecraft 玩家关键帧。','Import player keyframes from Mine-imator, Blockbench and Emotecraft.'],
   ['只让背景旋转模糊，或在 3D 里锁定主体，推拉镜头改变背景透视。','Use spin blur on the background or a 3D dolly zoom that keeps the subject in frame.'],
   ['网页版和桌面端都能从「方块」直接切换到「破坏」。修改保留在工程里，原存档不变。','Use Break in the web editor or desktop app. Block edits stay in the project and leave the original world intact.'],
   ['换图保留样式，支持调色、混合模式和单独导出透明 PNG。','Replace images without losing styles, blend layers, adjust colors and export transparent PNGs.'],
   ['动作库保留 52 个经典动作。可按类别和来源筛选，收藏常用动作。','Filter by category or source, save favorites and keep all 52 classic poses.'],
   ['新增变焦模糊、方向模糊、移轴虚化和色散。可选择仅背景、场景或整张图。','Use zoom blur, directional blur, tilt shift and color fringing on the background, scene or whole frame.'],
   ['新建布景提高了方块云的默认高度。飞行时会显示相对云层的位置。','New scenes have higher block clouds. The flight readout shows your position relative to them.'],
   ['舞台聚光能跟着人物移动。可调光束方向、雾气、人物受光和脚下的光圈。','Stage spotlights can follow players. Adjust the angle, haze, subject lighting and pool of light.'],
   ['外观可选 Ore 和 Classic。主题色、面板色和工作区底色可分别调整。','Choose Ore or Classic and customize your accent, panels and workspace colors.'],
   ['本版起采用免费分发与署名许可。可接单制作封面。第三方素材保留各自的授权。','The new attribution and free distribution terms apply from this version. Paid thumbnail commissions are allowed. Third-party assets keep their own terms.']
  ]
 },
 '0.6.13':{
  date:'2026-12-19',title:['中英双语编辑器','The editor now speaks English'],
  items:[
   ['网页版和 Windows 版首次打开时都可以选简体中文或 English，各自记住选择。','Choose English or Simplified Chinese on first launch. The web and Windows editors remember your choices separately.','diamond','首次选择语言','Pick your language'],
   ['在 2D 画布或 3D 布景顶部点 EN 或「中」。切换时，画面、文字和镜头留在原处。','Select EN or 中 above the 2D canvas or 3D scene. Your text, composition and camera stay put.','sun','随时切换','Switch while editing'],
   ['按 Ctrl+K，用英文名称、中文或物品 ID 找工具和素材。','Press Ctrl+K to find tools and assets by English name, Chinese name or item ID.','grass','双语搜索','Search both languages']
  ],
  details:[
   ['官网、网页版编辑器和 Windows 应用分别保存语言偏好。取消「记住选择」，下次打开会再问。','The website, web editor and Windows app use separate preferences. Clear “Remember my choice” to be asked next time.'],
   ['3D 布景的英文分类、摄像机栏和左右手物品分行展示。','The English 3D scene layout gives more room to categories, camera controls and held items.'],
   ['官网显示累计用户人数。用同一浏览器打开网页版和下载 Windows 版只计一次，访问首页不计入。','The site shows a cumulative user count. Opening the web editor and downloading from this site count once per browser. Landing page visits do not count.']
  ]
 },
 '0.6.12':{
  date:'2026-12-19',title:['第一人称、3D 搭建与桌面加速','First person, 3D building and faster exports'],
  items:[
   ['把手和武器放到镜头前，拖动进度选中挥剑的一瞬。蓝色滤镜可以只给背景。','Add a hand and weapon in front of the camera. Pick a frame of the swing and tint just the background.','duel','第一人称动作','First-person poses'],
   ['按 B 开始搭建，按 R 切到悬空，拖出一排灯或一整面墙。','Press B to build, then R to place in midair. Drag out a row of lights or a wall.','grass','贴面与悬空搭建','Build on faces or in midair'],
   ['Windows 版会按可用内存缓存地形。同一个机位换动作、换装备，再导出时少算一遍背景。','On Windows, unchanged terrain stays in memory when space allows. Change a pose or weapon and export again without retracing the background.','diamond','桌面渲染加速','Faster desktop rendering']
  ],
  details:[
   ['从官网打开网页版，也可以在模板库里直接在线编辑。用 .athumb 文件把工程带到桌面端。','Open the web editor from this site or a gallery template. Save an .athumb file to continue on Windows.'],
   ['2D 和 3D 都能叠加对照图，调整透明度、混合模式或拖动分隔线。对照图不会导出。','Compare a reference in 2D or 3D with opacity, blend and split controls. References stay out of exports.'],
   ['标题可以穿插在人物前后。转动镜头时，悬空角色和鞘翅保持原来的姿势。','Place parts of a title in front of or behind the player. Flying poses and elytra now stay fixed as the camera turns.'],
   ['拖动滑块时不再选中界面文字。输入框仍可复制粘贴，点击粒子 ID 就能复制。','Dragging controls no longer selects interface text. Text fields keep copy and paste, and particle IDs copy with one click.']
  ]
 },
 '0.6.11':{
  date:'2026-12-18',title:["头部佩戴与原版彩蛋","Headwear and vanilla Easter eggs"],
  items:[
   ["在 2D 或 3D 里选中玩家，打开「装备 → 头部佩戴」，试试南瓜、龙首或手边的道具。","Select a player in 2D or 3D and open Gear → Headwear to try a pumpkin, a dragon head or any item.","helm","万物皆可戴","Wear any item"],
   ["勾选「采用原版彩蛋」，末地烛变成独角。关掉开关，末地烛就立在头顶。","Switch on vanilla Easter eggs to wear an end rod as a horn. Turn them off to stand it on your head.","glint","独角兽的角","A unicorn horn"],
   ["拖动试戴图查看侧面。佩戴后可调整大小、位置和角度，也能加附魔光泽。","Drag to see the side view. Adjust size, position and rotation, or add an enchanted glint.","sun","转一圈看效果","Turn and adjust"]
  ],
  details:[
   ["按 Ctrl+K 搜「头饰」。列表支持中文、拼音和物品 ID。","Press Ctrl+K to find headwear. Search items by name, pinyin or Minecraft ID."],
   ["摘下头饰后，原来的头盔和纹饰会恢复。佩戴设置随工程和「我的角色」保存。","Removing an item restores the previous helmet and trim. Projects and saved characters keep their headwear."],
   ["支持导入 PNG 和兼容的模组模型。自带文件只保存在本机或工程内。","Import a PNG or a compatible mod model. Your own files stay on this device or in your project."]
  ]
 },
 '0.6.10':{
  date:'2026-12-18',title:["立体方块与一键换手","3D blocks and hand swapping"],
  items:[
   ["打开配方书，一键摆好材料和成品。也可以自己搭配。","Pick a recipe to fill the crafting grid and output, or make your own.","glint","工作台配方书","Recipe book"],
   ["工作台、箱子和快捷栏都能看清台阶、楼梯和栅栏的形状。","Slabs, stairs and fences keep their shapes in crafting grids, chests and hotbars.","sun","立体方块","3D blocks"],
   ["在 2D 或 3D 里选中玩家，按 X 交换左右手物品。","Select a player in 2D or 3D and press X to swap held items.","helm","一键换手","Swap hands"]
  ],
  details:[
   ["修复了一些bug","Bug fixes"],
   ["只想展示配方时，可以隐藏背包和配方书按钮。填满九宫格会保留手动设置的成品。","Hide the inventory and recipe button for a tighter crop. Filling the grid preserves a custom result."],
   ["选中剑、盾或钻石，勾选「立体」给单件物品加上厚度。","Select a sword, shield or diamond and enable 3D to give it depth."],
   ["修复物品图标重叠、盾牌变宽和数量位置偏移。","Fixed overlapping icons, stretched shields and misaligned item counts."],
   ["换手时保留物品的握姿、大小和附魔。动作编排里也能预览，按 Ctrl+Z 撤销。","Grip, size and glint move with each item. Preview swaps in the pose editor and undo with Ctrl+Z."],
   ["修复拖动时间滑块中途停顿后，一次撤销只能退回一小段的问题。","Undo now reverts a whole time slider drag, even if you paused before releasing it."]
  ]
 },
 '0.6.9':{
  date:'2026-12-17',title:["3D 角色换装","3D player outfits"],
  items:[
   ["输入玩家名，或上传 PNG。可单独调整头部外层。","Enter a player name or load a PNG. Adjust the head overlay separately.","helm","皮肤","Skins"],
   ["直接更换双手物品、盔甲和披风。","Change either hand, armor and capes in the scene.","glint","装备","Equipment"],
   ["按部位选择图案和材质。","Choose a pattern and material for each armor piece.","sun","盔甲纹饰","Armor trims"],
   ["保存整套搭配，换人时一键套用。","Save an outfit and reuse it on another player.","heart","我的角色","My characters"]
  ]
 },
 '0.6.8':{
  date:'2026-12-17',title:["维度布景与更新修复","Three dimensions and an update fix"],
  items:[
   ["新增末地和下界示例，切换维度保留机位。","Try the End and Nether examples. Keep the camera still to compare skies, fog and lava light on armor.","sun","三个维度","Three dimensions"],
   ["按 Ctrl+K 找受击变红、死亡倒地和监守者音波。2D 和 3D 都能逐帧挑选。","Press Ctrl+K for hit tint, falling poses and the Warden’s sonic boom. Choose a frame in either workspace.","glint","动作与粒子","Poses and particles"],
   ["给场景对象分组、锁定和定位。为每台摄像机选择要拍进去的角色、生物和队伍。","Group, lock and locate objects. Choose which characters, mobs and formations each camera sees.","helm","3D 布景","3D staging"],
   ["修复 Windows 更新下载失败，增加备用清单。","Fixed Windows update downloads and added a backup release manifest. If an older build cannot update, download this version directly.","heart","检查更新","Windows updates"]
  ]
 },
 '0.6.7':{
  date:'2026-12-17',title:["同一个机位，切换三个维度","One camera, three dimensions"],
  items:[
   ["打开「维度示例」，切换主世界、下界和末地。队伍与生物会受到熔岩的暖光，远处逐渐融进雾里。","Open a dimension example and switch between the Overworld, Nether and End. Nearby lava casts a warm glow. Distant mobs fade into the fog.","sun","维度与受光","World lighting"],
   ["选中玩家，逐帧预览受击和倒地。变红强度、倾倒方向和盔甲颜色可以分开调。","Step through a hit or a fall. Choose a side and a tint, or keep the armor in its original colors.","heart","玩家动作","Player reactions"],
   ["在 2D 和 3D 中选帧。暴击粒子逐帧变色，监守者音波能跟随目标。","Pick a frame in 2D or 3D. Critical hits change color with age. A sonic boom can track a moving target.","glint","原版粒子","Particle frames"],
   ["按 Ctrl+K 搜功能、对象和素材。在 3D 里分组、锁定，给每台摄像机选不同的对象。预览和导出可分开调。","Use Ctrl+K to find tools, objects and assets. Group or lock objects, set visibility per camera, and tune preview and output separately.","helm","3D 布景","3D staging"]
  ]
 },
 '0.6.6':{
  included:'0.6.7',title:["场景对象、粒子与动作定格","Scene objects, particles and still poses"],
  items:[
   ["按对象分组、定位或锁定，分别设置预览和摄像机输出。转动视角时保留画面里的龙翼。","Group, locate or lock objects. Configure previews and camera output separately. Keep visible wings in frame while moving."],
   ["给受击、倒地和粒子挑选帧。Ctrl+K 搜索功能和素材，撤销后能接着调整当前参数。","Pick a frame for a hit, a fall or a particle effect. Find tools with Ctrl+K and keep the controls open after undoing."]
  ]
 },
 '0.6.5':{
  included:'0.6.7',title:["画布站位、图层遮挡与游戏界面","Canvas placement, depth and game UI"],
  items:[
   ["选中已有 3D 站位的角色，按 G 可以在画布贴地移动、平移或升降。可让场景挡住名牌和其他图层。","Select a staged character and press G to follow terrain, slide or lift them from the canvas. Place tags and layers behind scenery."],
   ["编辑游戏按钮和物品栏，套用 42 组参考标题排版。在 3D 里滚动滚轮调整飞行速度。","Customize game buttons and inventories, try 42 title layouts based on references, and scroll to adjust flight speed in 3D."]
  ]
 },
 '0.6.4':{
  date:'2026-12-16',title:["转动镜头更流畅，12 张对决模板重调","Smoother camera moves and 12 revised duels"],
  items:[
   ["移动镜头时，显卡可以一起画出地形、角色和队伍。停下后自动精绘，导出尺寸保持不变。","The GPU can draw terrain, characters and teams together as you move. The full render returns when you stop, and your export size stays the same.","grass","3D 移动预览","3D camera preview"],
   ["同一队伍可以复用模型。转动镜头后，仍然能点选其中一人，或点半砖继续布景。","Squad members can share a model. After moving the camera, pick one person or click a slab to keep building the scene.","helm","人群与选取","Crowds and selection"],
   ["重调 10 张主模板和 2 张参考库构图。F056 的剑尖越过中线。双人守擂的站位和两军交锋的前后遮挡也已调整。","10 templates and 2 reference studies have new poses and framing. See the split-screen overlap, the rear view of the arena pair and the foreground in the clash of two armies.","duel","PVP 对决","PvP layouts"]
  ]
 },
 '0.6.3':{
  date:'2026-12-16',title:["画出整支队伍，给生物摆动作","Paint a crowd and pose your mobs"],
  items:[
   ["在地面画路线、方阵或圆环。队员自动找落脚点，遇到障碍会绕行。点选一个队员，还能单独摆动作。","Draw a path, a formation or a circle. Members follow terrain and avoid obstacles. Pick anyone to pose separately.","helm","3D 人群","Crowds in 3D"],
   ["拖动翅膀和尾巴，让幻翼展翅、狐狸坐下。左右关节可以联动，保存的姿势能在下张封面直接用。","Spread a phantom’s wings or pose a sitting fox. Adjust both sides together and save the pose for your next cover.","hero","生物动作编排","Creature poses"],
   ["拖动时钟看日照，调整体积云厚度。工程途中可改比例，也能保留自己的背景套用模板。","Set the time of day, adjust cloud depth and reframe a project. Keep your own background when applying a layout.","sun","时间与构图","Time and framing"]
  ]
 },
 '0.6.2':{
  included:'0.6.3',title:["横竖画幅与导出","Portrait and landscape framing"],
  items:[
   ["新建 2D、3D 工程时可以选择 4∶3、3∶4、16∶9。主画面和摄像机监看都用暗区与构图网格标出导出范围。","Choose 4:3, 3:4 or 16:9 when starting a 2D or 3D project. Shading and composition guides show the output area in both the main view and the camera monitor."],
   ["画布两侧的内容会保留。单张导出、批量归档和直接保存 3D 取景都按所选画幅裁切。","The editor keeps both sides of the scene. A single image, a batch export and a 3D snapshot all use the selected crop."]
  ]
 },
 '0.6.1':{
  included:'0.6.3',title:["多机位、框选与像素画","Multiple cameras, selections and pixel art"],
  items:[
   ["3D 场景最多可存 16 个机位。边移动视角边监看输出镜头，按需锁定焦距、位置和滚转。2D、3D 都能框选和多选，可批量对齐或成组移动。","Keep up to 16 cameras in a 3D scene. Look around freely while monitoring a separate output camera. Select multiple layers, align them and move a group together."],
   ["按 P 直接调姿势，按 B 打开像素画。新增六种立体标题和 1,000 条封面参考，索引共 2,814 条。","Press P to pose a character or B for the pixel editor. This update adds six 3D title styles and 1,000 references, bringing the searchable index to 2,814 videos."]
  ]
 },
 '0.5.6':{
  date:'2026-12-14',title:["3D 取景加速与多人布景优化","Faster 3D navigation and character previews"],
  items:[
   ["飞行、转镜头和调光时，编辑器可用显卡预览地形，多个人物和地形并行绘制。停止操作后恢复清晰预览。","The editor can use the GPU while flying, orbiting or adjusting lights. Multiple characters and terrain render in parallel. Full quality returns when you stop."],
   ["修复高空俯拍时远处地面消失的问题。显卡暂不可用时自动使用 CPU，也可以在取景设置里手动切换。","Fixed missing distant terrain in overhead shots. If your GPU is unavailable, rendering continues on the CPU."]
  ]
 },
 '0.5.5':{
  date:'2026-12-14',title:["含水半砖、景深与光影导入","Waterlogged slabs, focus and shader settings"],
  items:[
   ["修复含水半砖、楼梯和栅栏的水面与遮挡。点人物跟焦，或点方块锁定焦点。","Fixed water and occlusion around slabs, stairs and fences. Track an actor or lock focus on a block."],
   ["支持读取光影 ZIP 中可识别的设置和 .cube 调色表。检查更新会同时查询官网和 GitHub。","Import supported settings from shader ZIPs and .cube color tables. Update checks now query both the site and GitHub."]
  ]
 },
 '0.5.4':{
  date:'2026-12-14',title:["3D 布景与动作编排","Stage a scene in 3D"],
  items:[
   ["新建工程可选 2D 或 3D。在存档里点方块放置角色、调镜头与日照，回到画布加字和蒙版。","Start in 2D or 3D. Place characters on blocks, adjust the camera and daylight, then add type and masks on the canvas."],
   ["加入动作编排、角色库、静态模型导入、创意工坊和 Ctrl+K 功能搜索。","Added a pose studio, a character library, static model import, the Workshop and Ctrl+K search."]
  ]
 },
 '0.5.3':{
  date:'2026-12-13',title:["多人模板与自由飞行","Group scenes and free flight"],
  items:[
   ["多人模板先显示可编辑画面，再后台精绘。移动一名角色时，其余角色可以复用已有渲染。","Group templates open with an editable preview. Other actors keep their cached renders while you move one."],
   ["存档取景增加自由飞行和慢速微调，加载中可以取消重选。","Fly through imported worlds, slow down for precise framing or cancel a world load."]
  ]
 },
 '0.5.2':{
  included:'0.5.3',title:["存档按需读取","Load nearby terrain first"],
  items:[
   ["先读取附近地形，跳过统计与进度文件。可从 8 × 8 区块开始取景，加载时能看进度或取消。","Preview a nearby 8 × 8 chunk area before expanding the view. Skip stats and advancements, follow progress or cancel the load."],
   ["本地验证版本，新增单卷 ZIP64 支持。","This local test build added support for single-volume ZIP64 archives."]
  ]
 },
 '0.5.1':{
  date:'2026-12-13',title:["原版材质、生物与分批导出","Vanilla textures, mobs and batch export"],
  items:[
   ["默认使用 Java 版 Vanilla 材质，加入 26 种可调动作的生物、粒子、披风和鞘翅。","Java Edition Vanilla textures became the default. Added 26 poseable mobs, particles, capes and elytra."],
   ["可保存动作和设计方案，左右对照画面，导出 WebP 或打包成 ZIP。","Save poses and variants, compare designs side by side and export WebP images or a ZIP bundle."]
  ]
 },
 '0.5.0':{
  date:'2026-12-13',title:["首个独立测试版","First standalone beta"],
  items:[
   ["从 1,275 张封面中选出 50 个构图。换皮肤、摆动作、调光，导入 Java 存档取景，再在本机导出 PNG 或 JPG。","Choose from 50 layouts based on 1,275 references. Change skins, pose characters, adjust lighting, frame a Java world and export a PNG or JPG locally."]
  ]
 }
});
