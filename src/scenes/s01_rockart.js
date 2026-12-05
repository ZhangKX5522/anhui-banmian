// 01 · 撒哈拉岩画（全片 5–11 s）
// 斜阳下的砂岩崖壁；赭石画的一排街边小店逐间\"渗出\"（0.5/1.0/1.5）；圆头人剪影 2.0 起从左走入，
// 3.0 齐刷刷停在「安徽」招牌下、同时抬头；3.5 一人伸长臂指招牌；4–6 s 面带从地平线扬起，
// 在招牌下划出下划线，绕过招牌左端向右上出框（拖尾把「安徽」圈成一个框）。
// 开头镜头仍在右移（c.pan[0] 0→450）：全部内容按设计坐标画，整体平移 ox = 450 − pan。
import { ctext, FONTS, vnoise, hash2, rgba, hex, cached } from '../kit/kit.js';
import { inv, easeOut, easeInOut, backOut, clamp, nudgeZoom, PANEL, smooth } from '../beat/beat.js';
import { layer, blit, roughen, tracePts, pigmentize, revealRings, drawReveal, speckTile, patternOf, ellipsePts } from './lib/s01_util.js';
import { rockWall, foreground } from './lib/s01_rock.js';

const G = 612; // 地平线（与片头下划线同高）
const OCH = '#8b3216', OCH_L = '#a8481f', WHITE = '#efe1c4', CHAR = '#2a1a12', SHADOW = '#5e3a24';
const SIGN = { x0: 296, x1: 552, y0: 186, y1: 274 };

// ---------- 小店 ----------
const SHOPS = [
  { x0: -800, x1: -600, h: 176, roof: 'dome', door: 0.5, sign: null, at: 0.5, pot: true },
  { x0: -560, x1: -330, h: 222, roof: 'flat', door: 0.3, sign: 'bowl', awning: true, at: 0.5 },
  { x0: -295, x1: -80, h: 262, roof: 'step', door: 0.62, sign: 'zigzag', at: 1.0, win: 0.25 },
  { x0: -45, x1: 230, h: 230, roof: 'flat', door: 0.7, sign: 'cow', awning: true, at: 1.0, win: 0.28 },
  { x0: 280, x1: 570, h: 260, roof: 'flat', door: 0.84, sign: 'hero', at: 1.5, bowlIcon: true },
  { x0: 612, x1: 852, h: 218, roof: 'flat', door: 0.3, sign: 'noodle', awning: true, at: 1.0, win: 0.72 },
  { x0: 885, x1: 1095, h: 190, roof: 'dome', door: 0.5, sign: 'dots', at: 0.5 },
  { x0: 1130, x1: 1385, h: 240, roof: 'step', door: 0.35, sign: 'wheat', at: 0.5, win: 0.75 },
];

function glyph(c, kind, cx, cy, s) {
  c.save();
  c.strokeStyle = WHITE; c.fillStyle = WHITE; c.lineCap = 'round'; c.lineJoin = 'round';
  c.lineWidth = 5 * s;
  c.beginPath();
  if (kind === 'bowl') {
    c.moveTo(cx - 22 * s, cy - 2 * s); c.quadraticCurveTo(cx, cy + 30 * s, cx + 22 * s, cy - 2 * s); c.closePath();
    c.fill();
    c.beginPath();
    for (let k = -1; k <= 1; k++) { c.moveTo(cx + k * 10 * s, cy - 8 * s); c.bezierCurveTo(cx + k * 10 * s - 6 * s, cy - 16 * s, cx + k * 10 * s + 6 * s, cy - 22 * s, cx + k * 10 * s, cy - 30 * s); }
  } else if (kind === 'zigzag') {
    for (let i = 0; i <= 8; i++) { const x = cx - 40 * s + i * 10 * s, y = cy + (i % 2 ? -9 : 9) * s; i ? c.lineTo(x, y) : c.moveTo(x, y); }
  } else if (kind === 'cow') {
    c.moveTo(cx - 12 * s, cy - 8 * s); c.quadraticCurveTo(cx, cy + 28 * s, cx + 12 * s, cy - 8 * s);
    c.moveTo(cx - 12 * s, cy - 6 * s); c.bezierCurveTo(cx - 34 * s, cy - 10 * s, cx - 30 * s, cy - 26 * s, cx - 20 * s, cy - 30 * s);
    c.moveTo(cx + 12 * s, cy - 6 * s); c.bezierCurveTo(cx + 34 * s, cy - 10 * s, cx + 30 * s, cy - 26 * s, cx + 20 * s, cy - 30 * s);
  } else if (kind === 'noodle') {
    for (let k = 0; k < 3; k++) { const y = cy - 12 * s + k * 12 * s; c.moveTo(cx - 42 * s, y); for (let i = 1; i <= 12; i++) c.lineTo(cx - 42 * s + i * 7 * s, y + Math.sin(i * 1.3 + k) * 4 * s); }
  } else if (kind === 'dots') {
    for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) { c.moveTo(cx - 30 * s + i * 12 * s + k * 6 * s + 3, cy - 6 * s + k * 13 * s); c.arc(cx - 30 * s + i * 12 * s + k * 6 * s, cy - 6 * s + k * 13 * s, 3 * s, 0, Math.PI * 2); }
    c.fill();
  } else if (kind === 'wheat') {
    c.moveTo(cx, cy + 16 * s); c.lineTo(cx, cy - 22 * s);
    for (let i = 0; i < 4; i++) { const y = cy - 16 * s + i * 9 * s; c.moveTo(cx - 12 * s, y - 6 * s); c.lineTo(cx, y); c.lineTo(cx + 12 * s, y - 6 * s); }
  }
  c.stroke();
  c.restore();
}

function shopBody(s) {
  const { x0, x1, h } = s, top = G - h, w = x1 - x0;
  if (s.roof === 'dome') {
    const r = w / 2, pts = [[x0, G]];
    for (let i = 0; i <= 16; i++) { const a = Math.PI + (i / 16) * Math.PI; pts.push([x0 + r + Math.cos(a) * r, top + r * 0.9 + Math.sin(a) * r * 0.9]); }
    pts.push([x1, G]);
    return pts;
  }
  if (s.roof === 'step') return [[x0, G], [x0, top + 62], [x0 + w * 0.22, top + 62], [x0 + w * 0.22, top], [x1 - w * 0.22, top], [x1 - w * 0.22, top + 62], [x1, top + 62], [x1, G]];
  return [[x0, G], [x0, top + 16], [x0 - 10, top + 14], [x0 - 8, top], [x1 + 8, top], [x1 + 10, top + 14], [x1, top + 16], [x1, G]];
}

function paintShop(c, s, i) {
  const seed = 500 + i * 13;
  const { x0, x1, h } = s, top = G - h, w = x1 - x0;
  c.lineJoin = 'round'; c.lineCap = 'round';
  const body = roughen(shopBody(s), true, 7, 2.6, seed);
  // 稀释的赭色平涂（手掌抹开）
  c.fillStyle = 'rgba(168,72,31,0.30)';
  tracePts(c, body); c.fill();
  c.save(); tracePts(c, body); c.clip();
  for (let k = 0; k < 9; k++) {
    const xx = x0 + (k + 0.5) * (w / 9) + (hash2(k, i, 3) - 0.5) * 12;
    c.strokeStyle = `rgba(139,50,22,${0.08 + 0.1 * hash2(k, i, 4)})`; c.lineWidth = 14 + 10 * hash2(k, i, 5);
    c.beginPath(); c.moveTo(xx, top - 10); c.lineTo(xx + (hash2(k, i, 6) - 0.5) * 20, G + 10); c.stroke();
  }
  c.restore();
  // 粗轮廓（手指画）
  c.strokeStyle = OCH; c.lineWidth = 7.5;
  tracePts(c, body); c.stroke();
  // 门洞
  const dx = x0 + w * s.door, dw = s.sign === 'hero' ? 50 : 56, dh = s.sign === 'hero' ? 104 : 98;
  const door = [[dx - dw / 2, G]];
  for (let k = 0; k <= 10; k++) { const a = Math.PI + (k / 10) * Math.PI; door.push([dx + Math.cos(a) * dw / 2, G - dh + dw / 2 + Math.sin(a) * dw / 2]); }
  door.push([dx + dw / 2, G]);
  c.fillStyle = 'rgba(80,30,14,0.9)';
  tracePts(c, roughen(door, true, 6, 1.8, seed + 1)); c.fill();
  // 窗（白框十字）
  if (s.win != null) {
    const wx = x0 + w * s.win, wy = G - h * 0.5;
    c.fillStyle = 'rgba(80,30,14,0.75)'; c.fillRect(wx - 22, wy - 20, 44, 40);
    c.strokeStyle = WHITE; c.lineWidth = 4;
    c.strokeRect(wx - 22, wy - 20, 44, 40);
    c.beginPath(); c.moveTo(wx, wy - 20); c.lineTo(wx, wy + 20); c.moveTo(wx - 22, wy); c.lineTo(wx + 22, wy); c.stroke();
  }
  // 雨棚：斜线
  if (s.awning) {
    const ay = top + 72;
    for (let k = 0; k < Math.floor(w / 16); k++) {
      c.strokeStyle = k % 2 ? WHITE : OCH; c.lineWidth = 6;
      c.beginPath(); c.moveTo(x0 + 6 + k * 16, ay); c.lineTo(x0 - 4 + k * 16, ay + 22); c.stroke();
    }
    c.strokeStyle = OCH; c.lineWidth = 5; c.beginPath(); c.moveTo(x0 - 8, ay); c.lineTo(x1 + 8, ay); c.stroke();
  }
  // 普通招牌横块
  if (s.sign && s.sign !== 'hero') {
    const sw = Math.min(150, w * 0.68), sx = (x0 + x1) / 2, sy = top + (s.roof === 'step' ? 30 : s.roof === 'dome' ? w * 0.42 : 40);
    const box = roughen([[sx - sw / 2, sy - 24], [sx + sw / 2, sy - 24], [sx + sw / 2, sy + 24], [sx - sw / 2, sy + 24]], true, 6, 2, seed + 2);
    c.fillStyle = OCH; tracePts(c, box); c.fill();
    c.strokeStyle = CHAR; c.lineWidth = 2.5; c.stroke();
    glyph(c, s.sign, sx, sy + 2, s.sign === 'dots' || s.sign === 'zigzag' ? 1 : 0.9);
  }
  if (s.pot) {
    const px = x0 + w * 0.82;
    c.fillStyle = OCH; tracePts(c, roughen(ellipsePts(px, G - 20, 18, 20, 18), true, 5, 1.6, seed + 4)); c.fill();
    c.strokeStyle = WHITE; c.lineWidth = 3; c.beginPath(); c.moveTo(px - 12, G - 26); c.lineTo(px + 12, G - 26); c.stroke();
  }
  if (s.bowlIcon) glyph(c, 'bowl', x0 + 52, G - h + 62, 1.0);
}

function heroSign(c) {
  const { x0, x1, y0, y1 } = SIGN;
  c.lineCap = 'round'; c.lineJoin = 'round';
  // 两根支柱
  c.strokeStyle = OCH; c.lineWidth = 8;
  for (const px of [334, 516]) { c.beginPath(); c.moveTo(px, y1 - 4); c.lineTo(px + 1.5, G - 260 + 4); c.stroke(); }
  // 招牌：浓赭红块
  const box = roughen([[x0, y0], [x1, y0 + 2], [x1 + 2, y1], [x0 - 2, y1 - 1]], true, 6, 2.6, 901);
  c.fillStyle = '#8f2f12'; tracePts(c, box); c.fill();
  c.strokeStyle = CHAR; c.lineWidth = 3.5; c.stroke();
  // 「安徽」：白色矿物颜料，手指粗笔
  c.save();
  c.font = `900 78px ${FONTS.hei}`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.strokeStyle = WHITE; c.fillStyle = WHITE; c.lineWidth = 7;
  for (const [ch, x] of [['安', 382], ['徽', 468]]) {
    for (const [ox, oy] of [[0, 0], [1.5, -1], [-1, 1.5]]) { c.strokeText(ch, x + ox, (y0 + y1) / 2 + 3 + oy); c.fillText(ch, x + ox, (y0 + y1) / 2 + 3 + oy); }
  }
  c.restore();
}

function shopLayers() {
  return cached('s01:shops', () => SHOPS.map((s, i) => {
    const top = G - s.h - (s.sign === 'hero' ? 0 : 0);
    const L = layer(s.x0 - 26, top - 24, s.x1 - s.x0 + 52, s.h + 40, (c) => paintShop(c, s, i));
    pigmentize(L.cv, 600 + i, { density: 0.5, speck: 0.09, scale: 0.02 });
    return { L, rings: revealRings(L, 5, 650 + i), at: s.at };
  }));
}
function signLayer() {
  return cached('s01:sign', () => {
    const L = layer(SIGN.x0 - 20, SIGN.y0 - 20, SIGN.x1 - SIGN.x0 + 40, G - 260 - SIGN.y0 + 40, heroSign);
    pigmentize(L.cv, 700, { density: 0.32, speck: 0.07, scale: 0.03 });
    return { L, rings: revealRings(L, 5, 701, 0.03) };
  });
}
// 静态的旧地平线（面带离开后仍留在岩面上）
function groundLayer() {
  return cached('s01:ground', () => {
    const L = layer(-1140, G - 20, 2560, 40, (c) => {
      const pts = [];
      for (let x = -1140; x <= 1420; x += 10) pts.push([x, G + 1 + 2.2 * (vnoise(x * 0.02, 0, 81) - 0.5)]);
      c.strokeStyle = 'rgba(122,44,20,0.55)'; c.lineWidth = 8; c.lineCap = 'round';
      tracePts(c, pts, false); c.stroke();
    }, 1);
    pigmentize(L.cv, 82, { density: 0.6, speck: 0.18, scale: 0.03 });
    return L;
  });
}

// ---------- 圆头人剪影 ----------
// final：齐停时的 x；H：身高；kind：行李
const FIGS = [
  { final: 298, H: 132, kind: 'roll' },
  { final: 378, H: 136, kind: 'bag', points: true },
  { final: 452, H: 128, kind: 'lead' },
  { final: 498, H: 80, kind: 'child' },
];
const WALK_V = 450, STRIDE = 58;
let FIG_PAT = null;

function figState(f, local) {
  const walking = local < 3.0;
  const x = walking ? f.final - WALK_V * (3.0 - local) : f.final;
  const ph = Math.PI * (x - f.final) / STRIDE * (f.kind === 'child' ? 1.5 : 1);
  const swing = walking ? Math.sin(ph) : 0;
  const stopU = clamp((local - 3.0) / 0.16);
  // 行走时前倾，齐停一拍内回正（带一点点回弹）
  const lean = walking ? 0.07 : 0.07 * (1 - backOut(stopU, 2.2));
  const bob = walking ? -2.2 * Math.abs(Math.cos(ph)) : 0;
  const headUp = easeOut(inv(3.0, 3.12, local), 2);
  const armUp = f.points ? backOut(inv(3.5, 3.72, local), 1.6) : 0;
  return { x, swing, lean, bob, headUp, armUp };
}

function limb(ctx, pts, w) {
  ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
}

function drawFigure(ctx, f, st, extra) {
  const H = f.H, x = st.x, g = G - 5 + st.bob;
  const child = f.kind === 'child';
  const hipY = g - 0.47 * H, shY = g - (child ? 0.7 : 0.77) * H;
  const lx = st.lean * H * 0.9; // 前倾：上身 x 偏移
  const sx = x + lx * 0.85;
  const parts = [];
  // 腿
  const amp = 0.42;
  const legs = [st.swing * amp, -st.swing * amp].map((a) => {
    const L = 0.45 * H;
    const fx = x + Math.sin(a) * L, fy = g;
    const kx = x + Math.sin(a) * L * 0.5 + 0.03 * H * (a < 0 ? 1.4 : 0.5), ky = hipY + (g - hipY) * 0.5;
    return [[x, hipY], [kx, ky], [fx, fy], [fx + 0.06 * H, fy]];
  });
  // 手臂：前后摆，或伸长指向招牌，或牵手
  const shoulder = [sx + 0.01 * H, shY + 0.03 * H];
  const armL = (child ? 0.34 : 0.37) * H;
  const armAt = (ang, len) => {
    const ex = shoulder[0] + Math.sin(ang) * len * 0.5 + 0.015 * H, ey = shoulder[1] + Math.cos(ang) * len * 0.5;
    return [shoulder, [ex, ey], [shoulder[0] + Math.sin(ang) * len, shoulder[1] + Math.cos(ang) * len]];
  };
  let back = armAt(-st.swing * 0.5 - 0.12, armL);
  let front = armAt(st.swing * 0.5 + 0.12, armL);
  if (f.points && st.armUp > 0) {
    const tx = 424, ty = 238;
    const target = Math.atan2(tx - shoulder[0], ty - shoulder[1]); // 自下方起算的角度
    const a = front ? (st.swing * 0.5 + 0.12) : 0;
    const ang = a + (target - a) * st.armUp;
    const len = armL * (1 + 0.75 * clamp(st.armUp));
    front = [shoulder, [shoulder[0] + Math.sin(ang) * len * 0.5, shoulder[1] + Math.cos(ang) * len * 0.5], [shoulder[0] + Math.sin(ang) * len, shoulder[1] + Math.cos(ang) * len]];
  }
  if (extra && extra.hand) {
    const hnd = extra.hand;
    const arm = [shoulder, [(shoulder[0] + hnd[0]) / 2 + 0.01 * H, (shoulder[1] + hnd[1]) / 2 + 0.03 * H], hnd];
    if (f.kind === 'lead') front = arm; else back = arm;
  }
  // 头：圆头 + 面部小凸起 + 白点眼；抬头时整颗头后仰
  const hu = st.headUp;
  const r = (child ? 0.12 : 0.088) * H;
  const hc = [sx + 0.02 * H + lx * 0.25 - 0.018 * H * hu, shY - r * 1.15 - 0.02 * H * hu];
  const fa = -0.18 - 1.05 * hu;
  // 身体轮廓
  const torso = [[sx - 0.085 * H, shY], [sx + 0.07 * H, shY - 0.012 * H], [x + 0.06 * H + lx * 0.4, g - 0.62 * H], [x + 0.06 * H, hipY + 0.02 * H], [x - 0.055 * H, hipY + 0.02 * H], [x - 0.05 * H + lx * 0.4, g - 0.62 * H]];
  const paint = (style, wMul, alpha) => {
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.strokeStyle = style; ctx.fillStyle = style; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    legs.forEach((l) => limb(ctx, l, 0.058 * H * wMul));
    tracePts(ctx, torso); ctx.fill(); ctx.lineWidth = 0.03 * H * wMul; ctx.stroke();
    limb(ctx, back, 0.045 * H * wMul);
    limb(ctx, front, 0.045 * H * wMul);
    ctx.lineWidth = 0.05 * H * wMul; ctx.beginPath(); ctx.moveTo(sx + 0.01 * H, shY); ctx.lineTo(hc[0], hc[1]); ctx.stroke(); // 颈
    ctx.beginPath(); ctx.arc(hc[0], hc[1], r * (0.92 + 0.08 * wMul), 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(hc[0] + Math.cos(fa) * r * 0.8, hc[1] + Math.sin(fa) * r * 0.8, r * 0.42 * wMul, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };
  paint('rgba(94,58,36,1)', 1.45, 0.28); // 颜料晕开
  paint(CHAR, 1, 0.94);
  if (FIG_PAT) paint(FIG_PAT, 1, 0.9);
  // 白点眼（看方向）
  ctx.fillStyle = WHITE;
  ctx.beginPath(); ctx.arc(hc[0] + Math.cos(fa - 0.55) * r * 0.5, hc[1] + Math.sin(fa - 0.55) * r * 0.5, r * 0.17, 0, Math.PI * 2); ctx.fill();
  // 行李
  if (f.kind === 'roll') {
    ctx.save();
    ctx.translate(sx - 0.07 * H, shY + 0.02 * H); ctx.rotate(-0.12 + st.lean);
    const L = 0.34 * H, T = 0.1 * H;
    ctx.fillStyle = WHITE;
    ctx.beginPath(); ctx.ellipse(0, -L * 0.15, T * 0.62, L * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = OCH; ctx.lineWidth = 3.2;
    for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(-T * 0.6, -L * 0.15 + k * L * 0.25); ctx.lineTo(T * 0.6, -L * 0.15 + k * L * 0.25); ctx.stroke(); }
    ctx.restore();
  } else if (f.kind === 'bag') {
    const hnd = back[2];
    ctx.strokeStyle = CHAR; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(hnd[0] - 6, hnd[1] + 10); ctx.lineTo(hnd[0], hnd[1]); ctx.lineTo(hnd[0] + 6, hnd[1] + 10); ctx.stroke();
    ctx.fillStyle = OCH_L;
    ctx.beginPath(); ctx.roundRect(hnd[0] - 0.09 * H, hnd[1] + 8, 0.18 * H, 0.13 * H, 4); ctx.fill();
    ctx.fillStyle = WHITE;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(hnd[0] - 0.06 * H + k * 0.04 * H, hnd[1] + 8 + 0.065 * H, 2.2, 0, Math.PI * 2); ctx.fill(); }
  } else if (f.kind === 'lead') {
    // 头顶一小捆包袱
    ctx.fillStyle = OCH_L;
    ctx.beginPath(); ctx.ellipse(hc[0] - 0.01 * H, hc[1] - r * 1.25, r * 1.15, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = WHITE; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(hc[0] - r, hc[1] - r * 1.25); ctx.lineTo(hc[0] + r * 0.9, hc[1] - r * 1.25); ctx.stroke();
  } else if (f.kind === 'child') {
    // 白色头饰小点
    ctx.fillStyle = WHITE;
    for (let k = 0; k < 3; k++) { const a = -2.2 + k * 0.5; ctx.beginPath(); ctx.arc(hc[0] + Math.cos(a) * r * 0.75, hc[1] + Math.sin(a) * r * 0.75, 1.8, 0, Math.PI * 2); ctx.fill(); }
  }
  return { shoulder, H };
}

function drawFigures(ctx, local, ox) {
  const sts = FIGS.map((f) => figState(f, local));
  // 牵手：大人前手与孩子后手在两人之间相握
  const lead = FIGS[2], kid = FIGS[3], sl = sts[2], sk = sts[3];
  const hand = [(sl.x + sk.x) / 2 + 2, G - 5 - 0.44 * lead.H + 4];
  FIGS.forEach((f, i) => drawFigure(ctx, f, sts[i], f.kind === 'lead' || f.kind === 'child' ? { hand } : null));
}

// ---------- 场景 ----------
export default {
  id: 's01_rockart',
  camera(c) {
    const L = c.local;
    // 齐停那一拍：镜头郑重地推近半步，交接前回到 1
    const push = 0.045 * easeOut(inv(3.0, 3.35, L), 3) * (1 - easeInOut(inv(4.3, 5.4, L)));
    const z = nudgeZoom(clamp(L, 0, PANEL), PANEL) + push;
    const k = push / 0.045;
    return { zoom: z, cx: 500 + (410 - 500) * k * 0.6, cy: 500 + (430 - 500) * k * 0.6 };
  },
  draw(g, c) {
    const ctx = g.drawingContext;
    const L = c.local;
    const ox = 450 - c.pan[0];
    const rock = rockWall();
    ctx.save();
    ctx.translate(ox, 0);
    ctx.drawImage(rock.cv, rock.x0, rock.y0, rock.w, rock.h);
    blit(ctx, groundLayer());
    // 小店逐间渗出（踩拍 0.5 / 1.0 / 1.5）
    const shops = shopLayers();
    shops.forEach((s) => drawReveal(ctx, s.L, s.rings, easeOut(inv(s.at, s.at + 0.42, L), 1.6)));
    const sg = signLayer();
    drawReveal(ctx, sg.L, sg.rings, easeOut(inv(1.5, 1.95, L), 1.6));
    // 剪影
    if (L > 0.9) {
      // 颗粒：颜料里没吃进的岩面（图案固定在岩面上）
      FIG_PAT = patternOf(ctx, speckTile('s01fig', 96, 130, 'rgba(201,138,92,A)', 11, 0.5, 1.5));
      drawFigures(ctx, L, ox);
    }
    ctx.restore();
  },
  drawFront(g, c) {
    const ctx = g.drawingContext;
    const ox = 450 - c.pan[0];
    const fg = foreground();
    ctx.save();
    ctx.drawImage(fg.cv, fg.x0 + ox * 1.3, fg.y0, fg.w, fg.h);
    // 斜阳色调：左上暖亮、右下压暗
    ctx.globalCompositeOperation = 'multiply';
    const gr = ctx.createLinearGradient(-389, 0, 1389, 1000);
    gr.addColorStop(0, 'rgb(255,246,232)');
    gr.addColorStop(0.55, 'rgb(246,226,204)');
    gr.addColorStop(1, 'rgb(196,150,120)');
    ctx.fillStyle = gr;
    ctx.fillRect(-420, -20, 1840, 1040);
    ctx.globalCompositeOperation = 'screen';
    const gl = ctx.createRadialGradient(-150, -60, 20, -150, -60, 900);
    gl.addColorStop(0, 'rgba(255,214,150,0.32)');
    gl.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(-420, -20, 1840, 1040);
    ctx.restore();
  },
  drawRibbon(g, rib, c) {
    if (!rib.visible || rib.pts.length < 2) return;
    const ctx = g.drawingContext;
    const ox = 450 - c.pan[0];
    const pts = rib.pts, n = pts.length, w = rib.w;
    // 宽度按\"岩面上的位置\"取噪声（不随拖尾滑动而游走），两侧不对称 → 粗糙边
    const Lp = [], Rp = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1];
      const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const u = i / (n - 1);
      const taper = Math.min(1, u * 7) * (u > 0.97 ? 0.75 + (1 - u) * 8 : 1);
      const wx = pts[i][0] - ox, wy = pts[i][1];
      const wl = w * 0.5 * taper * (0.8 + 0.45 * vnoise(wx * 0.045, wy * 0.045, 91));
      const wr = w * 0.5 * taper * (0.8 + 0.45 * vnoise(wx * 0.045, wy * 0.045, 92));
      Lp.push([pts[i][0] - dy * wl, pts[i][1] + dx * wl]);
      Rp.push([pts[i][0] + dy * wr, pts[i][1] - dx * wr]);
    }
    const poly = Lp.concat(Rp.reverse());
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // 晕开
    ctx.strokeStyle = 'rgba(139,50,22,0.22)'; ctx.lineWidth = w * 1.5;
    tracePts(ctx, pts, false); ctx.stroke();
    ctx.fillStyle = 'rgba(139,50,22,0.93)';
    tracePts(ctx, poly); ctx.fill();
    // 手指蘸色的浓淡：沿带的深浅条
    ctx.save();
    tracePts(ctx, poly); ctx.clip();
    ctx.strokeStyle = 'rgba(96,30,12,0.45)'; ctx.lineWidth = w * 0.32; ctx.setLineDash([46, 30, 18, 40]);
    tracePts(ctx, pts.map((p) => [p[0], p[1] - w * 0.18]), false); ctx.stroke();
    ctx.strokeStyle = 'rgba(196,96,52,0.35)'; ctx.lineWidth = w * 0.22; ctx.setLineDash([22, 54, 60, 26]);
    tracePts(ctx, pts.map((p) => [p[0], p[1] + w * 0.2]), false); ctx.stroke();
    ctx.setLineDash([]);
    // 颗粒（没吃进颜料的砂粒），图案固定在岩面上
    const pat = patternOf(ctx, speckTile('s01rib', 80, 150, 'rgba(214,160,110,A)', 21, 0.5, 1.5));
    pat.setTransform(new DOMMatrix([1, 0, 0, 1, ox, 0]));
    ctx.fillStyle = pat;
    ctx.fillRect(-500, -50, 2000, 1100);
    ctx.restore();
    // 指尖圆头
    const h = pts[n - 1];
    ctx.fillStyle = 'rgba(139,50,22,0.9)';
    ctx.beginPath(); ctx.arc(h[0], h[1], w * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },
};
