// s07 玛雅抄本：静态材质与四折页离屏绘制（德累斯顿抄本风格）
// 树皮纸（amate）+ 石灰灰白底 + 虫蛀 + 折痕 + 玛雅红分栏 + 原创玛雅字符块（「宽」「细」+「卤蛋」「兰花干」）
import { VIEW, LS, BLEED_X, rng, hash2, vnoise, fbm, hex, rgba, cached, makeCanvas, FONTS, polyPath } from '../../kit/kit.js';

export const PAL = {
  paper: '#e8dcc0',
  paperLight: '#f3ead3',
  paperDark: '#cbb890',
  bark: '#8b6d4a',
  barkDark: '#5b432b',
  red: '#b0352a',
  redDark: '#7f2119',
  blue: '#3b7fa0',
  blueLight: '#5a9cb9',
  blueDark: '#265872',
  ochre: '#d0a040',
  ochreDark: '#a67622',
  ochreLight: '#e3bd69',
  ink: '#2b1a12',
  skin: '#cf8b54',
  skinShade: '#b36f3b',
  noodle: '#f6eedb',
  noodleShade: '#e3d3b0',
  table: '#342419',
};

// 四页折页的逻辑坐标范围（共用 y ∈ [56, 934]）
export const PAGE_Y0 = 56;
export const PAGE_Y1 = 934;
export const PAGE_H = PAGE_Y1 - PAGE_Y0;
export const PAGES = {
  L:  { id: 'L',  x0: -345, x1: 55,   w: 400, hinge: 55,  dir: -1 },
  C1: { id: 'C1', x0: 55,   x1: 495,  w: 440, hinge: 55,  dir: 0  },
  C2: { id: 'C2', x0: 495,  x1: 935,  w: 440, hinge: 495, dir: 1  },
  R:  { id: 'R',  x0: 935,  x1: 1335, w: 400, hinge: 935, dir: 1  },
};

// 栏位纵坐标（相对页顶 y0=56 的局部坐标，便于单页离屏绘制）
export const REG = {
  bandH: 34,       // 顶部玛雅彩带
  r1Top: 42,       // 字符块栏
  r1Bot: 238,
  r2Top: 248,      // 面带展示栏
  r2Bot: 616,
  r3Top: 626,      // 加料栏（卤蛋 / 兰花干）
  r3Bot: 862,
};

// ---------- 手绘玛雅线条工具 ----------
export function wobblePts(pts, amp = 1.6, seed = 1, closed = false) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    if (!closed && i === n - 1) { out.push(a); break; }
    const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.round(dist / 14));
    for (let s = 0; s < steps; s++) {
      const u = s / steps;
      const x = a[0] + (b[0] - a[0]) * u;
      const y = a[1] + (b[1] - a[1]) * u;
      const nx = (vnoise(x * 0.055, y * 0.055, seed) - 0.5) * 2 * amp;
      const ny = (vnoise(x * 0.055, y * 0.055, seed + 37) - 0.5) * 2 * amp;
      out.push([x + nx, y + ny]);
    }
  }
  return out;
}

export function inkLine(ctx, x0, y0, x1, y1, color = PAL.ink, lw = 3.6, seed = 11, amp = 1.2) {
  const pts = wobblePts([[x0, y0], [x1, y1]], amp, seed, false);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  polyPath(ctx, pts, false);
  ctx.stroke();
  ctx.restore();
}

export function inkPoly(ctx, pts, fill, stroke = PAL.ink, lw = 3.8, seed = 19, amp = 1.4) {
  const wp = wobblePts(pts, amp, seed, true);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  polyPath(ctx, wp, true);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke && lw > 0) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  ctx.restore();
}

export function pebbleRectPts(cx, cy, w, h, rx = 28, n = 44) {
  const pts = [];
  const hw = w / 2, hh = h / 2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    // 超椭圆：方圆形玛雅字符块经典轮廓
    const exp = 0.52;
    const x = cx + Math.sign(ca) * Math.pow(Math.abs(ca), exp) * hw;
    const y = cy + Math.sign(sa) * Math.pow(Math.abs(sa), exp) * hh;
    pts.push([x, y]);
  }
  return pts;
}

// ---------- 背景：深色编织苇席 / 博物馆展台 ----------
export function tableLayer() {
  return cached('s07:table', () => {
    const W = 1920, H = 1080;
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(W, H);
    const px = img.data;
    const c0 = hex('#342419'), c1 = hex('#21150e'), c2 = hex('#4b3525');
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        // 细微草席编织感 + 深木肌理
        const wx = Math.floor(x / 18), wy = Math.floor(y / 18);
        const weave = ((wx + wy) & 1) ? Math.sin((x % 18) / 18 * Math.PI) : Math.sin((y % 18) / 18 * Math.PI);
        const n = fbm(x * 0.004, y * 0.004, 701, 3);
        const g = hash2(x, y, 702);
        const u = Math.max(0, Math.min(1, n * 0.65 + weave * 0.22 + g * 0.07));
        const base = u > 0.5 ? c2 : c1;
        const m = u > 0.5 ? (u - 0.5) * 2 : u * 2;
        const i = 4 * (y * W + x);
        px[i]     = (c0[0] * 0.55 + base[0] * 0.45) * (0.85 + 0.22 * m);
        px[i + 1] = (c0[1] * 0.55 + base[1] * 0.45) * (0.85 + 0.22 * m);
        px[i + 2] = (c0[2] * 0.55 + base[2] * 0.45) * (0.85 + 0.22 * m);
        px[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    // 左上暖光 + 四角暗角
    const gr = ctx.createRadialGradient(W * 0.42, H * 0.36, 120, W * 0.5, H * 0.5, W * 0.72);
    gr.addColorStop(0, 'rgba(240,206,154,0.14)');
    gr.addColorStop(0.55, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(10,5,2,0.58)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, W, H);
    return cv;
  });
}

// ---------- 树皮纸 + 石灰底 + 折痕 + 虫蛀底稿 ----------
function paintAmateBase(ctx, W, H, seed, opts = {}) {
  const img = ctx.createImageData(W, H);
  const px = img.data;
  const base = hex(opts.back ? '#ccb58c' : PAL.paper);
  const dark = hex(opts.back ? '#8e714c' : PAL.paperDark);
  const bark = hex(PAL.bark);
  const light = hex(PAL.paperLight);
  for (let y = 0; y < H; y++) {
    const edgeV = Math.min(y / 44, (H - 1 - y) / 44);
    for (let x = 0; x < W; x++) {
      const edgeH = Math.min(x / 22, (W - 1 - x) / 22);
      const n1 = fbm(x * 0.006, y * 0.006, seed, 4);
      const n2 = fbm(x * 0.024, y * 0.024, seed + 41, 3);
      // 树皮纸纵横粗纤维（amate 肌理）
      const fibH = vnoise(x * 0.015, y * 0.22, seed + 71);
      const fibV = vnoise(x * 0.24, y * 0.018, seed + 89);
      const fib = Math.max(0, fibH - 0.52) * 1.1 + Math.max(0, fibV - 0.58) * 0.85;
      const gr = hash2(x, y, seed + 13);
      // 边缘石灰剥落露出树皮底
      const flakeNoise = fbm(x * 0.03, y * 0.03, seed + 111, 3);
      const barkShow = (edgeV < 0.7 ? Math.max(0, (0.7 - edgeV) * 1.4 - flakeNoise * 0.55) : 0)
        + (edgeH < 0.55 ? Math.max(0, (0.55 - edgeH) * 0.9 - flakeNoise * 0.45) : 0);
      const bAmt = Math.max(0, Math.min(1, barkShow * 1.35));
      const blot = Math.max(0, Math.min(1, (n1 - 0.36) * 1.55 + (n2 - 0.45) * 0.6 + fib * 0.42 + gr * 0.07));
      const chalk = Math.max(0, (0.48 - n1) * 0.8);
      let r = base[0] + (dark[0] - base[0]) * blot + (light[0] - base[0]) * chalk;
      let g = base[1] + (dark[1] - base[1]) * blot + (light[1] - base[1]) * chalk;
      let b = base[2] + (dark[2] - base[2]) * blot + (light[2] - base[2]) * chalk;
      if (bAmt > 0.02) {
        r = r + (bark[0] - r) * bAmt;
        g = g + (bark[1] - g) * bAmt;
        b = b + (bark[2] - b) * bAmt;
      }
      const i = 4 * (y * W + x);
      px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // 石灰底刷痕（极淡横刷纹）
  const rr = rng(seed + 200);
  ctx.save();
  for (let i = 0; i < 42; i++) {
    const yy = rr() * H;
    ctx.strokeStyle = rr() > 0.5 ? 'rgba(248,242,226,0.14)' : 'rgba(164,138,98,0.10)';
    ctx.lineWidth = 4 + rr() * 14;
    ctx.beginPath();
    ctx.moveTo(0, yy);
    ctx.bezierCurveTo(W * 0.3, yy + (rr() - 0.5) * 10, W * 0.7, yy + (rr() - 0.5) * 10, W, yy + (rr() - 0.5) * 8);
    ctx.stroke();
  }
  // 折痕暗影与细裂纹（左右页边）
  const lGrd = ctx.createLinearGradient(0, 0, 26, 0);
  lGrd.addColorStop(0, 'rgba(62,40,22,0.34)');
  lGrd.addColorStop(0.35, 'rgba(92,64,36,0.11)');
  lGrd.addColorStop(1, 'rgba(92,64,36,0)');
  ctx.fillStyle = lGrd; ctx.fillRect(0, 0, 26, H);

  const rGrd = ctx.createLinearGradient(W, 0, W - 26, 0);
  rGrd.addColorStop(0, 'rgba(62,40,22,0.34)');
  rGrd.addColorStop(0.35, 'rgba(92,64,36,0.11)');
  rGrd.addColorStop(1, 'rgba(92,64,36,0)');
  ctx.fillStyle = rGrd; ctx.fillRect(W - 26, 0, 26, H);

  // 折痕处细小纵向剥落线
  ctx.strokeStyle = 'rgba(110,82,50,0.38)';
  ctx.lineWidth = 1.2;
  for (const ex of [3, 8, W - 4, W - 9]) {
    for (let k = 0; k < 14; k++) {
      const y0 = rr() * H, len = 18 + rr() * 65;
      ctx.beginPath(); ctx.moveTo(ex + (rr() - 0.5) * 3, y0); ctx.lineTo(ex + (rr() - 0.5) * 4, y0 + len); ctx.stroke();
    }
  }
  // 陈旧水渍（局部柔和边缘）
  for (let k = 0; k < 4; k++) {
    const sx = rr() * W, sy = rr() * H, sr = 45 + rr() * 95;
    const sg = ctx.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr);
    sg.addColorStop(0, 'rgba(155,124,78,0.02)');
    sg.addColorStop(0.82, 'rgba(148,116,70,0.08)');
    sg.addColorStop(1, 'rgba(148,116,70,0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// 虫蛀孔与边缘缺口（在绘完图案后叠加，像历经百年的真抄本）
function punchWormholes(ctx, W, H, holes, seed) {
  const rr = rng(seed + 500);
  ctx.save();
  // 先画虫蛀孔的深褐蛀边与穿透暗底
  for (const h of holes) {
    const [cx, cy, rx, ry, rot] = h;
    const pts = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const rad = 0.78 + 0.36 * hash2(i, Math.round(cx), seed + 7);
      const x = Math.cos(a) * rx * rad;
      const y = Math.sin(a) * ry * rad;
      const c = Math.cos(rot), s = Math.sin(rot);
      pts.push([cx + x * c - y * s, cy + x * s + y * c]);
    }
    // 褐黄蛀晕
    ctx.save();
    polyPath(ctx, pts, true);
    ctx.strokeStyle = 'rgba(112,78,44,0.65)';
    ctx.lineWidth = 4.2;
    ctx.stroke();
    // 孔内透出暗色展台底
    ctx.fillStyle = '#2a1c13';
    ctx.fill();
    // 孔内左上微阴影
    ctx.strokeStyle = 'rgba(18,10,6,0.75)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }
  // 顶部与底部轻微虫蚀毛边
  ctx.fillStyle = PAL.barkDark;
  for (let k = 0; k < 10; k++) {
    const ex = 24 + rr() * (W - 48);
    const ey = rr() > 0.5 ? 2 : H - 2;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 3 + rr() * 6, 2 + rr() * 3.5, (rr() - 0.5) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- 玛雅点杠数字（Bar-and-Dot Numerals） ----------
function drawMayaNumeral(ctx, cx, cy, bars, dots, color = PAL.red, scale = 1, vertical = false) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 2.4;
  if (!vertical) {
    // 水平点在上方、横杠在下方（经典抄本读数）
    const dGap = 15;
    const dStart = -((dots - 1) * dGap) / 2;
    for (let i = 0; i < dots; i++) {
      ctx.beginPath();
      ctx.arc(dStart + i * dGap, -12, 5.2, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    for (let b = 0; b < bars; b++) {
      const yy = 2 + b * 12;
      ctx.beginPath();
      ctx.roundRect(-24, yy, 48, 8.5, 4);
      ctx.fill(); ctx.stroke();
    }
  } else {
    // 竖排：点在左、竖杠在右（常见于字符块前缀）
    const dGap = 16;
    const dStart = -((dots - 1) * dGap) / 2;
    for (let i = 0; i < dots; i++) {
      ctx.beginPath();
      ctx.arc(-11, dStart + i * dGap, 5.4, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    for (let b = 0; b < bars; b++) {
      const xx = 2 + b * 12;
      ctx.beginPath();
      ctx.roundRect(xx, -28, 9, 56, 4.5);
      ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------- 玛雅红分栏框架与顶部天带（Sky Band） ----------
function drawPageFrame(ctx, W, H, seed, opts = {}) {
  const m = 16;
  // 顶部装饰带（玛雅蓝 + 红 + 赭黄阶梯几何纹）
  inkPoly(ctx, [[m, 10], [W - m, 10], [W - m, REG.bandH], [m, REG.bandH]], PAL.red, PAL.ink, 3.2, seed + 1, 1.0);
  const stepW = 44;
  const count = Math.floor((W - 2 * m - 12) / stepW);
  const ox = (W - count * stepW) / 2;
  for (let i = 0; i < count; i++) {
    const x = ox + i * stepW;
    const col = i % 3 === 0 ? PAL.blue : i % 3 === 1 ? PAL.ochre : PAL.paperLight;
    ctx.fillStyle = col;
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.roundRect(x + 4, 14, stepW - 8, REG.bandH - 18, 4);
    ctx.fill(); ctx.stroke();
    // 内部玛雅小圆珠或阶梯点
    ctx.fillStyle = i % 2 === 0 ? PAL.ink : PAL.red;
    ctx.beginPath();
    ctx.arc(x + stepW / 2, (14 + REG.bandH - 4) / 2, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 红色双框线分栏（德累斯顿抄本标志性的宽红带分栏）
  const drawRedRule = (y, sd) => {
    inkPoly(ctx, [[m - 2, y - 4.5], [W - m + 2, y - 4.5], [W - m + 2, y + 4.5], [m - 2, y + 4.5]], PAL.red, PAL.ink, 2.2, sd, 0.9);
  };
  drawRedRule(REG.r1Bot + 5, seed + 10);
  if (!opts.skipLowerRule) drawRedRule(REG.r2Bot + 5, seed + 20);
  // 底边细红线
  inkPoly(ctx, [[m - 2, H - 18], [W - m + 2, H - 18], [W - m + 2, H - 11], [m - 2, H - 11]], PAL.red, PAL.ink, 1.8, seed + 30, 0.9);

  // 左右纵红框线
  inkLine(ctx, m, 10, m, H - 12, PAL.red, 5.5, seed + 40, 1.1);
  inkLine(ctx, W - m, 10, W - m, H - 12, PAL.red, 5.5, seed + 41, 1.1);
  inkLine(ctx, m + 4, 10, m + 4, H - 12, PAL.ink, 1.8, seed + 42, 0.8);
  inkLine(ctx, W - m - 4, 10, W - m - 4, H - 12, PAL.ink, 1.8, seed + 43, 0.8);
}

// ---------- 原创玛雅式「方圆字符块」嵌入中文（宽 / 细） ----------
function drawMayaHeroGlyph(ctx, cx, cy, char, variant = 'wide', seed = 100) {
  const isW = variant === 'wide';
  const mainCol = isW ? PAL.red : PAL.blue;
  const subCol = isW ? PAL.blue : PAL.red;
  const accCol = PAL.ochre;

  ctx.save();
  // 1. 顶部上缀（Superfix）：玛雅卷云梳齿冠
  const supPts = [
    [cx - 72, cy - 64], [cx - 56, cy - 88], [cx - 26, cy - 92],
    [cx, cy - 84], [cx + 26, cy - 92], [cx + 56, cy - 88], [cx + 72, cy - 64],
  ];
  inkPoly(ctx, supPts, mainCol, PAL.ink, 4.0, seed + 1, 1.2);
  // 上缀内部三颗宝石珠与黑刻线
  for (const dx of [-38, 0, 38]) {
    ctx.fillStyle = dx === 0 ? accCol : PAL.paperLight;
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(cx + dx, cy - 77, dx === 0 ? 11 : 7.5, 6.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  inkLine(ctx, cx - 20, cy - 88, cx - 18, cy - 68, PAL.ink, 2.8, seed + 2, 0.6);
  inkLine(ctx, cx + 20, cy - 88, cx + 18, cy - 68, PAL.ink, 2.8, seed + 3, 0.6);

  // 2. 左侧前缀（Prefix）：玛雅蓝/红双耳卷纹 + 竖排点杠
  const prePts = [
    [cx - 80, cy - 52], [cx - 108, cy - 42], [cx - 116, cy - 14],
    [cx - 106, cy], [cx - 116, cy + 14], [cx - 108, cy + 42], [cx - 80, cy + 52],
  ];
  inkPoly(ctx, prePts, subCol, PAL.ink, 3.8, seed + 4, 1.2);
  // 前缀三圆珠
  for (const dy of [-28, 0, 28]) {
    ctx.fillStyle = PAL.paperLight; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(cx - 98, cy + dy, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = PAL.ink; ctx.beginPath(); ctx.arc(cx - 98, cy + dy, 2.2, 0, Math.PI * 2); ctx.fill();
  }

  // 3. 右侧后缀（Postfix）：赭黄羽毛阶梯边
  const postPts = [
    [cx + 80, cy - 48], [cx + 104, cy - 44], [cx + 110, cy - 18],
    [cx + 102, cy], [cx + 110, cy + 18], [cx + 104, cy + 44], [cx + 80, cy + 48],
  ];
  inkPoly(ctx, postPts, accCol, PAL.ink, 3.8, seed + 5, 1.2);
  for (const dy of [-24, 0, 24]) {
    inkLine(ctx, cx + 84, cy + dy, cx + 104, cy + dy, PAL.ink, 2.5, seed + 6 + dy, 0.5);
  }

  // 4. 底部下缀（Subfix）：双瓣卷草座
  const subPts = [
    [cx - 66, cy + 62], [cx - 58, cy + 84], [cx - 16, cy + 88],
    [cx, cy + 78], [cx + 16, cy + 88], [cx + 58, cy + 84], [cx + 66, cy + 62],
  ];
  inkPoly(ctx, subPts, isW ? accCol : subCol, PAL.ink, 3.8, seed + 7, 1.2);
  for (const dx of [-30, 30]) {
    ctx.fillStyle = PAL.paperLight; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(cx + dx, cy + 75, 13, 5.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // 5. 主体方圆形字符块（Pebble Cartouche）
  const outer = pebbleRectPts(cx, cy, 162, 134, 30, 48);
  inkPoly(ctx, outer, PAL.paperLight, PAL.ink, 5.4, seed + 10, 1.4);
  const inner = pebbleRectPts(cx, cy, 142, 114, 24, 44);
  inkPoly(ctx, inner, isW ? 'rgba(208,160,64,0.12)' : 'rgba(59,127,160,0.11)', PAL.ink, 2.2, seed + 11, 0.9);

  // 四角玛雅小卷耳（让中文字真正"长"在字符块里）
  const corners = [[-54, -42], [54, -42], [-54, 42], [54, 42]];
  for (const [dx, dy] of corners) {
    ctx.fillStyle = mainCol; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.arc(cx + dx, cy + dy, 5.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // 6. 嵌入的中文「宽」/「细」（厚重手刷玛雅黑墨质感）
  ctx.save();
  ctx.font = `900 84px ${FONTS.kai}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // 轻微赭红衬影，模拟古抄本朱墨套印微错位
  ctx.fillStyle = rgba(hex(mainCol), 0.18);
  ctx.fillText(char, cx + 2.5, cy + 4.5);
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.strokeText(char, cx, cy + 3);
  ctx.fillStyle = PAL.ink;
  ctx.fillText(char, cx, cy + 3);
  ctx.restore();

  // 两侧小点杠读数装饰
  drawMayaNumeral(ctx, cx - 150, cy - 8, isW ? 1 : 0, isW ? 3 : 2, isW ? PAL.red : PAL.ink, 0.95, true);
  drawMayaNumeral(ctx, cx + 150, cy + 4, isW ? 2 : 1, isW ? 1 : 4, PAL.red, 0.9, true);

  ctx.restore();
}

// ---------- 小型玛雅字符块（底部加料标签：卤蛋 / 兰花干） ----------
function drawMiniGlyphLabel(ctx, cx, cy, text, accentCol, seed) {
  const w = text.length > 2 ? 142 : 116;
  const h = 68;
  // 上下装饰小珠
  inkPoly(ctx, [
    [cx - w * 0.36, cy - h / 2 - 12], [cx + w * 0.36, cy - h / 2 - 12],
    [cx + w * 0.42, cy - h / 2], [cx - w * 0.42, cy - h / 2],
  ], accentCol, PAL.ink, 2.8, seed + 1, 0.8);
  const box = pebbleRectPts(cx, cy, w, h, 16, 36);
  inkPoly(ctx, box, PAL.paperLight, PAL.ink, 4.0, seed + 2, 1.0);
  const boxIn = pebbleRectPts(cx, cy, w - 14, h - 14, 12, 32);
  inkPoly(ctx, boxIn, null, PAL.ink, 1.5, seed + 3, 0.6);

  ctx.save();
  ctx.font = `900 ${text.length > 2 ? 32 : 36}px ${FONTS.kai}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PAL.ink;
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 1.4;
  ctx.strokeText(text, cx, cy + 2);
  ctx.fillText(text, cx, cy + 2);
  ctx.restore();

  // 下方小点杠（价目趣味装饰）
  drawMayaNumeral(ctx, cx, cy + h / 2 + 22, 0, text.length > 2 ? 2 : 3, PAL.red, 0.78, false);
}

// ---------- 玛雅式加料图：「卤蛋」与「兰花干」 ----------
function drawBraisedEgg(ctx, cx, cy, seed) {
  ctx.save();
  // 玛雅三足陶盘（玛雅蓝 + 红边 + 赭黄足）
  inkPoly(ctx, [[cx - 56, cy + 44], [cx - 42, cy + 44], [cx - 46, cy + 68], [cx - 60, cy + 68]], PAL.ochre, PAL.ink, 3.2, seed + 1, 0.8);
  inkPoly(ctx, [[cx + 42, cy + 44], [cx + 56, cy + 44], [cx + 60, cy + 68], [cx + 46, cy + 68]], PAL.ochre, PAL.ink, 3.2, seed + 2, 0.8);
  inkPoly(ctx, [[cx - 8, cy + 46], [cx + 8, cy + 46], [cx + 6, cy + 66], [cx - 6, cy + 66]], PAL.ochreDark, PAL.ink, 3.0, seed + 3, 0.8);
  inkPoly(ctx, [
    [cx - 84, cy + 20], [cx + 84, cy + 20], [cx + 68, cy + 48], [cx - 68, cy + 48],
  ], PAL.blue, PAL.ink, 4.0, seed + 4, 1.1);
  // 陶盘红彩条与小圆点
  inkPoly(ctx, [[cx - 76, cy + 26], [cx + 76, cy + 26], [cx + 72, cy + 36], [cx - 72, cy + 36]], PAL.red, PAL.ink, 2.2, seed + 5, 0.7);
  for (let i = -2; i <= 2; i++) {
    ctx.fillStyle = PAL.ochreLight; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(cx + i * 24, cy + 31, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // 整颗卤蛋（浓琥珀棕酱色，粗黑轮廓 + 高光月牙 + 玛雅排线）
  ctx.save();
  ctx.translate(cx - 22, cy - 10);
  ctx.rotate(-0.18);
  const egg1 = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const rx = 31 * (1 - 0.14 * Math.sin(a));
    egg1.push([Math.cos(a) * rx, Math.sin(a) * 40]);
  }
  inkPoly(ctx, egg1, '#9c4c26', PAL.ink, 4.4, seed + 10, 1.0);
  // 酱油卤汁深色斑纹与高光
  ctx.fillStyle = '#c97834';
  ctx.beginPath(); ctx.ellipse(-10, -10, 8, 17, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PAL.paperLight;
  ctx.beginPath(); ctx.ellipse(-12, -16, 3.5, 8, -0.2, 0, Math.PI * 2); ctx.fill();
  // 玛雅式交叉排线阴影
  ctx.strokeStyle = rgba(hex(PAL.ink), 0.45); ctx.lineWidth = 1.6;
  for (let k = -2; k <= 3; k++) {
    ctx.beginPath(); ctx.moveTo(6, -16 + k * 9); ctx.lineTo(22, -8 + k * 9); ctx.stroke();
  }
  ctx.restore();

  // 半颗切开卤蛋（露蛋白与赭黄蛋黄）
  ctx.save();
  ctx.translate(cx + 32, cy - 2);
  ctx.rotate(0.24);
  const egg2 = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    egg2.push([Math.cos(a) * 24, Math.sin(a) * 32]);
  }
  inkPoly(ctx, egg2, '#9c4c26', PAL.ink, 4.2, seed + 15, 0.9);
  const eggW = egg2.map(([x, y]) => [x * 0.82, y * 0.82]);
  inkPoly(ctx, eggW, PAL.paperLight, PAL.ink, 2.2, seed + 16, 0.6);
  ctx.fillStyle = PAL.ochre; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.8;
  ctx.beginPath(); ctx.ellipse(0, 5, 11.5, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = PAL.ochreDark;
  ctx.beginPath(); ctx.arc(3, 7, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // 玛雅卷云香气（两条对称蓝/红卷云）
  for (const [sx, dir, col] of [[-18, -1, PAL.blue], [16, 1, PAL.red]]) {
    ctx.save();
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 5.5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + sx, cy - 52);
    ctx.bezierCurveTo(cx + sx + dir * 16, cy - 68, cx + sx - dir * 14, cy - 84, cx + sx + dir * 8, cy - 94);
    ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawOrchidTofu(ctx, cx, cy, seed) {
  ctx.save();
  // 玛雅阶梯红陶盘
  inkPoly(ctx, [[cx - 54, cy + 44], [cx - 38, cy + 44], [cx - 44, cy + 66], [cx - 58, cy + 66]], PAL.blue, PAL.ink, 3.2, seed + 1, 0.8);
  inkPoly(ctx, [[cx + 38, cy + 44], [cx + 54, cy + 44], [cx + 58, cy + 66], [cx + 44, cy + 66]], PAL.blue, PAL.ink, 3.2, seed + 2, 0.8);
  inkPoly(ctx, [
    [cx - 86, cy + 20], [cx + 86, cy + 20], [cx + 70, cy + 48], [cx - 70, cy + 48],
  ], PAL.red, PAL.ink, 4.0, seed + 3, 1.1);
  inkPoly(ctx, [[cx - 76, cy + 28], [cx + 76, cy + 28], [cx + 72, cy + 37], [cx - 72, cy + 37]], PAL.ochre, PAL.ink, 2.0, seed + 4, 0.7);

  // 竹签（斜穿而过）
  inkLine(ctx, cx - 76, cy + 16, cx + 78, cy - 58, PAL.ink, 6.2, seed + 5, 0.8);
  inkLine(ctx, cx - 76, cy + 16, cx + 78, cy - 58, PAL.paperLight, 2.4, seed + 6, 0.5);

  // 兰花干本体：微弯的菱形花刀卤豆干（赭黄 + 玛雅红酱汁缝 + 粗黑网格刀口）
  ctx.save();
  ctx.translate(cx - 2, cy - 16);
  ctx.rotate(-0.32);
  const tofu = [
    [-58, -22], [-18, -32], [24, -30], [60, -18],
    [54, 24], [18, 32], [-22, 30], [-60, 20],
  ];
  inkPoly(ctx, tofu, PAL.ochre, PAL.ink, 4.4, seed + 10, 1.2);
  // 侧面厚度（深琥珀）
  inkPoly(ctx, [[-60, 20], [-22, 30], [18, 32], [54, 24], [52, 36], [16, 44], [-24, 42], [-58, 32]], '#9a5820', PAL.ink, 3.6, seed + 11, 1.0);
  // 标志性斜交菱形花刀口（兰花干拉开的菱格）
  ctx.save();
  polyPath(ctx, wobblePts(tofu, 1.0, seed + 10, true), true);
  ctx.clip();
  for (let i = -4; i <= 4; i++) {
    const x = i * 18;
    // 红色酱汁浸入刀缝
    inkLine(ctx, x - 24, -38, x + 28, 38, PAL.redDark, 5.0, seed + 20 + i, 0.6);
    inkLine(ctx, x - 24, -38, x + 28, 38, PAL.ink, 2.4, seed + 30 + i, 0.5);
    inkLine(ctx, x + 24, -38, x - 28, 38, PAL.redDark, 4.2, seed + 40 + i, 0.6);
    inkLine(ctx, x + 24, -38, x - 28, 38, PAL.ink, 2.2, seed + 50 + i, 0.5);
  }
  // 菱块高光点
  ctx.fillStyle = PAL.ochreLight;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.ellipse(i * 19, -4, 4.5, 3, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // 再描一遍外轮廓让边界锐利
  inkPoly(ctx, tofu, null, PAL.ink, 4.4, seed + 10, 1.1);
  ctx.restore();

  // 香气卷云
  for (const [sx, dir, col] of [[-12, -1, PAL.red], [22, 1, PAL.blue]]) {
    ctx.save();
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 5.2; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + sx, cy - 54);
    ctx.bezierCurveTo(cx + sx + dir * 15, cy - 70, cx + sx - dir * 12, cy - 82, cx + sx + dir * 10, cy - 92);
    ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

// ---------- 中栏背景装饰（玛雅彩带底纹与席纹，烘托宽/细面带） ----------
function drawNoodleRegisterDecor(ctx, W, seed, tintColor) {
  const top = REG.r2Top + 10, bot = REG.r2Bot - 10;
  // 极淡的矿物水彩底色晕染
  ctx.save();
  ctx.fillStyle = tintColor;
  ctx.fillRect(26, top, W - 52, bot - top);
  // 四角玛雅回纹小饰
  const corner = (x, y, sx, sy) => {
    ctx.save();
    ctx.translate(x, y); ctx.scale(sx, sy);
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 26); ctx.lineTo(0, 0); ctx.lineTo(26, 0);
    ctx.moveTo(8, 20); ctx.lineTo(8, 8); ctx.lineTo(20, 8);
    ctx.stroke();
    ctx.fillStyle = PAL.red;
    ctx.beginPath(); ctx.arc(16, 16, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };
  corner(36, top + 10, 1, 1);
  corner(W - 36, top + 10, -1, 1);
  corner(36, bot - 10, 1, -1);
  corner(W - 36, bot - 10, -1, -1);
  // 底部细编席托线（让面带有"置身画栏"的舞台感）
  inkLine(ctx, 44, bot - 26, W - 44, bot - 26, rgba(hex(PAL.ink), 0.35), 2.2, seed + 8, 1.0);
  ctx.restore();
}

// ---------- 左延展页（Page L）：玛雅历书前缀 + 坐姿捧碗食客 ----------
function decoratePageL(ctx, W, H, seed) {
  drawPageFrame(ctx, W, H, seed);
  // 上栏：2×2 原创玛雅历书小字符块（象征热汤、麦穗、红油、炉火）
  const gx = [125, 275], gy = [96, 184];
  const cols = [PAL.blue, PAL.ochre, PAL.red, PAL.blue];
  let idx = 0;
  for (const y of gy) {
    for (const x of gx) {
      const box = pebbleRectPts(x, y, 102, 68, 16, 32);
      inkPoly(ctx, box, PAL.paperLight, PAL.ink, 3.8, seed + 10 + idx, 1.0);
      inkPoly(ctx, pebbleRectPts(x, y, 76, 46, 12, 24), cols[idx], PAL.ink, 2.2, seed + 20 + idx, 0.8);
      // 抽象玛雅卷纹核心
      ctx.save();
      ctx.strokeStyle = PAL.paperLight; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      ctx.beginPath();
      if (idx === 0) { // 波浪汤纹
        ctx.moveTo(x - 24, y - 6); ctx.quadraticCurveTo(x - 12, y - 16, x, y - 6); ctx.quadraticCurveTo(x + 12, y + 4, x + 24, y - 6);
        ctx.moveTo(x - 24, y + 8); ctx.quadraticCurveTo(x - 12, y - 2, x, y + 8); ctx.quadraticCurveTo(x + 12, y + 18, x + 24, y + 8);
      } else if (idx === 1) { // 十字麦格
        ctx.moveTo(x - 22, y); ctx.lineTo(x + 22, y); ctx.moveTo(x, y - 16); ctx.lineTo(x, y + 16);
        ctx.arc(x, y, 10, 0, Math.PI * 2);
      } else if (idx === 2) { // 双卷云辣椒
        ctx.arc(x - 10, y, 10, 0.3, Math.PI * 1.7);
        ctx.moveTo(x + 2, y); ctx.arc(x + 12, y, 10, Math.PI + 0.3, Math.PI * 2.7);
      } else { // 三珠鼎纹
        for (const dx of [-16, 0, 16]) { ctx.moveTo(x + dx + 5, y); ctx.arc(x + dx, y, 5, 0, Math.PI * 2); }
      }
      ctx.stroke();
      ctx.restore();
      idx++;
    }
  }

  // 中栏：德累斯顿抄本风格坐姿玛雅人物捧碗（侧面轮廓、蓝玉头饰、红衣边、热气陶碗）
  const cx = 205, baseY = REG.r2Bot - 44;
  // 坐垫台座
  inkPoly(ctx, [[72, baseY], [332, baseY], [326, baseY + 28], [78, baseY + 28]], PAL.red, PAL.ink, 3.8, seed + 50, 1.0);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = PAL.ochre; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2;
    ctx.fillRect(92 + i * 48, baseY + 6, 26, 16); ctx.strokeRect(92 + i * 48, baseY + 6, 26, 16);
  }
  // 人物盘腿身体（赭陶肤色 + 玛雅蓝腰布）
  inkPoly(ctx, [[105, baseY], [186, baseY], [198, baseY - 34], [128, baseY - 40], [98, baseY - 22]], PAL.blue, PAL.ink, 4.0, seed + 51, 1.2);
  inkPoly(ctx, [[122, baseY - 36], [176, baseY - 36], [186, baseY - 134], [134, baseY - 138], [116, baseY - 82]], PAL.skin, PAL.ink, 4.2, seed + 52, 1.2);
  // 蓝玉项圈
  inkPoly(ctx, [[132, baseY - 132], [186, baseY - 128], [182, baseY - 112], [136, baseY - 116]], PAL.blue, PAL.ink, 3.0, seed + 53, 0.8);
  // 玛雅经典侧面头（额头微斜、杏仁眼、红羽头饰）
  inkPoly(ctx, [[132, baseY - 138], [178, baseY - 136], [194, baseY - 160], [182, baseY - 188], [148, baseY - 204], [126, baseY - 176]], PAL.skin, PAL.ink, 4.2, seed + 54, 1.0);
  // 头饰与羽冠
  inkPoly(ctx, [[118, baseY - 184], [174, baseY - 210], [164, baseY - 232], [110, baseY - 204]], PAL.blue, PAL.ink, 3.6, seed + 55, 1.0);
  inkPoly(ctx, [[114, baseY - 196], [76, baseY - 228], [94, baseY - 246], [134, baseY - 212]], PAL.red, PAL.ink, 3.4, seed + 56, 1.1);
  inkPoly(ctx, [[124, baseY - 214], [94, baseY - 262], [116, baseY - 266], [146, baseY - 220]], PAL.ochre, PAL.ink, 3.2, seed + 57, 1.0);
  // 杏仁眼与玉耳饰
  ctx.fillStyle = PAL.paperLight; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(174, baseY - 168, 8, 4.5, -0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = PAL.ink; ctx.beginPath(); ctx.arc(176, baseY - 168, 2.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PAL.blue; ctx.beginPath(); ctx.arc(146, baseY - 156, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // 伸出的手臂托着一只热气腾腾的玛雅陶碗
  inkPoly(ctx, [[168, baseY - 114], [242, baseY - 102], [242, baseY - 82], [164, baseY - 92]], PAL.skin, PAL.ink, 3.8, seed + 58, 1.0);
  // 陶碗
  inkPoly(ctx, [[218, baseY - 134], [322, baseY - 134], [304, baseY - 92], [236, baseY - 92]], PAL.ochre, PAL.ink, 4.0, seed + 59, 1.0);
  inkPoly(ctx, [[222, baseY - 134], [318, baseY - 134], [314, baseY - 120], [226, baseY - 120]], PAL.red, PAL.ink, 2.4, seed + 60, 0.8);
  // 碗中卷曲热气与红油纹
  for (const [dx, col] of [[-22, PAL.blue], [0, PAL.red], [22, PAL.blue]]) {
    ctx.save();
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(270 + dx, baseY - 142);
    ctx.bezierCurveTo(270 + dx - 14, baseY - 164, 270 + dx + 14, baseY - 184, 270 + dx - 4, baseY - 208);
    ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.restore();
  }

  // 下栏：红黑点杠历算列
  drawMayaNumeral(ctx, 118, REG.r3Top + 68, 2, 3, PAL.red, 1.15, false);
  drawMayaNumeral(ctx, 118, REG.r3Top + 148, 1, 4, PAL.ink, 1.15, false);
  drawMayaNumeral(ctx, 266, REG.r3Top + 68, 1, 2, PAL.ink, 1.15, false);
  drawMayaNumeral(ctx, 266, REG.r3Top + 148, 2, 1, PAL.red, 1.15, false);
  inkLine(ctx, 194, REG.r3Top + 26, 194, REG.r3Bot - 20, PAL.red, 3.2, seed + 70, 0.9);
}

// ---------- 右延展页（Page R）：历算与香料供奉（避开右下风格卡安全区！） ----------
function decoratePageR(ctx, W, H, seed) {
  // 跳过下方红线或保持极简，确保风格卡区域（逻辑 x>980, y>840 即本页 x>45, y>784）干净安静
  drawPageFrame(ctx, W, H, seed, { skipLowerRule: false });
  // 上栏：两组玛雅历算符号与点杠
  drawMayaNumeral(ctx, 120, REG.r1Top + 70, 2, 2, PAL.red, 1.1, false);
  drawMayaNumeral(ctx, 120, REG.r1Top + 146, 1, 3, PAL.ink, 1.1, false);
  // 玛雅式辣椒与八角香料小字符
  const bx = 266, by = REG.r1Top + 102;
  inkPoly(ctx, pebbleRectPts(bx, by, 134, 118, 22, 36), PAL.paperLight, PAL.ink, 4.0, seed + 12, 1.0);
  // 辣椒弯月形（玛雅红）
  inkPoly(ctx, [[bx - 36, by + 22], [bx - 8, by + 10], [bx + 20, by - 16], [bx + 36, by - 36], [bx + 10, by - 28], [bx - 18, by - 4]], PAL.red, PAL.ink, 3.4, seed + 13, 1.0);
  inkPoly(ctx, [[bx + 28, by - 30], [bx + 42, by - 42], [bx + 36, by - 48], [bx + 22, by - 36]], PAL.blue, PAL.ink, 2.4, seed + 14, 0.6);

  // 中栏：为 4-6s 宽面带向右延展出框留出干净通道，上下各画一条玛雅水波/道路纹饰带
  drawNoodleRegisterDecor(ctx, W, seed + 25, 'rgba(208,160,64,0.06)');
  // 上下装饰阶梯纹（避开中央 y ≈ 420-560，即本页局部 y ≈ 364-504）
  for (const bandY of [REG.r2Top + 34, REG.r2Bot - 44]) {
    for (let i = 0; i < 6; i++) {
      const x = 48 + i * 52;
      ctx.fillStyle = i % 2 ? PAL.blue : PAL.ochre;
      ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.roundRect(x, bandY - 10, 36, 20, 4); ctx.fill(); ctx.stroke();
    }
  }
  // 中栏左侧一个小箭头状玛雅羽饰，暗示面带向右延续
  inkPoly(ctx, [[58, 434], [94, 414], [118, 434], [94, 454]], PAL.ochre, PAL.ink, 3.2, seed + 31, 0.8);
  inkPoly(ctx, [[76, 434], [94, 424], [104, 434], [94, 444]], PAL.red, PAL.ink, 2.0, seed + 32, 0.6);

  // 下栏（风格卡区附近）：保持极度安静，只留极淡的玛雅蓝边线和远角落两颗小圆点
  ctx.fillStyle = rgba(hex(PAL.blue), 0.14);
  ctx.fillRect(28, REG.r3Top + 14, 72, 10);
}

// ---------- 四页离屏缓存 ----------
function makePageCanvas(spec, drawContent, holes, seed) {
  const S = 1.15; // 轻微超采样，保证折页透视与文字锐利
  const pW = Math.ceil(spec.w * S), pH = Math.ceil(PAGE_H * S);
  const cv = makeCanvas(pW, pH);
  const ctx = cv.getContext('2d');
  // putImageData 不受 ctx.scale 影响，因此树皮纸像素底必须按真实像素尺寸 pW×pH 绘制！
  paintAmateBase(ctx, pW, pH, seed);
  ctx.scale(S, S);
  drawContent(ctx, spec.w, PAGE_H, seed);
  punchWormholes(ctx, spec.w, PAGE_H, holes, seed);
  return cv;
}

export function codexPages() {
  return cached('s07:pages', () => {
    const pL = makePageCanvas(PAGES.L, decoratePageL, [
      [38, 128, 7, 5, 0.2], [358, 312, 6, 10, -0.3], [72, 740, 8, 5, 0.4], [344, 818, 5, 7, 0.1],
    ], 711);

    const pC1 = makePageCanvas(PAGES.C1, (ctx, W, H, seed) => {
      drawPageFrame(ctx, W, H, seed);
      drawMayaHeroGlyph(ctx, W / 2, (REG.r1Top + REG.r1Bot) / 2 + 2, '宽', 'wide', seed + 10);
      drawNoodleRegisterDecor(ctx, W, seed + 30, 'rgba(59,127,160,0.065)');
      // 加料栏：卤蛋
      drawBraisedEgg(ctx, 134, REG.r3Top + 132, seed + 60);
      drawMiniGlyphLabel(ctx, 336, REG.r3Top + 114, '卤蛋', PAL.red, seed + 80);
    }, [
      [30, 82, 6, 4.5, 0.3], [412, 268, 5, 8, -0.2], [44, 650, 7, 4.5, 0.15], [408, 840, 6, 5, 0.5],
    ], 722);

    const pC2 = makePageCanvas(PAGES.C2, (ctx, W, H, seed) => {
      drawPageFrame(ctx, W, H, seed);
      drawMayaHeroGlyph(ctx, W / 2, (REG.r1Top + REG.r1Bot) / 2 + 2, '细', 'thin', seed + 10);
      drawNoodleRegisterDecor(ctx, W, seed + 30, 'rgba(208,160,64,0.075)');
      // 加料栏：兰花干
      drawOrchidTofu(ctx, 134, REG.r3Top + 132, seed + 60);
      drawMiniGlyphLabel(ctx, 336, REG.r3Top + 114, '兰花干', PAL.blue, seed + 80);
    }, [
      [34, 266, 5.5, 7, 0.2], [410, 96, 6.5, 5, -0.4], [398, 636, 7, 4.5, 0.1], [54, 838, 6, 4.5, -0.2],
    ], 733);

    const pR = makePageCanvas(PAGES.R, decoratePageR, [
      [348, 134, 7, 5, 0.3], [36, 304, 5, 8, 0.1], [336, 560, 6, 5, -0.3],
    ], 744);

    // 折页背面（翻折经过 90° 前看到的古朴树皮纸封面/背面）
    const pBack = makePageCanvas({ w: 440 }, (ctx, W, H, seed) => {
      // 树皮纸背面：深红玛雅外框 + 几何菱格徽纹
      inkPoly(ctx, [[20, 20], [W - 20, 20], [W - 20, H - 20], [20, H - 20]], null, PAL.red, 8, seed + 1, 1.5);
      inkPoly(ctx, [[36, 36], [W - 36, 36], [W - 36, H - 36], [36, H - 36]], null, PAL.ink, 3, seed + 2, 1.0);
      // 中心玛雅阶梯菱纹
      const cx = W / 2, cy = H / 2;
      inkPoly(ctx, [[cx, cy - 110], [cx + 95, cy], [cx, cy + 110], [cx - 95, cy]], PAL.red, PAL.ink, 4.5, seed + 3, 1.2);
      inkPoly(ctx, [[cx, cy - 70], [cx + 60, cy], [cx, cy + 70], [cx - 60, cy]], PAL.blue, PAL.ink, 3.5, seed + 4, 1.0);
      inkPoly(ctx, [[cx, cy - 34], [cx + 30, cy], [cx, cy + 34], [cx - 30, cy]], PAL.ochre, PAL.ink, 3.0, seed + 5, 0.8);
    }, [[38, 120, 6, 5, 0.2], [402, 740, 6, 7, -0.3]], 755);

    return { L: pL, C1: pC1, C2: pC2, R: pR, back: pBack };
  });
}
