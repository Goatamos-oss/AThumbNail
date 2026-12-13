<p align="center"><img src="editor/icon.svg" width="72" height="72" alt="AThumbNail"></p>
<h1 align="center">AThumbNail</h1>
<p align="center">在本机制作 Minecraft 视频封面 · 免费测试版</p>

[下载 Windows x64 版](https://github.com/Goatamos-oss/AThumbNail/releases/latest) · [50 张参考封面](docs/REFERENCES.md) · [素材与许可](THIRD_PARTY.md) · [反馈问题](https://github.com/Goatamos-oss/AThumbNail/issues)

![AThumbNail 编辑器](docs/editor.png)

AThumbNail 是独立的开源静态封面编辑器。挑选一个喜欢的构图，换上自己的皮肤、场景和道具，调整光源，导出图片。无需账号或激活码。

## 开始制作

1. 下载最新发布页中的 `AThumbNail-版本号-win-x64.exe`，双击打开。系统需要 [WebView2 Evergreen 运行时](https://developer.microsoft.com/microsoft-edge/webview2/)。当前测试版没有 Windows 代码签名，发布页同时提供 SHA-256 校验文件。
2. 在「选模板」中按频道、编号或题材搜索。50 个模板来自 1,275 张公开视频封面的人工筛选，每个都能编辑。点击作者名可查看原视频和拆分思路。点击「原封面」可拖动分隔线比较。
3. 「换背景」提供 69 个画面，包括 16 份标有 CC0 的建筑结构和 9 幅自然地形。也可以导入截图、Java 版存档或结构文件，在取景器中调节相机与日照。普通替换会保留人物和元素的画布位置。
4. 「人物」支持玩家名、PNG 皮肤、镜像动作、关节微调、双手道具、盔甲和纹饰材质。选择人群可以修改队形、衣装、两翼高度、消失点和朝向目标。
5. 「加元素」里有站脚平台、生命值、背包、名牌和箭头等。平台宽度和长度分别按格调整，拖动站脚点可以移动人物，按住 Shift 对齐格子中心。「光影效果」单独控制主光、阴影、泛光和氛围。
6. 通过「工程」保存可移植的 `.athumb` 文件。通过「导出封面」保存 PNG 或 JPG，也可以只导出背景、人物或元素。

**更新**　点击右上角「检查更新」。有新版本时，可选择下载到本机。程序会核对发布清单、文件长度和 SHA-256，然后显示另存为窗口。保存好工程，退出旧版再运行新文件。不会自动启动或静默覆盖程序。

**离线使用**　内置模板和渲染均可离线工作。按名查询皮肤、联网查看原封面和检查更新需要网络。原图可以通过作者按钮导入本机的 JPG 或 ZIP，文件名采用 `F056.jpg` 或 `F056_视频ID.jpg`，内容需要匹配采样时的 SHA-256。原图不会嵌入工程或导出图片。

## 参考与限制

| 分类 | 数量 | 可编辑的重点 |
| --- | ---: | --- |
| PVP 对决 | 10 | 双人、分屏边界、双色打光、名牌与装备 |
| 军团阵列 | 10 | 人群透视、两翼、队列、服装和朝向 |
| 建筑探索 | 10 | 远景、前景落脚点、镜头与侧光 |
| 人物剧情 | 10 | 同伴站位、动作、遮挡与构图 |
| 挑战对比 | 10 | 生命值、物品栏、文字、箭头和时间对比 |

原图来源、作者和视频地址见[选图表](docs/REFERENCES.md)。预览图用实际渲染器生成。人物使用可替换的示意皮肤，部分被遮住的背景经过[生成式补画](docs/BACKGROUNDS.md)，局部造型、光照和像素与原作有差异。参考图和频道素材没有随代码取得商业授权。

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
npm run shots -- --proof
npm run shots -- --photos
```

预览重建会调用与最终导出相同的渲染器，`--proof` 还会在 `dist/proof` 写出 1280 × 720 校样和五组联系表。已提交应用所需的全部背景缓存，构建不需要下载原始视频或参考图片。

在 Windows x64 上通过 PowerShell 运行以下命令。脚本使用系统的 .NET Framework 4.x 编译器，并校验固定版本的 WebView2 SDK。输出位于 `dist/`。

```powershell
.\windows\build.ps1
```

- `editor/references.js` 记录样本，`templates.js`、`staging.js` 和 `night.js` 设置场景。
- `editor/rig.js`、`held.js`、`lighting.js` 和 `compose.js` 处理人物、道具、阴影与图层。
- `editor/world-import.js`、`volume.js` 和 `viewfinder.js` 读取本地世界并渲染取景。
- `editor/updater.js` 只在用户操作时检查新版本。发布清单提供版本号、文件名、字节数与 SHA-256。

## 许可

项目代码按 [MIT](LICENSE) 分发。建筑、基础材质、第三方组件和参考素材分别见[许可说明](THIRD_PARTY.md)。本工具与 Mojang 或 Microsoft 无关联，未获得其认可。

AThumbNail is an independent, local-first thumbnail editor. The Windows beta is free. This is an unofficial Minecraft project, not approved by or associated with Mojang or Microsoft.
