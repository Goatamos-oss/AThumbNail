<p align="center"><img src="editor/icon.svg" width="72" height="72" alt="AThumbNail"></p>
<h1 align="center">AThumbNail</h1>
<p align="center">在本机制作 Minecraft 视频封面 · 免费测试版</p>

[下载 Windows x64 版](https://amosgame.com/athumbnail/#download) · [GitHub 备用下载](https://github.com/Goatamos-oss/AThumbNail/releases/latest) · [新版变化](docs/releases/0.5.3.md) · [50 张参考封面](docs/REFERENCES.md) · [素材与许可](THIRD_PARTY.md) · [反馈问题](https://github.com/Goatamos-oss/AThumbNail/issues)

![AThumbNail 编辑器](docs/editor.png)

AThumbNail 是独立的开源静态封面编辑器。挑选一个喜欢的构图，换上自己的皮肤、场景和道具，调整光源，导出图片。无需账号或激活码。

## 开始制作

1. 在[官网](https://amosgame.com/athumbnail/)或发布页下载 `AThumbNail-版本号-win-x64.exe`，双击打开。系统需要 [WebView2 Evergreen 运行时](https://developer.microsoft.com/microsoft-edge/webview2/)。当前测试版没有 Windows 代码签名，发布页同时提供 SHA-256 校验文件。首次运行需联网准备 Vanilla 材质和玩家皮肤。
2. 在「选模板」中按频道、编号或题材搜索。50 个模板来自 1,275 张公开视频封面的人工筛选，每个都能编辑。点击作者名可查看原视频和拆分思路。点击「原封面」可拖动分隔线比较。用星标收藏常用模板，勾选「换模板时保留主角皮肤」可沿用主角外观。
3. 「换背景」提供 69 个画面，包括 16 份标有 CC0 的建筑结构和 9 幅自然地形。也可以导入截图、Java 版存档或结构文件，在取景器中调节相机与日照。普通替换会保留人物和元素的画布位置。
4. 「人物」支持 9 个原版默认角色、43 份玩家皮肤记录、按玩家名查询和导入 PNG。挑选 51 个动作之一，镜像或微调关节，换上双手道具、披风、鞘翅、盔甲和纹饰。可以保存自定义动作，或单独套用上半身和腿部动作。选择人群可以修改队形、衣装、两翼高度、消失点和朝向目标。
5. 「加元素」提供 26 种生物、站脚平台、生命值、背包、名牌和箭头等。选择苦力怕可定格爆炸前的闪白。平台宽度和长度分别按格调整，拖动站脚点可以移动人物，按住 Shift 对齐格子中心。按 L 锁定画布操作。主光、阴影、泛光和原版粒子可在「光影效果」中单独调整。
6. 在「我的方案」中保存多个可编辑的本机版本，拖动分隔线比较画面，勾选多张可导出 ZIP。通过「工程」另存 `.athumb` 文件用于备份或传输。
7. 「导出封面」提供 720p 到 4K 的 PNG、JPG、WebP，后两种可以限制每张的文件大小。也可以只导出背景，或把人物、人群、元素保存为透明 PNG。

### 试用 Hoplite 外观

在「选模板」里搜索 `Hoplite`。选择 T046、T085 或 T094，点击「匹配 Hoplite 道具」。也可以从任意人物的「装备」进入「本地模型」，给左手和右手分别选择物品。

1. Windows 版可点击「读取本机 Hoplite」。使用其他启动器时，展开「使用其他启动器，或找不到缓存？」并选择对应游戏目录的 `downloads` 或 `server-resource-packs` 文件夹。已有资源包也可以直接选择 ZIP。
2. 点击「套用到模板」。查看「立体模型」或「像素加厚」标记，按需调节大小、角度与位置。可以关闭自动套用，或者点击「还原原版道具」保留其他编辑。
3. 本地模型包不会随工程传输。换电脑后，重新选择相应的包即可恢复手持参数。也可以直接使用模板的 Vanilla 配置。

T046 的三件道具按参考图选配，右侧紫色道具受遮挡，用 Ender Bow 近似。模板没有附带服务器资源包。详见[素材来源](THIRD_PARTY.md)。

**更新**　点击右上角「检查更新」。有新版本时，可选择下载到本机。程序会核对发布清单、文件长度和 SHA-256，然后显示另存为窗口。保存好工程，退出旧版再运行新文件。不会自动启动或静默覆盖程序。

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

将含 `level.dat` 的世界文件夹拖入编辑器，或在「换背景 → 存档取景」里打开文件夹、ZIP 或 .mca。大型地图可以先选「8 × 8 区块 · 快速」，再按需切到 12 × 12 或 16 × 16。支持取消读取。目录选择器只申请读取权限，旧运行时可用「兼容选择」。

取景器支持在已加载区域内自由移动。按住右键拖动转头，WASD 平移，空格上升，Ctrl 下降，按住 Shift 微调。左键拖动回到环绕取景。重新定位时可输入其他区块坐标。

多人模板会先显示可编辑预览，随后在后台精绘。人物可以单独编辑，导出封面时使用完整画质，进度窗口内可以停止导出。

存档取景适合近期 Java 版世界，使用简化的方块模型和本地光照。旧版数字方块 ID、LZ4 压缩区块、基岩版世界以及部分模组方块暂不支持。工程会保存当次取景的图像，重新漫游时需要原存档。建议定期另存工程，避免浏览器或系统清理本机草稿。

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
```

预览重建会调用与最终导出相同的渲染器，`--proof` 还会在 `dist/proof` 写出 1280 × 720 校样和五组联系表。已提交渲染所需的背景，构建不需要下载原始视频或参考图片。`npm test` 首次运行会从官方地址读取并校验纹理和皮肤，缓存到 `dist/test-cache`。本机有已校验的 50 张参考图 ZIP 时，可用 `npm run compare -- 文件路径.zip --full` 生成仅供本地检查的对照页。

在 Windows x64 上安装 PowerShell 7 后运行以下命令。脚本使用系统的 .NET Framework 4.x 编译器，并校验固定版本的 WebView2 SDK。输出位于 `dist/`。

```powershell
npm run build:windows
npm run release
npm run site
npm run test:site
```

网站输出在 `dist/amosgame/athumbnail/`，本地预览可用 `node tools/preview.cjs --site`。打包与回归测试见[发布检查表](docs/RELEASE.md)。

- `editor/references.js` 记录样本，`templates.js`、`staging.js` 和 `night.js` 设置场景。
- `editor/rig.js`、`held.js`、`mobs.js`、`mob-models.js`、`lighting.js` 和 `compose.js` 处理人物、道具、阴影与图层。
- `editor/model-pack.js` 和 `model-controls.js` 解析本地模型并管理模板匹配。
- `editor/world-import.js`、`volume.js` 和 `viewfinder.js` 读取本地世界并渲染取景。
- `editor/variants.js`、`project.js` 和 `export.js` 管理本机方案、工程和批量导出。
- `editor/updater.js` 只在用户操作时检查新版本。发布清单提供版本号、文件名、字节数与 SHA-256。

## 许可

项目代码按 [MIT](LICENSE) 分发。建筑、基础材质、第三方组件和参考素材分别见[许可说明](THIRD_PARTY.md)。本工具与 Mojang 或 Microsoft 无关联，未获得其认可。

AThumbNail is an independent, local-first thumbnail editor. The Windows beta is free. This is an unofficial Minecraft project, not approved by or associated with Mojang or Microsoft.
