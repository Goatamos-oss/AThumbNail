# 通过 MCP 调整动作

适用于 AThumbNail 0.6.26 和支持本机 stdio 的 MCP 客户端。需安装 Node.js 22.13 或更高版本。连接器和编辑器在同一台电脑上运行，AThumbNail 无需填写模型密钥。

## 配置

1. 从 [0.6.26 发布页](https://github.com/Goatamos-oss/AThumbNail/releases/tag/v0.6.26)下载 `AThumbNail-0.6.26-mcp.cjs`。用同名 `.sha256` 文件核对下载内容。
2. 在客户端添加 stdio 服务。命令填 `node`，参数填下载文件的绝对路径。以下配置适用于使用 `mcpServers` 的客户端，请替换路径。

```json
{
  "mcpServers": {
    "athumbnail": {
      "command": "node",
      "args": ["D:/Tools/AThumbNail-0.6.26-mcp.cjs"]
    }
  }
}
```

3. 登录 AThumbNail 并打开工程。在 AI 客户端调用 `athumbnail_connect`。到编辑器「更多选项 → 通过 MCP 连接 AI」输入 8 位配对码。配对码有效期 2 分钟，和官网登录码分开使用。
4. 如果浏览器请求本机网络权限，请核对当前网站和本机连接器。关闭配对窗口后可读取玩家姿势。需要调整关节时，勾选「允许修改动作」并关闭弹窗。用编辑器的撤销可还原单次修改。

## 可用操作

| 工具 | 用途 |
| --- | --- |
| `athumbnail_connect`、`athumbnail_status`、`athumbnail_disconnect` | 配对、查看权限、断开 |
| `athumbnail_get_scene` | 当前画布或 3D 场景、玩家图层、选中项 |
| `athumbnail_get_pose` | 指定或当前玩家的关节与握持参数 |
| `athumbnail_list_poses` | 内置姿势、动作及末帧编号 |
| `athumbnail_set_pose` | 姿势、XYZ 角度、偏移、弯曲和握持 |
| `athumbnail_set_motion_frame` | 将动作的某一帧应用为静态姿势，保留当前装备 |

可先让客户端列出玩家，再指定图层。下例将 `hero` 的右肘弯曲 45°，头部向一侧转 15°。请使用当前工程实际返回的 ID。

```json
{"actor":"hero","angles":{"head":[0,15,0]},"bends":{"ra":[45,0,0]}}
```

`ra` 和 `la` 是玩家自身的右臂和左臂，`rl` 和 `ll` 是右腿和左腿。角度用度数，偏移以皮肤像素为单位。腰部仅支持第一轴弯曲。

## 权限

- 连接器只监听 `127.0.0.1:38721`。每次配对限一个编辑器。手动断开、退出登录或切换工程后需重新配对。
- 配对后，客户端可获取图层名称、ID 和动作数值。模型服务如何使用这些内容取决于你选择的客户端。请勿在玩家名称里填写隐私信息。
- 不读取磁盘文件、皮肤像素或登录凭据。不能代替你保存文件、投稿或发布。锁定的玩家无法修改。
- 如连接不成功，请检查是否有另一个客户端占用端口，或改用支持本机网络权限的浏览器。无需关闭浏览器安全功能。

## 从源码构建

在仓库的 `mcp` 目录执行 `npm ci`、`npm test`、`npm run build` 和 `node test.mjs --built`。输出文件及校验值在 `mcp/dist`。
