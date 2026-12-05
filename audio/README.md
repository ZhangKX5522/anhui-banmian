# 音频（OfflineAudioContext 程序合成 + 合成对白）

全片 137.000 s、48 kHz、立体声、24-bit PCM，120 BPM（4/4 拍），与画面时间轴逐样本对齐。

## 文件说明
- `audio/score.js`：原创主旋律、和声、片头/20 格/片尾配器表、拟音与对白时间点。
- `audio/synth.js`：基于 Web Audio `OfflineAudioContext` 的确定性合成引擎（含软限幅、对白闪避、18 格旧磁带 wow/flutter 与效果声部跳针、13 格 81.5–81.75 s 半拍全静）。
- `audio/audio.html`：供 Puppeteer 打开离线渲染 WAV 的入口页面。
- `tools/make-voices.sh`：调用 macOS `say` + `afconvert` 生成 `audio/voice/*.wav`（可替换为原创录音）。
- `tools/render-audio.mjs`：通过无头 Chrome 离线合成 `audio/mix.wav`（可加 `--stems` 输出分轨）。

## 重新生成音频
```sh
sh tools/make-voices.sh      # 生成对白 WAV（可换成自己的原创录音放入 audio/voice/）
node tools/render-audio.mjs  # 离线合成 audio/mix.wav（约数秒）
```
