# 《安徽牛肉板面》

2 分 17 秒（137 s）代码动画短片：1920×1080、**60 fps**、120 BPM。  
全片由 JavaScript（p5.js + p5.brush + Canvas2D）逐帧确定性绘制，音乐与拟音由 Web Audio `OfflineAudioContext` 离线程序合成，Puppeteer 逐帧导出，ffmpeg 合成 MP4。

## 环境要求
macOS / Linux，Node 20+，ffmpeg，Google Chrome（或设置环境变量 `CHROME_PATH`）。

## 常用命令
```sh
npm install                              # 安装依赖（p5、p5.brush、puppeteer-core）
npm run preview                          # 浏览器预览 http://127.0.0.1:5173/ （?t=秒）
npm run check                            # 60fps 面带交接检查（纯 Node，21 个过框点）
npm run contact                          # 88 格全片接触表 → contact/panels_60.jpg
npm run contact:handoffs                 # 105 格过框前后帧接触表 → contact/handoffs_60.jpg
node tools/contact.mjs --preset around --at 89 --span 6   # 14→15 主匹配转场逐帧检查
node tools/shot.mjs --t 12.5,55,89       # 单帧 1920×1080 截图 → shots/
```

## 渲染最终 60fps 成片
```sh
# 1. （可选，不含人声的纯音乐+拟音 audio/mix.wav 已预生成好；如需重新合成声音再运行）
node tools/render-audio.mjs              # 默认：纯音乐 + 拟音（不含人声对白；加 --solo music 可仅导出纯音乐）

# 2. 逐帧导出全片 8220 帧（60fps，支持中断后续跑；--force 强制重渲）
node tools/render.mjs --fps 60 --workers 8

# 3. 合成含音轨的最终 MP4（→ out/anhui-banmian_60fps.mp4）
sh tools/encode.sh 60
```

## 目录结构
- `src/beat/` — 120 BPM 节拍网格（片头 5 s + 20×6 s + 片尾 12 s）与缓动函数
- `src/rig/` — 面带（`paths.js` + `knots/*.js`）、碗口、长柄勺（`ladle.js`）、蒸汽的共享几何状态
- `src/kit/` — 确定性随机/噪声、材质底图、水墨工具（`ink.js`）、p5.brush 离屏层（`brush.js`）、文字与曲线
- `src/scenes/` — 片头、全部 20 格独立美术风格场景、片尾 7×3 画墙与出餐窗口（`lib/` 存放各格缓存模块）
- `src/main/` — 场景调度、镜头、以面带为界的过框擦除、14→15/20→片尾硬切、美术风格卡与字幕；`renderAt(t)` 为唯一入口
- `audio/` — 原创乐谱、OfflineAudioContext 离线合成引擎与合成对白
- `briefs/` — 场景制作合同、20 格美术简报与声音简报
- `tools/` — 预览服务、逐帧渲染、音频渲染、截图、接触表、过框检查与 ffmpeg 合成脚本

许可见 `LICENSE`（代码 MIT）与 `THIRD_PARTY_NOTICES.md`。
