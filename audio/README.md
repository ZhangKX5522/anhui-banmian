# 音频（OfflineAudioContext 纯音乐 + 程序拟音，不含人声对白）

全片 137.000 s、48 kHz、立体声、24-bit PCM，120 BPM（4/4 拍），与画面时间轴逐样本对齐。画面内全部字幕（含对白字幕）保留在画面层 `src/main/captions.js`。

## 文件说明
- `audio/score.js`：原创主旋律、和声、片头/20 格/片尾配器表、拟音时间点。
- `audio/synth.js`：基于 Web Audio `OfflineAudioContext` 的确定性合成引擎（含软限幅、18 格旧磁带 wow/flutter 与效果声部跳针、13 格 81.5–81.75 s 半拍全静）。
- `audio/audio.html`：供 Puppeteer 打开离线渲染 WAV 的入口页面。
- `tools/render-audio.mjs`：通过无头 Chrome 离线合成 `audio/mix.wav`（默认纯音乐 + 拟音、不含人声；可加 `--solo music` 仅输出纯音乐，或 `--stems` 导出分轨）。

## 重新生成音频
```sh
node tools/render-audio.mjs              # 默认：纯音乐 + 拟音（无对白人声）
node tools/render-audio.mjs --solo music # 可选：仅纯音乐（无拟音、无人声）
```
