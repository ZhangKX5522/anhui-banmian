// 水墨共用工具：宣纸/绢纹、飞白笔触、晕染、墨点、印章、拓片肌理。
// 03 拓片 / 04 白描 / 05 山水 / 06 界画 / 09 写意 共用，但各格保留自己的笔法（参数不同、组合不同）。
// 全部确定性：随机只来自 seed。
import { rng, fbm, vnoise, hash2, cached, makeCanvas, hex, rgba, textureLayer } from './kit.js';

/** 宣纸 / 绢底（大图缓存）。kind: 'xuan' 宣纸 | 'silk' 旧绢（偏黄褐、横竖经纬） | 'rubbing' 拓片黑底 */
export function paper(kind = 'xuan', W = 2000, H = 1100, seed = 3) {
  const presets = {
    xuan: { base: '#f3eee2', dark: '#d9cdb2', grain: 0.10, blot: 0.12, fiber: true, scale: 0.0035, vignette: 0.12 },
    silk: { base: '#dccba2', dark: '#a88f60', grain: 0.10, blot: 0.28, fiber: true, scale: 0.0025, vignette: 0.35 },
    rubbing: { base: '#1b1b1d', dark: '#4a4a4e', grain: 0.35, blot: 0.4, fiber: false, scale: 0.012, vignette: 0.3 },
  };
  return textureLayer(null, 'paper-' + kind + '-' + seed, W, H, { ...presets[kind], seed });
}
/** 把纸底铺满逻辑视野（含延展区）；panX 用于横移（纸随画面一起走） */
export function drawPaper(ctx, kind = 'xuan', panX = 0, seed = 3) {
  const tex = paper(kind, 2000, 1100, seed);
  const x0 = -500 - (((panX % 2000) + 2000) % 2000);
  ctx.drawImage(tex, x0, -50, 2000, 1100);
  ctx.drawImage(tex, x0 + 2000, -50, 2000, 1100);
}

/**
 * 飞白笔触：沿折线 pts 画一笔，由若干"笔毫"组成；笔毫在墨少处断开，形成飞白。
 * opts: { w=20 笔宽, ink='#111', dry=0.4 干枯程度(0 湿 – 1 极干), bristles=14, seed=1,
 *         pressure:(u)=>1 笔压（u 为 0..1 沿笔画）, alpha=1, taper=true, progress=1 只画前一段（用于"落笔"动画） }
 */
export function dryStroke(ctx, pts, opts = {}) {
  if (!pts || pts.length < 2) return;
  const w = opts.w ?? 20, ink = opts.ink ?? '#111', dry = opts.dry ?? 0.4, nb = opts.bristles ?? 14, seed = opts.seed ?? 1;
  const pressure = opts.pressure ?? ((u) => 1), prog = Math.max(0, Math.min(1, opts.progress ?? 1));
  const r = rng(seed);
  // 累计弧长
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[cum.length - 1] || 1;
  const endS = L * prog;
  const nrm = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    return [-dy / d, dx / d];
  });
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = ink;
  const baseA = opts.alpha ?? 1;
  // 实心芯（湿笔部分）
  if (dry < 0.85) {
    ctx.globalAlpha = baseA * (1 - dry) * 0.9;
    ctx.lineWidth = w * 0.55;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < pts.length && cum[i] <= endS; i++) {
      const u = cum[i] / L;
      const pr = pressure(u) * (opts.taper === false ? 1 : Math.min(1, u * 8, (1 - u) * 5 + 0.25));
      ctx.lineWidth = Math.max(0.5, w * 0.55 * pr);
      if (!started) { ctx.moveTo(pts[i][0], pts[i][1]); started = true; } else ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.stroke();
  }
  // 笔毫
  for (let b = 0; b < nb; b++) {
    const off = (b / (nb - 1) - 0.5) * w;
    const bw = (w / nb) * (0.9 + r() * 1.3);
    const bs = seed * 31 + b * 7;
    ctx.lineWidth = bw;
    ctx.globalAlpha = baseA * (0.55 + r() * 0.45);
    let pen = false;
    ctx.beginPath();
    for (let i = 0; i < pts.length && cum[i] <= endS; i++) {
      const u = cum[i] / L;
      const pr = pressure(u) * (opts.taper === false ? 1 : Math.min(1, u * 8 + 0.15, (1 - u) * 5 + 0.25));
      // 墨量：沿笔画递减；边缘笔毫更干
      const edge = Math.abs(off) / (w / 2);
      const inkLeft = 1 - u * (0.4 + dry * 0.9) - edge * dry * 0.6;
      const gap = vnoise(cum[i] * 0.045, b * 3.1, bs) + (vnoise(cum[i] * 0.2, b, bs + 5) - 0.5) * 0.3;
      const on = gap < inkLeft + 0.15 - dry * 0.25;
      const x = pts[i][0] + nrm[i][0] * off * pr, y = pts[i][1] + nrm[i][1] * off * pr;
      if (on) { if (!pen) { ctx.moveTo(x, y); pen = true; } else ctx.lineTo(x, y); }
      else if (pen) { ctx.stroke(); ctx.beginPath(); pen = false; }
    }
    if (pen) ctx.stroke();
  }
  ctx.restore();
}

/**
 * 晕染：在 (x,y) 处以半径 R 渲染一团不规则墨晕/色晕（多层径向渐变 + 噪声轮廓）。
 * opts: { color='#222', alpha=0.35, layers=5, seed=1, squash=1 纵横比, rot=0, edge=0.25 边缘水痕强度 }
 */
export function wash(ctx, x, y, R, opts = {}) {
  const c = hex(opts.color ?? '#222');
  const layers = opts.layers ?? 5, seed = opts.seed ?? 1, a = opts.alpha ?? 0.35;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(opts.rot ?? 0);
  ctx.scale(1, opts.squash ?? 1);
  for (let l = 0; l < layers; l++) {
    const rr = R * (1 - l * 0.13);
    ctx.beginPath();
    const n = 48;
    for (let i = 0; i <= n; i++) {
      const th = (i / n) * Math.PI * 2;
      const k = 0.72 + 0.5 * fbm(Math.cos(th) * 1.3 + l * 0.7, Math.sin(th) * 1.3, seed + l, 3);
      const px = Math.cos(th) * rr * k, py = Math.sin(th) * rr * k;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(0, 0, rr * 0.05, 0, 0, rr * 1.1);
    g.addColorStop(0, rgba(c, a * 0.5));
    g.addColorStop(0.7, rgba(c, a * 0.28));
    g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g;
    ctx.fill();
    if (opts.edge && l === 0) { ctx.strokeStyle = rgba(c, a * opts.edge); ctx.lineWidth = 1.2; ctx.stroke(); }
  }
  ctx.restore();
}

/** 缓存版晕染层：一次画到离屏 canvas，再按需缩放/透明度贴上（适合大面积远山、雾） */
export function washLayer(key, W, H, drawFn) {
  return cached('wash:' + key, () => {
    const cv = makeCanvas(W, H);
    drawFn(cv.getContext('2d'));
    return cv;
  });
}

/** 墨点（苔点、点叶） */
export function inkDots(ctx, x, y, R, count, opts = {}) {
  const r = rng(opts.seed ?? 1);
  ctx.save();
  ctx.fillStyle = opts.ink ?? '#111';
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R;
    const s = (opts.size ?? 4) * (0.5 + r());
    ctx.globalAlpha = (opts.alpha ?? 0.85) * (0.5 + r() * 0.5);
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * (opts.squash ?? 0.7), s, s * 0.7, r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** 朱文/白文印章。text 1–4 字，style 'white'（白文：红底留白字）| 'red'（朱文：红字） */
export function seal(ctx, x, y, size, text, opts = {}) {
  const style = opts.style ?? 'white', red = opts.color ?? '#b3261e';
  const r = rng(opts.seed ?? 9);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(opts.rot ?? 0);
  ctx.globalAlpha = opts.alpha ?? 0.9;
  if (style === 'white') { ctx.fillStyle = red; ctx.fillRect(0, 0, size, size); }
  else { ctx.strokeStyle = red; ctx.lineWidth = size * 0.07; ctx.strokeRect(size * 0.04, size * 0.04, size * 0.92, size * 0.92); }
  const chars = [...text];
  const n = chars.length, cols = n > 2 ? 2 : 1, rows = Math.ceil(n / cols);
  const cs = (size * 0.84) / Math.max(cols, rows);
  ctx.font = `bold ${cs}px "Songti SC", "STSong", serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = style === 'white' ? '#f3e9d8' : red;
  // 传统从右到左、从上到下
  chars.forEach((ch, i) => {
    const col = cols - 1 - Math.floor(i / rows), row = i % rows;
    ctx.fillText(ch, size * 0.08 + cs * (col + 0.5) + (size * 0.84 - cs * cols) / 2, size * 0.08 + cs * (row + 0.5) + (size * 0.84 - cs * rows) / 2);
  });
  // 斑驳
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 40; i++) { ctx.globalAlpha = 0.5 * r(); ctx.beginPath(); ctx.arc(r() * size, r() * size, r() * size * 0.04, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

/**
 * 拓片肌理：把 drawShapes(ctx) 画出的"凸起"图形，做成黑底白纹的拓片效果（缓存）。
 * 返回 canvas：凸起处为墨黑，凹线处留白（纸色），带拓包颗粒。
 */
export function rubbingLayer(key, W, H, drawShapes, opts = {}) {
  return cached('rub:' + key, () => {
    const cv = makeCanvas(W, H);
    const c = cv.getContext('2d');
    // 1) 线稿（白）画到遮罩
    const m = makeCanvas(W, H), mc = m.getContext('2d');
    mc.fillStyle = '#000'; mc.fillRect(0, 0, W, H);
    mc.strokeStyle = '#fff'; mc.fillStyle = '#fff';
    drawShapes(mc);
    const md = mc.getImageData(0, 0, W, H).data;
    const img = c.createImageData(W, H), d = img.data;
    const ink = hex(opts.ink ?? '#16161a'), pap = hex(opts.paper ?? '#e9e3d4'), seed = opts.seed ?? 5;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = 4 * (y * W + x);
      const line = md[i] / 255;
      // 拓包颗粒：墨在凸面上不均匀
      const g = fbm(x * 0.02, y * 0.02, seed, 3) * 0.6 + hash2(x, y, seed) * 0.4;
      const inkAmt = (1 - line) * (0.78 + 0.22 * g) + line * (g > 0.82 ? 0.25 : 0.02);
      for (let k = 0; k < 3; k++) d[i + k] = pap[k] + (ink[k] - pap[k]) * Math.min(1, inkAmt);
      d[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    return cv;
  });
}
