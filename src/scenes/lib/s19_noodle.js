// s19 私有：写实宽面条带绘制（厚度 + 扭转 + 半透明边 + 挂红油 + 高光）。
// 坐标系由调用方决定（静态层用内容坐标，面带用逻辑坐标）。
import { vnoise } from '../../kit/kit.js';

const CREAM = [250, 228, 178];
const SHADE = [204, 160, 104];
const SIDE = [228, 188, 122];

const mixc = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

/** 计算条带几何：每点法向与截面投影区间 */
export function stripGeom(pts, o) {
  const n = pts.length;
  const w = o.w, th = o.th ?? w * 0.2;
  const seed = o.seed ?? 1;
  const G = [];
  for (let i = 0; i < n; i++) {
    const a0 = pts[Math.max(0, i - 1)], b0 = pts[Math.min(n - 1, i + 1)];
    let tx = b0[0] - a0[0], ty = b0[1] - a0[1];
    const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d;
    const u = i / (n - 1);
    const f = o.twist ? o.twist(u) : 0;
    // 手工面宽度略不匀
    const tp = (o.taper ? o.taper(u) : 1) * (1 + 0.07 * (vnoise(u * 7, 1, seed) - 0.5));
    const cf = Math.cos(f), sf = Math.sin(f);
    const a = (w / 2) * cf * tp, b = (th / 2) * sf;
    const s2 = cf >= 0 ? 1 : -1, s1 = sf >= 0 ? 1 : -1;
    const flo = -Math.abs(a) - s2 * b, fhi = Math.abs(a) - s2 * b;
    const slo = s1 * a - Math.abs(b), shi = s1 * a + Math.abs(b);
    G.push({ p: pts[i], nx: -ty, ny: tx, u, cf, flo, fhi, slo, shi, lo: Math.min(flo, slo), hi: Math.max(fhi, shi) });
  }
  return G;
}
export const at = (g, v) => [g.p[0] + g.nx * v, g.p[1] + g.ny * v];

export function bandPath(ctx, G, i0, i1, fl, fh) {
  ctx.beginPath();
  for (let i = i0; i <= i1; i++) { const q = at(G[i], fl(G[i])); i === i0 ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); }
  for (let i = i1; i >= i0; i--) { const q = at(G[i], fh(G[i])); ctx.lineTo(q[0], q[1]); }
  ctx.closePath();
}
function runs(G, test) {
  const out = []; let s = -1;
  for (let i = 0; i < G.length; i++) {
    const ok = test(G[i], i);
    if (ok && s < 0) s = i;
    if ((!ok || i === G.length - 1) && s >= 0) { const e = ok ? i : i - 1; if (e > s) out.push([s, e]); s = -1; }
  }
  return out;
}
const mid = (g, k) => (g.flo + g.fhi) / 2 + (g.fhi - g.flo) / 2 * k;

/**
 * 画一条写实宽面。
 * o: {w, th, twist(u), taper(u), stain(u) 0..1（汤色浸染）, oil 0..1, seed, gloss 0..1, edgeGlow 0..1, dim 0..1, beads}
 */
export function drawNoodleStrip(ctx, pts, o) {
  const n = pts.length;
  if (n < 2) return null;
  const G = stripGeom(pts, o);
  const seed = o.seed ?? 1;
  const stain = o.stain || (() => 0);
  const dim = o.dim ?? 0;
  const oil = o.oil ?? 0.6;
  const W = o.w;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // 1) 半透明外缘（面边薄，透光）
  bandPath(ctx, G, 0, n - 1, (g) => g.lo, (g) => g.hi);
  ctx.fillStyle = css(mixc([255, 226, 170], [120, 60, 30], dim * 0.4), 0.62);
  ctx.fill();
  // 2) 面身：逐段不透明着色（朝向越正越亮），整体挂一层红油暖色
  for (let i = 0; i < n - 1; i++) {
    const g0 = G[i], g1 = G[i + 1];
    const facing = Math.abs((g0.cf + g1.cf) / 2);
    const uu = (g0.u + g1.u) / 2;
    let col = mixc(SHADE, CREAM, 0.3 + 0.7 * Math.pow(facing, 0.8));
    col = mixc(col, [240, 150, 74], (0.16 + 0.22 * vnoise(uu * 6, 2, seed)) * oil);
    const st = stain(uu);
    if (st > 0) col = mixc(col, [200, 84, 34], Math.min(1, st) * 0.75);
    col = mixc(col, [110, 64, 36], dim * 0.4);
    const k = 0.8;
    const c0 = (g0.flo + g0.fhi) / 2, h0 = (g0.fhi - g0.flo) / 2 * k, c1 = (g1.flo + g1.fhi) / 2, h1 = (g1.fhi - g1.flo) / 2 * k;
    const a0 = at(g0, c0 - h0), b0 = at(g0, c0 + h0), a1 = at(g1, c1 - h1), b1 = at(g1, c1 + h1);
    ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); ctx.lineTo(b1[0], b1[1]); ctx.lineTo(b0[0], b0[1]); ctx.closePath();
    ctx.fillStyle = css(col); ctx.strokeStyle = css(col); ctx.lineWidth = 0.8;
    ctx.fill(); ctx.stroke();
    // 侧面（厚度带）
    const sw0 = g0.shi - g0.slo;
    if (sw0 > 1 && (g0.fhi - g0.flo) < (g0.hi - g0.lo) - 0.5) {
      let sc = mixc(SIDE, [176, 118, 62], 0.3 * (1 - facing));
      if (st > 0) sc = mixc(sc, [190, 76, 30], Math.min(1, st) * 0.7);
      sc = mixc(sc, [110, 60, 30], dim * 0.4);
      const d0 = at(g0, g0.slo), e0 = at(g0, g0.shi), d1 = at(g1, g1.slo), e1 = at(g1, g1.shi);
      ctx.beginPath(); ctx.moveTo(d0[0], d0[1]); ctx.lineTo(d1[0], d1[1]); ctx.lineTo(e1[0], e1[1]); ctx.lineTo(e0[0], e0[1]); ctx.closePath();
      ctx.fillStyle = css(sc); ctx.strokeStyle = css(sc); ctx.lineWidth = 0.6;
      ctx.fill(); ctx.stroke();
      // 侧面与正面交界的细亮线（厚度感）
    }
  }
  // 3) 挂红油：柔和的大片油膜（低透明度、宽、无硬边感）
  for (let q = 0; q < 3; q++) {
    const r1 = vnoise(q * 3.1, seed, seed + 5), r2 = vnoise(q * 5.7, seed, seed + 9);
    const u0 = 0.05 + r1 * 0.6, u1 = Math.min(1, u0 + 0.2 + 0.3 * r2);
    const i0 = Math.floor(u0 * (n - 1)), i1 = Math.max(i0 + 2, Math.floor(u1 * (n - 1)));
    if (i1 >= n) continue;
    const off = (vnoise(q * 2.3, 7, seed) - 0.5) * 0.6;
    for (const [wid, al] of [[0.75, 0.12], [0.4, 0.14]]) {
      bandPath(ctx, G, i0, i1,
        (g) => { const e = Math.sin(Math.PI * (g.u - u0) / (u1 - u0)); return mid(g, off - wid * e); },
        (g) => { const e = Math.sin(Math.PI * (g.u - u0) / (u1 - u0)); return mid(g, off + wid * e); });
      ctx.fillStyle = `rgba(226,84,24,${al * oil * 1.6})`;
      ctx.fill();
    }
  }
  // 4) 高光：迎光一侧的湿亮带（宽柔 + 窄亮），按连续段描边避免接缝
  const gloss = o.gloss ?? 0.8;
  if (gloss > 0) {
    const R = runs(G, (g) => Math.abs(g.cf) > 0.55 && stain(g.u) < 0.4);
    for (const [s, e] of R) {
      for (const [k, lw, al] of [[-0.38, 0.26, 0.16], [-0.42, 0.08, 0.5], [0.3, 0.05, 0.22]]) {
        ctx.beginPath();
        for (let i = s; i <= e; i++) { const p = at(G[i], mid(G[i], k)); i === s ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); }
        ctx.strokeStyle = `rgba(255,250,236,${al * gloss})`;
        ctx.lineWidth = W * lw;
        ctx.stroke();
      }
    }
  }
  // 5) 半透明边的透光亮线（逆光）
  const eg = o.edgeGlow ?? 0.6;
  if (eg > 0) {
    ctx.lineWidth = Math.max(0.6, W * 0.035);
    for (const side of [0, 1]) {
      ctx.beginPath();
      for (let i = 0; i < n; i++) { const g = G[i]; const q = at(g, side ? g.hi : g.lo); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
      ctx.strokeStyle = side ? `rgba(255,214,150,${0.4 * eg})` : `rgba(255,246,220,${0.7 * eg})`;
      ctx.stroke();
    }
  }
  // 6) 挂在面上的小油珠
  const beads = o.beads ?? 0;
  for (let q = 0; q < beads; q++) {
    const u = 0.12 + 0.8 * vnoise(q * 4.3, 11, seed);
    const i = Math.min(n - 1, Math.floor(u * (n - 1)));
    const g = G[i];
    if (Math.abs(g.cf) < 0.4) continue;
    const p = at(g, mid(g, (vnoise(q * 2.9, 13, seed) - 0.5) * 1.4));
    const r = W * (0.035 + 0.05 * vnoise(q * 7.1, 3, seed));
    ctx.fillStyle = 'rgba(214,70,20,0.75)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], r, r * 1.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,250,235,0.95)'; ctx.beginPath(); ctx.arc(p[0] - r * 0.3, p[1] - r * 0.35, r * 0.35, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  return G;
}

/** 用 destination-out 擦掉条带的浸没段（静态层用；alpha = depth(u)） */
export function eraseSubmerged(ctx, G, depth) {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < G.length - 1; i++) {
    const d = Math.min(1, depth((G[i].u + G[i + 1].u) / 2));
    if (d <= 0.01) continue;
    const g0 = G[i], g1 = G[i + 1];
    const a0 = at(g0, g0.lo - 2), b0 = at(g0, g0.hi + 2), a1 = at(g1, g1.lo - 2), b1 = at(g1, g1.hi + 2);
    ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); ctx.lineTo(b1[0], b1[1]); ctx.lineTo(b0[0], b0[1]); ctx.closePath();
    ctx.fillStyle = `rgba(0,0,0,${d})`; ctx.fill();
  }
  ctx.restore();
}

/** Catmull-Rom 采样 */
export function catmull(P, per = 12) {
  const out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((c) => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3)));
    }
  }
  out.push(P[P.length - 1].slice());
  return out;
}
export function bezier3(a, b, c, d, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    out.push([0, 1].map((k) => s * s * s * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t * t * t * d[k]));
  }
  return out;
}
