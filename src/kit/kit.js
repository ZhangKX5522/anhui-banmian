// 共享绘图工具包：确定性随机、噪声、纸纹、文字、缓存。
// 所有函数都是纯函数或基于确定性缓存，不读取 p5 的全局随机状态。

// ---------- 确定性随机 ----------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rng = (seed) => {
  const r = mulberry32(seed);
  const f = () => r();
  f.range = (a, b) => a + (b - a) * r();
  f.int = (a, b) => Math.floor(a + (b - a + 1) * r());
  f.pick = (arr) => arr[Math.floor(r() * arr.length)];
  f.gauss = () => { let u = 0, v = 0; while (u === 0) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  return f;
};
export function hash2(x, y, s = 0) {
  let h = (x | 0) * 374761393 + (y | 0) * 668265263 + (s | 0) * 2147483647;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}
const fade = (t) => t * t * (3 - 2 * t);
/** 值噪声 [0,1] */
export function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  const u = fade(xf), v = fade(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, s = 0, oct = 4) {
  let amp = 0.5, f = 1, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) { sum += amp * vnoise(x * f, y * f, s + i * 17); norm += amp; amp *= 0.5; f *= 2; }
  return sum / norm;
}

// ---------- 颜色 ----------
export function hex(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const mix = (c1, c2, u) => c1.map((v, i) => v + (c2[i] - v) * u);
export const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

// ---------- 缓存 ----------
const _cache = new Map();
let _scope = null;
/** 设置当前缓存作用域（main 在画某一段时设为段号），用于片尾生成墙面小图后回收内存 */
export function setCacheScope(s) { _scope = s; }
/** 回收某个作用域下的全部缓存 */
export function evictScope(s) { for (const [k, e] of _cache) if (e.scope === s) _cache.delete(k); }
/** 确定性缓存：同一 key 只生成一次（内容只依赖 key 与参数，不依赖时间） */
export function cached(key, make) {
  let e = _cache.get(key);
  if (!e) { e = { v: make(), scope: _scope }; _cache.set(key, e); }
  return e.v;
}

// ---------- 纸纹 / 材质底 ----------
/**
 * 生成一张 W×H 的材质底图（p5.Graphics），基色 + fbm 斑驳 + 纤维/颗粒。
 * opts: {base:'#e9dfc8', dark:'#b9a884', grain:0.06, blot:0.18, fiber:true, seed}
 */
export function textureLayer(p, key, W, H, opts = {}) {
  return cached('tex:' + key + ':' + W + 'x' + H, () => {
    const cv = makeCanvas(W, H);
    const cctx = cv.getContext('2d');
    const img = cctx.createImageData(W, H);
    const base = hex(opts.base || '#e9dfc8');
    const dark = hex(opts.dark || '#b6a37e');
    const grain = opts.grain ?? 0.06, blot = opts.blot ?? 0.18, seed = opts.seed ?? 1;
    const sc = opts.scale ?? 0.004;
    const px = img.data;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const n = fbm(x * sc, y * sc, seed, 4);
        const fib = opts.fiber ? vnoise(x * 0.9, y * 0.04, seed + 99) * 0.5 + vnoise(x * 0.05, y * 0.8, seed + 77) * 0.5 : 0.5;
        const gr = hash2(x, y, seed);
        let u = blot * Math.max(0, n - 0.4) * 2.2 + grain * gr + (opts.fiber ? 0.08 * Math.max(0, fib - 0.55) * 2 : 0);
        u = Math.max(0, Math.min(1, u));
        const i = 4 * (y * W + x);
        px[i] = base[0] + (dark[0] - base[0]) * u;
        px[i + 1] = base[1] + (dark[1] - base[1]) * u;
        px[i + 2] = base[2] + (dark[2] - base[2]) * u;
        px[i + 3] = 255;
      }
    }
    cctx.putImageData(img, 0, 0);
    // 暗角
    if (opts.vignette) {
      const ctx = cctx;
      const grd = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
      grd.addColorStop(0, 'rgba(0,0,0,0)');
      grd.addColorStop(1, `rgba(${dark[0] * 0.4 | 0},${dark[1] * 0.4 | 0},${dark[2] * 0.4 | 0},${opts.vignette})`);
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, W, H);
    }
    return cv;
  });
}
/** 新建离屏 canvas */
export function makeCanvas(W, H) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  return c;
}

// ---------- 逻辑空间 ----------
// 每格在 1000×1000 逻辑空间作画，映射到 1920×1080 中央的 1080×1080；左右各有 ~389 逻辑单位的延展区。
export const OUT_W = 1920, OUT_H = 1080;
export const LS = 1.08;                       // 逻辑→像素
export const BLEED_X = (OUT_W / LS - 1000) / 2; // ≈ 388.9
export const VIEW = { x0: -BLEED_X, x1: 1000 + BLEED_X, y0: 0, y1: 1000 };
/** 在 2D context 上建立逻辑坐标（含镜头缩放 zoom 与中心 cx,cy），会先重置变换 */
export function applyLogical(ctx, cam = {}) {
  const z = cam.zoom ?? 1, cx = cam.cx ?? 500, cy = cam.cy ?? 500;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.translate(OUT_W / 2, OUT_H / 2);
  ctx.scale(LS * z, LS * z);
  if (cam.rot) ctx.rotate(cam.rot);
  ctx.translate(-cx, -cy);
}
/** 逻辑点 → 屏幕像素 */
export function toScreen(pt, cam = {}) {
  const z = cam.zoom ?? 1, cx = cam.cx ?? 500, cy = cam.cy ?? 500;
  return [OUT_W / 2 + (pt[0] - cx) * LS * z, OUT_H / 2 + (pt[1] - cy) * LS * z];
}

// ---------- 文字 ----------
export const FONTS = {
  song: '"Songti SC", "STSong", "Noto Serif CJK SC", serif',
  hei: '"PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", sans-serif',
  kai: '"Kaiti SC", "STKaiti", "Songti SC", serif',
  serifEn: '"Baskerville", "Georgia", "Times New Roman", serif',
  mono: '"Menlo", "SF Mono", "Monaco", monospace',
};
/** 用原生 canvas 写字（避免 p5 字体加载差异），支持字距 */
export function ctext(g, str, x, y, o = {}) {
  const ctx = g.drawingContext;
  ctx.save();
  ctx.font = `${o.weight || 'normal'} ${o.size || 32}px ${o.font || FONTS.hei}`;
  ctx.textAlign = o.align || 'left';
  ctx.textBaseline = o.baseline || 'alphabetic';
  if ('letterSpacing' in ctx) ctx.letterSpacing = (o.tracking || 0) + 'px';
  ctx.globalAlpha *= o.alpha ?? 1;
  if (o.shadow) { ctx.shadowColor = o.shadow; ctx.shadowBlur = o.shadowBlur ?? 8; }
  if (o.stroke) { ctx.lineWidth = o.strokeW || 4; ctx.strokeStyle = o.stroke; ctx.lineJoin = 'round'; ctx.strokeText(str, x, y); }
  ctx.fillStyle = o.color || '#222';
  ctx.fillText(str, x, y);
  ctx.restore();
}
/** 自动按字符折行（中文） */
export function wrapText(g, str, x, y, maxW, lineH, o = {}) {
  const ctx = g.drawingContext;
  ctx.save();
  ctx.font = `${o.weight || 'normal'} ${o.size || 32}px ${o.font || FONTS.hei}`;
  const lines = [];
  let cur = '';
  for (const ch of str) {
    if (ch === '\n') { lines.push(cur); cur = ''; continue; }
    if (ctx.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch; } else cur += ch;
  }
  if (cur) lines.push(cur);
  ctx.restore();
  lines.forEach((ln, i) => ctext(g, ln, x, y + i * lineH, o));
  return lines.length;
}

// ---------- 曲线工具 ----------
/** 折线按弧长重采样为 n 点 */
export function resample(pts, n) {
  if (pts.length < 2) return pts.slice();
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[cum.length - 1];
  const out = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const s = (L * i) / (n - 1);
    while (j < cum.length - 2 && cum[j + 1] < s) j++;
    const seg = cum[j + 1] - cum[j] || 1;
    const u = (s - cum[j]) / seg;
    out.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u]);
  }
  return out;
}
/** 折线两侧偏移成带状多边形（宽度可随 s 变化） */
export function ribbonPolygon(pts, widthFn) {
  const L = [], R = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = widthFn(i / (n - 1)) / 2;
    L.push([pts[i][0] - dy * w, pts[i][1] + dx * w]);
    R.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  return L.concat(R.reverse());
}
export function polyPath(ctx, pts, close = false) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  if (close) ctx.closePath();
}
