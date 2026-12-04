# 《安徽牛肉板面》

2 分 17 秒代码动画短片（p5.js 逐帧绘制 · Puppeteer 导出 · ffmpeg 合成）。

## 环境
macOS / Linux，Node 20+，ffmpeg，Google Chrome（或设置 `CHROME_PATH`）。

```sh
npm install
npm run preview                 # http://127.0.0.1:5173/  （?t=秒 跳到指定时间）
npm run check                   # 面带交接检查（纯 Node）
node tools/render.mjs --fps 30  # 逐帧导出到 frames/f30
sh tools/encode.sh 30           # 合成 out/anhui-banmian_30fps.mp4
node tools/contact.mjs --preset panels|handoffs|around --at 89
node tools/shot.mjs --t 12.5,89
sh tools/fps-compare.sh         # 30 / 60 fps 对比
```

## 结构
- `src/beat` 节拍网格（120 BPM，片头 5 s + 20×6 s + 片尾 12 s）
- `src/rig` 面带、碗口、勺子、蒸汽的共享几何；`paths.js` 是面带轨迹与过框交接点
- `src/kit` 纸纹、噪声、文字、曲线工具
- `src/scenes` 片头、20 格、片尾（每格 1000×1000 逻辑空间）
- `src/main` 调度、镜头、过框擦除、风格卡、字幕；`renderAt(t)` 为唯一入口
- `tools` 导出、截图、接触表、交接检查、合成；`briefs` 美术简报；`audio` 声音

许可见 `LICENSE`（代码 MIT）与 `THIRD_PARTY_NOTICES.md`。
