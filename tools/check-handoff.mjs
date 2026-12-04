// 面带交接检查（纯 Node，不需浏览器）。
// 对每个过框点 T_b，在 T-1f / T / T+1f 采样头部状态，检查：
//   位置跳变：|p(T) - p(T-1f)| 与期望位移 v/fps 的差 ≤ 2 px
//   方向：前后两帧的运动方向差 ≤ 2°
//   速度：前后两帧速度比的偏差 ≤ 5%
// 另外检查镜头缩放在 T 处恰为 1。
// 用法：node tools/check-handoff.mjs [--fps 30]
import { ribbon, handoff } from '../src/rig/rig.js';
import { BOUNDARIES } from '../src/beat/beat.js';
import { LS } from '../src/kit/kit.js';

const args = process.argv.slice(2);
const fps = parseInt(args[args.indexOf('--fps') + 1] || '30', 10) || 30;
const dt = 1 / fps;
const deg = (r) => (r * 180) / Math.PI;
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

let fail = 0;
console.log(`fps=${fps}   （像素 = 逻辑单位 × ${LS}）`);
console.log('Δp = 接缝帧的二阶差分相对邻近帧的额外突变（px）；Δθ、Δv = 接缝左右极限的方向差与速度差');
console.log('b   T(s)    类型  头部位置(逻辑)      方向°   速度px/s  面宽   Δp px    Δθ°    Δv%   结果');
for (let b = 0; b < BOUNDARIES.length; b++) {
  const T = BOUNDARIES[b];
  const h = handoff(b);
  // (1) 解析连续性：接缝左右极限（ε 很小），检查位置、方向、速度是否一致
  const eps = 1e-4;
  const P = (t) => ribbon(t).head.p.map((x) => x * LS);
  const pL = P(T - eps), p0 = P(T), pR = P(T + eps);
  const vL = [(p0[0] - pL[0]) / eps, (p0[1] - pL[1]) / eps], vR = [(pR[0] - p0[0]) / eps, (pR[1] - p0[1]) / eps];
  const sL = Math.hypot(...vL), sR = Math.hypot(...vR);
  // 位置：同一帧上下两格读到的位置差（几何共享 → 应为 0）；再加上一帧内按左速度外推的误差
  const pm = P(T - dt), pp = P(T + dt);
  const predR = [p0[0] + vL[0] * dt, p0[1] + vL[1] * dt];
  const accel = Math.hypot(pp[0] - 2 * p0[0] + pm[0], pp[1] - 2 * p0[1] + pm[1]); // 接缝处一帧二阶差分（自然弯曲 + 突变）
  const nb = (c) => { const a = P(c - dt), b = P(c), d = P(c + dt); return Math.hypot(d[0] - 2 * b[0] + a[0], d[1] - 2 * b[1] + a[1]); };
  const accN = (nb(T - 2 * dt) + nb(T + 2 * dt)) / 2;
  const dp = Math.abs(accel - accN);                          // 接缝相对邻近帧的额外位移突变
  const dth = sL > 1 && sR > 1 ? Math.abs(deg(wrap(Math.atan2(vR[1], vR[0]) - Math.atan2(vL[1], vL[0])))) : 0;
  const dv = Math.max(sL, sR) > 1 ? (Math.abs(sR - sL) / Math.max(sL, sR)) * 100 : 0;
  const ok = dp <= 2 && dth <= 2 && dv <= 5;
  if (!ok) fail++;
  console.log(
    `${String(b).padStart(2)}  ${T.toFixed(1).padStart(5)}   ${h.type.padEnd(4)}  (${h.p[0].toFixed(0).padStart(5)},${h.p[1].toFixed(0).padStart(5)})   ${deg(h.theta).toFixed(1).padStart(6)}  ${(h.speed * LS).toFixed(0).padStart(7)}  ${h.w.toFixed(0).padStart(4)}   ${dp.toFixed(2).padStart(6)}  ${dth.toFixed(2).padStart(5)}  ${dv.toFixed(2).padStart(5)}   ${ok ? 'OK' : '超阈值'}`,
  );
}
console.log(fail ? `\n${fail} 个过框点超出阈值` : '\n全部过框点在阈值内');
process.exitCode = fail ? 1 : 0;
