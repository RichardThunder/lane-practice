# 三路演练场

[在线开局（仅所有者）](https://lane-practice-5v5.calm-ibis-8321.chatgpt.site/) · [下载最新单文件网页](https://github.com/RichardThunder/lane-practice/releases/latest/download/lane-practice.html) · [版本记录](https://github.com/RichardThunder/lane-practice/releases)

在浏览器里进行 5v5 三路推塔练习。你操控一台训练单位，其他九个位置由电脑接管。所有模型都是通用训练用具，项目不包含商业游戏英雄、贴图或原版数据。无联机、无账号。推荐使用支持 WebGL 2 的桌面浏览器。下载版可直接双击打开。

开场静止，第一次下达行动指令后开始计时。默认从中路、6 级起步。跟着兵线依次推掉同一路 3 座塔和兵营，摧毁对方核心取胜。兵线每 19 秒出发，每三波附带攻城车。

| 操作 | 按键 |
| --- | --- |
| 移动、追击、反补半血以下的己方小兵 | 右键或点击目标 |
| 沿途攻击、停止、回城 | A 后点地面、S、B |
| 快速施法、升级技能 | Q W E R、Ctrl 加对应键 |
| 鼠标瞄准 | 点击技能再点目标，右键取消 |
| 打开商店、使用背包 | P、1 至 6 |
| 暂停和模式、战绩 | Esc、Tab |
| 移动视角、跟随自己、缩放 | 方向键或点击小地图、空格、滚轮 |
| 切换无消耗 | 自由练习中按 F |

点击「技能配置」可以自由搭配 50 种主动和被动机制。标准模式中重新配置会开启新局。练习模式允许随时改动，电脑训练单位会停在原地。

## 开发

安装 Node.js 22 或以上，运行 `npm ci`、`npm test` 和 `npm run build`。构建产物为 `dist/index.html`。运行 `npm start` 在本机 4781 端口预览。安装 Chrome 后可运行 `npm run smoke` 做浏览器回归。

渲染使用 Three.js，见 [第三方许可](THIRD_PARTY.md)。战场、建筑和训练模型由代码构建，技能与装备图集由生成式工具制作。
