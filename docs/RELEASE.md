# AThumbNail 发布检查表

在 Windows x64 上使用 Node.js 18 或更高版本、PowerShell 7、.NET Framework 4.x 编译器和 Chrome。使用 Edge 时，先在当前 PowerShell 会话中运行 `$env:CHROME_CHANNEL='msedge'`。桌面版运行需要 WebView2 Evergreen。

## 版本和素材

- 同步 `package.json`、`package-lock.json`、`editor/updater.js`、Windows 程序集、清单和网站中的版本。用 `package.json` 的 `windowsRevision`、`editor/updater.js` 的 `C.windowsRevision` 及程序集、清单的第四段标记 Windows 修订号。新版本从 0 开始。将变更写到 `docs/releases/版本号.md`，标题后的第一段用于程序内更新说明，最多 700 个字符。
- 在 `editor/releases.js` 追加中英双语标题、摘要和发布日期。只合入后续版本的改动填写 `included`，不为它单独挂下载链接。构建时从 `release.json` 读取主推版本，旧记录自动进入历史。桌面端在每个版本或修订首次成功启动时显示同一份公告，网页版仅手动查看。核对换装演示、面板截图和发布版本一致。
- 检查 [参考图索引](REFERENCES.md) 和 [素材说明](../THIRD_PARTY.md)。原始封面、客户端 JAR、玩家本地资源包和私有校样均留在本机。
- 在项目根目录安装依赖并运行测试。首次运行需要联网获取并校验纹理和皮肤。测试缓存位于 `dist/test-cache`。已有本机资源时可设置 `ATHUMBNAIL_RESOURCES`，文件命名与校验方式见 [vanilla-cache.cjs](../tools/vanilla-cache.cjs)。

```powershell
npm ci
npm test
npm run test:windows
```

编辑器测试按组运行，也可以用 `npm run test:editor`、`npm run test:world` 和 `npm run test:workshop` 分别执行。工坊的发帖与点赞流程采用本地模拟，不会向真实账户提交内容。Windows 测试只操作隔离的注册表子键与临时目录。要额外核对半砖和楼梯的全部模型状态，请在 `ATHUMBNAIL_RESOURCES` 中提供 `vanilla-1.21.11.jar`、`vanilla-26.2.jar` 和 `vanilla-26.3.jar`。缺少客户端时，合成存档与几何回归仍会执行。

### 复现方块与落脚测试

运行 `node tools/block-study.cjs` 生成 `dist/AThumbNail-block-study.zip`。这是 64 个合成区块，只供本编辑器测试取景。用「3D 布景」打开 ZIP，在「玩家视角」检查以下位置。

- 玩家 X 为 64，恰好在区块边界。应保留原始视角，向南俯视 18 度。面前的下半砖、上半砖和双半砖依次落在 Y 65.5、66、66。
- 向前检查石英楼梯的直梯与内外角。到 X 64、Z 38 附近检查差半格净高的两组顶板。普通角色应能站入两格高的第一组。
- 到 X 40、Z 62 附近比较含水和干燥台阶。到 X 64、Z 92 检查床头、箱盖、双箱两个外侧和铁轨。X 87、Z 64 一带有花盆、作物和不同信号强度的红石线。
- `tests/slab-scene.cjs` 用 ZIP 文件选择器载入样例，通过鼠标在三种半砖上分别放一个角色。测试会校验 3D 导出、2D、重开工程和重新连接存档后的画面，以及转动镜头后的落脚坐标。
- `tests/model-refresh.cjs` 模拟模型延迟和掉线后的重试。`tests/sky-field.cjs` 检查缺少天空光的情况。`tests/furniture.cjs` 对三版原版材质执行射线与像素检查。`tests/ray-pool.cjs` 比对并行与单线程颜色和深度。`tests/looks.cjs` 与 `tests/focus.cjs` 对照预览、工程重开及导出。

### 复现移动预览测试

运行 `npm run bench:capture` 测量同一机位连续导出 1080p PNG 的耗时。测试在无界面 Chromium 中模拟 Windows 桌面桥和高内存档，按关闭、开启、开启、关闭的顺序各导出五种角色朝向。每轮首张单列，后四张取中位数比较。测试逐张核对两种模式的 PNG 摘要，并确认切换朝向确实改变了成片。结果反映固定机位下的重复出图速度，镜头帧率由下方的移动测试单独测量。

运行 `node tests/navigation.cjs`，覆盖有水半砖、楼梯、透明方块、雨雪、高空及世界边缘、材质更换、并行人物、设备中断和 CPU 回退。没有硬件 WebGL 2 时仍会运行兼容模式和交互检查。在带显卡的发布机上先设 `$env:ATH_REQUIRE_GPU='1'`，显卡未实际启用会导致测试失败。

运行 `npm run bench:3d` 在「樱之原野」以同一条轨迹连续转动镜头。脚本在 1480 × 910 窗口内按时间发送指针输入，记录完成合成的画布帧、真实像素宽度、帧间隔和恢复精绘的耗时。默认每档跑两轮，每轮 3.2 秒。JSON 存入 `dist/proof/<版本>/navigation.json`。

运行 `npm run bench:3d -- --study` 可以单独测存档取景。它通过文件选择器导入 64 个合成区块，在下半砖、上半砖和双半砖上各放一名角色，验证三人的落脚坐标后再转动镜头。报告写入 `navigation-study.json`。两个场景都可以加 `--cpu` 单测兼容模式，报告文件名会加上 `-cpu`。

本机有旧版本提交且两版使用同一套场景资源时，可以运行 `npm run bench:3d -- --compare=52286ad` 与 v0.5.5 对照。脚本从本地 Git 读取旧版入口与变更的脚本和样式，保留当前工作区。比较相同像素宽度，另看自动模式各宽度的帧数分布。测试记录浏览器内的合成速度，显示器刷新率与真实存档规模都会影响体感。

运行 `node tests/navigation-motion.cjs` 校验移动时的角色像素、24 名队员在三个视角下的选取、地面深度、光照变化、调色表、景深和兼容回退。发布测试设置 `ATH_REQUIRE_GPU=1`。

对比本次预览管线可使用以下命令。测试在空闲桌面上逐条执行。保留两轮独立结果，查看报告中的 `widths`、`drawn`、`angles` 与 `accelerated`，确认分辨率、可见人数、镜头变化及实际经过显卡合成的帧数。使用 `--display` 时，Chromium 另外记录呈现事件，可能包含重复画面。显示器实际显示帧数还受刷新率和平台合成器限制。输入结束后直至静止帧完成的总时长包含编辑器等待用户停手的时间。

```powershell
npm run bench:3d -- --large --studio --study --display --compare=v0.6.3
npm run bench:3d -- --large --studio --crowd=24 --display --compare=v0.6.3
npm run bench:3d -- --large --studio --crowd=1600 --display --full-only --compare=v0.6.3
npm run bench:3d -- --large --studio --billow --display --full-only
```

[0.6.4 的对照数据](benchmarks/preview-0.6.4.csv) 收录了三组场景在两种运行环境中的完整分辨率结果。每组比较 0.6.3 和 0.6.4，每版各两轮。`frames` 是输入期间完成的画布合成次数，`distinct_yaws` 是按三位小数统计的不同水平角度数。`settled_ms` 从输入结束计到最终静止帧完成，包含等待停手的时间。Chrome 使用无头模式，WebView2 在独立屏幕外窗口加载各版 EXE 内的编辑器资源。上面的命令复现 Chrome 的测试路径。

### 复测 0.6.7 的数据

[0.6.7 的 51 组记录](benchmarks/preview-0.6.7.csv) 包括三版 Windows 内嵌编辑器和两版 Chrome 场景，每种组合三次。要运行 Chrome 组，可在此版本仓库中用提交 `e21531c` 作为 0.6.5 编辑器基线。需要保留这条提交的历史。测试环境为独立浏览器配置。

```powershell
$env:ATH_BENCH_ROUNDS='3'
npm run bench:3d -- --large --studio --study --full-only --display --compare=e21531c
npm run bench:3d -- --large --studio --crowd=24 --full-only --display --compare=e21531c
npm run bench:3d -- --large --studio --crowd=1600 --full-only --display --compare=e21531c
Remove-Item Env:ATH_BENCH_ROUNDS
```

所有记录都要求在完整分辨率下使用 GPU，镜头恢复后保持该分辨率，并至少记录到 80 个不同的方向。`gpu_compositions` 是 GPU 合成次数。`display_events` 和 `swaps` 来自 Chromium 的呈现和提交事件，两者可能包含重复画面。WebView2 未录制这些事件，相应字段留空。`initial_visible_members` 记录起始机位的人群计数，移动中会随视角变化。

### 维度与实体受光

`node tests/realm-examples.cjs` 打开两套内置布景，验证改尾部姿势、移除成员、撤销、存读、重新取景及保留当前角色。在素材或默认机位调整后才需要重新生成以下图片。使用干净的测试配置，检查画面没有私人资源。

```powershell
$env:ATH_WRITE_REALM_CARDS='1'
node tests/realm-examples.cjs
Remove-Item Env:ATH_WRITE_REALM_CARDS
node tools/website-realms.cjs
```

检查 `editor/assets` 的两张场景卡，以及 `site/realms` 的六张同机位实拍。依次切换三种天空时，玩家的站位、龙翼与柱子相交的位置、颗粒分布和画面裁切应保持一致。随后重新构建编辑器和站点。

```powershell
$env:ATH_BENCH_ROUNDS='3'
npm run bench:3d -- --large --studio --example=void-crossing --full-only
npm run bench:3d -- --large --studio --example=ember-ridge --full-only
Remove-Item Env:ATH_BENCH_ROUNDS
```

### 复现导出测试

运行 `node tests/cast.cjs` 检查 P001 双人特写。首次导出应绘制两个人物，第二次应直接复用两张缓存。1920 × 1080 成片须与串行绘制逐像素一致。F047 的 25 人须保持可单独编辑。两张模板的 4K 导出都能中止。运行 `node tests/studio.cjs` 检查两张 1080p JPEG 的大小上限、ZIP 解压与中途停止。取消后检查原工程、选择和材质包未改变。

## 检查画面

修改背景时先运行 `npm run shots -- --photos`。更改模板或渲染器后运行以下命令，核对 `dist/proof` 内的 51 张校样，检查手持位置、脚底、遮挡、角色朝向和远景。默认预览应当能在没有第三方资源包的情况下生成。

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

对照页文件名中的数字是核验通过的图片数量。原来的 50 张参考包仍可用，加入符合索引摘要的 `CS001.jpg` 后会核验 51 张。打开 `dist/AThumbNail-50-quick.html` 或 `dist/AThumbNail-51-quick.html`。请保留同目录的 `proof-reference`、`proof` 以及使用本地模型时的 `model-proof` 文件夹。没有本地资源包时可以去掉 `--models`。两种对照页都支持在地址末尾加 `#T031` 定位模板。存在模型校样时，题材列表会多出 Hoplite 筛选项，可以在原图、Vanilla 和本地模型间两两对照。按左右方向键换图，按 Esc 退出拖动对照。对照页及其图片只保留在本机。

## 构建和试用

```powershell
npm run build:windows
npm run release
npm run test:package
npm run site
npm run test:site
npm run test:web
pwsh.exe -NoProfile -File tools/pack-web.ps1
```

1. 确认 `dist/release.json` 里的文件名、文件长度和 SHA-256 都对应本次 EXE。构建后改过程序或打包内容时重新构建并核对内嵌资源与部署压缩包。
2. 用独立的测试配置启动 EXE，检查首次获取素材、重启、保存和打开工程、PNG 导出与多方案 ZIP。手动载入本机模型，测试撤销、恢复原版、重新打开和缺包提醒。
3. 本地预览网站可运行 `node tools/preview.cjs --site`，访问 [下载页](http://127.0.0.1:4174/athumbnail/)。核对安装说明、模板筛选、中英文的最新版公告和下载链接。官网只展示当前版，旧的 `#history` 和 `#release-X-Y-Z` 书签应跳到当前公告。页面示例使用当前版编辑器的 1512 × 932 实拍，更新时检查人群、生物等六个工作区。

### 浏览器入口与桌面渲染

网页版入口是 `/athumbnail/editor/`。`tools/web-editor.cjs` 按编辑器入口的依赖顺序打包脚本和样式，把背景拆成按需请求的 WebP。桌面桥接、本地校样和用户工程不进入网页版。`editor/files.json` 只记录网页依赖和摘要。站点包与部署脚本分别校验文件类型和内容。

`npm run test:web` 从官网进入编辑器，再从模板库打开 F056，保存工程并分别从 2D、3D 导出 PNG。默认使用测试材质缓存。在干净的浏览器配置下验证真实联网首次加载时，设置 `$env:ATH_WEB_NETWORK='1'`。`ATHUMBNAIL_SITE` 和站点测试使用同一地址。用 `ATH_QA_DIR` 指定截图和输出目录。

`node tests/desktop-render.cjs` 检查 Windows 的低开销共享网格和兼容回退、缓存命中、深度、场景变更、关闭加速与取消渲染。缓存只属于当前场景。关闭场景、切换世界或更换材质时清空。临时移动画面不进入缓存。

### 离线测试站点切换和回退

打包站点后，可以在准备好的 Python 3 虚拟环境中运行以下命令。测试使用内存中的 Linux 文件系统和模拟探针，不需要服务器访问权限。分别模拟过期图片和损坏的安装包，确认入口恢复到上一版。再检查正常切换是否保留历史安装包、主页其他入口及 CuteCube。

```powershell
python -m pip install pyfakefs==6.3.2
python -B tests/deploy-site.py
```

### 桌面版更新的两条来源

`node tests/updates.cjs` 用本地响应覆盖官网滞后、GitHub 接口限流、发布清单回退、取消、截断和哈希冲突。`npm run test:windows` 检查桌面端路径和响应边界。正式版还要用独立的 WebView2 配置各试一次官网、GitHub 下载，核对自动更新后固定安装路径中的文件摘要和桌面快捷方式，测试重启恢复草稿。便携模式还要核对另存文件的摘要。

GitHub 需上传名为 `release.json` 的清单。官网与发布页使用同一份文件。应用按 [GitHub 指定的最新版资源地址](https://docs.github.com/en/repositories/releasing-projects-on-github/linking-to-releases)读取备用清单，核对跳转的版本号、清单和安装包。通常为新构建分配独立版本号。同一公开版本需要重新发布时，先备份原文件及摘要，递增 Windows 修订号，同步两边的清单和下载文件。首次支持修订号之前安装的同版用户须手动下载一次。Windows 单文件程序在第一次联网前配置当前进程，沿用 [Microsoft 的 .NET Framework TLS 配置建议](https://learn.microsoft.com/en-us/dotnet/framework/network-programming/tls#configure-security-via-appcontext-switches-for-net-framework-462-or-later-versions)。

### Linux 桌面包

使用 Python 3.10 或更高版本，在仓库根目录执行 `python3 -B tests/deb.py` 和 `python3 linux/build.py`。脚本按 [Debian 二进制包格式](https://manpages.debian.org/bookworm/dpkg-dev/deb.5.en.html) 生成 `dist/athumbnail_X.Y.Z-N_all.deb` 与同名 `.deb.sha256`。将这两份文件随正式版上传 GitHub。官网的 Linux 链接指向该版本的 GitHub 附件，Windows 更新清单仅包含 Windows 安装包。`package.json` 的 `debianRevision` 控制 Debian 包与官网下载链接的修订号。新版本从 1 开始，单独修订 Linux 包时递增，再更新 `docs/LINUX.md`。

在 Debian 桌面用 `dpkg-deb --info` 核对版本与依赖，再按[安装说明](LINUX.md)验包。以普通用户打开一个有自定义模型的工程，测试另存、回写、外部修改冲突、项目库目录和 PNG 导出。核对应用菜单与 `.athumb` 的关联。用一份已有工程检查升级后仍可打开。未在真机测试时说明桌面环境和渲染条件。

## 发布和验证

### 仅发布 AThumbNail

成都实例已使用受限发布通道。请保留门户、其他产品、统计接口和社区服务的现有配置。首次部署脚本 `tools/install-delivery.py` 只用于管理员初始化。已迁移的站点不要再运行整站替换脚本。

1. 在干净的发布目录中构建 Windows 版，运行 `npm run release`、`npm run site`、`npm run test:site`、`npm run test:web` 和 `pwsh -File tools/pack-web.ps1`。单独运行 `tests/community_api.py`、`tests/delivery.py`、`tests/community-wire.cjs` 和 `tests/community-browser.cjs`。端到端社区测试使用本地身份提供方，避免产生线上稿件。
2. 把版本对应的 EXE、其 .sha256、release.json 和 AThumbNail-X.Y.Z-amosgame.tar.gz 上传到 GitHub Release。公开后核对摘要。纯网站修订用 `pwsh -File tools/pack-web.ps1 -Revision 1` 和 `python -B tests/deploy-site.py --revision 1` 打包和验证 `-r1` 网站包。按修订号追加到同一个 GitHub Release，保留原始文件和标签。
3. 从已配置的本机运行 `pwsh -File tools/publish.ps1 -Status` 记下旧的 active。再运行 `pwsh -File tools/publish.ps1 -Version X.Y.Z -Archive dist/AThumbNail-X.Y.Z-amosgame.tar.gz`。有修订号时加 `-Revision 1` 并使用相应文件名。经固定来源下载、路径和摘要检查后切换。检查 HTTPS 返回的下载、清单、编辑器和社区页面。
4. 若发布连接中断，先查询状态。需要回退时运行 `pwsh -File tools/publish.ps1 -Rollback <此前记录的 active>`。这只切换网站快照，GitHub 最新版标记和用户已下载的程序需单独处理。

服务器访问 GitHub 大文件较慢时，可用 `-Status` 确认返回 `direct: True`。在上面的发布命令末尾加 `-Direct`，用 PowerShell 7 从这台电脑直传同一份压缩包。仍需先在 GitHub 发布为正式版，服务端从 GitHub API 独立读取对应附件的文件名、下载地址、大小和 SHA-256。元数据不可用、内容不符或中途断开时保留当前站点。上传只接受一个有大小限制的文件，不提供交互式终端、SFTP 或任意路径写入。

发布用户仅能查状态、发布和回滚。密钥与固定服务器指纹留在本机的 `~/.ssh/AThumbNail`，不得随包分发。管理员可在独立的可信会话中将 `/var/lib/athumbnail-publish/.ssh/authorized_keys` 改名为 `authorized_keys.disabled` 来撤销后续连接。不要修改其他用户的密钥。更换机器或服务器时请重新核实指纹。

### 社区服务升级与邮箱登录

先按[社区权限检查](COMMUNITY-TESTS.md)完成本地测试。社区服务和静态网页分别升级。邮箱登录默认关闭，按[邮箱登录部署说明](EMAIL-LOGIN.md)配置发信账号后才开放。赞助设置保持原样。

管理员需通过独立可信会话安装，普通发布密钥没有这个权限。核对服务器与提交后，在仅管理员可写的仓库副本中验证 `tools/upgrade-community.py` 的 SHA-256。使用 `/usr/bin/python3 -IB tools/upgrade-community.py` 预检本地文件。若对应源码已公开，也可加 `--fetch <40 位提交 ID>`，脚本会逐个核对 11 个社区文件的固定摘要。确认预检结果符合预期后，加 `--install` 更新。

先更新社区服务，再发布包含通知页和开发者面板的静态网站。首次启动时会导入当前公开投稿的评论、点赞和精选记录，全部标为已读。以访客身份访问 `api/community/admin/accounts` 和 `api/community/notifications` 应返回 401。用测试环境核验角色变更，无需在正式站添加测试审核员。

升级会备份旧模块和路由配置。仅在路由策略变化时重载 Nginx，社区 API 从 Nginx 获取连接地址用于限流。模块有变时重启社区服务。现有 GitHub 账号、应用凭据和已登录会话保留。服务启动时按需建表。核验失败会恢复旧文件，新表保留。复查 `api/community/session` 中 `configured`、`discussion`、`layerGroups` 均已启用，再以访客身份打开官方示例，确认能浏览评论、不能直接发言。

### 保留范围和发布器更新

常规发布使用本机原有的受限密钥和已固定的服务器指纹，无需打开阿里云 Workbench。密钥没有定时到期设置。发布器仍只接受查状态、发布已核验的正式站点包以及切换已存在的快照。不能登录终端、上传任意文件、删除指定路径或更新发布器自身。丢失本机或不再授权时按上面的方式撤销。

新版发布器用流式解压和分块校验控制额外磁盘占用。通过站点和社区检查后，才在专用发布目录保留当前和之前 5 个不同版本的 Windows 包及对应已有快照。同版本只保留最新站点修订。自动整理不会修改 GitHub Release、旧门户、用户统计或社区数据。回滚、降级和校验失败不会触发清理。回滚后再发新版，会从留存的各快照中补齐可用的历史包。

仅第一次更新旧发布器需要管理员使用独立可信会话。核对服务器身份，从审核过的同一提交取得 `tools/upgrade-delivery.py` 与 `tools/publisher.py`，放在仅管理员可写的临时目录。核验两个文件的 SHA-256 后，运行 `/usr/bin/python3 -IB upgrade-delivery.py <publisher.py 的 SHA-256>` 预检。确认目标正确时加 `--install` 安装。程序会保留已验证的旧脚本，并仅调整首份静态站点副本内的目录归属，以便专用发布用户在版本到期时正常整理。无需重启网站或改密钥。

安装后本机执行 `pwsh -File tools/publish.ps1 -Status`，确认 `keep` 为 6、`direct` 为真。下一次成功发布后核对 `installed` 与 `retention`。若返回 `retentionPending`，先保留当前线上站点，单独确认旧快照是否有异常条目。不要对整个门户运行清理。

### 首次启用社区登录

仓库所有者使用自己的 GitHub 账号打开[站点初始化页](https://amosgame.com/athumbnail/community/#setup)，在 GitHub 确认创建应用。服务端按账号数字 ID 核对所有者，完成后关闭注册入口。未配置时仍提供匿名浏览。不要向他人发送令牌、回调地址中的授权码或密钥。社区使用独立的 systemd 服务和私有状态目录。发布包不会替换服务、数据库或账号配置。

### 官网用户人数

网页展示的累计人数约等于历史估算加 `/athumbnail/api/users` 返回的浏览器数。两段无法相互去重。只在前端加一次历史值，数据库与接口保留新计数原值。

从 0.6.18 起，访问首页和读取总数都不会发放浏览器标记。官网页脚「隐私设置」与网页版「外观 → 隐私与流量」共用偏好。关闭后记录一年期的 `ath_count=off`，请求一次总数以清掉原 HttpOnly 标记。断网时下次访问入口仍会清除。收到 `Sec-GPC: 1` 或 `DNT: 1` 也跳过计数。原有总数保留。重新启用或清除站点数据可能重新计数。桌面应用不访问人数接口，节省流量开关只限制工坊打开时的自动刷新。

已启用受限发布的站点需要站主运行本文的 `upgrade-community.py` 迁移，再更新静态内容。检查 `/athumbnail/api/users` 响应含 `X-AThumbNail-Count: optional`，无偏好的请求不发放去重标记。直接链接和服务工作线程预取通过隔离 Nginx 测试，不要用生产库反复验收人数。

历史窗口为北京时间 2026-12-13 至 2026-12-19 16:23:10 前。一次性在官网服务器本地汇总 Windows 安装包 GET 请求，保留状态 200 或 206、有响应内容的浏览器请求，排除自动化工具和爬虫。1,380 次请求按网络地址和去除版本数字的浏览器标识临时分组，估算为 304 个浏览器。共享网络可能少计，网络变更可能多计。未导出或持久化各组标识，未把 GitHub 下载次数折算为人数。

- 在正式主机使用随站点包提供的独立计数服务。先用发布记录里的摘要核对整个归档及三个 Python 脚本。运行 `sudo python3 install-users.py <site-users.py 的 SHA-256>`，给 `deploy-amos.py` 加上 `--user-count`。已启用的配置后续部署会保留。服务由本机 Unix 套接字激活，只允许 Nginx 用户连接。状态目录为 `/var/lib/athumbnail-users`，独立于各版网页。不要把数据库或这三个脚本放进站点公开目录。
- 仅当浏览器请求网页编辑器入口或本站 EXE 时计一次。发起下载不等于完成安装。匿名标记使用站点路径下的一年期 HttpOnly Cookie。数据库只保存标记的摘要，不保存 IP、账号、工程、设备信息或访问时间。同一浏览器重复下载、续传、再进网页版不会重复计数。不同设备、清除 Cookie 或无痕会话会影响准确度。普通主页访问、更新器、预取和校验探测不增加人数。校验时加请求头 `X-AThumbNail-Probe: 1`。
- Chromium 点击 `<a download>` 时可能绕过 Playwright 的请求拦截，导致测试下载计入人数。真实点击和去重测试在本地跑。线上测试使用带探测标记的请求，按页面上的完整下载地址检查响应头、文件大小和摘要。
- `python tests/site-users.py` 测试去重和持久化，设置 `ATH_NGINX_PATH` 为本机 Nginx 可执行文件绝对路径可额外运行隔离的端到端测试。加上 `ATH_TEST_COUNTER_BROWSER=1` 同时测试两套独立 Chrome 用户环境。服务器只在回环地址临时监听。`python tests/install-users.py` 用 pyfakefs 测试安装和回退。

### 站点切换

- 在对应的 Git 提交上创建版本标签和 GitHub Release。常规发布仅上传本次生成的 EXE、同名 `.sha256`、`release.json` 和经过检查的公开站点包。逐项核对远端文件大小及摘要后再发布。同版修订保留原有标签，另附用 `git archive` 从修订提交生成的 `AThumbNail-版本号-source.zip`，便于核对对应源码。
- `tools/pack-web.ps1` 只打包本次构建的白名单资源、首页入口、部署脚本和计数服务。勿直接打包整个 `dist`。上线前核对清单和站点包摘要，保留上一版回退入口。
- 用 `df -h /var/tmp` 确认暂存位置在磁盘上，有充足空间容纳压缩包和解包文件。可用 `mktemp -d /var/tmp/ath-release.XXXXXXXX` 单独建目录。小内存主机的 `/tmp` 可能挂在 tmpfs 上，堆积的压缩包会直接占用内存。
- 部署时以 256 KiB 为单位校验 EXE。只对符合文件名、属主和权限条件的历史下载建立硬链接。替换本次安装包使用独立文件，保留回滚版本的原始内容。
- 上线后使用下列命令检查官网，从旧版「检查更新」下载文件并比对摘要，再启动新版本确认更新状态。验证 Amosgame 首页保留其他项目。

```powershell
$env:ATHUMBNAIL_SITE='https://amosgame.com/athumbnail/'
$env:ATH_LIVE_COUNTER='1'
npm run test:site
npm run test:web
Remove-Item Env:ATH_LIVE_COUNTER
Remove-Item Env:ATHUMBNAIL_SITE
```
