// 共享几何状态：面带、碗口、长柄勺、蒸汽。只算几何，不负责绘制。
// 一切都是时间 t 的纯函数（加上一次性确定性预计算）。
import { HEAD_KNOTS, SEG_STYLE, PAN_KNOTS, BOUNDARY_TYPE } from './paths.js';
import { BOUNDARIES, locate, smooth, clamp, lerp, TOTAL } from '../beat/beat.js';
import { resample } from '../kit/kit.js';

// ---------- 分段三次 Hermite（C¹） ----------
function makeHermite(knots) {
  const n = knots.length;
  const tang = knots.map((k, i) => {
    if (k.v) return k.v;
    const a = knots[Math.max(0, i - 1)], b = knots[Math.min(n - 1, i + 1)];
    const dt = b.t - a.t || 1;
    return [(b.p[0] - a.p[0]) / dt, (b.p[1] - a.p[1]) / dt];
  });
  function find(t) {
    let lo = 0, hi = n - 1;
    if (t <= knots[0].t) return -1;
    if (t >= knots[n - 1].t) return n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (knots[m].t <= t) lo = m; else hi = m; }
    return lo;
  }
  function at(t) {
    const i = find(t);
    if (i < 0) return { p: knots[0].p.slice(), v: [0, 0] };
    if (i >= n - 1) return { p: knots[n - 1].p.slice(), v: [0, 0] };
    const k0 = knots[i], k1 = knots[i + 1], h = k1.t - k0.t, u = (t - k0.t) / h;
    const m0 = tang[i], m1 = tang[i + 1];
    const u2 = u * u, u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
    const d00 = 6 * u2 - 6 * u, d10 = 3 * u2 - 4 * u + 1, d01 = -6 * u2 + 6 * u, d11 = 3 * u2 - 2 * u;
    const p = [0, 1].map((c) => h00 * k0.p[c] + h10 * h * m0[c] + h01 * k1.p[c] + h11 * h * m1[c]);
    const v = [0, 1].map((c) => (d00 * k0.p[c] + d10 * h * m0[c] + d01 * k1.p[c] + d11 * h * m1[c]) / h);
    return { p, v };
  }
  return { at, t0: knots[0].t, t1: knots[n - 1].t };
}

const head = makeHermite(HEAD_KNOTS);
const pan = makeHermite(PAN_KNOTS);
export const panAt = (t) => pan.at(t).p;
export const headAt = (t) => head.at(t);

// ---------- 预采样（240 Hz）与累计弧长 ----------
const RATE = 240;
const T0 = head.t0;
const NS = Math.ceil((TOTAL - T0) * RATE) + 2;
const SX = new Float32Array(NS), SY = new Float32Array(NS), SS = new Float64Array(NS), PX = new Float32Array(NS), PY = new Float32Array(NS);
(() => {
  let s = 0;
  for (let i = 0; i < NS; i++) {
    const t = T0 + i / RATE;
    const { p } = head.at(t);
    const q = pan.at(t).p;
    SX[i] = p[0]; SY[i] = p[1]; PX[i] = q[0]; PY[i] = q[1];
    if (i) s += Math.hypot(p[0] + q[0] - SX[i - 1] - PX[i - 1], p[1] + q[1] - SY[i - 1] - PY[i - 1]); // 世界坐标弧长
    SS[i] = s;
  }
})();

// ---------- 段样式（宽度/拖尾），过框 ±0.5s 平滑 ----------
function segStyleAt(t) {
  const { seg } = locate(t);
  let w = SEG_STYLE[seg].w, L = SEG_STYLE[seg].L;
  for (let b = 0; b < BOUNDARIES.length; b++) {
    const T = BOUNDARIES[b];
    if (Math.abs(t - T) < 0.5) {
      const u = smooth((t - T + 0.5) / 1.0);
      w = lerp(SEG_STYLE[b].w, SEG_STYLE[b + 1].w, u);
      L = lerp(SEG_STYLE[b].L, SEG_STYLE[b + 1].L, u);
    }
  }
  return { w, L };
}

/**
 * 面带状态（逻辑坐标，镜头缩放之前）。
 * pts: 由尾到头的 n 个点；head: {p, v, theta, speed}；w: 面宽；visible。
 * 拖尾"铺在世界里"：镜头平移时，已画出的部分随画面一起移动。
 */
export function ribbon(t, n = 96) {
  if (t < T0) return { visible: false, pts: [], head: { p: HEAD_KNOTS[0].p, v: [0, 0], theta: 0, speed: 0 }, w: 0 };
  const { p, v } = head.at(t);
  const q = pan.at(t);
  const { w, L } = segStyleAt(t);
  const fi = (t - T0) * RATE;
  const i1 = Math.min(NS - 1, Math.floor(fi));
  const Sh = SS[i1] + (SS[Math.min(NS - 1, i1 + 1)] - SS[i1]) * (fi - i1);
  // 二分找尾部
  let lo = 0, hi = i1;
  const target = Sh - L;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (SS[m] < target) lo = m; else hi = m; }
  const i0 = target <= 0 ? 0 : lo;
  const span = i1 - i0;
  const stride = Math.max(1, Math.floor(span / 300));
  const raw = [];
  for (let i = i0; i <= i1; i += stride) raw.push([SX[i] - (q.p[0] - PX[i]), SY[i] - (q.p[1] - PY[i])]);
  raw.push([p[0], p[1]]);
  const pts = raw.length >= 2 ? resample(raw, n) : [p.slice(), p.slice()];
  const sv = [v[0] + 0, v[1] + 0]; // 屏幕速度（头部在屏幕上的速度）
  const speed = Math.hypot(sv[0], sv[1]);
  let theta;
  if (speed > 1e-3) theta = Math.atan2(sv[1], sv[0]);
  else { const a = pts[pts.length - 2], b = pts[pts.length - 1]; theta = Math.atan2(b[1] - a[1], b[0] - a[0]); }
  return { visible: true, pts, head: { p, v: sv, theta, speed }, w, L, pan: q.p, panV: q.v };
}

/** 过框交接状态 H_b */
export function handoff(b) {
  const T = BOUNDARIES[b];
  const r = ribbon(T);
  return { b, T, type: BOUNDARY_TYPE[b], p: r.head.p, theta: r.head.theta, speed: r.head.speed, w: r.w };
}
export { BOUNDARY_TYPE };

// ---------- 碗口 ----------
/** 默认碗口：画面下部的椭圆。各格可在此基础上改。outro 与 20 格共用构图。 */
export function bowl(t) {
  return { c: [500, 640], rx: 280, ry: 84, tilt: 0, fill: 0.8 };
}

// ---------- 长柄勺（14→15 主匹配转场共用） ----------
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

// ---------- 蒸汽 ----------
/** 蒸汽：从发射点上升的若干条曲线（确定性），返回点列数组 */
export function steam(t, emitters = [[500, 560]], count = 3, height = 260) {
  const lines = [];
  emitters.forEach((e, ei) => {
    for (let k = 0; k < count; k++) {
      const ph = (t * 0.35 + k / count + ei * 0.13) % 1;
      const pts = [];
      for (let i = 0; i <= 20; i++) {
        const u = i / 20;
        const y = e[1] - (u + ph) * height * 0.6;
        const x = e[0] + (k - (count - 1) / 2) * 40 + Math.sin(u * 5 + t * 1.6 + k * 2 + ei) * 22 * u;
        pts.push([x, y]);
      }
      lines.push({ pts, alpha: Math.sin(Math.PI * ph) });
    }
  });
  return lines;
}
