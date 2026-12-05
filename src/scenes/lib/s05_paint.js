// s05 宋代山水：私有画法工具（青绿山峰、披麻皴、苔点、点景树、鱼鳞水纹、雾、松、斧劈石、屋舍）。
// 全部确定性（只用 seed），只在缓存层里调用。
import { rng, fbm, vnoise, hex, rgba, mix, makeCanvas, cached, polyPath } from '../../kit/kit.js';

export const PAL = {
  silk: '#d8cba8', silkL: '#ece2c6', silkD: '#a88f60',
  qing: '#3d6f74', qingD: '#24464b', lv: '#6f9a6a', lvD: '#47684a',
  ink: '#4a4a42', inkD: '#24241f', zhe: '#8a5a32', zheL: '#b8925e', zhu: '#a83a22',
};
export const S = 1.08; // 缓存层像素/逻辑单位（与输出一致）

/** 生成缓存长条层：世界 x ∈ [x0, x1]，y ∈ [0, 1000] */
export function layerCanvas(key, x0, x1, paint) {
  return cached('s05:' + key, () => {
    const W = Math.ceil((x1 - x0) * S), H = Math.ceil(1000 * S);
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');
    ctx.setTransform(S, 0, 0, S, -x0 * S, 0);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    paint(ctx);
    return { cv, x0, x1 };
  });
}
/** 把层的可见部分贴到逻辑视野；shift = 视差系数 × pan（屏幕 x = 世界 x − shift） */
export function blit(ctx, L, shift, alpha = 1) {
  const VX0 = -392, VW = 1784;
  let xa = VX0 + shift;
  let sx = (xa - L.x0) * S, sw = VW * S, dx = VX0, dw = VW;
  if (sx < 0) { const cut = -sx / S; dx += cut; dw -= cut; sw += sx; sx = 0; }
  const maxW = L.cv.width - sx;
  if (sw > maxW) { dw -= (sw - maxW) / S; sw = maxW; }
  if (sw <= 1 || dw <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.drawImage(L.cv, sx, 0, sw, L.cv.height, dx, 0, dw, 1000);
  ctx.restore();
}

// ---------- 雾团精灵 ----------
export function mistSprite() {
  return cached('s05:mistblob', () => {
    const cv = makeCanvas(128, 128), c = cv.getContext('2d');
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    const L = hex('#efe6cc');
    g.addColorStop(0, rgba(L, 1)); g.addColorStop(0.45, rgba(L, 0.6)); g.addColorStop(1, rgba(L, 0));
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    return cv;
  });
}
/** 一条横雾带：x0..x1，中心 y，厚 h */
export function mistBand(ctx, x0, x1, y, h, alpha, seed) {
  const r = rng(seed), spr = mistSprite();
  ctx.save();
  for (let x = x0; x < x1; x += h * 0.5) {
    const w = h * (2.2 + r() * 2.5), hh = h * (0.7 + r() * 0.6);
    const yy = y + (r() - 0.5) * h * 0.6;
    ctx.globalAlpha = alpha * (0.5 + r() * 0.5);
    ctx.drawImage(spr, x - w / 2, yy - hh / 2, w, hh);
  }
  ctx.restore();
}

// ---------- 山峰（青绿 + 披麻皴） ----------
/**
 * o: { x, top, base, w | wl,wr, seed, pw（轮廓指数，大=尖）, flat（峰顶宽 0..0.4）, round（圆丘）,
 *      colors:[[pos,hex,alpha]...], shade, cun（皴笔数）, spines, moss, trees（0..1 概率）, treeH, outline（墨线强度）, fade }
 */
export function peak(ctx, o) {
  const r = rng((o.seed | 0) + 101);
  const x = o.x, top = o.top, base = o.base, H = base - top;
  const wl = o.wl ?? o.w, wr = o.wr ?? o.w;
  const flat = o.flat ?? 0.05, pw = o.pw ?? 1.7;
  const prof = o.round
    ? (s) => flat + (1 - flat) * Math.pow(s, 0.5)
    : (s) => flat + (1 - flat) * (0.16 * s + 0.84 * Math.pow(s, pw));
  const sd = (o.seed % 97) * 1.37;
  const side = (sg, s, f = 1) => {
    const nz = fbm(s * 3.0 + (sg > 0 ? 11 : 0), sd, o.seed, 3) - 0.5;
    const jag = (vnoise(s * 22 + (sg > 0 ? 5 : 0), sd, o.seed + 3) - 0.5) * 0.07;
    const w = sg < 0 ? wl : wr;
    return [x + sg * w * f * (prof(s) * (1 + 0.55 * nz) + jag * Math.min(1, s * 3)), top + H * s];
  };
  const N = 56;
  const left = [], right = [];
  for (let i = 0; i <= N; i++) { const s = i / N; left.push(side(-1, s)); right.push(side(1, s)); }
  // 峰顶小起伏
  const cap = [];
  const L0 = left[0], R0 = right[0];
  for (let i = 1; i < 8; i++) {
    const u = i / 8;
    cap.push([L0[0] + (R0[0] - L0[0]) * u, top - Math.sin(Math.PI * u) * (wl + wr) * flat * 0.25 - (vnoise(u * 4, sd, o.seed) - 0.5) * 4]);
  }
  const outline = [...left.slice().reverse(), ...cap, ...right];

  const colors = o.colors || [[0, PAL.qingD, 0.9], [0.22, PAL.qing, 0.85], [0.5, PAL.lv, 0.8], [0.8, PAL.zheL, 0.55], [1, PAL.silk, 0]];
  ctx.save();
  polyPath(ctx, outline, true);
  const gr = ctx.createLinearGradient(0, top, 0, base);
  colors.forEach(([p, c, a]) => gr.addColorStop(p, rgba(hex(c), a)));
  ctx.fillStyle = gr;
  ctx.fill();
  ctx.clip();
  const fadeA = (s) => Math.max(0, 1 - Math.pow(s, 1.5) * (o.fade ?? 0.85));

  // 阴面（右半）
  const shade = o.shade ?? 0.22;
  if (shade > 0) {
    ctx.beginPath();
    for (let i = 0; i <= N; i++) { const p = side(1, i / N); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
    for (let i = N; i >= 0; i--) { const s = i / N; const p = side(1, s, 0.12 + 0.18 * (fbm(s * 4, sd + 9, o.seed, 2) - 0.3)); ctx.lineTo(p[0], p[1]); }
    ctx.closePath();
    const sg = ctx.createLinearGradient(0, top, 0, base);
    sg.addColorStop(0, rgba(hex(PAL.qingD), shade)); sg.addColorStop(0.6, rgba(hex('#2e3f36'), shade * 0.6)); sg.addColorStop(1, rgba(hex('#2e3f36'), 0));
    ctx.fillStyle = sg; ctx.fill();
  }
  // 受光面提亮
  ctx.beginPath();
  for (let i = 0; i <= N; i++) { const p = side(-1, i / N, 0.85); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
  for (let i = N; i >= 0; i--) { const p = side(-1, i / N, 0.25); ctx.lineTo(p[0], p[1]); }
  ctx.closePath();
  const lg = ctx.createLinearGradient(0, top, 0, base);
  lg.addColorStop(0, 'rgba(236,226,198,0.10)'); lg.addColorStop(0.5, 'rgba(236,226,198,0.16)'); lg.addColorStop(1, 'rgba(236,226,198,0)');
  ctx.fillStyle = lg; ctx.fill();

  const inkC = hex(o.ink ?? PAL.ink), inkD = hex(PAL.inkD);
  // 山脊（结构线）+ 背光一侧的染
  const ns = o.spines ?? Math.round(2 + (wl + wr) / 90);
  const spines = [];
  for (let k = 0; k < ns; k++) {
    const sg = k % 2 ? 1 : -1;
    const f = 0.22 + r() * 0.6;
    const s0 = 0.03 + r() * 0.25, s1 = Math.min(0.98, s0 + 0.35 + r() * 0.45);
    const df = (r() - 0.5) * 0.25;
    const pts = [];
    for (let j = 0; j <= 18; j++) { const u = j / 18, s = s0 + (s1 - s0) * u; pts.push(side(sg, s, f + df * u)); }
    spines.push({ sg, f, s0, s1, df, pts });
    // 染：脊线右侧
    ctx.strokeStyle = rgba(hex(PAL.qingD), 0.13 * (o.outline ?? 1));
    ctx.lineWidth = 7;
    ctx.beginPath(); pts.forEach((p, i) => { const q = [p[0] + 4, p[1] + 1]; i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.stroke();
  }
  // 披麻皴：顺着山形的细长笔，阴面更密
  const ncun = o.cun ?? Math.round(H * (wl + wr) / 55);
  for (let k = 0; k < ncun; k++) {
    const sg = r() < 0.6 ? 1 : -1;
    const f = Math.pow(r(), 0.8) * 0.98;
    const s0 = Math.pow(r(), 1.2) * 0.9, len = 0.04 + r() * 0.16;
    const df = (r() - 0.5) * 0.12;
    const a = (0.1 + r() * 0.22) * fadeA(s0) * (o.outline ?? 1) * (sg > 0 ? 1.15 : 0.8);
    if (a < 0.02) continue;
    ctx.strokeStyle = rgba(r() < 0.25 ? hex(PAL.qingD) : inkC, a);
    ctx.lineWidth = 0.45 + r() * 0.8;
    ctx.beginPath();
    for (let j = 0; j <= 6; j++) { const u = j / 6, s = s0 + len * u; const p = side(sg, s, f + df * u); j ? ctx.lineTo(p[0] + Math.sin(u * 3 + k) * 0.6, p[1]) : ctx.moveTo(p[0], p[1]); }
    ctx.stroke();
  }
  // 脊线墨
  for (const sp of spines) {
    ctx.strokeStyle = rgba(inkC, 0.42 * (o.outline ?? 1));
    ctx.lineWidth = 0.9;
    polyPath(ctx, sp.pts.slice(0, Math.round(sp.pts.length * (0.6 + r() * 0.4))));
    ctx.stroke();
  }
  ctx.restore(); // 去掉 clip

  // 轮廓墨线（粗细变化）
  const ow = o.outline ?? 1;
  if (ow > 0) {
    const cont = [...left.slice(0, Math.round(N * 0.92)).reverse(), ...cap, ...right.slice(0, Math.round(N * 0.92))];
    for (let i = 1; i < cont.length; i++) {
      const p = cont[i - 1], q = cont[i];
      const s = Math.abs(q[1] - top) / H;
      const a = 0.75 * ow * fadeA(s);
      if (a < 0.03) continue;
      ctx.strokeStyle = rgba(inkD, a);
      ctx.lineWidth = (0.7 + 1.1 * vnoise(i * 0.35, sd, o.seed + 7)) * (o.lw ?? 1);
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    }
  }
  // 苔点
  const moss = o.moss ?? 1;
  if (moss > 0) {
    const dots = [];
    for (let i = 0; i < N * 0.6; i++) { if (r() < 0.45 * moss) dots.push(left[i]); if (r() < 0.45 * moss) dots.push(right[i]); }
    for (const sp of spines) for (let j = 0; j < sp.pts.length * 0.5; j += 2) if (r() < 0.5 * moss) dots.push(sp.pts[j]);
    for (const d of dots) {
      const sz = 1.0 + r() * 1.8;
      ctx.fillStyle = rgba(r() < 0.3 ? hex(PAL.lvD) : inkD, 0.75);
      ctx.beginPath(); ctx.ellipse(d[0] + (r() - 0.5) * 3, d[1] + (r() - 0.3) * 3, sz, sz * 0.6, r() * 0.6 - 0.3, 0, Math.PI * 2); ctx.fill();
    }
  }
  // 山脊小树
  const tp = o.trees ?? 0.35;
  if (tp > 0) {
    const th = o.treeH ?? 9;
    for (let i = 2; i < N * 0.55; i += 2) {
      for (const arr of [left, right]) if (r() < tp) ridgeTree(ctx, arr[i][0], arr[i][1] + 1, th * (0.7 + r() * 0.6), r);
    }
    const capPts = cap.filter(() => r() < tp * 1.5);
    capPts.forEach((p) => ridgeTree(ctx, p[0], p[1] + 1, th * (0.8 + r() * 0.5), r));
  }
  return { left, right, top, base };
}

/** 山脊上的小松（几笔：干 + 三层横叶） */
export function ridgeTree(ctx, x, y, h, r) {
  const ink = hex(PAL.inkD);
  ctx.strokeStyle = rgba(ink, 0.8);
  ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 1.5, y - h); ctx.stroke();
  ctx.strokeStyle = rgba(hex('#2c3e33'), 0.8);
  ctx.lineWidth = 1.3;
  for (let k = 0; k < 3; k++) {
    const yy = y - h * (0.35 + k * 0.25), hw = h * (0.42 - k * 0.1);
    ctx.beginPath(); ctx.moveTo(x - hw, yy + 1); ctx.quadraticCurveTo(x, yy - 1.5, x + hw, yy + 1); ctx.stroke();
  }
}

/** 点叶树丛：几根干 + 介字/点叶冠 */
export function dotTree(ctx, x, y, h, seed, opts = {}) {
  const r = rng(seed);
  const ink = hex(PAL.inkD);
  const n = opts.n ?? 1 + Math.floor(r() * 3);
  for (let t = 0; t < n; t++) {
    const bx = x + (t - (n - 1) / 2) * h * 0.22 + (r() - 0.5) * 3;
    const hh = h * (0.75 + r() * 0.35);
    const lean = (r() - 0.5) * h * 0.25;
    ctx.strokeStyle = rgba(ink, 0.85);
    ctx.lineWidth = Math.max(0.8, h * 0.035);
    ctx.beginPath(); ctx.moveTo(bx, y); ctx.quadraticCurveTo(bx + lean * 0.2, y - hh * 0.5, bx + lean, y - hh * 0.75); ctx.stroke();
    // 枝
    for (let b = 0; b < 3; b++) {
      const yy = y - hh * (0.45 + b * 0.12), sg = b % 2 ? 1 : -1;
      ctx.lineWidth = Math.max(0.5, h * 0.018);
      ctx.beginPath(); ctx.moveTo(bx + lean * (0.5 + b * 0.12), yy); ctx.lineTo(bx + lean * 0.6 + sg * h * 0.18, yy - h * 0.08); ctx.stroke();
    }
    // 冠：淡色底染 + 墨点
    const cx = bx + lean, cy = y - hh * 0.78, R = h * 0.32;
    const kind = opts.kind ?? 'dot';
    const fol = hex(opts.color ?? (r() < 0.5 ? '#4f6b4a' : '#5f6f45'));
    ctx.fillStyle = rgba(fol, 0.32);
    ctx.beginPath(); ctx.ellipse(cx, cy, R * 1.05, R * 0.75, 0, 0, Math.PI * 2); ctx.fill();
    const nd = Math.round(18 + h * 0.8);
    for (let i = 0; i < nd; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R;
      const px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d * 0.72;
      if (kind === 'jie') { // 介字点
        ctx.strokeStyle = rgba(ink, 0.7); ctx.lineWidth = 0.8;
        const s = h * 0.05;
        ctx.beginPath(); ctx.moveTo(px - s, py + s); ctx.lineTo(px, py - s * 0.6); ctx.lineTo(px + s, py + s); ctx.stroke();
      } else {
        ctx.fillStyle = rgba(r() < 0.75 ? ink : fol, 0.55 + r() * 0.3);
        const s = h * (0.025 + r() * 0.03);
        ctx.beginPath(); ctx.ellipse(px, py, s * 1.4, s, r() * 3, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

/** 垂柳 */
export function willow(ctx, x, y, h, seed) {
  const r = rng(seed);
  const ink = hex(PAL.inkD);
  const lean = (r() - 0.3) * h * 0.2;
  ctx.strokeStyle = rgba(ink, 0.85);
  ctx.lineWidth = Math.max(1, h * 0.05);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x - h * 0.08, y - h * 0.3, x + lean, y - h * 0.5, x + lean, y - h * 0.75); ctx.stroke();
  const cx = x + lean, cy = y - h * 0.75;
  ctx.lineWidth = Math.max(0.6, h * 0.02);
  for (let b = 0; b < 4; b++) {
    const a = -Math.PI / 2 + (b - 1.5) * 0.6;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * h * 0.3, cy + Math.sin(a) * h * 0.22); ctx.stroke();
  }
  const g = hex('#6d8452');
  for (let i = 0; i < 26; i++) {
    const sx = cx + (r() - 0.5) * h * 0.7, sy = cy - h * 0.15 + (r() - 0.5) * h * 0.2;
    const len = h * (0.25 + r() * 0.45);
    ctx.strokeStyle = rgba(r() < 0.5 ? g : ink, 0.35 + r() * 0.3);
    ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + (r() - 0.5) * 6, sy + len * 0.5, sx + (r() - 0.5) * 4, sy + len); ctx.stroke();
  }
}

/** 鱼鳞水纹（千里江山图式），只画在 y > topFn(x) 处 */
export function fishScaleWater(ctx, x0, x1, topFn, y1, seed, alpha = 0.16) {
  const r = rng(seed);
  const c = hex('#4c615e');
  ctx.save();
  ctx.lineWidth = 0.6;
  for (let y = 0, row = 0; y <= y1; y += 8.5, row++) {
    ctx.beginPath();
    let any = false;
    for (let x = x0 + (row % 2) * 8; x < x1; x += 16) {
      const yy = y + (r() - 0.5) * 1.6;
      const top = topFn(x);
      if (yy < top + 5) continue;
      const fadeIn = Math.min(1, (yy - top) / 50);
      if (r() > 0.25 + 0.75 * fadeIn) continue;
      const rr = 8.5 + (r() - 0.5) * 2;
      ctx.moveTo(x + Math.cos(Math.PI * 1.12) * rr, yy + Math.sin(Math.PI * 1.12) * rr * 0.55);
      ctx.ellipse(x, yy, rr, rr * 0.55, 0, Math.PI * 1.12, Math.PI * 1.88);
      any = true;
    }
    if (any) { ctx.strokeStyle = rgba(c, alpha); ctx.stroke(); }
  }
  ctx.restore();
}

/** 岸线：墨线 + 赭绿岸染 + 横向短皴 */
export function bankLine(ctx, pts, seed, opts = {}) {
  const r = rng(seed);
  const ink = hex(PAL.inkD);
  // 岸上染
  ctx.save();
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i][0], pts[i][1] - (opts.depth ?? 26));
  ctx.closePath();
  ctx.fillStyle = rgba(hex(opts.color ?? '#9a8a5a'), opts.alpha ?? 0.28);
  ctx.fill();
  // 岸线
  for (let i = 1; i < pts.length; i++) {
    ctx.strokeStyle = rgba(ink, 0.55 + 0.3 * vnoise(i * 0.2, seed, 1));
    ctx.lineWidth = 0.8 + 1.0 * vnoise(i * 0.3, seed, 2);
    ctx.beginPath(); ctx.moveTo(pts[i - 1][0], pts[i - 1][1]); ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
  }
  // 短皴 + 苔点 + 芦苇
  for (let i = 0; i < pts.length; i += 2) {
    const p = pts[i];
    if (r() < 0.5) {
      ctx.strokeStyle = rgba(ink, 0.25); ctx.lineWidth = 0.6;
      const yy = p[1] - 3 - r() * 12;
      ctx.beginPath(); ctx.moveTo(p[0] - 6, yy); ctx.lineTo(p[0] + 6 + r() * 6, yy - 1); ctx.stroke();
    }
    if (r() < 0.25) { ctx.fillStyle = rgba(ink, 0.7); ctx.beginPath(); ctx.ellipse(p[0], p[1] - 2, 1.6, 1, 0, 0, Math.PI * 2); ctx.fill(); }
    if (opts.reeds && r() < opts.reeds) {
      ctx.strokeStyle = rgba(hex('#5e6a44'), 0.6); ctx.lineWidth = 0.6;
      for (let k = 0; k < 4; k++) { const bx = p[0] + k * 2; ctx.beginPath(); ctx.moveTo(bx, p[1] + 2); ctx.quadraticCurveTo(bx + 1, p[1] - 6, bx + 3 + r() * 3, p[1] - 10 - r() * 6); ctx.stroke(); }
    }
  }
  ctx.restore();
}

/** 屋舍（俯视斜投影的小屋）：kind 'thatch' 茅屋 | 'tile' 瓦屋 */
export function house(ctx, x, y, w, h, kind, seed) {
  const r = rng(seed);
  const ink = hex(PAL.inkD);
  const d = w * 0.35; // 进深（向左上）
  const dx = -d * 0.45, dy = -d * 0.55;
  ctx.save();
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = rgba(ink, 0.85);
  // 山墙侧面
  ctx.fillStyle = rgba(hex('#ddd0ae'), 0.95);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx, y + dy); ctx.lineTo(x + dx, y + dy - h); ctx.lineTo(x, y - h); ctx.closePath(); ctx.fill(); ctx.stroke();
  // 正面
  ctx.fillStyle = rgba(hex('#e6dbbd'), 0.97);
  ctx.fillRect(x, y - h, w, h); ctx.strokeRect(x, y - h, w, h);
  // 门窗
  ctx.fillStyle = rgba(hex('#5a4a36'), 0.8);
  ctx.fillRect(x + w * 0.42, y - h * 0.7, w * 0.16, h * 0.7);
  ctx.strokeStyle = rgba(ink, 0.5);
  for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x + w * (0.12 + k * 0.07), y - h * 0.75); ctx.lineTo(x + w * (0.12 + k * 0.07), y - h * 0.4); ctx.stroke(); }
  // 屋顶
  const ov = w * 0.1, rh = h * (kind === 'thatch' ? 0.9 : 0.7);
  const roof = [[x - ov, y - h + 1], [x + w + ov, y - h + 1], [x + w + ov * 0.2 + dx, y - h - rh + dy * 0.5], [x - ov * 0.4 + dx, y - h - rh + dy * 0.5]];
  ctx.fillStyle = kind === 'thatch' ? rgba(hex('#9c7e4e'), 0.95) : rgba(hex('#4d5a58'), 0.95);
  polyPath(ctx, roof, true); ctx.fill();
  ctx.strokeStyle = rgba(ink, 0.9); ctx.lineWidth = 0.9; ctx.stroke();
  // 瓦垄 / 草纹
  ctx.lineWidth = 0.5;
  ctx.strokeStyle = rgba(kind === 'thatch' ? hex('#5a4426') : hex('#2a3332'), 0.6);
  const n = Math.max(4, Math.round(w / 4));
  for (let k = 1; k < n; k++) {
    const u = k / n;
    const a = [roof[0][0] + (roof[1][0] - roof[0][0]) * u, roof[0][1]];
    const b = [roof[3][0] + (roof[2][0] - roof[3][0]) * u, roof[3][1]];
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }
  // 正脊
  ctx.lineWidth = kind === 'tile' ? 1.6 : 1.1; ctx.strokeStyle = rgba(ink, 0.9);
  ctx.beginPath(); ctx.moveTo(roof[3][0], roof[3][1]); ctx.lineTo(roof[2][0], roof[2][1]); ctx.stroke();
  ctx.restore();
}

/** 近景大松：弯干 + 鳞皮 + 针叶团 */
export function bigPine(ctx, x, y, h, lean, seed) {
  const r = rng(seed);
  const ink = hex(PAL.inkD), bark = hex('#4a3a2a');
  const pts = [];
  const n = 30;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    pts.push([x + lean * h * u * u + Math.sin(u * 5 + seed) * h * 0.04, y - h * u]);
  }
  const w0 = h * 0.07, w1 = h * 0.025;
  const L = [], R = [];
  for (let i = 0; i <= n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = (w0 + (w1 - w0) * (i / n)) * (1 + 0.12 * (vnoise(i * 0.7, seed, 1) - 0.5));
    L.push([pts[i][0] - dy * w, pts[i][1] + dx * w]); R.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  ctx.save();
  // 针叶团（先画后面的）
  const clusters = [];
  for (let k = 0; k < 7; k++) {
    const u = 0.5 + k * 0.075;
    const i = Math.min(n, Math.round(u * n));
    const sg = k % 2 ? 1 : -1;
    const len = h * (0.18 + r() * 0.2) * (1 - k * 0.06);
    const bx = pts[i][0], by = pts[i][1];
    const ex = bx + sg * len, ey = by - len * 0.15 + r() * len * 0.2;
    ctx.strokeStyle = rgba(bark, 0.9); ctx.lineWidth = Math.max(1.2, h * 0.012 * (1 - k * 0.08));
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + sg * len * 0.5, by - len * 0.25, ex, ey); ctx.stroke();
    clusters.push([ex, ey], [bx + sg * len * 0.55, by - len * 0.22]);
  }
  clusters.push([pts[n][0], pts[n][1] - 4]);
  const ndl = hex('#28372b'), wash = hex('#4f6b4a');
  for (const [cx, cy] of clusters) {
    const R0 = h * (0.07 + r() * 0.03);
    ctx.fillStyle = rgba(wash, 0.35);
    ctx.beginPath(); ctx.ellipse(cx, cy - R0 * 0.2, R0 * 1.6, R0 * 0.7, 0, 0, Math.PI * 2); ctx.fill();
    // 扇形针叶（松针轮）
    for (let f = 0; f < 3; f++) {
      const fx = cx + (f - 1) * R0 * 0.9, fy = cy + (f === 1 ? -R0 * 0.25 : 0);
      ctx.strokeStyle = rgba(ndl, 0.75); ctx.lineWidth = 0.7;
      ctx.beginPath();
      for (let k = 0; k <= 12; k++) {
        const a = Math.PI * (1.05 + 0.9 * (k / 12));
        ctx.moveTo(fx, fy); ctx.lineTo(fx + Math.cos(a) * R0, fy + Math.sin(a) * R0 * 0.7);
      }
      ctx.stroke();
    }
  }
  // 干
  polyPath(ctx, [...L, ...R.reverse()], true);
  const gx = ctx.createLinearGradient(x - w0, 0, x + w0, 0);
  gx.addColorStop(0, rgba(hex('#6b5a44'), 0.95)); gx.addColorStop(1, rgba(hex('#2f271e'), 0.95));
  ctx.fillStyle = gx; ctx.fill();
  ctx.strokeStyle = rgba(ink, 0.95); ctx.lineWidth = 1.4; ctx.stroke();
  // 鳞皮
  ctx.strokeStyle = rgba(ink, 0.55); ctx.lineWidth = 0.7;
  for (let i = 2; i < n - 2; i++) {
    if (r() < 0.6) {
      const w = (w0 + (w1 - w0) * (i / n)) * 0.6;
      const px = pts[i][0] + (r() - 0.5) * w, py = pts[i][1];
      ctx.beginPath(); ctx.ellipse(px, py, w * 0.45, w * 0.25, 0.3, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.restore();
}

/** 斧劈石：棱角石块 + 斜刷大笔 */
export function axeRock(ctx, x, y, w, h, seed, opts = {}) {
  const r = rng(seed);
  const ink = hex(PAL.inkD);
  const n = 9;
  const pts = [[x - w / 2, y]];
  for (let i = 1; i < n; i++) {
    const u = i / n;
    const yy = y - h * Math.sin(Math.PI * Math.pow(u, 0.8)) * (0.7 + r() * 0.4);
    pts.push([x - w / 2 + w * u + (r() - 0.5) * w * 0.05, Math.min(y, yy)]);
  }
  pts.push([x + w / 2, y]);
  ctx.save();
  polyPath(ctx, pts, true);
  const g = ctx.createLinearGradient(x - w / 2, y - h, x + w / 2, y);
  g.addColorStop(0, rgba(hex('#8a7a5a'), 0.55 * (opts.alpha ?? 1)));
  g.addColorStop(1, rgba(hex('#3a3a32'), 0.75 * (opts.alpha ?? 1)));
  ctx.fillStyle = g; ctx.fill();
  ctx.clip();
  // 斧劈：斜向下左的阔笔
  for (let k = 0; k < Math.round(w * h / 300); k++) {
    const sx = x - w / 2 + r() * w, sy = y - h + r() * h;
    const len = 10 + r() * h * 0.4;
    ctx.strokeStyle = rgba(ink, (0.12 + r() * 0.3) * (opts.alpha ?? 1));
    ctx.lineWidth = 3 + r() * 7;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - len * 0.45, sy + len); ctx.stroke();
  }
  ctx.restore();
  // 轮廓
  ctx.save();
  ctx.strokeStyle = rgba(ink, 0.85 * (opts.alpha ?? 1)); ctx.lineWidth = 1.8;
  polyPath(ctx, pts.slice(0, -1)); ctx.stroke();
  for (let i = 1; i < pts.length - 1; i += 2) if (r() < 0.6) { ctx.fillStyle = rgba(ink, 0.8 * (opts.alpha ?? 1)); ctx.beginPath(); ctx.ellipse(pts[i][0], pts[i][1] + 1, 2.2, 1.3, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

export { rng, fbm, vnoise, hex, rgba, mix, polyPath };
