# AThumbNail 素材与软件许可说明

[MIT](LICENSE) 适用于项目贡献者编写的代码。第三方软件、建筑、图像、名称和商标仍按其各自的条款使用。AThumbNail 是独立的非官方创作工具，与 Mojang、Microsoft 或示例中提及的创作者没有隶属、赞助或背书关系。

## 平面参考与模板

50 个构图的名称、作者、视频地址与原图 SHA-256 见[选图表](docs/REFERENCES.md)。项目不附带这 50 张原封面。编辑器使用自绘的像素人物示意、前景 UI、动作和装备模型。部分背景以公开缩略图为输入进行生成式去除和补画，记录见[背景说明](docs/BACKGROUNDS.md)。这些参考画面与预览图不提供单独的 CC0 或商业使用授权。请根据用途确认素材许可，或替换为自己的背景、人物和资源包。

## 建筑蓝图

以下来源在收录时标注 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。打包的是结构蓝图，未包含原模组、数据包代码或执行指令。具体版本、文件名、输入及整理后的 SHA-256 见 [sources.json](editor/buildings/sources.json)。

- [Block Library](https://blocklibrary.net/guides/original-builds.html) · Block Library · 松木山舍、樱花庭院、苔石小桥
- [improved-pillager-outpost](https://modrinth.com/datapack/improved-pillager-outpost) · Sashiro · 前哨高塔、藤蔓遗塔
- [mysterious-structures](https://modrinth.com/datapack/mysterious-structures) · knutssongustafssonwilliam · 浮空实验室、村庄高屋
- [ethereal-structures](https://modrinth.com/datapack/ethereal-structures) · Starkye · 遗落神庙、残破瞭望台、荒原石拱门、云端石柱
- [captured-serenity](https://modrinth.com/datapack/captured-serenity) · Bro-Omg56977 · 秘境金字塔
- [cherry-blossom-grotto](https://modrinth.com/mod/cherry-blossom-grotto) · Dekunutter · 长城关楼、山中佛像、绯红鸟居
- [teleport-circles-henge-structure](https://modrinth.com/mod/teleport-circles-henge-structure) · stohun · 星环石阵

## 基础方块与可替换图像

基础方块图来自 OpenGameArt 上 ARoachIFoundOnMyPillow 发布的两个 CC0 材质合集。选取的图像保存在 [blocks.js](editor/assets/blocks.js)，另有由程序生成的纹理与颜色变化。内置资源包未打包游戏客户端。手动导入的皮肤、截图、存档及材质包归各自权利人所有。

- [16x16 Block Texture Set](https://opengameart.org/content/16x16-block-texture-set) · `blocks_2.zip` · SHA-256 `49560e2697cebd7019fec7fd9368120715fd796c88b66e403da3e870c4afa467`
- [16*16 Block Textures](https://opengameart.org/content/1616-block-textures) · `blocks_0.zip` · SHA-256 `5567742e52f451e465484f692cee62bbd50d49bd04d7929c4f82270d029411ea`

## 软件

- [fflate 0.8.2](https://github.com/101arrowz/fflate) 的浏览器组件随编辑器发布，采用 [MIT 许可](editor/vendor/fflate-LICENSE.txt)。
- Windows 版本使用 [Microsoft.Web.WebView2 1.0.4370.26](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4370.26) 的托管组件和 x64 加载器。SDK 的许可随可执行文件嵌入为 `WebView2-LICENSE.txt`。系统 WebView2 运行时由 Microsoft 单独提供。
- [Playwright Core](https://github.com/microsoft/playwright) 仅供开发与测试使用。发行包不包含 Node.js、Playwright 和 Chromium。

## 联网范围

编辑、导入已下载的文件和导出可以在本机完成。原图对照在本机没有对应文件时访问 YouTube 的缩略图服务器。按玩家名导入会将用户名或公开 UUID 发送给玩家资料及皮肤服务。检查更新由用户点击触发，使用 Amosgame 或 GitHub Releases。应用不需要登录，不会主动上传工程和世界文件。
