# AThumbNail 发布检查表

在 Windows x64 上使用 Node.js 18 或更高版本、PowerShell 7、.NET Framework 4.x 编译器和 Chrome。使用 Edge 时，先在当前 PowerShell 会话中运行 `$env:CHROME_CHANNEL='msedge'`。桌面版运行需要 WebView2 Evergreen。

## 版本和素材

- 同步 `package.json`、`package-lock.json`、`editor/updater.js`、Windows 程序集、清单和网站中的版本。将变更写到 `docs/releases/版本号.md`，标题后的第一段用于程序内更新说明，最多 700 个字符。
- 检查 [参考图索引](REFERENCES.md) 和 [素材说明](../THIRD_PARTY.md)。原始封面、客户端 JAR、玩家本地资源包和私有校样均留在本机。
- 在项目根目录安装依赖并运行测试。首次运行需要联网获取并校验纹理和皮肤。测试缓存位于 `dist/test-cache`。已有本机资源时可设置 `ATHUMBNAIL_RESOURCES`，文件命名与校验方式见 [vanilla-cache.cjs](../tools/vanilla-cache.cjs)。

```powershell
npm ci
npm test
npm run test:windows
```

编辑器测试按组运行，也可以用 `npm run test:editor`、`npm run test:world` 和 `npm run test:workshop` 分别执行。工坊的发帖与点赞流程采用本地模拟，不会向真实账户提交内容。Windows 测试只操作隔离的注册表子键与临时目录。要额外核对半砖和楼梯的全部模型状态，请在 `ATHUMBNAIL_RESOURCES` 中提供 `vanilla-1.21.11.jar`、`vanilla-26.2.jar` 和 `vanilla-26.3.jar`。缺少客户端时，合成存档与几何回归仍会执行。

## 检查画面

修改背景时先运行 `npm run shots -- --photos`。更改模板或渲染器后运行以下命令，核对 `dist/proof` 内的 50 张校样，检查手持位置、脚底、遮挡、角色朝向和远景。默认预览应当能在没有第三方资源包的情况下生成。

```powershell
npm run shots -- --proof
npm run shots -- --studies
```

如果本机有匹配的参考图 ZIP 和可用的 Hoplite 资源包，可以额外执行以下步骤。把示例路径换成本机文件。资源包校样单独存入 `dist/model-proof`，对照页 `dist/AThumbNail-50-review.html` 仅供本机使用。没有资源包时可省去第一条并移除第二条的 `--models`。

```powershell
node tools/render-gallery.cjs --proof "--models=path/to/local-pack.zip"
node tools/compare.cjs "path/to/references.zip" --full --models
```

如果需要反复切换模板，使用 `--linked` 创建按需加载的对照页。

```powershell
node tools/compare.cjs "path/to/references.zip" --linked --models
```

打开 `dist/AThumbNail-50-quick.html`。请保留同目录的 `proof-reference`、`proof` 以及使用本地模型时的 `model-proof` 文件夹。没有本地资源包时可以去掉 `--models`。两种对照页都支持在地址末尾加 `#T031` 定位模板。存在模型校样时，题材列表会多出 Hoplite 筛选项，可以在原图、Vanilla 和本地模型间两两对照。按左右方向键换图，按 Esc 退出拖动对照。对照页及其图片只保留在本机。

## 构建和试用

```powershell
npm run build:windows
npm run release
npm run test:package
npm run site
npm run test:site
pwsh.exe -NoProfile -File tools/pack-web.ps1
```

1. 确认 `dist/release.json` 里的文件名、文件长度和 SHA-256 都对应本次 EXE。构建后改过程序或打包内容时重新构建并核对内嵌资源与部署压缩包。
2. 用独立的测试配置启动 EXE，检查首次获取素材、重启、保存和打开工程、PNG 导出与多方案 ZIP。手动载入本机模型，测试撤销、恢复原版、重新打开和缺包提醒。
3. 本地预览网站可运行 `node tools/preview.cjs --site`，访问 [下载页](http://127.0.0.1:4174/athumbnail/)。核对安装说明、模板筛选、语言和下载链接。

## 发布和验证

- 在对应的 Git 提交上创建版本标签和 GitHub Release。仅上传本次生成的 EXE、同名 `.sha256`、`release.json` 和经过检查的公开站点包。逐项核对远端文件大小及摘要后再发布。
- `tools/pack-web.ps1` 只打包本次构建的白名单资源、首页入口和 `tools/deploy-amos.py`。勿直接打包整个 `dist`。上线前核对清单和站点包摘要，保留上一版回退入口。
- 上线后使用下列命令检查官网，从旧版「检查更新」下载文件并比对摘要，再启动新版本确认更新状态。验证 Amosgame 首页保留其他项目。

```powershell
$env:ATHUMBNAIL_SITE='https://amosgame.com/athumbnail/'
npm run test:site
Remove-Item Env:ATHUMBNAIL_SITE
```
