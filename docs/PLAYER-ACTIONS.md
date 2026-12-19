# 玩家动作库

[中文版](#选中一帧) · [English](#pick-a-frame) · [素材来源与许可](../THIRD_PARTY.md#玩家动作关键帧)

## 选中一帧

**想做一个边走边挥重锤的玩家**

1. 选中玩家，打开「角色 → 动作 → 原版动作定格」。3D 布景和动作编排窗口也能打开定格工具。
2. 选「挥重锤」和「行走」。选好动作手，确认手里是重锤。姿态可切换站立、蹲下和趴下。
3. 暂停在想要的挥击位置。点「右脚在前」或「左脚在前」，手上的动作进度保持不变。用侧面检查重锤和腿有没有重叠。
4. 点「截取这一帧」。回到编辑器还能调整肢体、手持和镜头。按 Ctrl+Z 可撤销整次套用。在动作编排里打开时，先写入动作草稿，最后点「应用动作」。

**想让画面更像游戏中的第三人称**

原版定格按 Java 版玩家的骨架规则计算，在 20 TPS 的时间轴上每刻可以调四档。进食默认保留第三人称持物方式，可单独开关碎屑。想在封面里突出食物时，勾选「抬手到嘴边」。这项和趴下时的「贴地持物」属于封面调整。姿态与行为可自由组合，游戏中不一定能同时触发。

**想找现成动作**

在「浏览动作库」按移动、战斗、待机、站立、蹲下、躺下、腾空、采集或表情筛选。也可以直接输入作者、物品或动作名。当前有 52 个经典姿势和 71 个社区动作，18 种原版行为另列。按来源筛选时，每条内置社区动作都可以点作者名查看原文件。

- 拖动预览旋转观察，滚轮缩放。「推荐机位」是预览建议，点「套用效果」可看应用后的方向。2D 可以勾选「保留当前机位」，在 3D 中始终保留人物站位和摄像机。
- 有时间轴的动作可以播放、暂停和拖动。点击预览后按空格播放或暂停，左右方向键逐帧，按住 Shift 再按方向键跳到相邻关键帧。没有时间轴的姿势可以直接应用。
- 部分动作允许叠加行走或疾跑。要按现有造型预览，取消「使用推荐装备」。应用到人群时保留队员装备和队列方向。
- 「收藏」记录内置动作入口。想保留特定一帧和调整过的手势，请先应用再点「保存动作」。

## 其他动作从哪里找

| 来源 | 有什么 | 使用方法 |
| --- | --- | --- |
| [Serious Player Animations 模板资源包](https://github.com/McVader34/Serious-Player-Animations-Template-Resource-Pack/tree/e559b58b35d2a0caa77e7030f7d68d45ad1ab27f/player_animation) | 走跑、战斗、采集、进食、游泳等 | 52 个已内置，按作者 McVader34 搜索。该模板的[许可为 CC0](https://github.com/McVader34/Serious-Player-Animations-Template-Resource-Pack/blob/e559b58b35d2a0caa77e7030f7d68d45ad1ab27f/LICENSE)。 |
| [Emotecraft 社区集合](https://github.com/KosmX/Emotecraft-emotes/tree/3a0b644eb896542dc6c2c8fe519bf5a9e00a8a5f/emotes) | 屈膝坐、招手、倚靠、开合跳、行礼等 | 19 个已内置。该集合采用 [CC0](https://github.com/KosmX/Emotecraft-emotes/blob/3a0b644eb896542dc6c2c8fe519bf5a9e00a8a5f/LICENSE)，其他来源请查作者条款。 |
| [Mine-imator 的 Cycles Pack](https://www.mineimatorforums.com/index.php?/topic/72227-cycles-pack/) | 1 个待机、2 个步行和 3 个跑步循环 | 本地导入作者提供的 ZIP 或其中的 `.miframes`。没有随软件分发。 |
| [Blockbench 动画工作流](https://github.com/McVader34/Serious-Player-Animations-Template-Resource-Pack#how-to-set-up-blockbench-for-custom-animations) | 用玩家骨架编辑姿势、保存关键帧 | 读取带动画的 `.bbmodel`，也可尝试导出的 GeckoLib 数值动画 JSON。只有模型的工程没有可选帧。 |
| Woodplank 的 [Blender 免费版](https://www.patreon.com/woodplankmc/posts/free-animation-132185194)、[姿势库](https://woodplank1.gumroad.com/l/poselibrary)和[动画库](https://woodplank1.gumroad.com/l/animationlibrary) | 免费版有 8 条 BPS Rig V4 动画。两个付费库分别是 130 个姿势和 120 多条动画 | 在 Blender 使用。AThumbNail 不读取 `.blend`，不附带这些文件。 |
| [BBS](https://github.com/mchorse/bbs-mod) 和 [Epic Fight](https://github.com/Antikythera-Studios/epicfight) | 游戏内编排、复杂战斗骨架 | 在各自的工具里使用，可在 AThumbNail 中导入渲染好的图片。没有直接兼容专用骨架。 |

## 本地导入

在「浏览动作库」右上角点「导入动画」。可以多选文件。ZIP 和 JAR 仅作为压缩包读取。常见目录包括 `player_animation/`、`player_animations/`、`animations/` 和 `emotes/`。遇到找不到动作的压缩包，可以解压后直接选文件。

- 支持玩家六部位骨架的数值旋转和位移。MI 读取模型关键帧，按文件节奏换算时间。Emotecraft 支持 JSON 的 `emote.moves`。Blockbench 和 GeckoLib 支持玩家骨骼的纯数值轨道。
- 部分复杂曲线、脊柱多段弯曲和非标准关节为近似转换。不会加载脚本、外部贴图、粒子事件或游戏运行时控制器。含有动态表达式的片段可能跳过。自定义骨架、整套 MI 工程、通用模组、Blender 工程和 Bedrock 行为包不保证可读。
- 每次最多选择 180 个文件，单个动画文件最大 2 MiB，ZIP 或 JAR 最大 96 MiB。每批最多读取 24 MiB 的动画文件、120 段动作和 24 万个通道采样值。
- 「本次导入」只保留最近一批成功读取的动作，重新打开编辑器后会清空。已应用到工程或保存到「我的动作」的定格不受影响。工程保留姿势参数，不含导入的动画包。使用和分享外部动作前请确认原作者授权。

## Pick a frame

Select a player and open **Freeze frame**. Choose an action, posture, hand and stride. Pause at the desired moment, set the leading foot, then capture the frame. You can still edit the joints and items. In Pose Studio, apply the draft to commit it to the project.

Open **Browse poses** to browse 52 classic poses and 71 community entries. Click a creator to see the original data. Click the preview to focus it. Space toggles playback, the arrow keys step by a frame, and Shift with an arrow jumps between keyframes. The inspection orbit does not move a 3D camera.

Use **Import clips** for local Mine-imator model frames, animated Blockbench projects, numeric GeckoLib or Emotecraft player JSON, and compatible files inside ZIP or JAR archives. Loading a pack does not run mod code. Unsupported skeletons, curves, scripts or expressions may be approximated or skipped. Blender projects are not supported. Only the latest successful batch stays in this session. Apply a frame and save the pose or project to keep it after closing the editor.
