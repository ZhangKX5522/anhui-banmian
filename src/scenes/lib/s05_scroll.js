// s05 宋代山水：长卷各层的构图（世界坐标）。远景 0.6×pan，雾 0.8×，中景 1.0×，近景 1.25×。
import { paper, seal } from '../../kit/ink.js';
import { FONTS, cached, makeCanvas } from '../../kit/kit.js';
import {
  PAL, layerCanvas, peak, mistBand, dotTree, willow, fishScaleWater, bankLine, house, bigPine, axeRock, ridgeTree,
  rng, fbm, vnoise, hex, rgba, polyPath,
} from './s05_paint.js';

// ---------- 岸线（中景） ----------
const SH = [[-450, 470], [-150, 500], [250, 565], [550, 650], [750, 718], [950, 748], [1150, 718], [1350, 728], [1550, 672], [1750, 575],
  [1950, 505], [2150, 445], [2300, 462], [2500, 525], [2900, 550]];
export function shoreY(x) {
  let i = 0;
  while (i < SH.length - 2 && SH[i + 1][0] < x) i++;
  const a = SH[i], b = SH[i + 1], u = Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0])));
  const s = u * u * (3 - 2 * u);
  return a[1] + (b[1] - a[1]) * s + (fbm(x * 0.012, 3.3, 77, 3) - 0.5) * 26;
}

// ---------- 远景（含绢底，不透明） ----------
export const FAR_X0 = -400, FAR_X1 = 2260;
export function farLayer() {
  return layerCanvas('far', FAR_X0, FAR_X1, (ctx) => {
    const tex = paper('silk', 2000, 1100, 5);
    ctx.drawImage(tex, FAR_X0, -50, 2000, 1100);
    ctx.save(); ctx.translate(FAR_X0 + 4000, -50); ctx.scale(-1, 1); ctx.drawImage(tex, 0, 0, 2000, 1100); ctx.restore();
    // 天色：上方略暗、近地平处略亮
    const sky = ctx.createLinearGradient(0, 0, 0, 600);
    sky.addColorStop(0, 'rgba(120,96,58,0.10)'); sky.addColorStop(0.6, 'rgba(236,226,198,0.10)'); sky.addColorStop(1, 'rgba(236,226,198,0)');
    ctx.fillStyle = sky; ctx.fillRect(FAR_X0, 0, FAR_X1 - FAR_X0, 600);
    // 最远一排：淡青剪影
    const r = rng(501);
    const pale = [[0, '#5d7f80', 0.32], [0.35, '#7d9a8c', 0.26], [0.8, '#c9bd98', 0.06], [1, PAL.silk, 0]];
    for (let x = FAR_X0 - 40, i = 0; x < FAR_X1 + 80; i++) {
      const w = 70 + r() * 110;
      peak(ctx, { x, top: 250 + r() * 90, base: 520, w, seed: 600 + i, colors: pale, outline: 0.18, cun: 18, moss: 0, trees: 0, shade: 0.1, spines: 1, pw: 1.4 + r() * 0.6, fade: 1 });
      x += w * (0.9 + r() * 0.7);
    }
    mistBand(ctx, FAR_X0, FAR_X1, 470, 90, 0.75, 502);
    // 第二排：青绿远峰
    const mid = [[0, '#3f6a6c', 0.55], [0.3, '#5f8a74', 0.45], [0.7, '#b7a678', 0.15], [1, PAL.silk, 0]];
    for (let x = FAR_X0 + 30, i = 0; x < FAR_X1 + 80; i++) {
      const w = 60 + r() * 100;
      const t = 320 + r() * 80 + Math.sin(i * 1.7) * 25;
      peak(ctx, { x, top: t, base: 560, w, seed: 700 + i, colors: mid, outline: 0.35, cun: 40, moss: 0.3, trees: 0.25, treeH: 5, shade: 0.18, spines: 2, pw: 1.5 + r() * 0.5, fade: 1 });
      x += w * (1.2 + r() * 1.3);
    }
    mistBand(ctx, FAR_X0, FAR_X1, 545, 80, 0.85, 503);
    // 远帆点点（江面在远处）
    for (let k = 0; k < 6; k++) {
      const x = FAR_X0 + 200 + k * 420 + r() * 120, y = 575 + r() * 20;
      ctx.strokeStyle = 'rgba(60,60,50,0.45)'; ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 9); ctx.stroke();
      ctx.fillStyle = 'rgba(200,188,150,0.7)'; ctx.beginPath(); ctx.moveTo(x + 0.5, y - 9); ctx.lineTo(x + 5, y - 2); ctx.lineTo(x + 0.5, y - 2); ctx.fill();
      ctx.strokeStyle = 'rgba(60,60,50,0.3)'; ctx.beginPath(); ctx.moveTo(x - 5, y + 1); ctx.lineTo(x + 7, y + 1); ctx.stroke();
    }
  });
}

// ---------- 雾（0.8×） ----------
export const MIST_X0 = -400, MIST_X1 = 2540;
export function mistLayer() {
  return layerCanvas('mist', MIST_X0, MIST_X1, (ctx) => {
    mistBand(ctx, MIST_X0, MIST_X1, 600, 110, 0.45, 811);
    mistBand(ctx, MIST_X0 + 300, MIST_X1, 330, 70, 0.22, 812);
  });
}

// ---------- 中景（主卷：山、水、村、城、点景地） ----------
export const MID_X0 = -400, MID_X1 = 2820;
const GREEN = [[0, '#2a4f55', 0.92], [0.18, PAL.qing, 0.9], [0.45, '#5f8f6a', 0.85], [0.75, '#a99363', 0.6], [1, '#cdbd92', 0]];
const GREEN_B = [[0, '#3a6266', 0.75], [0.25, '#55807a', 0.7], [0.6, '#8fa07a', 0.5], [1, '#cdbd92', 0]];
const HILL = [[0, '#6b8a62', 0.75], [0.4, '#9a9a68', 0.6], [1, '#cdbd92', 0]];

export function midLayer() {
  return layerCanvas('mid', MID_X0, MID_X1, (ctx) => {
    const r = rng(901);
    // 水：淡染 + 鱼鳞纹
    ctx.save();
    ctx.beginPath(); ctx.moveTo(MID_X0, 1000);
    for (let x = MID_X0; x <= MID_X1; x += 10) ctx.lineTo(x, shoreY(x));
    ctx.lineTo(MID_X1, 1000); ctx.closePath();
    const wg = ctx.createLinearGradient(0, 450, 0, 1000);
    wg.addColorStop(0, 'rgba(150,170,150,0.16)'); wg.addColorStop(0.4, 'rgba(160,170,140,0.08)'); wg.addColorStop(1, 'rgba(120,130,110,0.14)');
    ctx.fillStyle = wg; ctx.fill();
    ctx.restore();
    fishScaleWater(ctx, MID_X0, MID_X1, shoreY, 1000, 902, 0.2);
    // 江心沙洲
    for (const [cx, cy, w, sd] of [[300, 780, 150, 1], [-200, 700, 120, 2], [2480, 700, 170, 3], [2700, 640, 110, 4], [1250, 860, 140, 5]]) {
      const pts = [];
      for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push([cx - w / 2 + w * u, cy - Math.sin(Math.PI * u) * 10 * (0.7 + vnoise(u * 3, sd, 9) * 0.6)]); }
      ctx.save();
      polyPath(ctx, [...pts, [cx + w / 2, cy + 3], [cx - w / 2, cy + 3]], true);
      ctx.fillStyle = 'rgba(216,203,168,0.95)'; ctx.fill(); ctx.restore();
      bankLine(ctx, pts, 910 + sd, { depth: 10, reeds: 0.35, alpha: 0.35 });
    }
    // 陆地平野（沿岸向上淡去）
    for (let x = MID_X0; x < MID_X1; x += 30) {
      const s0 = shoreY(x), s1 = shoreY(x + 30);
      const g = ctx.createLinearGradient(0, Math.min(s0, s1) - 230, 0, Math.max(s0, s1));
      g.addColorStop(0, 'rgba(160,150,100,0)'); g.addColorStop(0.7, 'rgba(150,145,95,0.20)'); g.addColorStop(1, 'rgba(140,130,85,0.32)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x, s0); ctx.lineTo(x + 31, s1); ctx.lineTo(x + 31, s1 - 230); ctx.lineTo(x, s0 - 230); ctx.closePath(); ctx.fill();
    }
    // —— 卷首：左侧主峰群 ——
    peak(ctx, { x: -260, top: 210, base: 520, w: 130, seed: 11, colors: GREEN_B, trees: 0.3 });
    peak(ctx, { x: 120, top: 170, base: 540, w: 150, seed: 12, colors: GREEN_B, trees: 0.3 });
    peak(ctx, { x: -120, top: 70, base: 540, wl: 190, wr: 170, seed: 13, colors: GREEN, pw: 1.9, trees: 0.4 });
    peak(ctx, { x: 70, top: 200, base: 570, wl: 120, wr: 160, seed: 14, colors: GREEN, pw: 1.6 });
    peak(ctx, { x: 290, top: 300, base: 600, w: 150, seed: 15, colors: GREEN, pw: 1.5, flat: 0.08 });
    peak(ctx, { x: 450, top: 430, base: 640, w: 120, seed: 16, colors: HILL, round: true, flat: 0.15, cun: 60, trees: 0.5 });
    // 瀑布（两峰之间的一线留白）
    ctx.save();
    ctx.strokeStyle = 'rgba(240,232,210,0.85)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-28, 300); ctx.bezierCurveTo(-30, 360, -24, 420, -26, 470); ctx.stroke();
    ctx.strokeStyle = 'rgba(70,70,60,0.35)'; ctx.lineWidth = 0.6;
    for (let k = -1; k <= 1; k += 2) { ctx.beginPath(); ctx.moveTo(-28 + k * 3, 300); ctx.bezierCurveTo(-30 + k * 3, 360, -24 + k * 3, 420, -26 + k * 3, 470); ctx.stroke(); }
    ctx.restore();
    mistBand(ctx, -400, 560, 520, 70, 0.8, 920);
    mistBand(ctx, -300, 300, 380, 40, 0.35, 921);

    // —— 主山（路线上方）：后排淡 → 前排浓 ——
    peak(ctx, { x: 1330, top: 140, base: 520, w: 150, seed: 31, colors: GREEN_B, outline: 0.6, trees: 0.3 });
    peak(ctx, { x: 1540, top: 110, base: 470, w: 140, seed: 32, colors: GREEN_B, outline: 0.6, trees: 0.3 });
    peak(ctx, { x: 1150, top: 250, base: 560, w: 130, seed: 33, colors: GREEN_B, outline: 0.6 });
    peak(ctx, { x: 1420, top: 45, base: 545, wl: 200, wr: 190, seed: 34, colors: GREEN, pw: 2.0, trees: 0.45, flat: 0.04 });
    peak(ctx, { x: 1250, top: 150, base: 585, wl: 130, wr: 150, seed: 35, colors: GREEN, pw: 1.7 });
    peak(ctx, { x: 1615, top: 175, base: 480, wl: 140, wr: 160, seed: 36, colors: GREEN, pw: 1.6 });
    peak(ctx, { x: 1060, top: 330, base: 590, w: 120, seed: 37, colors: GREEN, pw: 1.4, flat: 0.1 });
    peak(ctx, { x: 1780, top: 280, base: 400, w: 110, seed: 38, colors: HILL, round: true, flat: 0.12, cun: 50 });
    mistBand(ctx, 1000, 1850, 300, 45, 0.35, 930);
    // 山脚雾（沿路线上方一线）
    for (let x = 1000; x < 1860; x += 60) mistBand(ctx, x, x + 60, routeY(x) - 55, 34, 0.55, 940 + x);
    // 路下小丘
    peak(ctx, { x: 1215, top: 652, base: 700, w: 70, seed: 41, colors: HILL, round: true, flat: 0.2, cun: 25, trees: 0.4 });
    peak(ctx, { x: 1520, top: 606, base: 660, w: 80, seed: 42, colors: HILL, round: true, flat: 0.2, cun: 25, trees: 0.4 });
    peak(ctx, { x: 1700, top: 482, base: 560, w: 60, seed: 43, colors: HILL, round: true, flat: 0.2, cun: 20, trees: 0.4 });

    // —— 城后远丘 & 城东山 ——
    for (let i = 0; i < 6; i++) peak(ctx, { x: 1780 + i * 95, top: 70 + r() * 40, base: 175, w: 70 + r() * 30, seed: 50 + i, colors: GREEN_B, round: true, flat: 0.1, outline: 0.5, cun: 30, trees: 0.3, treeH: 6 });
    mistBand(ctx, 1750, 2350, 165, 40, 0.7, 950);
    peak(ctx, { x: 2340, top: 120, base: 410, wl: 120, wr: 150, seed: 51, colors: GREEN, pw: 1.7 });
    peak(ctx, { x: 2520, top: 200, base: 470, w: 130, seed: 52, colors: GREEN_B, outline: 0.7 });
    peak(ctx, { x: 2700, top: 260, base: 520, w: 150, seed: 53, colors: HILL, round: true, flat: 0.1, cun: 60 });
    mistBand(ctx, 2250, 2820, 430, 60, 0.7, 951);

    // 岸线
    const shore = [];
    for (let x = MID_X0; x <= MID_X1; x += 8) shore.push([x, shoreY(x)]);
    bankLine(ctx, shore, 960, { depth: 22, reeds: 0.12, alpha: 0.22 });

    // —— 太和：淮北平野上的小村 ——
    for (const [x, y, w, h, k, sd] of [[800, 640, 30, 13, 'thatch', 1], [842, 618, 26, 12, 'thatch', 2], [935, 612, 32, 14, 'tile', 3], [968, 690, 28, 12, 'thatch', 4], [850, 712, 26, 11, 'thatch', 5]]) house(ctx, x, y, w, h, k, 970 + sd);
    willow(ctx, 790, 700, 60, 981); willow(ctx, 1000, 640, 52, 982); willow(ctx, 880, 600, 48, 983);
    dotTree(ctx, 760, 655, 40, 984, { n: 2 }); dotTree(ctx, 990, 715, 34, 985, { kind: 'jie' });
    // 篱笆
    ctx.save(); ctx.strokeStyle = 'rgba(60,50,35,0.6)'; ctx.lineWidth = 0.6;
    for (let x = 770; x < 840; x += 4) { ctx.beginPath(); ctx.moveTo(x, 668 + (x - 770) * 0.12); ctx.lineTo(x, 661 + (x - 770) * 0.12); ctx.stroke(); }
    ctx.restore();
    // 沿路树丛
    for (const [x, y, h, sd, k] of [[1100, 640, 34, 1, 'dot'], [1180, 690, 30, 2, 'jie'], [1340, 668, 36, 3, 'dot'], [1470, 618, 30, 4, 'jie'], [1580, 560, 34, 5, 'dot'], [1650, 520, 28, 6, 'jie'], [1830, 470, 32, 7, 'dot'], [1950, 455, 30, 8, 'jie'], [2210, 330, 34, 9, 'dot'], [2235, 395, 28, 10, 'jie']]) dotTree(ctx, x, y, h, 990 + sd, { kind: k });
    // 城
    drawCity(ctx);
    // 卷末：渔舟
    boat(ctx, 2470, 660, 995); boat(ctx, 520, 820, 996); boat(ctx, -60, 640, 997);
    // 旧绢折痕、水渍
    creases(ctx, MID_X0, MID_X1, 999);
    // 卷首装裱：锦边 + 隔水
    mount(ctx);
    // 鉴藏印
    seal(ctx, -330, 120, 30, '行旅', { style: 'white', seed: 21, alpha: 0.75 });
    seal(ctx, 2620, 80, 28, '手艺', { style: 'red', seed: 22, alpha: 0.7 });
  });
}

/** 路线大致高度（用于布景避让，和 knots 保持一致的近似） */
const RT = [[900, 650], [1010, 622], [1130, 600], [1290, 636], [1440, 572], [1590, 508], [1720, 440], [1880, 420], [2060, 402], [2140, 330]];
export function routeY(x) {
  let i = 0; while (i < RT.length - 2 && RT[i + 1][0] < x) i++;
  const a = RT[i], b = RT[i + 1], u = Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0])));
  return a[1] + (b[1] - a[1]) * u;
}

function boat(ctx, x, y, seed) {
  const r = rng(seed);
  ctx.save();
  ctx.fillStyle = 'rgba(110,80,50,0.85)'; ctx.strokeStyle = 'rgba(36,36,31,0.9)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(x - 22, y - 3); ctx.quadraticCurveTo(x, y + 5, x + 24, y - 4); ctx.lineTo(x + 18, y); ctx.quadraticCurveTo(x, y + 3, x - 17, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  // 篷
  ctx.fillStyle = 'rgba(80,70,52,0.9)';
  ctx.beginPath(); ctx.moveTo(x - 6, y - 2); ctx.quadraticCurveTo(x + 2, y - 12, x + 10, y - 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  // 渔人 + 篙
  ctx.fillStyle = 'rgba(36,36,31,0.9)'; ctx.beginPath(); ctx.arc(x - 14, y - 10, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 14, y - 8); ctx.lineTo(x - 15, y - 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 24, y + 8); ctx.lineTo(x - 8, y - 22); ctx.stroke();
  ctx.strokeStyle = 'rgba(60,80,80,0.3)';
  for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x - 30 - k * 8, y + 3 + k * 2); ctx.lineTo(x - 18 - k * 6 + r() * 4, y + 3 + k * 2); ctx.stroke(); }
  ctx.restore();
}

function creases(ctx, x0, x1, seed) {
  const r = rng(seed);
  ctx.save();
  // 水渍
  for (let k = 0; k < 14; k++) {
    const x = x0 + r() * (x1 - x0), y = r() * 1000, R = 60 + r() * 160;
    const g = ctx.createRadialGradient(x, y, R * 0.2, x, y, R);
    g.addColorStop(0, 'rgba(120,90,50,0.035)'); g.addColorStop(0.85, 'rgba(120,90,50,0.06)'); g.addColorStop(1, 'rgba(120,90,50,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, R, R * (0.6 + r() * 0.5), r() * 3, 0, Math.PI * 2); ctx.fill();
  }
  // 竖向卷折痕
  for (let x = x0 + 180 + r() * 100; x < x1; x += 230 + r() * 220) {
    for (const [dx, col, lw] of [[0, 'rgba(90,66,36,0.13)', 1.1], [1.6, 'rgba(250,244,225,0.16)', 1.0]]) {
      ctx.strokeStyle = col; ctx.lineWidth = lw;
      ctx.beginPath();
      for (let y = -5; y <= 1005; y += 20) { const xx = x + dx + (vnoise(y * 0.01, x, seed) - 0.5) * 6; y < 0 ? ctx.moveTo(xx, y) : ctx.lineTo(xx, y); }
      ctx.stroke();
    }
  }
  // 上下边缘磨损
  const eg = ctx.createLinearGradient(0, 0, 0, 40);
  eg.addColorStop(0, 'rgba(100,72,40,0.22)'); eg.addColorStop(1, 'rgba(100,72,40,0)');
  ctx.fillStyle = eg; ctx.fillRect(x0, 0, x1 - x0, 40);
  const eb = ctx.createLinearGradient(0, 960, 0, 1000);
  eb.addColorStop(0, 'rgba(100,72,40,0)'); eb.addColorStop(1, 'rgba(100,72,40,0.22)');
  ctx.fillStyle = eb; ctx.fillRect(x0, 960, x1 - x0, 40);
  ctx.restore();
}

function mount(ctx) {
  ctx.save();
  // 锦（青地暗纹）
  ctx.fillStyle = '#34463f'; ctx.fillRect(-420, -10, 66, 1020);
  ctx.strokeStyle = 'rgba(190,170,120,0.28)'; ctx.lineWidth = 0.8;
  for (let y = 0; y < 1000; y += 16) for (let x = -414; x < -358; x += 16) {
    ctx.beginPath(); ctx.moveTo(x + 8, y); ctx.lineTo(x + 16, y + 8); ctx.lineTo(x + 8, y + 16); ctx.lineTo(x, y + 8); ctx.closePath(); ctx.stroke();
  }
  // 隔水
  ctx.fillStyle = '#e4d8b8'; ctx.fillRect(-354, -10, 12, 1020);
  ctx.fillStyle = 'rgba(60,50,35,0.55)'; ctx.fillRect(-342, -10, 1.5, 1020); ctx.fillRect(-355, -10, 1.2, 1020);
  // 题签（竖）
  ctx.fillStyle = '#e9dfc3'; ctx.fillRect(-405, 60, 36, 210);
  ctx.strokeStyle = 'rgba(40,34,26,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(-405, 60, 36, 210);
  ctx.fillStyle = '#2a241c'; ctx.font = `22px ${FONTS.kai}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  [...'板面北上图'].forEach((ch, i) => ctx.fillText(ch, -387, 88 + i * 32));
  ctx.restore();
}

// ---------- 城郭：石家庄（斜投影） ----------
export const GATE = [2100, 260];
function drawCity(ctx) {
  const ink = hex(PAL.inkD);
  const SE = [2132, 368], SW = [1888, 368];
  const Rv = [-57, -208]; // 城东墙方向（向左上退远）
  const NE = [SE[0] + Rv[0], SE[1] + Rv[1]], NW = [SW[0] + Rv[0], SW[1] + Rv[1]];
  const wallH = 22;
  ctx.save();
  // 城内地面
  ctx.fillStyle = 'rgba(196,182,140,0.55)';
  polyPath(ctx, [SW, SE, NE, NW], true); ctx.fill();
  // 城内屋舍（由远及近）
  const rr = rng(1201);
  const rows = 6;
  for (let j = rows - 1; j >= 0; j--) {
    const v = (j + 0.6) / (rows + 0.4);
    for (let i = 0; i < 6; i++) {
      const u = (i + 0.3 + rr() * 0.3) / 6.4;
      const x = SW[0] + (SE[0] - SW[0]) * u + Rv[0] * v, y = SW[1] + Rv[1] * v;
      if (rr() < 0.18) { dotTree(ctx, x + 10, y, 18, 1300 + i * 10 + j, { n: 1 }); continue; }
      house(ctx, x, y, 22 + rr() * 10, 9 + rr() * 3, rr() < 0.7 ? 'tile' : 'thatch', 1400 + i * 10 + j);
    }
  }
  // 塔
  pagoda(ctx, 1985, 215, 1.0);
  // 北墙、西墙（远，细）
  ctx.strokeStyle = rgba(ink, 0.6); ctx.lineWidth = 1;
  ctx.fillStyle = 'rgba(178,160,120,0.9)';
  polyPath(ctx, [NW, NE, [NE[0], NE[1] - wallH * 0.7], [NW[0], NW[1] - wallH * 0.7]], true); ctx.fill(); ctx.stroke();
  polyPath(ctx, [SW, NW, [NW[0], NW[1] - wallH * 0.7], [SW[0], SW[1] - wallH]], true); ctx.fill(); ctx.stroke();
  // 东墙外立面（朝右，可见），门洞在中段
  const top = (p, h = wallH) => [p[0], p[1] - h];
  ctx.fillStyle = 'rgba(160,138,100,0.95)';
  polyPath(ctx, [SE, NE, top(NE), top(SE)], true); ctx.fill(); ctx.stroke();
  // 南墙正立面
  ctx.fillStyle = 'rgba(176,154,112,0.97)';
  polyPath(ctx, [SW, SE, top(SE), top(SW)], true); ctx.fill(); ctx.stroke();
  // 砖缝
  ctx.strokeStyle = rgba(ink, 0.22); ctx.lineWidth = 0.5;
  for (let k = 1; k < 4; k++) { const y = SE[1] - wallH * k / 4; ctx.beginPath(); ctx.moveTo(SW[0], y); ctx.lineTo(SE[0], y); ctx.stroke(); }
  for (let k = 1; k < 4; k++) { const h = wallH * k / 4; ctx.beginPath(); ctx.moveTo(SE[0], SE[1] - h); ctx.lineTo(NE[0], NE[1] - h); ctx.stroke(); }
  // 垛口
  ctx.strokeStyle = rgba(ink, 0.75); ctx.lineWidth = 0.9;
  for (let x = SW[0]; x < SE[0]; x += 7) { ctx.beginPath(); ctx.moveTo(x, SE[1] - wallH); ctx.lineTo(x, SE[1] - wallH - 3); ctx.lineTo(x + 3.5, SE[1] - wallH - 3); ctx.lineTo(x + 3.5, SE[1] - wallH); ctx.stroke(); }
  for (let u = 0; u < 1; u += 0.035) { const x = SE[0] + Rv[0] * u, y = SE[1] + Rv[1] * u - wallH; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 3); ctx.stroke(); }
  // 南门楼
  gateTower(ctx, 2010, SE[1] - wallH, 1.0, false);
  // 东门：门洞（朝右的拱）
  const gu = (GATE[1] - SE[1]) / Rv[1];
  const gx = SE[0] + Rv[0] * gu;
  ctx.fillStyle = 'rgba(36,32,26,0.92)';
  ctx.beginPath();
  ctx.moveTo(gx + 6 * 0.27, GATE[1] + 6);
  ctx.lineTo(gx - 6 * 0.27 - 2, GATE[1] - 7);
  ctx.lineTo(gx - 3, GATE[1] - 17);
  ctx.quadraticCurveTo(gx + 1, GATE[1] - 24, gx + 4, GATE[1] - 12);
  ctx.lineTo(gx + 5, GATE[1] + 4);
  ctx.closePath(); ctx.fill();
  gateTower(ctx, gx - 2, GATE[1] - wallH - 2, 1.1, true);
  ctx.restore();
}
function gateTower(ctx, x, y, s, side) {
  const ink = hex(PAL.inkD);
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = rgba(ink, 0.9); ctx.lineWidth = 0.8;
  // 楼身
  ctx.fillStyle = 'rgba(150,64,40,0.9)';
  ctx.fillRect(-14, -12, 28, 12); ctx.strokeRect(-14, -12, 28, 12);
  ctx.strokeStyle = rgba(ink, 0.6);
  for (let k = -10; k <= 10; k += 5) { ctx.beginPath(); ctx.moveTo(k, -12); ctx.lineTo(k, 0); ctx.stroke(); }
  // 下檐
  ctx.fillStyle = 'rgba(60,70,68,0.95)'; ctx.strokeStyle = rgba(ink, 0.95);
  ctx.beginPath(); ctx.moveTo(-24, -10); ctx.quadraticCurveTo(-16, -13, -12, -19); ctx.lineTo(12, -19); ctx.quadraticCurveTo(16, -13, 24, -10); ctx.closePath(); ctx.fill(); ctx.stroke();
  // 上层
  ctx.fillStyle = 'rgba(150,64,40,0.9)'; ctx.fillRect(-9, -27, 18, 8); ctx.strokeRect(-9, -27, 18, 8);
  ctx.fillStyle = 'rgba(60,70,68,0.95)';
  ctx.beginPath(); ctx.moveTo(-19, -25); ctx.quadraticCurveTo(-12, -28, -8, -36); ctx.lineTo(8, -36); ctx.quadraticCurveTo(12, -28, 19, -25); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-8, -36); ctx.lineTo(8, -36); ctx.stroke();
  ctx.restore();
}
function pagoda(ctx, x, y, s) {
  const ink = hex(PAL.inkD);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = rgba(ink, 0.9); ctx.lineWidth = 0.7;
  for (let k = 0; k < 7; k++) {
    const w = 9 - k * 0.9, yy = -k * 9;
    ctx.fillStyle = 'rgba(205,190,155,0.95)'; ctx.fillRect(-w * 0.6, yy - 7, w * 1.2, 7); ctx.strokeRect(-w * 0.6, yy - 7, w * 1.2, 7);
    ctx.fillStyle = 'rgba(55,62,60,0.95)';
    ctx.beginPath(); ctx.moveTo(-w - 3, yy - 6); ctx.quadraticCurveTo(-w, yy - 8, -w * 0.6, yy - 10); ctx.lineTo(w * 0.6, yy - 10); ctx.quadraticCurveTo(w, yy - 8, w + 3, yy - 6); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(0, -70); ctx.lineTo(0, -80); ctx.stroke();
  ctx.restore();
}

// ---------- 近景（1.25×）：坡岸、斧劈石、大松、芦苇 ----------
export const NEAR_X0 = -400, NEAR_X1 = 3180;
export function nearLayer() {
  return layerCanvas('near', NEAR_X0, NEAR_X1, (ctx) => {
    const r = rng(1501);
    // 坡岸（下缘）
    const groundTop = (x) => 905 + Math.sin(x * 0.004) * 30 + (fbm(x * 0.01, 1, 1502, 3) - 0.5) * 40
      - 120 * bump(x, -220, 260) - 60 * bump(x, 1450, 220) - 50 * bump(x, 2250, 200) - 150 * bump(x, 3000, 260);
    const pts = [];
    for (let x = NEAR_X0 + 70; x <= NEAR_X1; x += 8) pts.push([x, groundTop(x)]);
    ctx.save();
    polyPath(ctx, [...pts, [NEAR_X1, 1010], [NEAR_X0 + 70, 1010]], true);
    const g = ctx.createLinearGradient(0, 760, 0, 1000);
    g.addColorStop(0, 'rgba(120,104,70,0.55)'); g.addColorStop(1, 'rgba(70,60,42,0.75)');
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();
    bankLine(ctx, pts, 1503, { depth: -18, color: '#3e3a2c', alpha: 0.25, reeds: 0.18 });
    // 斧劈石
    for (const [x, w, h, sd] of [[-250, 230, 170, 1], [-60, 120, 70, 2], [700, 120, 50, 3], [1420, 200, 110, 4], [1600, 90, 45, 5], [2230, 170, 90, 6], [2950, 260, 200, 7], [3120, 140, 90, 8]]) {
      axeRock(ctx, x, groundTop(x) + 40, w, h, 1510 + sd);
    }
    // 大松（卷首、卷末各一组）
    bigPine(ctx, -200, groundTop(-200) + 5, 560, 0.35, 1521);
    bigPine(ctx, -110, groundTop(-110) + 10, 360, 0.55, 1522);
    bigPine(ctx, 3010, groundTop(3010) + 5, 520, -0.3, 1523);
    // 中段：杂树、芦苇
    for (const [x, h, sd] of [[420, 70, 1], [960, 60, 2], [1180, 55, 3], [1700, 70, 4], [1980, 50, 5], [2520, 65, 6], [2700, 55, 7]]) dotTree(ctx, x, groundTop(x) + 6, h, 1530 + sd, { kind: sd % 2 ? 'dot' : 'jie' });
    willow(ctx, 2300, groundTop(2300) + 4, 110, 1540);
    for (let x = NEAR_X0 + 100; x < NEAR_X1; x += 14) {
      if (r() < 0.35) {
        const y = groundTop(x) + 4;
        ctx.strokeStyle = rgba(hex('#3b4630'), 0.5); ctx.lineWidth = 0.8;
        for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(x + k * 2, y); ctx.quadraticCurveTo(x + k * 2 + 2, y - 10, x + k * 3 + 4 + r() * 6, y - 16 - r() * 12); ctx.stroke(); }
      }
    }
  });
}
const bump = (x, c, w) => { const u = (x - c) / w; return Math.abs(u) >= 1 ? 0 : (1 - u * u) * (1 - u * u); };

// ---------- 暗角（屏幕固定） ----------
export function vignette() {
  return cached('s05:vig', () => {
    const W = 480, H = 270;
    const cv = makeCanvas(W, H), c = cv.getContext('2d');
    const g = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
    g.addColorStop(0, 'rgba(60,40,20,0)'); g.addColorStop(0.7, 'rgba(60,40,20,0.12)'); g.addColorStop(1, 'rgba(50,32,15,0.42)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    return cv;
  });
}
export { ridgeTree };
