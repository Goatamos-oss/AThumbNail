# 把旧版 Java 地图另存为新版世界

只取景时，直接在「存档取景」选择完整的世界 ZIP 或文件夹。需要在游戏里打开副本时，才需要转换。

1. 退出原世界，备份原件。把一个世界的 `level.dat`、`region` 和已有的 `DIM-1`、`DIM1`、`playerdata` 一起压成普通 ZIP。
2. 按 **Ctrl+K** 搜索「另存为新版世界」，也可在「背景 → 存档取景」里打开。刚用 ZIP 加载了旧地图时，取景面板会沿用这份文件。
3. 选择新区块生成方式。空岛对战地图建议用「虚空」。准备把结果分享给其他人时，取消「保留玩家位置、背包和末影箱」。它会移除玩家文件，但箱子、告示牌和地图内的其他公开文字仍然存在，请自行核对。
4. 点「转换世界」，检查区块总数、出生点和简化提示，再点「保存 ZIP」。需要更换生成方式时点「修改设置」即可。
5. 在游戏实际使用的 `.minecraft/saves/` 下新建一个目录。把 ZIP 解压到这个目录，确保下一层直接是 `level.dat` 和 `region/`。打开 Java 1.21.6 或兼容的新版本。新版本游戏如提示备份，请保留备份。

## 转换范围

仅适用 1.13 之前、以数字方块编号保存的原版 Java 世界（McRegion `.mcr` 或 Anvil `.mca`）。输入文件在本机读取，输出为新的 1.21.6 世界（DataVersion 4422），按来源的全部已保存区块转换。编辑器内的布景、灯光和画布改动仍保存在封面工程中。

- 保留方块位置、常见朝向和颜色、跨区块连接、三种原版维度、出生点、时间、天气和常用游戏规则。新版首次加载会重算光照和高度信息。旧地形外的地貌由新版生成器决定，边界可能有高度差。旧版生物群系会按新版粒度采样。
- 支持普通容器、常见物品和附魔、告示牌纯文字、可识别的生物与装备、盔甲架姿势、装饰头颅的原版纹理标识。不会联系皮肤服务或拷贝玩家皮肤签名。游戏显示自定义头颅时可能需要自行加载纹理。
- 玩家选项只处理世界中内嵌的单人玩家和以 UUID 命名的 `playerdata`。使用其他账号、缺少 UUID 或更换存档模式时，游戏可能改用出生点。
- 旧模组、混合新旧区块、自定义维度、数据包、命令逻辑、计分板、地图画、进度和结构索引不能完整迁移。命令方块清空。部分实体、挂绳、村民交易、药水、书本、旗帜和自定义 NBT 可能简化或省略。未识别的数字方块替换为石头。出现警告后应先对副本进行检查。
- 必须是单个世界。加密或分卷 ZIP、外部区块、LZ4 和损坏的区块不支持。输入 ZIP 最大 2 GiB，单一区域 96 MiB，待处理区域合计 3 GiB，边界缓存 128 MiB，最多 65,536 个区块，输出最大 512 MiB（Linux 桌面测试版单次导出 145 MiB）。内存较小的设备可先裁剪备份。

## Convert legacy world

Zip one complete vanilla Java world from before 1.13, including `level.dat` and `region/`. In **Load world**, choose **Convert legacy world**. Select terrain beyond the original chunks, review whether player inventories should be included, then **Convert world → Save ZIP**. Extract into a fresh folder under `saves` with `level.dat` directly inside it. Open the copy with Java 1.21.6 or a compatible newer version.

Keep the original archive. Conversion runs locally and includes saved terrain outside the camera crop. It excludes editor decorations. Lighting is rebuilt on load. Commands are cleared. Mods, advanced NBT, scoreboards, data packs, structures, complex entity relationships, custom generators and item details may be lost. Removing player files does not redact signs, books or containers.
