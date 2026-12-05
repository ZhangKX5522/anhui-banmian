// s19_vertical：竖屏美食短视频（精做格：食物质感）。
// 画幅 0.3–0.9 s 收成 9:16，5.0–5.7 s 展开回 16:9；两侧是同画面的虚化放大 + 暗角。
// 竖屏内：红汤牛肉宽面近景（缓存静态层）+ 筷子挑面（shapeRibbon）+ 油滴/涟漪/蒸汽（逐帧）+ 原创平台 UI。
import { VIEW, FONTS, makeCanvas, resample } from '../kit/kit.js';
import { clamp, lerp, inv, smooth, smoother, easeInOut, easeOut, pulse } from '../beat/beat.js';
import { staticLayer, staticSmall, steamSprite, X0, X1, soupY } from './lib/s19_food.js';
import { drawNoodleStrip, catmull, bezier3 } from './lib/s19_noodle.js';

const NARROW = [218, 782];
const WIDE = [VIEW.x0, VIEW.x1];
const W_C = 44; // 内容单位面宽

// ---------------- 时间线 ----------------
const frameF = (l) => easeInOut(inv(0.3, 0.9, l)) * (1 - easeInOut(inv(5.0, 5.7, l)));
function windowAt(l) {
  const f = frameF(l);
  return { f, x0: lerp(WIDE[0], NARROW[0], f), x1: lerp(WIDE[1], NARROW[1], f) };
}
/** 内容 → 逻辑 的内部镜头 */
function innerCam(l) {
  const push = easeInOut(inv(0.9, 2.0, l));
  const back = easeInOut(inv(5.0, 5.7, l));
  const shift = easeInOut(inv(3.4, 3.8, l)); // 笑点：镜头微微一偏，露出碗边卤蛋
  const keep = 1 - back;
  const zc = 1 + (0.38 * push + 0.05 * inv(2.0, 5.0, l) + 0.03 * shift) * keep;
  const cx = 500 + (10 * push + 58 * shift) * keep;
  const cy = 500 + 45 * push * keep;
  return { zc, cx, cy };
}
const toL = (P, k) => [(P[0] - k.cx) * k.zc + 500, (P[1] - k.cy) * k.zc + 500];
const applyInner = (ctx, k) => { ctx.translate(500, 500); ctx.scale(k.zc, k.zc); ctx.translate(-k.cx, -k.cy); };

const E0 = [535, 622];        // 筷子下探夹面点（汤面）
const G1 = [565, 262];        // 挑起后的夹点
const ENTRY = [522, 640];     // 主面出汤点
const liftU = (l) => smoother(inv(2.0, 2.5, l));
function grip(l) {
  const lam = liftU(l);
  const top = [G1[0], lerp(G1[1], 242, easeInOut(inv(5.0, 5.7, l)))];
  const idle = smooth(inv(2.3, 2.8, l));
  return [lerp(E0[0], top[0], lam) + idle * 3 * Math.sin(l * 1.7), lerp(E0[1], top[1], lam) + idle * 2.5 * Math.sin(l * 2.3 + 1)];
}
function chopTip(l) {
  if (l >= 2.0) return grip(l);
  const u = easeOut(inv(1.4, 1.95, l));
  return [lerp(900, E0[0], u), lerp(-300, E0[1] - 2, u) + 3 * pulse(l, 1.95, 0.1)];
}
const swayAt = (l, amp = 30, fr = 0.85, ph = 0) => amp * Math.exp(-Math.max(0, l - 2.2) * 1.1) * Math.sin(2 * Math.PI * fr * (l - 2.2) + ph) * smooth(inv(2.0, 2.25, l)) + 5 * Math.sin(1.4 * l + ph);

/** 悬垂宽面（内容坐标）：汤下一小段 → 出汤点 → 上到夹点 → 搭过筷子垂下一点 */
function hanging(G, E, sw, drape = true, n = 96) {
  const T0 = [E[0] - 38, E[1] + 18];
  const h = Math.max(0, E[1] - G[1]);
  const s1 = [];
  for (let i = 0; i < 6; i++) s1.push([lerp(T0[0], E[0], i / 6), lerp(T0[1], E[1], i / 6)]);
  const s2 = bezier3(E, [E[0] + sw * 0.8 - 6, E[1] - 0.42 * h], [G[0] - 26 + sw * 0.35, G[1] + 0.3 * h], G, 30);
  let pts = s1.concat(s2);
  if (drape) pts = pts.concat(bezier3(G, [G[0] + 10, G[1] - 15], [G[0] + 30, G[1] - 14], [G[0] + 40, G[1] + 5], 10).slice(1));
  const L1 = Math.hypot(E[0] - T0[0], E[1] - T0[1]);
  let tot = 0; for (let i = 1; i < pts.length; i++) tot += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return { pts: resample(pts, n), uE: L1 / (tot || 1) };
}
const LYING = catmull([[300, 712], [372, 678], [446, 704], [500, 666], [535, 622]], 20);
function heroContent(l, n = 96) {
  const m = smooth(inv(2.0, 2.3, l));
  const lie = resample(LYING.map((p, i) => [p[0], p[1] + 1.5 * Math.sin(l * 2 + i * 0.1)]), n);
  if (m <= 0) return { pts: lie, uE: 0.12, m };
  const H = hanging(grip(l), ENTRY, swayAt(l), true, n);
  if (m >= 1) return { ...H, m };
  return { pts: lie.map((p, i) => [lerp(p[0], H.pts[i][0], m), lerp(p[1], H.pts[i][1], m)]), uE: lerp(0.12, H.uE, m), m };
}
const COMPANIONS = [
  { E: [474, 648], amp: 22, fr: 0.95, ph: 1.3, seed: 71 },
  { E: [586, 650], amp: 26, fr: 0.78, ph: 2.6, seed: 73 },
];

// ---------------- 油滴 ----------------
const DROPS = (() => {
  const a = [{ td: 2.12, tl: 2.25, ud: 0.3 }, { td: 2.62, tl: 2.75, ud: 0.26 }];
  for (let j = 0; j < 5; j++) a.push({ td: 3.12 + j * 0.47, tl: 3.27 + j * 0.47, ud: 0.24 + 0.05 * (j % 3) });
  return a;
})();
function strandPoint(pts, u, off = 0) {
  const n = pts.length, f = clamp(u) * (n - 1), i = Math.min(n - 2, Math.floor(f)), r = f - i;
  const a = pts[i], b = pts[i + 1];
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
  return [a[0] + dx * r - dy / d * off, a[1] + dy * r + dx / d * off];
}
/** 油滴在 l 时的状态（内容坐标） */
function dropState(D, l) {
  if (l < D.td - 0.4 || l > D.tl + 1.0) return null;
  if (l < D.td) {
    const H = heroContent(l);
    if (H.m < 0.5) return null;
    const s = inv(D.td - 0.4, D.td, l);
    const u = lerp(0.8, D.ud, easeInOut(s));
    const p = strandPoint(H.pts, u, 4);
    return { phase: 'slide', p, r: 2.5 + 2.5 * s };
  }
  const H = heroContent(D.td);
  const p0 = strandPoint(H.pts, D.ud, 4);
  const yl = soupY(p0[0], 0.62);
  if (l < D.tl) {
    const s = inv(D.td, D.tl, l);
    return { phase: 'fall', p: [p0[0], lerp(p0[1], yl, s * s)], r: 5, stretch: 1 + s * 0.8 };
  }
  return { phase: 'ripple', p: [p0[0], yl], s: (l - D.tl) / 1.0 };
}

// ---------------- 绘制工具 ----------------
function drawStick(ctx, tip, back, w0, w1, wet) {
  const dx = back[0] - tip[0], dy = back[1] - tip[1], d = Math.hypot(dx, dy);
  const nx = -dy / d, ny = dx / d;
  const quad = (ox, oy) => {
    ctx.beginPath();
    ctx.moveTo(tip[0] + nx * w0 / 2 + ox, tip[1] + ny * w0 / 2 + oy);
    ctx.lineTo(back[0] + nx * w1 / 2 + ox, back[1] + ny * w1 / 2 + oy);
    ctx.lineTo(back[0] - nx * w1 / 2 + ox, back[1] - ny * w1 / 2 + oy);
    ctx.lineTo(tip[0] - nx * w0 / 2 + ox, tip[1] - ny * w0 / 2 + oy);
    ctx.closePath();
  };
  ctx.save();
  quad(6, 10); ctx.fillStyle = 'rgba(20,8,2,0.25)'; ctx.fill();
  quad(0, 0);
  const mx = (tip[0] + back[0]) / 2, my = (tip[1] + back[1]) / 2;
  const g = ctx.createLinearGradient(mx + nx * w1 / 2, my + ny * w1 / 2, mx - nx * w1 / 2, my - ny * w1 / 2);
  g.addColorStop(0, '#f6dfae'); g.addColorStop(0.35, '#d9b07a'); g.addColorStop(0.75, '#9c6e3c'); g.addColorStop(1, '#6a4420');
  ctx.fillStyle = g; ctx.fill();
  ctx.clip();
  ctx.strokeStyle = 'rgba(120,80,40,0.25)'; ctx.lineWidth = 0.8;
  for (let q = -1; q <= 1; q++) { ctx.beginPath(); ctx.moveTo(tip[0] + nx * q * w0 * 0.2, tip[1] + ny * q * w0 * 0.2); ctx.lineTo(back[0] + nx * q * w1 * 0.25, back[1] + ny * q * w1 * 0.25); ctx.stroke(); }
  if (wet > 0) {
    const gg = ctx.createLinearGradient(tip[0], tip[1], tip[0] + dx / d * 70, tip[1] + dy / d * 70);
    gg.addColorStop(0, `rgba(170,40,14,${0.75 * wet})`); gg.addColorStop(1, 'rgba(170,40,14,0)');
    ctx.fillStyle = gg; ctx.fillRect(Math.min(tip[0], back[0]) - 20, Math.min(tip[1], back[1]) - 20, Math.abs(dx) + 40, Math.abs(dy) + 40);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,246,224,0.7)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(tip[0] + nx * w0 * 0.28, tip[1] + ny * w0 * 0.28); ctx.lineTo(back[0] + nx * w1 * 0.28, back[1] + ny * w1 * 0.28); ctx.stroke();
}
function sticks(l) {
  const tip = chopTip(l);
  const open = 1 - smooth(inv(1.9, 2.05, l));
  return {
    A: { tip: [tip[0] - 6, tip[1] + 8 + open * 6], back: [tip[0] + 470, tip[1] - 390] },
    B: { tip: [tip[0] - 10 + open * 10, tip[1] - 6 - open * 10], back: [tip[0] + 505, tip[1] - 340] },
    wet: smooth(inv(1.95, 2.05, l)),
    on: l > 1.35,
  };
}
function drawSteam(ctx, l, front) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const N = front ? 3 : 7;
  for (let q = 0; q < N; q++) {
    const kk = front ? q + 11 : q;
    const ph = (l * (front ? 0.16 : 0.2) + kk * 0.143 + (kk * kk * 0.37) % 1) % 1;
    const x = (front ? 380 : 300) + (kk % 7) * (front ? 80 : 62) + 22 * Math.sin(l * 0.7 + kk * 1.9);
    const y = 640 - ph * 460;
    const s = 0.9 + ph * 1.5;
    const a = Math.pow(Math.sin(Math.PI * ph), 1.3) * (front ? 0.22 : 0.5);
    const sp = steamSprite(kk % 3);
    ctx.globalAlpha = a;
    const w = 96 * s * 1.3, h = 256 * s * 1.1;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(0.15 * Math.sin(l * 0.5 + kk));
    ctx.drawImage(sp, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  ctx.restore();
}
function heartPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s * 0.1, y + s * 0.25, x - s * 0.55, y, x - s * 0.5, y - s * 0.2);
  ctx.bezierCurveTo(x - s * 0.45, y - s * 0.45, x - s * 0.12, y - s * 0.5, x, y - s * 0.25);
  ctx.bezierCurveTo(x + s * 0.12, y - s * 0.5, x + s * 0.45, y - s * 0.45, x + s * 0.5, y - s * 0.2);
  ctx.bezierCurveTo(x + s * 0.55, y, x + s * 0.1, y + s * 0.25, x, y + s * 0.35);
  ctx.closePath();
}
function txt(ctx, s, x, y, size, o = {}) {
  ctx.font = `${o.weight || 'normal'} ${size}px ${FONTS.hei}`;
  ctx.textAlign = o.align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1;
  ctx.fillStyle = o.color || '#fff';
  ctx.fillText(s, x, y);
  ctx.shadowColor = 'transparent';
}
function iconShadow(ctx) { ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 5; }
function drawUI(ctx, l, W) {
  const a = smooth(inv(0.85, 1.15, l)) * (1 - smooth(inv(4.85, 5.05, l)));
  if (a <= 0.001) return;
  ctx.save();
  ctx.globalAlpha = a;
  const cx = (W.x0 + W.x1) / 2, rx = W.x1 - 44, lx = W.x0 + 22;
  // 顶部原创频道标签 + 搜索
  txt(ctx, '关注', cx - 70, 52, 17, { align: 'center', color: 'rgba(255,255,255,0.7)' });
  txt(ctx, '推荐', cx, 52, 19, { align: 'center', weight: 'bold' });
  txt(ctx, '同城', cx + 70, 52, 17, { align: 'center', color: 'rgba(255,255,255,0.7)' });
  ctx.fillStyle = '#fff'; ctx.fillRect(cx - 12, 60, 24, 3);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(W.x1 - 36, 44, 8, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W.x1 - 30, 50); ctx.lineTo(W.x1 - 24, 56); ctx.stroke();
  // 头像
  ctx.save();
  ctx.beginPath(); ctx.arc(rx, 400, 23, 0, Math.PI * 2);
  const ag = ctx.createLinearGradient(rx - 23, 377, rx + 23, 423); ag.addColorStop(0, '#f2a65a'); ag.addColorStop(1, '#a8401c');
  ctx.fillStyle = ag; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.font = `bold 20px ${FONTS.hei}`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('面', rx, 407);
  ctx.beginPath(); ctx.arc(rx, 424, 8, 0, Math.PI * 2); ctx.fillStyle = '#ff4d5e'; ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(rx - 4, 423, 8, 2); ctx.fillRect(rx - 1, 420, 2, 8);
  ctx.restore();
  // 爱心（4.0 s 被点）
  const tap = l >= 4.0;
  const bounce = 1 + 0.5 * pulse(l, 4.0, 0.45) - 0.12 * pulse(l, 3.93, 0.07);
  ctx.save(); iconShadow(ctx);
  heartPath(ctx, rx, 488, 38 * bounce);
  ctx.fillStyle = tap ? '#ff3d55' : 'rgba(255,255,255,0.95)'; ctx.fill();
  ctx.restore();
  if (l >= 4.0 && l < 4.6) {
    const s = (l - 4.0) / 0.6;
    for (let i = 0; i < 7; i++) {
      const ang = -Math.PI / 2 + (i - 3) * 0.45;
      const rr = 18 + 34 * easeOut(s);
      ctx.fillStyle = `rgba(255,${80 + i * 20},${90 + i * 8},${1 - s})`;
      ctx.beginPath(); ctx.arc(rx + Math.cos(ang) * rr, 488 + Math.sin(ang) * rr, 3 * (1 - s) + 1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = `rgba(255,70,90,${0.8 * (1 - s)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(rx, 488, 14 + 30 * easeOut(s), 0, Math.PI * 2); ctx.stroke();
  }
  txt(ctx, '2.8万', rx, 526, 14, { align: 'center' });
  // 评论泡
  ctx.save(); iconShadow(ctx);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath(); ctx.ellipse(rx, 566, 17, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(rx - 10, 574); ctx.lineTo(rx - 14, 586); ctx.lineTo(rx - 2, 578); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#5a4a40'; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(rx + i * 7, 566, 2, 0, Math.PI * 2); ctx.fill(); }
  txt(ctx, '3517', rx, 604, 14, { align: 'center' });
  // 收藏（冒热气的小碗，原创）
  ctx.save(); iconShadow(ctx);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath(); ctx.moveTo(rx - 18, 640); ctx.lineTo(rx + 18, 640); ctx.quadraticCurveTo(rx + 16, 662, rx, 664); ctx.quadraticCurveTo(rx - 16, 662, rx - 18, 640); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2;
  for (const dx of [-6, 3]) { ctx.beginPath(); ctx.moveTo(rx + dx, 635); ctx.quadraticCurveTo(rx + dx + 4, 627, rx + dx, 619); ctx.stroke(); }
  txt(ctx, '1.1万', rx, 684, 14, { align: 'center' });
  // 分享箭头
  ctx.save(); iconShadow(ctx);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath(); ctx.moveTo(rx + 18, 716); ctx.lineTo(rx + 2, 702); ctx.lineTo(rx + 2, 710);
  ctx.quadraticCurveTo(rx - 16, 712, rx - 18, 732); ctx.quadraticCurveTo(rx - 8, 722, rx + 2, 722); ctx.lineTo(rx + 2, 730); ctx.closePath(); ctx.fill();
  ctx.restore();
  txt(ctx, '分享', rx, 754, 14, { align: 'center' });
  // 左下：作者、文案、话题
  txt(ctx, '@街角板面', lx, 790, 21, { weight: 'bold' });
  txt(ctx, '宽面加牛肉，红油多放一勺', lx, 818, 16, { color: 'rgba(255,255,255,0.92)' });
  txt(ctx, '#石家庄美食', lx, 842, 16, { weight: 'bold', color: '#ffe08a' });
  // 底部进度条（贴底细线）
  const pu = 0.42 + 0.5 * clamp(l / 6);
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(W.x0, 994, W.x1 - W.x0, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(W.x0, 994, (W.x1 - W.x0) * pu, 3);
  ctx.beginPath(); ctx.arc(W.x0 + (W.x1 - W.x0) * pu, 995.5, 4, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.restore();
}

// 两侧虚化底（每帧：小画布合成 → 模糊 → 放大铺满）
const SMW = 120, SMH = 213;
let sm1 = null, sm2 = null;
function drawSides(ctx, c, W, k) {
  if (W.f < 0.002) return;
  if (!sm1) { sm1 = makeCanvas(SMW, SMH); sm2 = makeCanvas(SMW, SMH); }
  const s = sm1.getContext('2d');
  const Ww = W.x1 - W.x0;
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.fillStyle = '#1c1008'; s.fillRect(0, 0, SMW, SMH);
  s.setTransform(SMW / Ww, 0, 0, SMH / 1000, -W.x0 * SMW / Ww, 0);
  s.save(); applyInner(s, k); s.drawImage(staticSmall(), X0, 0, X1 - X0, 1000); s.restore();
  const rib = c.ribShaped || c.rib;
  if (rib && rib.visible && rib.pts.length > 1) {
    s.strokeStyle = '#ecc98c'; s.lineWidth = rib.w * 0.9; s.lineCap = 'round'; s.lineJoin = 'round';
    s.beginPath(); rib.pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); s.stroke();
  }
  const s2 = sm2.getContext('2d');
  s2.setTransform(1, 0, 0, 1, 0, 0);
  s2.clearRect(0, 0, SMW, SMH);
  s2.filter = 'blur(5px)';
  s2.drawImage(sm1, -10, -10, SMW + 20, SMH + 20);
  s2.filter = 'none';
  ctx.save();
  ctx.beginPath();
  ctx.rect(VIEW.x0 - 5, -5, W.x0 - VIEW.x0 + 5.5, 1010);
  ctx.rect(W.x1 - 0.5, -5, VIEW.x1 - W.x1 + 5, 1010);
  ctx.clip();
  const cw = (VIEW.x1 - VIEW.x0) * 1.1, ch = cw * 1000 / Ww;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sm2, 500 - cw / 2, 500 - ch / 2 - 60, cw, ch);
  ctx.fillStyle = `rgba(14,7,3,${0.48 * W.f})`;
  ctx.fillRect(VIEW.x0 - 5, -5, VIEW.x1 - VIEW.x0 + 10, 1010);
  for (const side of [0, 1]) {
    const xa = side ? W.x1 : W.x0, xb = side ? VIEW.x1 : VIEW.x0;
    if (Math.abs(xb - xa) < 1) continue;
    const g = ctx.createLinearGradient(xa, 0, xb, 0);
    g.addColorStop(0, `rgba(0,0,0,${0.55 * W.f})`); g.addColorStop(0.12, `rgba(0,0,0,${0.15 * W.f})`); g.addColorStop(0.6, 'rgba(0,0,0,0.05)'); g.addColorStop(1, `rgba(0,0,0,${0.5 * W.f})`);
    ctx.fillStyle = g; ctx.fillRect(Math.min(xa, xb), -5, Math.abs(xb - xa), 1010);
  }
  const vg = ctx.createLinearGradient(0, 0, 0, 1000);
  vg.addColorStop(0, `rgba(0,0,0,${0.35 * W.f})`); vg.addColorStop(0.3, 'rgba(0,0,0,0)'); vg.addColorStop(0.7, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${0.4 * W.f})`);
  ctx.fillStyle = vg; ctx.fillRect(VIEW.x0 - 5, -5, VIEW.x1 - VIEW.x0 + 10, 1010);
  ctx.restore();
}
function clipWindow(ctx, W) {
  if (W.f < 0.002) return;
  ctx.beginPath(); ctx.rect(W.x0, -10, W.x1 - W.x0, 1020); ctx.clip();
}

// ---------------- 场景 ----------------
export default {
  id: 's19_vertical',
  camera() { return { zoom: 1, cx: 500, cy: 500 }; },

  draw(g, c) {
    const ctx = g.drawingContext;
    const l = clamp(c.local, 0, 6);
    const W = windowAt(l), k = innerCam(l);
    const st = staticLayer();
    drawSides(ctx, c, W, k);
    ctx.save();
    clipWindow(ctx, W);
    ctx.save();
    applyInner(ctx, k);
    ctx.drawImage(st, X0, 0, X1 - X0, 1000);
    // 汤面微微流动的光
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.translate(410 + 18 * Math.sin(l * 1.3), 548 + 3 * Math.sin(l * 1.9)); ctx.scale(1, 0.3);
    const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, 120);
    sg.addColorStop(0, 'rgba(255,220,160,0.22)'); sg.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, 120, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // 涟漪
    for (const D of DROPS) {
      const s = dropState(D, l);
      if (!s || s.phase !== 'ripple') continue;
      for (let r = 0; r < 2; r++) {
        const u = s.s - r * 0.14;
        if (u <= 0 || u >= 1) continue;
        const rad = 5 + 46 * easeOut(u, 2);
        ctx.strokeStyle = `rgba(255,196,130,${0.75 * (1 - u)})`; ctx.lineWidth = 1.6 * (1 - u) + 0.4;
        ctx.beginPath(); ctx.ellipse(s.p[0], s.p[1], rad, rad * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = `rgba(90,14,4,${0.4 * (1 - u)})`; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(s.p[0], s.p[1] + 1.5, rad * 0.9, rad * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
      }
      if (s.s < 0.2) { // 小水冠
        const u = s.s / 0.2;
        for (let q = 0; q < 5; q++) {
          const ang = Math.PI + (q / 4) * Math.PI;
          ctx.fillStyle = `rgba(240,110,40,${1 - u})`;
          ctx.beginPath(); ctx.arc(s.p[0] + Math.cos(ang) * 10 * u, s.p[1] - 14 * Math.sin(Math.PI * u) * (0.6 + 0.4 * Math.abs(Math.sin(q * 1.7))), 1.6, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    drawSteam(ctx, l, false);
    const S = sticks(l);
    if (S.on) drawStick(ctx, S.A.tip, S.A.back, 7, 15, S.wet);
    ctx.restore();
    ctx.restore();
  },

  shapeRibbon(rib, c) {
    const l = clamp(c.local, 0, 6);
    const k = innerCam(l);
    const n = rib.pts.length;
    const H = heroContent(l, n);
    return { pts: H.pts.map((p) => toL(p, k)), w: W_C * k.zc, uE: H.uE, lift: H.m };
  },

  drawRibbon(g, rib, c) {
    if (!rib.visible || rib.pts.length < 2) return;
    const ctx = g.drawingContext;
    const l = clamp(c.local, 0, 6);
    const W = windowAt(l), k = innerCam(l);
    const blend = rib.blend ?? 0;
    const lift = (rib.lift ?? 0) * blend;
    ctx.save();
    clipWindow(ctx, W);
    if (lift > 0.01) {
      const G = grip(l);
      COMPANIONS.forEach((cp, i) => {
        const Hc = hanging([G[0] - 3 + i * 4, G[1] + 4], cp.E, swayAt(l, cp.amp, cp.fr, cp.ph), false, 60);
        const pts = Hc.pts.map((p) => toL(p, k));
        ctx.globalAlpha = Math.min(1, lift * 1.5);
        drawNoodleStrip(ctx, pts, {
          w: W_C * 0.95 * k.zc, th: 8 * k.zc, seed: cp.seed,
          twist: (u) => 0.3 + 1.2 * Math.sin(Math.PI * (1.4 * u + i * 0.5) + 0.4 * Math.sin(l * 1.2 + i)),
          tint: (u) => (u < Hc.uE ? 1 - u / Hc.uE : 0), soup: [150, 40, 18], oil: 0.8, gloss: 0.6, edgeGlow: 0.5, dim: 0.28,
        });
      });
      ctx.globalAlpha = 1;
    }
    const uE = rib.uE ?? 0.12;
    const hang = lift;
    const tw = (u) => {
      const lieT = 0.12 + 0.12 * Math.sin(u * 7);
      const hangT = (0.2 + 1.45 * Math.sin(Math.PI * 1.2 * u + 0.3 + 0.25 * Math.sin(1.1 * l))) * (1 - smooth(inv(0.86, 1, u)));
      return lerp(lieT, hangT, hang);
    };
    const tailFade = (u) => {
      if (hang > 0.5) return u < uE ? 1 - smooth(u / uE) * 0.9 : 0;
      return u < 0.14 ? 1 - smooth(u / 0.14) : 0.12 * Math.max(0, Math.sin(u * 9 + 1)) * (1 - hang * 2);
    };
    drawNoodleStrip(ctx, rib.pts, {
      w: rib.w, th: rib.w * 0.19, seed: 19, twist: tw, tint: tailFade,
      taper: (u) => (u > 0.985 ? 0.85 : 1), soup: [156, 40, 18], oil: 0.85, gloss: 1, edgeGlow: 0.8,
    });
    if (hang > 0.5) {
      const E = toL(ENTRY, k);
      ctx.strokeStyle = `rgba(255,170,90,${0.6 * (hang - 0.5) * 2})`; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(E[0] - 4, E[1] + 2, rib.w * 0.62, rib.w * 0.2, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  },

  drawFront(g, c) {
    const ctx = g.drawingContext;
    const l = clamp(c.local, 0, 6);
    const W = windowAt(l), k = innerCam(l);
    ctx.save();
    clipWindow(ctx, W);
    ctx.save();
    applyInner(ctx, k);
    const S = sticks(l);
    if (S.on) drawStick(ctx, S.B.tip, S.B.back, 7, 15, S.wet);
    for (const D of DROPS) {
      const s = dropState(D, l);
      if (!s || s.phase === 'ripple') continue;
      const r = s.r, st = s.stretch || 1;
      ctx.save(); ctx.translate(s.p[0], s.p[1]); ctx.scale(1 / Math.sqrt(st), st);
      const gr = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r * 1.1);
      gr.addColorStop(0, 'rgba(255,190,110,0.95)'); gr.addColorStop(0.6, 'rgba(226,90,26,0.9)'); gr.addColorStop(1, 'rgba(150,36,10,0.85)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,245,0.95)'; ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.35, r * 0.28, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    drawSteam(ctx, l, true);
    ctx.restore();
    drawUI(ctx, l, W);
    if (W.f > 0.002) {
      ctx.strokeStyle = `rgba(255,236,210,${0.12 * W.f})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(W.x0, 0); ctx.lineTo(W.x0, 1000); ctx.moveTo(W.x1, 0); ctx.lineTo(W.x1, 1000); ctx.stroke();
    }
    ctx.restore();
  },
};
