<p align="center"><img src="editor/icon.svg" width="72" height="72" alt="AThumbNail"></p>
<h1 align="center">AThumbNail</h1>
<p align="center">在本机制作 Minecraft 视频封面 · 免费测试版</p>

[下载 Windows x64 最新版](https://github.com/Goatamos-oss/AThumbNail/releases/latest) · [官网](https://amosgame.com/athumbnail/) · [新版变化](docs/releases/0.6.4.md) · [12 张构图对照](https://amosgame.com/athumbnail/#pvp) · [历史版本](https://amosgame.com/athumbnail/#history) · [Amos 的哔哩哔哩](https://space.bilibili.com/495398077) · [光影与对焦](docs/LOOKS.md) · [创意工坊](docs/WORKSHOP.md) · [50 张参考封面](docs/REFERENCES.md) · [素材与许可](THIRD_PARTY.md) · [反馈问题](https://github.com/Goatamos-oss/AThumbNail/issues)

![AThumbNail 编辑器](docs/editor.png)

AThumbNail 是独立的开源静态封面编辑器。挑选一个喜欢的构图，换上自己的皮肤、场景和道具，调整光源，导出图片。无需账号或激活码。

## 开始制作

1. 在 [GitHub 发布页](https://github.com/Goatamos-oss/AThumbNail/releases/latest)下载 `AThumbNail-版本号-win-x64.exe`，双击打开。系统需要 [WebView2 Evergreen 运行时](https://developer.microsoft.com/microsoft-edge/webview2/)。当前测试版没有 Windows 代码签名，发布页同时提供 SHA-256 校验文件。首次运行需联网准备 Vanilla 材质和玩家皮肤。
2. 新建时选「2D 画布」或「3D 布景」。两边都有 **找功能**，按 Ctrl+K 搜「换天」「半砖」「动作」「字体」「蒙版」「对焦」「导入光影」「显卡加速」即可打开。
3. 想从现成构图开始，选「2D 画布」。50 个主模板从 1,275 条样本中选出。另有 DO005、DO017 两个 PvP 构图，可在「选模板 → 封面参考库」里找到。扩展索引有 2,814 条。先选好背景时，点「保留背景」套用构图。只想增加人物和元素时，选「叠加前景」。原图仅作对照，点「原封面」可拖动分隔线比较。
4. 想在游戏世界里自由取景，选「3D 布景」。有 16 份来源标注为 CC0 的建筑和 9 种自然地形，也可以导入自己的 Java 世界 ZIP。左键点方块放角色、动物或道具。在「光影」选原版或增强，在「天空」改云、天气、太阳和月相。回到 2D 继续后期，想换机位时点「重新取景」。
5. 「角色」有 9 个原版默认角色、43 份玩家皮肤记录、52 个角色动作和 91 个生物条目（Vanilla 26.2 / 26.3）。支持玩家名查询、皮肤 PNG、镜像、双手道具、披风、鞘翅、盔甲和纹饰。打开「动作编排」直接拖关节摆姿势，按 G 自由移动部位，按 R 旋转。可以保存动作，也能把角色搭配保存到本机。人群可以修改队形、两翼高度、消失点与朝向目标。
6. 「素材库」支持 2D 和 3D 分类、拼音和模糊搜索。可以同时试写 24 种像素字，或加名牌、生命值、站脚平台与箭头。选平台可按格改长宽，拖动站脚点移动人物，按住 Shift 对齐格子中心。主光、阴影、泛光和粒子在「光影效果」中单独调整。部分效果可以跟随一只手或两个物件的中点。「进阶设置」提供钢笔蒙版、镂空与羽化。
7. 在「我的方案」中保存可编辑版本，拖动分隔线比较，勾选多张可导出 ZIP。Ctrl+S 另存 `.athumb` 工程。导出封面支持 720p 到 4K 的 PNG、JPG、WebP，后两种可以限制每张的文件大小。也可以单独导出背景，或把人物、人群、元素保存成透明 PNG。

[查看 3D 布景](docs/guide/scene.png) · [人群布阵](docs/guide/crowd.png) · [动作编排](docs/guide/pose.png) · [生物动作](docs/guide/mob.png) · [像素字体](docs/guide/vault.png)

### 一张多人封面怎么做

1. 打开「3D 布景」，在「人群」里选方阵，沿地面对角线拖出队伍。遇到台阶、半砖或桥面，队员会跟随地形。按住 Alt 涂掉多余的人，Ctrl+Z 撤销上一笔。
2. 新建第二队，在「朝向」里选「面向另一队」，点「让两队互相面向」。切换镜头，队伍仍然面对彼此。每个场景最多 8 队，共 1,600 名队员。可以把前排的队员独立成角色，给他单独摆动作。
3. 想在天上加一只幻翼，在「生物」里选「飞行生物」。放好后按 P，选翅膀关节，勾选左右联动。姿势可以保存在本机，下一张封面继续用。
4. 拖动横向时钟选日照，在「天空」调整体积云。通过「工程设置」修改画幅和取景范围。回到 2D 后添加标题和名牌，打开缩略图预览，检查小图能否看清人物。

**桌面与打开方式**　首次启动会在当前用户的应用目录保留一份程序、创建桌面快捷方式并注册 `.athumb`。已有默认应用时，Windows 可能需要你手动选择。可在「工程 → 桌面与打开方式」修复或移除集成，使用 `--portable` 启动可跳过。程序不会接管 PNG、ZIP 或其他应用的工程类型。

**创意工坊**　浏览、收藏、套用免登录，投稿、点赞和公开举报在 GitHub 上完成。可以分享模板、动作、角色、文字样式、方块、物品、模型与盔甲材质。分享前请检查预览、权限和个人信息。详见[工坊说明](docs/WORKSHOP.md)。

**导入模组模型**　在 3D 布景左下角或「加元素 → 3D 对象」打开「导入模组模型」。选择本地 JAR，预览后再放入画面。支持一部分带长方体的 Java 方块和物品模型、GeckoLib 静态几何及像素物品。可手动重选贴图。不会执行 JAR 内的程序。特殊渲染、动画变形和代码生成几何不受支持。选中的自定义图集和几何会存入本地工程，分享工程前请确认许可。

### 试用 Hoplite 外观

在「选模板」里搜索 `Hoplite`。选择 T046、T085 或 T094，点击「匹配 Hoplite 道具」。也可以从任意人物的「装备」进入「本地模型」，给左手和右手分别选择物品。

1. Windows 版可点击「读取本机 Hoplite」。使用其他启动器时，展开「使用其他启动器，或找不到缓存？」并选择对应游戏目录的 `downloads` 或 `server-resource-packs` 文件夹。已有资源包也可以直接选择 ZIP。
2. 点击「套用到模板」。查看「立体模型」或「像素加厚」标记，按需调节大小、角度与位置。可以关闭自动套用，或者点击「还原原版道具」保留其他编辑。
3. 本地模型包不会随工程传输。换电脑后，重新选择相应的包即可恢复手持参数。也可以直接使用模板的 Vanilla 配置。

T046 的三件道具按参考图选配，右侧紫色道具受遮挡，用 Ender Bow 近似。模板没有附带服务器资源包。详见[素材来源](THIRD_PARTY.md)。

**更新**　点击右上角「检查更新」，同时查询官网和 GitHub Releases，从有效清单中选择较新版本。有新版本时，可选择下载到本机。程序会核对发布清单、文件长度和 SHA-256，然后显示另存为窗口。保存好工程，退出旧版再运行新文件。下载后不会自动运行新程序。新版本首次启动会更新本机快捷方式指向的副本。

**离线使用**　首次加载成功后，已缓存的素材可离线编辑。默认材质为 Vanilla 26.2，可切换 26.3 和 1.21.11。获取失败时可从本机对应版本的 Java 客户端 JAR 读取，或换用自己上传的皮肤。按名查询皮肤、联网查看原封面和检查更新需要网络。原图可以通过作者按钮导入本机的 JPG 或 ZIP，文件名采用 `F056.jpg` 或 `F056_视频ID.jpg`，内容需要匹配采样时的 SHA-256。原图不会嵌入工程或导出图片。

## 参考与限制

| 分类 | 数量 | 可编辑的重点 |
| --- | ---: | --- |
| PVP 对决 | 10 | 双人、分屏边界、双色打光、名牌与装备 |
| 军团阵列 | 10 | 人群透视、两翼、队列、服装和朝向 |
| 建筑探索 | 10 | 远景、前景落脚点、镜头与侧光 |
| 人物剧情 | 10 | 同伴站位、动作、遮挡与构图 |
| 挑战对比 | 10 | 生命值、物品栏、文字、箭头和时间对比 |

原图来源、作者和视频地址见[选图表](docs/REFERENCES.md)。预览图用实际渲染器生成。玩家外观来自 Java 账号皮肤快照，可能与拍摄时不同。部分被遮住的背景经过[生成式补画](docs/BACKGROUNDS.md)，局部造型、光照和像素与原作有差异。参考图和频道素材没有随代码取得商业授权。

**导入世界**　先退出世界，在 `.minecraft/saves` 找到含 `level.dat` 和 `region` 的文件夹。把该世界压缩为 ZIP，在「3D 布景」选择或直接拖入压缩包。存档入口只接受 ZIP，不需要上传。可以先选 8 × 8 区块，再按需切到 12 × 12 或 16 × 16。

**取景与调光**　按住右键拖动转头，WASD 平移，空格上升，Ctrl 下降，Shift 微调。习惯 Shift 下降时可在「键位设置」切换。镜头灵敏度、移动速度和滚轮速度都能调。光影页右键转光，AD 调方位，WS 调高度，滚轮调曝光。在画面下方选择移动预览的清晰度。自动模式会按这台电脑的实际绘制速度调整，也可以锁定完整、1/2 或 1/4。

**显卡加速**　默认开启自动选择。第一次打开世界时，可以先用 CPU 取景。看到「GPU 加速」后再转动镜头，显卡会在支持的场景中一起绘制地形、角色和人群。遇到不兼容、资源超限或显卡中断，会回到 CPU。想手动关闭时按 Ctrl+K，搜「显卡加速」并选「仅 CPU」。移动中的光照、景深、材质细节和阴影采用近似效果。使用局部点光、角色蒙版或消散效果时，可能切换到兼容预览。停下后恢复完整预览，PNG 和工程使用精绘结果。

**对焦**　点实时画面上方的「对焦」，点角色跟焦，或点方块锁定空间位置。「取景 → 景深」可以调虚化强度，也可以手动输入距离。默认保持全清晰，光影包明确启用景深时可跟随包内设置。2D 前景文字保持清晰。

**导入光影**　点「光影 → 导入光影」，可试用本地光影 ZIP、同名 `.zip.txt` 中支持的设置或独立的三维 `.cube` 调色表。左右拖动对照，调节强度后应用。ZIP 的效果由编辑器近似渲染，无法运行完整的 Iris 或 OptiFine 管线。见[图解与限制](docs/LOOKS.md)。

**站位与遮挡**　布景会保留角色与方块的空间关系。手工添加的方块可以在「方块形状」里选整块、下半砖或上半砖。启用邻格放置后可点已有方块的表面继续搭建。再选人物点击顶面，拖动方块时人物会跟随。悬空物体的地面投影在视野外时，可以直接拖物体。在 2D 画布里手动移动或缩放已定位的角色会解除站位，其他角色可继续跟随机位。

多人模板会先显示可编辑预览，随后在后台精绘。人物可以单独编辑，导出封面时使用完整画质，进度窗口内可以停止导出。

**导入存档**　使用近期的 Java 版世界 ZIP。取景时可以点楼梯的高低踏面。下半砖和头顶的上半砖之间若留出两格，普通身高的角色可以站入。含水方块会保留水面和露出的实体。遇到床、箱子、告示牌、铁轨、花盆和水草等模型，编辑器会读取当前版本的方块状态和本机贴图。箱子按闭合状态展示，告示牌不读取文字。

**画面细节**　原版模型加载较慢时会先显示简化外形，模型到齐后会保留镜头和站位自动刷新。断网恢复后可点「重试方块模型」。优先读取存档内的光照。没有天空光数据时，编辑器会估算树荫和屋檐下的亮度，转动镜头时复用结果。低配电脑与大型存档会减少并行线程。

部分方块和光照仍有简化。旧版数字方块 ID、LZ4 压缩区块、基岩版世界以及部分模组方块暂不支持。工程保存当次图像、站位、遮挡深度和机位参数。重启后继续漫游时，请重新选择同一份世界 ZIP。建议定期另存工程，避免浏览器或系统清理本机草稿。

## 开发与构建

源码直接运行，无需前端打包。双击 [editor/index.html](editor/index.html) 或使用 Node.js 18+ 在本机启动。

```sh
npm ci
npm start
```

打开 [本地编辑器](http://127.0.0.1:4173/)，可以在地址末尾加 `#SH030` 指定模板。测试和预览重建默认使用本机 Chrome，如用 Edge 请把环境变量 `CHROME_CHANNEL` 设为 `msedge`。

```sh
npm test
npm run shots -- --photos
npm run shots -- --proof
npm run shots -- --studies
```

预览重建会调用与最终导出相同的渲染器，`--proof` 还会在 `dist/proof` 写出 1280 × 720 校样和五组联系表。已提交渲染所需的背景，构建不需要下载原始视频或参考图片。`npm test` 首次运行会从官方地址读取并校验纹理和皮肤，缓存到 `dist/test-cache`。本机有已校验的 50 张参考图 ZIP 时，可用 `npm run compare -- 文件路径.zip --full` 生成仅供本地检查的对照页。

在 Windows x64 上安装 PowerShell 7 后运行以下命令。脚本使用系统的 .NET Framework 4.x 编译器，并校验固定版本的 WebView2 SDK。输出位于 `dist/`。

```powershell
npm run test:windows
npm run build:windows
npm run release
npm run test:package
npm run site
npm run test:site
```

网站输出在 `dist/amosgame/athumbnail/`，本地预览可用 `node tools/preview.cjs --site`。打包与回归测试见[发布检查表](docs/RELEASE.md)。

- `editor/references.js` 记录样本，`templates.js`、`staging.js` 和 `night.js` 设置场景。
- `editor/rig.js`、`held.js`、`mobs.js`、`mob-models.js`、`lighting.js` 和 `compose.js` 处理人物、道具、阴影与图层。
- `editor/model-pack.js`、`mod-import.js` 和 `model-controls.js` 解析本地模型并管理模板匹配。
- `editor/workspace.js`、`scene-stage.js`、`finder-stage.js` 处理 3D 站位、镜头投影与逐像素遮挡。
- `editor/pose-studio.js`、`pose-viewport.js`、`mob-studio.js` 和 `mob-rig.js` 实现角色与生物的动作编排。`advanced.js` 和 `pen.js` 提供钢笔蒙版。
- `editor/workshop-data.js`、`workshop-use.js` 和 `workshop-ui.js` 负责工坊数据验证与套用。
- `editor/world-import.js`、`volume.js` 和 `viewfinder.js` 读取本地世界并渲染取景。`navigation-renderer.js` 和 `navigation-shader.js` 负责移动时的地形预览，`navigation-mesh.js` 和 `navigation-pass.js` 负责角色、深度与后期合成。
- `editor/variants.js`、`project.js` 和 `export.js` 管理本机方案、工程和批量导出。
- `editor/updater.js` 只在用户操作时检查新版本。发布清单提供版本号、文件名、字节数与 SHA-256。

## 许可

项目代码按 [MIT](LICENSE) 分发。建筑、基础材质、第三方组件和参考素材分别见[许可说明](THIRD_PARTY.md)。本工具与 Mojang 或 Microsoft 无关联，未获得其认可。

AThumbNail is an independent, local-first thumbnail editor. The Windows beta is free. This is an unofficial Minecraft project, not approved by or associated with Mojang or Microsoft.
