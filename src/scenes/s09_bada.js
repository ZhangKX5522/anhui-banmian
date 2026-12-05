// s09 八大山人写意 · 摔面（精做格：物理动作）。
// 大片宣纸留白；几笔浓淡墨的案板；写意双手与淡墨衣袖；一条浓淡干湿的面；
// 案板右端一只原创八大式白眼小鸟冷眼旁观，在两次摔板强拍眨眼；右上题款「拍案」+ 印。
import { VIEW, LS, BLEED_X, rng, hex, rgba, mix, cached, makeCanvas, ribbonPolygon, polyPath, FONTS } from '../kit/kit.js';
import { drawPaper, dryStroke, wash, inkDots, seal } from '../kit/ink.js';
import { clamp, smooth, lerp } from '../beat/beat.js';
import { strandAt, impact, handA, handB, lengthAt, BOARD_Y, L0, RELEASE } from './lib/s09_motion.js';

const INK = '#111111', MID = '#444444', PALE = '#9a958c', PAPER = '#f1ece0';
const cINK = hex(INK), cMID = hex(MID), cPALE = hex(PALE);
const SHOULDER_A = [400, -90], SHOULDER_B = [660, -90];
const BIRD = { x: 966, y: 690 }; // 小鸟脚下（站在案板后沿）

// ---------- 静态底稿（宣纸 + 案板 + 题款 + 印），一次缓存 ----------
function staticLayer() {
  return cached('s09:static', () => {
    const Y0 = -60, YH = 1120;
    const W = 1920, H = Math.ceil(YH * LS);
    const cv = makeCanvas(W, H), ctx = cv.getContext('2d');
    ctx.setTransform(LS, 0, 0, LS, BLEED_X * LS, -Y0 * LS);
    ctx.fillStyle = '#efe9dc'; ctx.fillRect(VIEW.x0 - 10, Y0, VIEW.x1 - VIEW.x0 + 20, YH);
    drawPaper(ctx, 'xuan', 0, 9);
    // 案板投在纸上的一层极淡的水汽
    softBlob(ctx, 560, 800, 560, 70, cPALE, 0.16);
    // 案板顶面：淡墨扁块（湿笔横扫，边缘有水痕）
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(192, 690); ctx.lineTo(948, 688); ctx.lineTo(972, 770); ctx.lineTo(160, 772); ctx.closePath();
    ctx.clip();
    ctx.fillStyle = rgba(cPALE, 0.16); ctx.fillRect(100, 640, 920, 160);
    const r = rng(907);
    for (let i = 0; i < 7; i++) {
      const y = 694 + i * 12 + r() * 4;
      dryStroke(ctx, [[150, y + r() * 6], [450, y + r() * 4 - 2], [760, y + r() * 4 - 2], [990, y + r() * 6]], {
        w: 30, ink: PALE, dry: 0.35 + r() * 0.3, bristles: 18, seed: 700 + i, alpha: 0.32, taper: false,
      });
    }
    ctx.restore();
    // 后沿一道中墨（干笔，断续）
    dryStroke(ctx, [[196, 690], [520, 687], [948, 689]], { w: 8, ink: MID, dry: 0.62, bristles: 6, seed: 711, alpha: 0.75 });
    // 正面：浓墨扁块——先铺一层湿墨块，再一笔侧锋横拖（飞白）
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(158, 770); ctx.lineTo(974, 768); ctx.lineTo(968, 806);
    for (let x = 968; x >= 160; x -= 16) ctx.lineTo(x, 806 + Math.sin(x * 0.05) * 1.5 + (x % 48 === 0 ? 1.5 : 0));
    ctx.closePath();
    const fg = ctx.createLinearGradient(160, 0, 975, 0);
    fg.addColorStop(0, 'rgba(17,17,17,0.9)'); fg.addColorStop(0.5, 'rgba(24,24,24,0.82)'); fg.addColorStop(1, 'rgba(34,34,34,0.86)');
    ctx.fillStyle = fg; ctx.fill();
    ctx.restore();
    dryStroke(ctx, [[150, 784], [420, 783], [700, 787], [985, 783]], {
      w: 44, ink: INK, dry: 0.5, bristles: 24, seed: 720, alpha: 0.9, taper: false,
      pressure: (u) => 1 - 0.15 * u,
    });
    // 左端侧面：一团湿墨
    softBlob(ctx, 158, 776, 22, 34, cINK, 0.5);
    dryStroke(ctx, [[166, 728], [156, 770], [158, 808]], { w: 20, ink: INK, dry: 0.25, bristles: 9, seed: 730, alpha: 0.9 });
    // 板面上的散粉
    inkDots(ctx, 560, 735, 340, 22, { ink: PALE, size: 2.0, alpha: 0.35, squash: 0.08, seed: 77 });
    // 题款（原创）：右上「拍案」竖写 + 小字「戏墨」+ 一方白文印
    ctx.save();
    ctx.fillStyle = '#1a1a1a';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `bold 62px ${FONTS.kai}`;
    ctx.globalAlpha = 0.9;
    ctx.fillText('拍', 900, 92);
    ctx.fillText('案', 902, 160);
    ctx.font = `30px ${FONTS.kai}`;
    ctx.globalAlpha = 0.75;
    ctx.fillText('戏', 848, 112);
    ctx.fillText('墨', 849, 146);
    ctx.restore();
    seal(ctx, 832, 172, 34, '面', { style: 'white', seed: 19, alpha: 0.88, rot: 0.02 });
    return cv;
  });
}
const STATIC_Y0 = -60, STATIC_H = 1120;
/** 柔边墨团（径向渐变椭圆，无硬边） */
function softBlob(ctx, x, y, rx, ry, col, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.55, rgba(col, a * 0.55));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ---------- 小鸟（身体缓存，眼睛逐帧） ----------
function birdBody() {
  return cached('s09:bird', () => {
    const S = 2; // 超采样
    const cv = makeCanvas(220 * S, 200 * S), ctx = cv.getContext('2d');
    ctx.scale(S, S);
    ctx.translate(110, 160); // 原点 = 脚下
    // 尾羽：两笔上翘的干笔
    dryStroke(ctx, [[22, -46], [52, -66], [80, -96]], { w: 18, ink: INK, dry: 0.45, bristles: 9, seed: 51, alpha: 0.9 });
    dryStroke(ctx, [[18, -40], [56, -54], [86, -70]], { w: 13, ink: MID, dry: 0.5, bristles: 7, seed: 52, alpha: 0.85 });
    // 身体：一团湿墨（下浓上淡），一笔成形
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-34, -52);
    ctx.bezierCurveTo(-40, -86, -6, -100, 14, -84);
    ctx.bezierCurveTo(34, -70, 40, -44, 22, -28);
    ctx.bezierCurveTo(6, -14, -26, -18, -34, -52);
    const gr = ctx.createLinearGradient(0, -100, 0, -20);
    gr.addColorStop(0, 'rgba(68,68,68,0.55)');
    gr.addColorStop(0.55, 'rgba(25,25,25,0.85)');
    gr.addColorStop(1, 'rgba(17,17,17,0.95)');
    ctx.fillStyle = gr;
    ctx.fill();
    ctx.restore();
    wash(ctx, -4, -46, 26, { color: INK, alpha: 0.45, squash: 0.7, seed: 53, layers: 3 });
    // 翅：一笔中墨斜擦，留飞白
    dryStroke(ctx, [[-14, -70], [8, -56], [30, -44]], { w: 16, ink: INK, dry: 0.65, bristles: 9, seed: 54, alpha: 0.75 });
    // 头：小圆，淡一些
    ctx.beginPath(); ctx.ellipse(-30, -96, 17, 15, -0.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(40,40,40,0.82)'; ctx.fill();
    // 喙：短促一笔
    ctx.beginPath(); ctx.moveTo(-44, -101); ctx.lineTo(-62, -95); ctx.lineTo(-44, -92); ctx.closePath();
    ctx.fillStyle = INK; ctx.fill();
    // 单脚独立（八大式）+ 收起的另一只
    ctx.strokeStyle = INK; ctx.lineCap = 'round';
    ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-6, -22); ctx.lineTo(-8, -6); ctx.lineTo(-10, 0); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-20, 1); ctx.moveTo(-10, 0); ctx.lineTo(2, 1); ctx.stroke();
    ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(4, -22); ctx.lineTo(9, -15); ctx.stroke();
    return cv;
  });
}
function drawBird(ctx, tau, look) {
  const { x, y } = BIRD;
  // 摔板时羽毛一抖（极小）
  const ruffle = 1 + 0.035 * Math.max(pulseD(tau, 2.0, 0.18), 0.6 * pulseD(tau, 3.0, 0.15));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.45 * ruffle, 1.45 * (2 - ruffle));
  ctx.drawImage(birdBody(), -110, -160, 220, 200);
  // 眼：八大式方圆白眼，瞳仁顶在上眼眶（白眼向天）
  const ex = -31, ey = -99, er = 7.6;
  ctx.fillStyle = PAPER;
  ctx.beginPath(); ctx.ellipse(ex, ey, er, er * 0.86, 0, 0, Math.PI * 2); ctx.fill();
  const blink = blinkAt(tau);
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
  if (blink > 0.5) {
    // 闭眼：一道下弯的线（像不屑地合上）
    ctx.fillStyle = 'rgba(40,40,40,0.95)';
    ctx.beginPath(); ctx.ellipse(ex, ey, er + 1, er * 0.86 + 1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PAPER; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(ex - er + 1, ey + 0.5); ctx.quadraticCurveTo(ex, ey + 3.5, ex + er - 1, ey + 0.5); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.ellipse(ex, ey, er, er * 0.86, 0, 0, Math.PI * 2); ctx.stroke();
    // 瞳仁：默认在左上（冷眼斜睨摔面的人）；甩面时跟着面头向上看
    const lx = clamp(look[0], -1, 1), ly = clamp(look[1], -1, 0.2);
    ctx.fillStyle = INK;
    ctx.fillRect(ex + lx * 3.2 - 2.4, ey + ly * 3.6 - 2.4, 4.8, 4.4);
  }
  ctx.restore();
}
function blinkAt(tau) {
  // 强拍眨眼：2.0 闭上（落板帧），约 0.13 s；3.0 第二摔再眨一次
  if (tau >= 1.98 && tau < 2.12) return 1;
  if (tau >= 2.98 && tau < 3.09) return 1;
  return 0;
}
const pulseD = (t, at, len) => (t < at || t > at + len ? 0 : Math.sin((Math.PI * (t - at)) / len));

// ---------- 手与袖 ----------
function sleeve(ctx, hand, shoulder, seed) {
  // 只画小臂一段：从腕口向肩的方向淡出（大写意的"意到笔不到"）
  const dx = shoulder[0] - hand[0], dy = shoulder[1] - hand[1];
  const d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
  const nx = -uy, ny = ux, side = seed % 2 ? 1 : -1;
  const len = 300;
  const wrist = [hand[0] + ux * 30, hand[1] + uy * 30];
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const s = (i / 12) * len, bow = Math.sin((i / 12) * Math.PI) * 14 * side;
    pts.push([wrist[0] + ux * s + nx * bow, wrist[1] + uy * s + ny * bow]);
  }
  const end = pts[pts.length - 1];
  ctx.save();
  const poly = ribbonPolygon(pts, (u) => 74 + 26 * u);
  polyPath(ctx, poly, true);
  const gr = ctx.createLinearGradient(wrist[0], wrist[1], end[0], end[1]);
  gr.addColorStop(0, rgba(cPALE, 0.42)); gr.addColorStop(0.55, rgba(cPALE, 0.22)); gr.addColorStop(1, rgba(cPALE, 0));
  ctx.fillStyle = gr; ctx.fill();
  ctx.restore();
  // 袖边：一侧一笔中墨飞白，另一侧更淡更断
  const edge = (off, w, dry, a, sd) => dryStroke(ctx, pts.map((p, i) => [p[0] + nx * off * (1 + i / 30), p[1] + ny * off * (1 + i / 30)]).slice(0, 10),
    { w, ink: MID, dry, bristles: 6, seed: sd, alpha: a, pressure: (u) => 1 - 0.7 * u });
  edge(36 * side, 10, 0.55, 0.75, seed);
  edge(-36 * side, 7, 0.75, 0.5, seed + 1);
  // 袖口：一笔浓墨横折
  const cA = [wrist[0] + nx * 38, wrist[1] + ny * 38], cB = [wrist[0] - nx * 38, wrist[1] - ny * 38];
  dryStroke(ctx, [cA, [wrist[0] + ux * 5, wrist[1] + uy * 5], cB], { w: 12, ink: INK, dry: 0.4, bristles: 7, seed: seed + 3, alpha: 0.85 });
}
function fist(ctx, hand, shoulder, seed, open) {
  const ang = Math.atan2(hand[1] - shoulder[1], hand[0] - shoulder[0]);
  const side = seed === 640 ? 1 : -1;
  ctx.save();
  ctx.translate(hand[0], hand[1]);
  ctx.rotate(ang);
  ctx.scale(1.25, 1.25);
  // 手背：淡墨一团（湿）
  softBlob(ctx, -14, 0, 34, 27, cPALE, 0.75);
  softBlob(ctx, -10, 0, 22, 18, cMID, 0.35);
  if (open < 0.5) {
    // 握拳：一笔中墨卷过去（四指裹住面），一笔浓墨拇指
    dryStroke(ctx, [[-2, -24 * side], [16, -18 * side], [24, 0], [16, 18 * side], [-2, 22 * side]], { w: 20, ink: MID, dry: 0.3, bristles: 9, seed: seed + 1, alpha: 0.9, taper: false, pressure: (u) => 0.8 + 0.2 * Math.sin(u * Math.PI) });
    for (let i = 0; i < 3; i++) {
      const yy = (-11 + i * 11) * side;
      dryStroke(ctx, [[14, yy], [22, yy + 2 * side]], { w: 6, ink: INK, dry: 0.3, bristles: 3, seed: seed + 5 + i, alpha: 0.8 });
    }
    dryStroke(ctx, [[-22, -22 * side], [-2, -30 * side], [12, -22 * side]], { w: 12, ink: INK, dry: 0.35, bristles: 6, seed: seed + 9, alpha: 0.92 });
  } else {
    // 松手：四指张开，几笔中墨
    for (let i = 0; i < 4; i++) {
      const a = (-0.65 + i * 0.42) * side;
      dryStroke(ctx, [[8, (i - 1.5) * 10 * side], [8 + Math.cos(a) * 38, (i - 1.5) * 10 * side + Math.sin(a) * 30]], { w: 9, ink: MID, dry: 0.35, bristles: 4, seed: seed + 20 + i, alpha: 0.85 });
    }
    dryStroke(ctx, [[-16, -22 * side], [-2, -36 * side], [14, -42 * side]], { w: 10, ink: INK, dry: 0.4, bristles: 5, seed: seed + 29, alpha: 0.85 });
  }
  ctx.restore();
}
/** 两只手的位置：握持期就在面带两端（面头 = 左手；面尾 = 右手），松手后按 motion 里的随势动作 */
function handsOf(c) {
  const tau = c.local;
  const rs = c.ribShaped;
  if (tau <= RELEASE && rs && rs.visible && rs.pts.length > 1) return [rs.pts[rs.pts.length - 1], rs.pts[0]];
  return [handA(tau), handB(tau)];
}

// ---------- 溅墨与冲击晕染 ----------
const SPLASH = [
  { ti: 2.0, n: 16, seed: 902, power: 1 },
  { ti: 3.0, n: 8, seed: 903, power: 0.6 },
];
function splashDrops(tau) {
  const out = [];
  for (const sp of SPLASH) {
    if (tau < sp.ti) continue;
    const r = rng(sp.seed);
    const s = tau - sp.ti;
    for (let i = 0; i < sp.n; i++) {
      const x0 = 300 + r() * 440, side = x0 < 520 ? -1 : 1;
      const vx = side * (80 + r() * 260) * sp.power, vy = -(260 + r() * 420) * sp.power;
      const tf = 0.22 + r() * 0.2, size = (3 + r() * 6) * (0.7 + 0.3 * sp.power);
      const st = Math.min(s, tf);
      const x = x0 + vx * st, y = BOARD_Y - 4 + vy * st + 0.5 * 2600 * st * st;
      out.push({ x, y, size, flying: s < tf, vx, vy: vy + 2600 * st, age: s, k: i });
    }
  }
  return out;
}

export default {
  id: 's09_bada',

  camera(c) {
    const tau = c.local;
    let zoom = 1 + 0.018 * smooth((tau - 1.0) / 0.95) * (1 - smooth((tau - 2.4) / 1.4));
    let cy = 500, cx = 500;
    const kick = (ti, a, dec) => (tau >= ti ? a * Math.exp(-(tau - ti) / dec) : 0);
    zoom += kick(2.0, 0.03, 0.13) + kick(3.0, 0.015, 0.1);
    cy += kick(2.0, 6, 0.09) * Math.cos((tau - 2.0) * 70) + kick(3.0, 3, 0.07) * Math.cos((tau - 3.0) * 70);
    cy += 18 * smooth((tau - 1.0) / 0.95) * (1 - smooth((tau - 2.4) / 1.4));
    if (tau < 0.3 || tau > 5.7) return { zoom: 1, cx: 500, cy: 500 };
    return { zoom, cx, cy };
  },

  draw(g, c) {
    const ctx = g.drawingContext;
    const tau = clamp(c.local, -0.3, 6.3);
    ctx.drawImage(staticLayer(), VIEW.x0, STATIC_Y0, VIEW.x1 - VIEW.x0, STATIC_H);
    // 冲击淡墨晕染：落板那一帧最浓，迅速向两侧扩开，留下一片潮痕
    const blooms = [[2.0, 1], [3.0, 0.6]];
    for (const [ti, amp] of blooms) {
      if (tau < ti - 0.02) continue;
      const s = Math.max(0, tau - ti);
      const R = (110 + 300 * (1 - Math.exp(-s / 0.16))) * (0.7 + 0.3 * amp);
      const a = (0.15 + 0.4 * Math.exp(-s / 0.22)) * amp;
      softBlob(ctx, 525, BOARD_Y + 8, R, R * 0.2, cMID, a);
      softBlob(ctx, 525, BOARD_Y + 6, R * 0.55, R * 0.12, cINK, a * 0.8);
      // 几道向两侧冲开的水痕
      const rr = rng(ti * 100);
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const side = i % 2 ? 1 : -1, len = R * (0.5 + rr() * 0.5), yy = BOARD_Y - 10 + rr() * 34;
        ctx.strokeStyle = rgba(cMID, a * 0.9);
        ctx.lineWidth = 1.2 + rr() * 2;
        ctx.beginPath(); ctx.moveTo(525 + side * R * 0.25, yy); ctx.lineTo(525 + side * len, yy + (rr() - 0.5) * 8); ctx.stroke();
      }
      ctx.restore();
    }
    // 衣袖在面后
    const [hA, hB] = handsOf(c);
    sleeve(ctx, hA, SHOULDER_A, 611);
    sleeve(ctx, hB, SHOULDER_B, 622);
    // 已落定的墨点（溅墨落纸即干，留在画上）
    for (const d of splashDrops(tau)) {
      if (d.flying) continue;
      const sr = rng(5000 + d.k * 13 + Math.round(d.size * 10));
      ctx.fillStyle = rgba(cINK, 0.78);
      ctx.beginPath(); ctx.ellipse(d.x, d.y, d.size * 1.15, d.size * 0.8, sr() * 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rgba(cINK, 0.12);
      ctx.beginPath(); ctx.arc(d.x, d.y, d.size * 2.1, 0, Math.PI * 2); ctx.fill();
    }
    // 小鸟：平时斜睨左上；甩面时瞳仁跟着面头
    const head = c.ribShaped?.head?.p || [500, 400];
    let look = [-0.8, -0.9];
    const lt = smooth((tau - 4.1) / 0.5);
    if (lt > 0) {
      const dx = head[0] - (BIRD.x - 45), dy = head[1] - (BIRD.y - 144), d = Math.hypot(dx, dy) || 1;
      look = [lerp(look[0], dx / d, lt), lerp(look[1], dy / d, lt)];
    }
    drawBird(ctx, tau, look);
  },

  shapeRibbon(rib, c) {
    const tau = clamp(c.local, 0, 6);
    const n = rib.pts.length;
    const s = strandAt(tau, n);
    const L = lengthAt(tau);
    const imp = impact(tau);
    let w = 34 * Math.sqrt(L0 / L) * (1 + 0.42 * imp);
    w = lerp(w, rib.w, smooth((tau - 4.4) / 0.9));
    return { pts: s.pts, w, contact: s.contact, wet: imp, stretch: clamp((L - L0) / 280) * (tau > RELEASE ? 0.45 : 1) };
  },

  drawRibbon(g, rib, c) {
    if (!rib.visible || rib.pts.length < 2) return;
    const ctx = g.drawingContext;
    const pts = rib.pts, n = pts.length, w = rib.w;
    const k = rib.blend ?? 0;
    const wet = (rib.wet ?? 0) * k, stretch = (rib.stretch ?? 0) * k;
    const con = rib.contact;
    // 晕开：落板时面周围一圈湿墨洇开
    if (wet > 0.02) {
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      polyPath(ctx, pts);
      ctx.strokeStyle = rgba(cINK, 0.10 * wet); ctx.lineWidth = w * (1.3 + 0.6 * wet); ctx.stroke();
      ctx.restore();
    }
    // 墨身：中段湿浓，两端收细
    const body = mix(cMID, cINK, clamp(0.35 + wet - 0.5 * stretch));
    const poly = ribbonPolygon(pts, (u) => w * (0.62 + 0.38 * Math.sin(Math.PI * u)) * Math.min(1, u * 14 + 0.3, (1 - u) * 14 + 0.3));
    ctx.save();
    polyPath(ctx, poly, true);
    ctx.fillStyle = rgba(body, clamp(0.62 + 0.3 * wet - 0.28 * stretch, 0.3, 0.95));
    ctx.fill();
    ctx.restore();
    // 一笔两段：从中段往两端各走一笔，越走越干 → 两端飞白
    const mid = Math.floor(n / 2);
    const left = pts.slice(0, mid + 1).reverse(), right = pts.slice(mid);
    const dry = clamp(0.22 + 0.55 * stretch - 0.35 * wet, 0.02, 0.85);
    const opt = (seed) => ({
      w: w * 1.02, ink: INK, dry, bristles: 13, seed, taper: false, alpha: 0.9,
      pressure: (u) => 1 - 0.35 * u * u,
    });
    dryStroke(ctx, left, opt(91));
    dryStroke(ctx, right, opt(92));
    // 落板瞬间：接触段再压一道浓墨
    if (con && wet > 0.05) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(cINK, 0.5 * wet);
      ctx.lineWidth = w * 0.5;
      ctx.beginPath();
      let on = false;
      for (let i = 0; i < n; i++) {
        if (con[i] > 0.5) { on ? ctx.lineTo(pts[i][0], pts[i][1]) : ctx.moveTo(pts[i][0], pts[i][1]); on = true; } else on = false;
      }
      ctx.stroke();
      ctx.restore();
    }
  },

  drawFront(g, c) {
    const ctx = g.drawingContext;
    const tau = clamp(c.local, -0.3, 6.3);
    // 飞行中的墨点
    for (const d of splashDrops(tau)) {
      if (!d.flying) continue;
      const sp = Math.hypot(d.vx, d.vy) || 1;
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(Math.atan2(d.vy, d.vx));
      ctx.fillStyle = rgba(cINK, 0.85);
      ctx.beginPath(); ctx.ellipse(0, 0, d.size * (1 + Math.min(1.5, sp / 500)), d.size * 0.75, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    const [hA, hB] = handsOf(c);
    const open = tau > RELEASE + 0.04 ? 1 : 0;
    fist(ctx, hA, SHOULDER_A, 640, open);
    fist(ctx, hB, SHOULDER_B, 660, open);
  },
};
