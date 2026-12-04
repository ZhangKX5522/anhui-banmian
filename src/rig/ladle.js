// 长柄勺共享几何：14 默片剪影与 15 示波器读取同一个 ladle(t)，过框强拍（89s）一帧接一帧对齐。
// 由 14/15 格作者维护。只算几何，不负责绘制。
import { smooth, clamp } from '../beat/beat.js';

const LADLE_PIVOT = [860, 150];
const LADLE_R = 420;
export function ladle(t) {
  // 倾角：86s 开始倾斜，89s 强拍约 32°，之后继续浇；93s 轻敲一下
  const a0 = -0.15;
  let ang = a0;
  ang += smooth((t - 85.5) / 3.5) * (0.56 + 0.15);            // → 约 32°（相对水平）
  ang += smooth((t - 89) / 1.5) * 0.45;                         // 浇
  ang -= smooth((t - 92) / 1.0) * 0.6;                          // 收
  const tap = Math.max(0, 1 - Math.abs(t - 93.0) / 0.12) * 0.08; // 93s 轻敲
  ang += tap;
  const lip = [LADLE_PIVOT[0] - Math.cos(ang) * LADLE_R, LADLE_PIVOT[1] + Math.sin(ang) * LADLE_R];
  // 卤汁流：从勺口落下的抛物线点列，流量随倾角
  const rate = clamp((t - 88.9) / 0.4) * (1 - clamp((t - 92.2) / 0.5));
  const stream = [];
  const len = 320 * rate;
  for (let i = 0; i <= 24; i++) {
    const s = (i / 24) * len;
    stream.push([lip[0] - 18 * (s / 320), lip[1] + s]);
  }
  return { pivot: LADLE_PIVOT, angle: ang, lip, R: LADLE_R, bowlR: 90, rate, stream, tap: tap > 0 };
}

