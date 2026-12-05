// s09 八大山人写意：摔面的运动学 / 简化物理（全部由 local 时间确定性计算）。
// 面带：index 0 = 面尾（右手 B 握），index n-1 = 面头（左手 A 握，= rig 头部轨迹）。
// - 握持阶段（local ≤ 4）：两手之间的悬链（抛物线近似，弧长守恒求下垂），
//   + 中段惯性滞后（二阶弹簧，受双手竖直加速度驱动；从段首固定步长积分，模块内一次性预计算缓存）
//   + 案板接触（拍平）+ 接触区驻波（阻尼余振）+ 落板后中段回弹。
// - 甩出阶段（local > 4）：面头沿 rig 轨迹飞出，身体"随头而行"（follow-the-leader），
//   尚未被拉起的部分停留在 4.0 时的形状上并受重力落回案板，叠加衰减的鞭梢波。
import { headAt } from '../../rig/rig.js';
import { clamp, smooth } from '../../beat/beat.js';

export const T0 = 53;           // 段首（全片秒）
export const BOARD_Y = 726;     // 案板面（面条躺平的高度）
export const BOARD_X0 = 165, BOARD_X1 = 960;
export const L0 = 560;          // 面剂初始长度
export const RELEASE = 4.0;     // 甩出时刻（local）

// ---------- 分段 Hermite（local 时间） ----------
function hermite(knots) {
  const n = knots.length;
  return (t) => {
    if (t <= knots[0].t) return knots[0].p.slice();
    if (t >= knots[n - 1].t) return knots[n - 1].p.slice();
    let i = 0;
    while (i < n - 2 && knots[i + 1].t <= t) i++;
    const k0 = knots[i], k1 = knots[i + 1], h = k1.t - k0.t, u = (t - k0.t) / h;
    const u2 = u * u, u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
    return [0, 1].map((c) => h00 * k0.p[c] + h10 * h * k0.v[c] + h01 * k1.p[c] + h11 * h * k1.v[c]);
  };
}

// 右手 B（握面尾）。与左手（rig 头部）同拍：1.8 蓄力顶点、2.0 落板、2.8/3.0 第二摔、3.5 再抻、4.0 甩出。
const B_PATH = hermite([
  { t: 0.0, p: [760, 735], v: [-40, -60] },
  { t: 0.5, p: [735, 680], v: [-40, -120] },
  { t: 1.0, p: [690, 560], v: [60, -160] },
  { t: 1.5, p: [780, 400], v: [80, -260] },
  { t: 1.8, p: [800, 300], v: [0, 0] },
  { t: 1.93, p: [797, 585], v: [0, 1900] },
  { t: 2.0, p: [792, 712], v: [0, 0] },
  { t: 2.15, p: [790, 700], v: [-10, -110] },
  { t: 2.5, p: [765, 615], v: [-40, -260] },
  { t: 2.8, p: [748, 520], v: [0, 0] },
  { t: 2.93, p: [750, 635], v: [0, 1350] },
  { t: 3.0, p: [752, 712], v: [0, 0] },
  { t: 3.25, p: [770, 690], v: [120, -120] },
  { t: 3.5, p: [860, 565], v: [60, -150] },
  { t: 3.8, p: [840, 610], v: [-60, 160] },
  { t: 4.0, p: [790, 640], v: [-150, -200] },
]);
const REST_A = [330, 655], REST_B = [800, 660];

const headLocal = (tau) => headAt(T0 + tau).p;
const headVel = (tau) => headAt(T0 + tau).v;

/** 松手后的手：顺势冲出一点（指数衰减），再缓缓落回休息位 */
function afterRelease(p4, v4, rest, tau) {
  const s = tau - RELEASE, k = 0.12;
  const q = [p4[0] + v4[0] * k * (1 - Math.exp(-s / k)), p4[1] + v4[1] * k * (1 - Math.exp(-s / k))];
  const u = smooth((tau - 4.3) / 1.1);
  return [q[0] + (rest[0] - q[0]) * u, q[1] + (rest[1] - q[1]) * u];
}
export function handA(tau) {
  if (tau <= RELEASE) return headLocal(tau);
  return afterRelease(headLocal(RELEASE), headVel(RELEASE), REST_A, tau);
}
export function handB(tau) {
  if (tau <= RELEASE) return B_PATH(tau);
  const e = 1e-3;
  const p4 = B_PATH(RELEASE), pm = B_PATH(RELEASE - e);
  return afterRelease(p4, [(p4[0] - pm[0]) / e, (p4[1] - pm[1]) / e], REST_B, tau);
}

/** 面条长度：抻长时变长（1–1.8 s、3.3–3.6 s），甩出后再被拉长一点 */
export function lengthAt(tau) {
  let L = L0 + 160 * smooth((tau - 1.0) / 0.8);
  L += 120 * smooth((tau - 3.3) / 0.3);
  L += 60 * smooth((tau - 4.0) / 1.4);
  return L;
}

// ---------- 撞击包络 ----------
/** 两次落板的冲击量：落板前 0.07 s 快速升到峰值，峰值恰在 2.0 / 3.0，之后指数衰减 */
export function impact(tau) {
  const one = (ti, amp, dec) => {
    if (tau < ti - 0.07) return 0;
    if (tau < ti) return amp * smooth((tau - (ti - 0.07)) / 0.07);
    return amp * Math.exp(-(tau - ti) / dec);
  };
  return Math.max(one(2.0, 1, 0.35), one(3.0, 0.6, 0.3));
}
/** 接触区驻波振幅（带符号，阻尼振荡；2.0 / 3.0 那一帧为正峰值） */
function rippleAmp(tau) {
  const one = (ti, amp) => {
    if (tau < ti - 0.07) return 0;
    if (tau < ti) return amp * smooth((tau - (ti - 0.07)) / 0.07);
    const s = tau - ti;
    return amp * Math.exp(-s / 0.3) * Math.cos((2 * Math.PI * s) / 0.2);
  };
  return one(2.0, 14) + one(3.0, 9);
}
/** 落板后中段弹起（向上为正） */
function liftAt(tau) {
  const one = (ti, amp, dec, per) => {
    const s = tau - ti;
    if (s <= 0 || s > 1.2) return 0;
    return amp * Math.exp(-s / dec) * Math.abs(Math.sin((Math.PI * s) / per));
  };
  return one(2.0, 85, 0.22, 0.26) + one(3.0, 45, 0.18, 0.22);
}

// ---------- 中段惯性滞后：m'' = -ω²m - 2ζωm' - a_hand（固定步长积分，预计算） ----------
const SP_RATE = 600, SP_T0 = -0.5, SP_T1 = 4.5;
let SPRING = null;
function springTable() {
  if (SPRING) return SPRING;
  const N = Math.ceil((SP_T1 - SP_T0) * SP_RATE) + 1;
  const tab = new Float32Array(N);
  const dt = 1 / SP_RATE, w = 2 * Math.PI * 2.4, z = 0.32;
  const yh = (t) => (handA(Math.min(t, RELEASE))[1] + handB(Math.min(t, RELEASE))[1]) / 2;
  let m = 0, mv = 0;
  for (let i = 0; i < N; i++) {
    const t = SP_T0 + i * dt;
    const acc = (yh(t + dt) - 2 * yh(t) + yh(t - dt)) / (dt * dt);
    // 半隐式欧拉
    mv += (-w * w * m - 2 * z * w * mv - acc) * dt;
    m += mv * dt;
    tab[i] = clamp(m, -140, 170);
  }
  SPRING = tab;
  return tab;
}
function springAt(tau) {
  const tab = springTable();
  const f = (clamp(tau, SP_T0, SP_T1) - SP_T0) * SP_RATE;
  const i = Math.min(tab.length - 2, Math.floor(f));
  return tab[i] + (tab[i + 1] - tab[i]) * (f - i);
}

// ---------- 工具：带附加通道的弧长重采样 ----------
function resampleC(pts, ch, n) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[cum.length - 1] || 1;
  const out = [], och = new Float32Array(n);
  let j = 0;
  for (let i = 0; i < n; i++) {
    const s = (L * i) / (n - 1);
    while (j < cum.length - 2 && cum[j + 1] < s) j++;
    const seg = cum[j + 1] - cum[j] || 1, u = clamp((s - cum[j]) / seg);
    out.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u]);
    och[i] = ch ? ch[j] + (ch[j + 1] - ch[j]) * u : 0;
  }
  return { pts: out, ch: och, L };
}

/** 握持阶段的面条形状 */
export function strandHeld(tau, n = 96) {
  const A = handA(tau), B = handB(tau);
  const L = lengthAt(tau);
  const D = Math.hypot(A[0] - B[0], A[1] - B[1]) || 1;
  const sag = Math.min(420, Math.sqrt(Math.max(0, (3 * D * (L - D)) / 8)));
  const m = springAt(tau);
  const ra = rippleAmp(tau), lift = liftAt(tau);
  const xc = (A[0] + B[0]) / 2;
  const k = (2 * Math.PI) / 120;
  const span = A[0] - B[0] || 1;
  const M = 160, raw = [], con = [];
  for (let i = 0; i < M; i++) {
    const u = i / (M - 1);
    const x = B[0] + (A[0] - B[0]) * u;
    const yPre = B[1] + (A[1] - B[1]) * u + (sag + m) * 4 * u * (1 - u);
    let y = yPre, cw = 0;
    if (x > BOARD_X0 && x < BOARD_X1 && yPre > BOARD_Y - 2) {
      cw = smooth((yPre - BOARD_Y + 2) / 30);
      y = Math.min(yPre, BOARD_Y);
      // 拍平成波浪：接触区驻波（案板面是 3/4 俯视的一条带，波浪在面内上下起伏）
      const wx = Math.pow(Math.max(0, Math.sin(Math.PI * clamp((x - B[0]) / span))), 0.7);
      y += ra * cw * wx * (0.75 + 0.25 * Math.sin(x * 0.021 + 2.0)) * Math.sin(k * (x - xc) + 0.6 + 0.9 * Math.sin(x * 0.012));
      y += (1.5 + 2.5 * cw) * Math.sin(x * 0.045 + 1.3) * cw; // 静置时也有一点自然弯曲
    }
    y -= lift * Math.pow(Math.sin(Math.PI * u), 1.3);
    raw.push([x, y]);
    con.push(cw * (1 - clamp(lift / 40)));
  }
  const r = resampleC(raw, con, n);
  return { pts: r.pts, contact: r.ch, len: r.L };
}

// ---------- 甩出阶段 ----------
const HP_RATE = 240;
let HP = null;
function headPath() {
  if (HP) return HP;
  const N = Math.ceil((6.5 - RELEASE) * HP_RATE) + 1;
  const P = [], S = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    P.push(headLocal(RELEASE + i / HP_RATE));
    if (i) S[i] = S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  }
  HP = { P, S, S4: strandHeld(RELEASE, 120) };
  return HP;
}

export function strandFree(tau, n = 96) {
  const { P, S, S4 } = headPath();
  const f = clamp((tau - RELEASE) * HP_RATE, 0, P.length - 1);
  const i1 = Math.floor(f);
  const head = headLocal(tau);
  const L = lengthAt(tau);
  const dtr = tau - RELEASE;
  // 由头向尾：飞行路径（倒序）→ 4.0 时的形状（从头端到尾端）→ 尾端沿切线外延
  const poly = [head];
  for (let i = i1; i >= 0; i--) poly.push(P[i]);
  const s4 = S4.pts;
  const g = 1800;
  let acc = 0;
  for (let j = s4.length - 2; j >= 0; j--) {
    acc += Math.hypot(s4[j + 1][0] - s4[j][0], s4[j + 1][1] - s4[j][1]);
    let x = s4[j][0], y = s4[j][1];
    // 尚未拉起的部分受重力落回案板（离路径越远越自由）
    if (y < BOARD_Y) {
      y = y + 0.5 * g * dtr * dtr * smooth(acc / 90);
      if (x > BOARD_X0 && x < BOARD_X1) y = Math.min(y, BOARD_Y);
    }
    poly.push([x, y]);
  }
  const a = s4[0], b = s4[1];
  const dd = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
  poly.push([a[0] + ((a[0] - b[0]) / dd) * 300, Math.min(BOARD_Y, a[1] + ((a[1] - b[1]) / dd) * 300)]);
  // 截取弧长 L
  const cut = [poly[0]];
  let s = 0;
  for (let i = 1; i < poly.length; i++) {
    const d = Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]);
    if (s + d >= L) { const u = (L - s) / (d || 1); cut.push([poly[i - 1][0] + (poly[i][0] - poly[i - 1][0]) * u, poly[i - 1][1] + (poly[i][1] - poly[i - 1][1]) * u]); break; }
    s += d; cut.push(poly[i]);
  }
  cut.reverse(); // 由尾到头
  const r = resampleC(cut, null, n);
  // 鞭梢波：从头向尾传播，尾部幅度大，随时间衰减
  const pts = r.pts;
  const amp = 34 * Math.exp(-dtr / 0.55) * smooth(dtr / 0.12);
  if (amp > 0.05) {
    const out = pts.map((p, i) => {
      const a0 = pts[Math.max(0, i - 1)], b0 = pts[Math.min(n - 1, i + 1)];
      let dx = b0[0] - a0[0], dy = b0[1] - a0[1];
      const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const sh = (1 - i / (n - 1)) * r.L; // 距头弧长
      const off = amp * Math.sin((2 * Math.PI * sh) / 280 - 13 * dtr) * smooth(sh / 160);
      return [p[0] - dy * off, p[1] + dx * off];
    });
    return { pts: out, contact: new Float32Array(n), len: r.L };
  }
  return { pts, contact: new Float32Array(n), len: r.L };
}

export function strandAt(tau, n = 96) {
  return tau <= RELEASE ? strandHeld(tau, n) : strandFree(tau, n);
}
