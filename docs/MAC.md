# AThumbNail 0.6.26 · macOS 测试版

每次启动需要联网验证。首次使用请用邮箱或 GitHub 登录[官网](https://amosgame.com/athumbnail/community/#desktop)，生成一次性登录码，5 分钟内粘贴到应用中。编辑和导出均免费。

适用于 macOS 13 及以上的 Intel 和 Apple Silicon 电脑。使用社区提供的通用版桌面外壳，编辑器和模板与 Windows 版 同步。此包使用临时签名，未经 Apple 公证，尚未完成 Mac 实机验收。系统可能拦截运行。遇到拦截请保留安全设置，先使用[网页版](https://amosgame.com/athumbnail/editor/)。

1. 保存当前工程并退出旧版。建议保留一份旧应用备份。
2. 从 [GitHub 发布页](https://github.com/Goatamos-oss/AThumbNail/releases/tag/v0.6.26) 按芯片选择 `arm64` 或 `x64`，也可选择通用版 `AThumbNail-0.6.26-mac-universal.zip` 和同名 `.sha256`。在下载目录运行 `shasum -a 256 -c AThumbNail-0.6.26-mac-universal.zip.sha256`。
3. 校验通过后解压，用 Finder 将 AThumbNail.app 放入应用程序目录。打开应用后可用 ⌘S 保存工程、⌘C 复制选中内容。
4. 从「存档取景 → 在线地图 → CurseForge 连接设置」填写个人 API 密钥。无密钥时可选本地地图。部分地图仅允许从作者发布页下载。

## 打包

在仓库根目录使用 Python 3 运行 `python mac/package.py --shell 原通用版.zip --editor editor.zip --signer rcodesign`。shell 必须是来自可信来源的双架构桌面外壳，包含 Electron、Java 及桌面支持模块。editor.zip 是 Windows 构建内的同名资源包。使用 apple-codesign 0.29.0。打包脚本核验两种架构主程序的代码页、资源封印和 plist，保留原运行库和符号链接。构建后仍需在 Mac 上测试。
