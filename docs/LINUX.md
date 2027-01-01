# AThumbNail · Linux 测试版

每次启动需要联网验证。首次使用请用邮箱或 GitHub 登录[官网](https://amosgame.com/athumbnail/community/#desktop)，生成一次性登录码，5 分钟内粘贴到应用中。编辑和导出均免费。

[English](#english) · [下载 .deb 和校验文件](https://github.com/Goatamos-oss/AThumbNail/releases/latest) · [反馈问题](https://github.com/Goatamos-oss/AThumbNail/issues)

## 安装

在 Debian 13 桌面上，下载同一版本的 `.deb` 和 `.deb.sha256` 到同一文件夹。打开该文件夹下的终端，核对摘要后安装。0.6.27 请选 `-2_all.deb`，已补齐 6 张扮演示例预览。

```sh
sha256sum -c athumbnail_0.6.27-2_all.deb.sha256 &&
sudo apt install ./athumbnail_0.6.27-2_all.deb
```

在应用菜单里搜索 AThumbNail。也可以用普通用户运行 `athumbnail` 或 `athumbnail "我的封面.athumb"`。程序运行时不需要管理员权限。首次使用原版素材时保持联网，或按编辑器提示选择本地客户端资源。

- 在「项目库」选择目录后，编辑器使用其中的 `AThumbNail Projects` 文件夹。外部工程仍会回写到你打开的文件。`Ctrl+S` 保存，`Ctrl+Shift+S` 另存为。重要工程请另外保留一份备份。
- 双击 `.athumb` 可以打开工程。若当前文件管理器尚未关联该类型，在「打开方式」中选择 AThumbNail。请使用本机常规文件和支持硬链接的目录。在只读盘或无硬链接支持的移动介质上，可以先另存到主目录。
- 安装新版本时，关闭编辑器，使用新版的文件名重复以上命令。卸载用 `sudo apt remove athumbnail`。升级和卸载都保留个人工程和用户数据。

## 平台范围

需要图形桌面、Python 3.10 或更高、GTK 3 和 [WebKitGTK 4.1](https://packages.debian.org/trixie/gir1.2-webkit2-4.1) 2.46 或更高。APT 会按包内声明安装依赖。如果中文显示为方框，请安装 `fonts-noto-cjk` 并重新打开应用。若系统仓库缺少所需依赖，可以直接使用[网页版](https://amosgame.com/athumbnail/editor/)。

安装包本身不含指定架构的二进制文件。当前测试环境为 Debian 13 amd64 上的 X11 虚拟显示器与软件渲染，未覆盖所有桌面、显卡和发行版。3D 预览速度受系统 WebKitGTK 和驱动影响。Linux 版经由系统安装器更新，应用内图标选择不改桌面菜单中的固定图标。

程序通过 [WebKitGTK 的本地协议](https://webkitgtk.org/reference/webkit2gtk/stable/method.WebContext.register_uri_scheme.html) 打开随包安装的页面，不启动本机 HTTP 服务。项目路径索引、设置、恢复副本与缓存默认存放在 `~/.local/share/athumbnail/` 和 `~/.cache/athumbnail/`，随 XDG 目录设置变化。删除这些目录前请先另存需要的工程。它们与浏览器里的项目库相互独立。

## English

For 0.6.27, use `-2_all.deb` to get all six Act preview images. Download the matching `.deb` and `.deb.sha256` from the [latest release](https://github.com/Goatamos-oss/AThumbNail/releases/latest). On a Debian 13 desktop run the two commands above in the download folder, replacing the version when needed. Launch AThumbNail from the applications menu or run `athumbnail "My cover.athumb"` as your regular user. The first use of vanilla assets requires a connection or locally supplied resources.

Choose a local Projects folder. The app stores library projects under `AThumbNail Projects`. `Ctrl+S` writes an opened file back to its original location. `Ctrl+Shift+S` lets you choose a different file. Use a local filesystem with hard links. Install newer packages with APT after closing the app. `sudo apt remove athumbnail` keeps personal data.

The package depends on Python 3.10+, GTK 3 and WebKitGTK 4.1 version 2.46 or later. Testing covers Debian 13 amd64 on a virtual X11 display with software rendering. Other platforms and GPU drivers may behave differently. The desktop app uses its own WebKit storage and local file index in the XDG data and cache directories shown above.
