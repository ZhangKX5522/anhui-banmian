# Third-party notices

本仓库的画面、构图、文案、音频与代码均为独立创作。以下第三方组件以依赖方式使用（通过 `npm install` 获取，未修改、未复制进仓库源码）：

| 组件 | 版本 | 许可 | 用途 |
|---|---|---|---|
| [p5.js](https://p5js.org) | 2.4.0 | LGPL-2.1 | 画布与绘图（浏览器端按原样加载 `node_modules/p5/lib/p5.min.js`） |
| [p5.brush](https://github.com/acamposuribe/p5.brush) | 3.3.2 | MIT，Copyright (c) 2023-2026 Alejandro Campos Uribe | 笔触/填色/排线（精做阶段引入；已核对包内 `LICENSE.md`） |
| [puppeteer-core](https://pptr.dev) | 25.x | Apache-2.0 | 逐帧导出 |
| ffmpeg | 系统安装 | LGPL/GPL | 编码合成（不随仓库分发） |
| Google Chrome | 系统安装 | — | 无头渲染（不随仓库分发） |

## 参考项目
《67：一部藝術史》（https://github.com/Tunai-0511/meme67-art-history ，代码 MIT © 2026 Tunai-0511，媒体保留所有权利）：仅阅读了 README.md、README_SHARE.md、LICENSE、LICENSE-MEDIA.md、NOTICE.md，借鉴其制作流程（`renderAt(t)` 纯函数、逐帧导出、接触表、按简报分批制作）。**未复用其任何代码、画面、音频或文案。** 若日后复用其中代码，会在此登记并保留原版权与许可声明。

## 字体
使用 macOS 系统字体（Songti SC、PingFang SC、Baskerville、Menlo 等），不随仓库分发。

## 致敬说明
各格为程序化原创画面，模仿历史艺术风格的*技法*；具体作品致敬仅限已核验的公有领域作品。游戏、聊天、短视频平台界面、图标与提示音均为虚构原创。
