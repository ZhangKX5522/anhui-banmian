// 01/02 两格共用的私有小工具：离屏图层、粗糙路径、颜料颗粒化、斑点图案。
import { makeCanvas, vnoise, fbm, hash2, cached } from '../../kit/kit.js';

export const RES = 1.25; // 缓存图层的像素/逻辑单位

/** 建一个逻辑尺寸 w×h 的离屏图层，原点在图层左上角 (x0,y0) 的逻辑位置 */
export function layer(x0, y0, w, h, draw, res = RES) {
  const cv = makeCanvas(Math.ceil(w * res), Math.ceil(h * res));
  const ctx = cv.getContext('2d');
  ctx.scale(res, res);
  ctx.translate(-x0, -y0);
  draw(ctx);
  return { cv, x0, y0, w, h, res };
}
export function blit(ctx, L, dx = 0, dy = 0, alpha = 1) {
  if (!L || alpha <= 0.002) return;
  const a = ctx.globalAlpha;
  ctx.globalAlpha = a * Math.min(1, alpha);
  ctx.drawImage(L.cv, L.x0 + dx, L.y0 + dy, L.w, L.h);
  ctx.globalAlpha = a;
}

/** 折线细分并沿法向用噪声抖动（确定性） */
export function roughen(pts, closed, step, amp, seed) {
  const out = [];
  const n = pts.length;
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const L = Math.hypot(dx, dy) || 1;
    const k = Math.max(1, Math.ceil(L / step));
    for (let j = 0; j < k; j++) {
      const u = j / k;
      const x = a[0] + dx * u, y = a[1] + dy * u;
      const nn = (vnoise(x * 0.07, y * 0.07, seed) - 0.5) * 2 + (hash2(x | 0, y | 0, seed) - 0.5) * 0.5;
      out.push([x - (dy / L) * nn * amp, y + (dx / L) * nn * amp]);
    }
  }
  if (!closed) out.push(pts[n - 1].slice());
  return out;
}
export function tracePts(ctx, pts, closed = true) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) i ? ctx.lineTo(pts[i][0], pts[i][1]) : ctx.moveTo(pts[i][0], pts[i][1]);
  if (closed) ctx.closePath();
}
/** 椭圆 / 圆角框的点列 */
export function ellipsePts(cx, cy, rx, ry, n = 40, a0 = 0) {
  const o = [];
  for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2; o.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); }
  return o;
}

/**
 * 颜料颗粒化：按 fbm 调制透明度（手指蘸色的浓淡），再打上细小的掉色斑点。
 * 直接改 canvas 像素（只在缓存生成时调用）。
 */
export function pigmentize(cv, seed, o = {}) {
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  const sc = o.scale ?? 0.025, dens = o.density ?? 0.45, speck = o.speck ?? 0.1, sp2 = o.speckSize ?? 2;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (d[i + 3] === 0) continue;
      const n = fbm(x * sc, y * sc, seed, 3);
      let a = 1 - dens * Math.max(0, 1 - n * 1.6);
      const h = hash2((x / sp2) | 0, (y / sp2) | 0, seed + 3);
      if (h < speck) a *= 0.12;
      else if (h < speck * 2.2) a *= 0.6;
      d[i + 3] = d[i + 3] * Math.max(0, Math.min(1, a));
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

/** 把一张图层按噪声阈值拆成 k 个互不重叠的\"渗出\"环（颜料从岩面渗出的逐步显现） */
export function revealRings(L, k, seed, scale = 0.018) {
  const W = L.cv.width, H = L.cv.height;
  const src = L.cv.getContext('2d').getImageData(0, 0, W, H).data;
  const nf = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) nf[y * W + x] = 0.7 * fbm(x * scale, y * scale, seed, 2) + 0.3 * hash2(x, y, seed + 9);
  const rings = [];
  for (let r = 0; r < k; r++) {
    const lo = r === 0 ? -1 : 0.18 + (0.64 * r) / k, hi = r === k - 1 ? 2 : 0.18 + (0.64 * (r + 1)) / k;
    const cv = makeCanvas(W, H);
    const cx = cv.getContext('2d');
    const img = cx.createImageData(W, H);
    const d = img.data;
    for (let i = 0; i < W * H; i++) {
      const v = nf[i];
      if (v >= lo && v < hi) { d[i * 4] = src[i * 4]; d[i * 4 + 1] = src[i * 4 + 1]; d[i * 4 + 2] = src[i * 4 + 2]; d[i * 4 + 3] = src[i * 4 + 3]; }
    }
    cx.putImageData(img, 0, 0);
    rings.push({ cv, x0: L.x0, y0: L.y0, w: L.w, h: L.h });
  }
  return rings;
}
/** 画渗出进度 a∈[0,1] */
export function drawReveal(ctx, L, rings, a, dx = 0) {
  if (a <= 0) return;
  if (a >= 1) return blit(ctx, L, dx);
  const f = a * rings.length;
  const k0 = Math.floor(f), u = f - k0;
  for (let i = 0; i < k0; i++) blit(ctx, rings[i], dx);
  if (k0 < rings.length) blit(ctx, rings[k0], dx, 0, u);
}

/** 斑点图案（颜料里没吃进的岩面颗粒），返回可平铺的 canvas */
export function speckTile(key, size, count, color, seed, rMin = 0.6, rMax = 1.8) {
  return cached('s0x:speck:' + key, () => {
    const cv = makeCanvas(size, size);
    const ctx = cv.getContext('2d');
    let s = seed;
    for (let i = 0; i < count; i++) {
      const x = hash2(i, 1, s) * size, y = hash2(i, 2, s) * size;
      const r = rMin + (rMax - rMin) * Math.pow(hash2(i, 3, s), 2);
      ctx.fillStyle = color.replace('A', (0.35 + 0.6 * hash2(i, 4, s)).toFixed(2));
      for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
        ctx.beginPath(); ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2); ctx.fill();
      }
    }
    return cv;
  });
}
const _pat = new WeakMap();
/** 取某个 ctx 上的平铺图案（按 ctx 缓存） */
export function patternOf(ctx, tile) {
  let m = _pat.get(ctx);
  if (!m) { m = new Map(); _pat.set(ctx, m); }
  if (!m.has(tile)) m.set(tile, ctx.createPattern(tile, 'repeat'));
  return m.get(tile);
}
