// 面带轨迹数据（逻辑坐标，镜头变换之前）。
// 头部按时间关键点运动；过框时刻 T_b 的关键点是上下两格共享的交接点 H_b。
// 可见范围：x ∈ [-389, 1389]，y ∈ [0, 1000]。右下风格卡区与下方字幕区尽量避开。
// v: 可选的显式速度 [vx, vy]（逻辑单位/秒），不给时用相邻点有限差分（保证 C¹）。

import { BOUNDARY_KNOTS } from './knots/boundaries.js';
import intro from './knots/intro.js';
import s01 from './knots/s01.js'; import s02 from './knots/s02.js'; import s03 from './knots/s03.js'; import s04 from './knots/s04.js';
import s05 from './knots/s05.js'; import s06 from './knots/s06.js'; import s07 from './knots/s07.js'; import s08 from './knots/s08.js';
import s09 from './knots/s09.js'; import s10 from './knots/s10.js'; import s11 from './knots/s11.js'; import s12 from './knots/s12.js';
import s13 from './knots/s13.js'; import s14 from './knots/s14.js'; import s15 from './knots/s15.js'; import s16 from './knots/s16.js';
import s17 from './knots/s17.js'; import s18 from './knots/s18.js'; import s19 from './knots/s19.js'; import s20 from './knots/s20.js';
import outro from './knots/outro.js';

const SEG_KNOTS = [intro, s01, s02, s03, s04, s05, s06, s07, s08, s09, s10, s11, s12, s13, s14, s15, s16, s17, s18, s19, s20, outro];
const segRange = (i) => (i === 0 ? [0, 5] : i === 21 ? [125, 137] : [5 + 6 * (i - 1), 11 + 6 * (i - 1)]);
// 校验：段内关键点必须严格落在本段时间范围内（不含端点），否则忽略并警告
const inner = SEG_KNOTS.flatMap((arr, i) => {
  const [lo, hi] = segRange(i);
  return arr.filter((k) => {
    const ok = k.t > lo && (k.t < hi || (i === 21 && k.t <= hi));
    if (!ok) console.warn(`[rig] 段 ${i} 的关键点 t=${k.t} 超出 (${lo}, ${hi})，已忽略`);
    return ok;
  });
});
export const HEAD_KNOTS = [...BOUNDARY_KNOTS, ...inner].sort((a, b) => a.t - b.t);

/** 每段面宽（逻辑单位）与拖尾长度；在过框 ±0.5s 内平滑过渡 */
export const SEG_STYLE = [
  { w: 14, L: 1500 },  // intro 下划线
  { w: 14, L: 1500 },  // 01
  { w: 18, L: 1300 },  // 02
  { w: 8, L: 1400 },   // 03 白线
  { w: 26, L: 900 },   // 04 宽面
  { w: 10, L: 1600 },  // 05 路线
  { w: 26, L: 1000 },  // 06
  { w: 26, L: 1000 },  // 07
  { w: 8, L: 1400 },   // 08 金线
  { w: 34, L: 900 },   // 09 真面
  { w: 34, L: 900 },   // 10
  { w: 30, L: 900 },   // 11
  { w: 20, L: 900 },   // 12 蒸汽/油纹
  { w: 30, L: 800 },   // 13
  { w: 16, L: 700 },   // 14 卤汁
  { w: 14, L: 900 },   // 15
  { w: 30, L: 900 },   // 16
  { w: 18, L: 800 },   // 17 蒸汽
  { w: 26, L: 900 },   // 18
  { w: 40, L: 700 },   // 19 近景
  { w: 26, L: 900 },   // 20
  { w: 26, L: 600 },   // outro
];

/** 镜头平移关键点（逻辑单位；x 正 = 镜头右移，画面内容左移）。带显式速度。 */
export const PAN_KNOTS = [
  { t: 0, p: [0, 0], v: [0, 0] },
  { t: 4.0, p: [0, 0], v: [0, 0] },
  { t: 5.0, p: [450, 0], v: [900, 0] },   // 过框时镜头仍在右移
  { t: 6.0, p: [900, 0], v: [0, 0] },
  { t: 29.0, p: [900, 0], v: [0, 0] },
  { t: 35.0, p: [2300, 0], v: [0, 0] },   // 05 长卷横移
  { t: 137, p: [2300, 0], v: [0, 0] },
];

/** 过框方式：'wipe' = 以面带为界的一拍宽擦除；'cut' = 强拍硬切（几何不变） */
export const BOUNDARY_TYPE = Array.from({ length: 21 }, (_, b) => (b === 14 || b === 20 ? 'cut' : 'wipe'));
