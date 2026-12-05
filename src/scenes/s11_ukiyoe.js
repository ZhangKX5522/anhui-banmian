// s11 浮世绘 · Ukiyo-e Woodblock Print（全片 65–71s，local 0–6s）。
// 江户木刻套色版画质感：宣纸木纹、bokashi 蓝白渐变、轻微套色错位、均匀墨线。
// 大铁锅里翻滚开水画成普鲁士蓝"大浪"与北斋式锐利浪花爪，下方木刻灶台与火纹，远景原创"面团小山"（冷笑点）。
// 0–1.5s 面带自左上滑入锅中；2.0 强拍溅起精致浪花爪；2.5–4s 浪中翻滚；4–6s 化为浮世绘卷云蒸汽飘向右上。
import { VIEW, hex, rgba, mix, ribbonPolygon, polyPath, rng } from '../kit/kit.js';
import { clamp, smooth, lerp, inv, pulse, win } from '../beat/beat.js';
import {
  PAL, POT, REG_DX, REG_DY, BG_Y0, BG_H,
  woodblockShape, bgLayer, frontRimLayer, grainOverlay,
} from './lib/s11_woodblock.js';

const cNoodle = hex(PAL.noodle);
const cNoodleShade = hex(PAL.noodleShade);
const cFoam = hex(PAL.foam);
const cLightBlue = hex(PAL.lightBlue);
const cPrussian = hex(PAL.prussian);
const cInk = hex(PAL.ink);

// ---------- 浮世绘灶火（套色错位 + 均匀墨线，分层红/橙/黄火舌） ----------
function drawHearthFlames(ctx, tau) {
  const baseY = 1005;
  const beatBoost = 1 + 0.14 * pulse(tau, 2.0, 0.45) + 0.10 * pulse(tau, 4.0, 0.45);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(433, 1020); ctx.lineTo(433, 912);
  ctx.bezierCurveTo(433, 846, 762, 846, 762, 912);
  ctx.lineTo(762, 1020); ctx.closePath();
  ctx.clip();

  const tongues = [
    { x: 472, w: 46, h: 108, ph: 0.2 },
    { x: 528, w: 54, h: 136, ph: 1.4 },
    { x: 595, w: 62, h: 152, ph: 2.5 },
    { x: 662, w: 52, h: 134, ph: 3.7 },
    { x: 718, w: 44, h: 106, ph: 4.9 },
  ];

  const layers = [
    { scaleW: 1.0,  scaleH: 1.0,  col: PAL.fireRed,    strokeW: 2.6 },
    { scaleW: 0.68, scaleH: 0.72, col: PAL.fireOrange, strokeW: 2.0 },
    { scaleW: 0.38, scaleH: 0.44, col: PAL.fireYellow, strokeW: 1.5 },
  ];

  for (const ly of layers) {
    for (const fg of tongues) {
      const sway = Math.sin(tau * 6.8 + fg.ph) * 14 * ly.scaleH;
      const h = fg.h * ly.scaleH * beatBoost * (0.92 + 0.10 * Math.sin(tau * 9.5 + fg.ph * 1.7));
      const w = fg.w * ly.scaleW;
      const tipX = fg.x + sway;
      const tipY = baseY - h;
      const path = (c) => {
        c.beginPath();
        c.moveTo(fg.x - w, baseY + 12);
        c.bezierCurveTo(fg.x - w * 1.05, baseY - h * 0.45, tipX - w * 0.45, tipY + h * 0.22, tipX, tipY);
        c.bezierCurveTo(tipX + w * 0.38, tipY + h * 0.26, fg.x + w * 0.95, baseY - h * 0.4, fg.x + w, baseY + 12);
        c.closePath();
      };
      woodblockShape(ctx, path, ly.col, ly.strokeW, PAL.ink, REG_DX * 0.85, REG_DY * 0.85);
    }
  }
  ctx.restore();

  // 舔舐锅底边缘的小火舌
  const rimFlames = [
    { x: 468, y: 846, h: 36, dir: -1, ph: 0.8 },
    { x: 726, y: 846, h: 34, dir: 1,  ph: 2.1 },
  ];
  for (const rf of rimFlames) {
    const sw = Math.sin(tau * 7.2 + rf.ph) * 8;
    const h = rf.h * (0.88 + 0.18 * Math.sin(tau * 8.4 + rf.ph));
    const path = (c) => {
      c.beginPath();
      c.moveTo(rf.x - 16, rf.y + 12);
      c.quadraticCurveTo(rf.x + rf.dir * 12 + sw, rf.y - h * 0.5, rf.x + rf.dir * 18 + sw, rf.y - h);
      c.quadraticCurveTo(rf.x + rf.dir * 6, rf.y - h * 0.2, rf.x + 14, rf.y + 12);
      c.closePath();
    };
    woodblockShape(ctx, path, PAL.fireRed, 2.2, PAL.ink, 1.6, 1.2);
  }
}

// ---------- 北斋式钩曲"浪花爪"（顺浪脊流线蓄势 → 浪尖向前下扑的招牌钩爪群 + 飞珠） ----------
/**
 * 沿一段浪脊曲线 spinePts 绘制葛饰北斋《神奈川冲浪里》风格的浪花爪：
 * 后段浪背紧贴浪弧流线蓄势，接近浪尖时泡沫蓬勃翻卷并向前下方伸出参差钩曲的锐利浪爪！
 */
function drawHokusaiClawRidge(ctx, spinePts, opts = {}) {
  const {
    dir = 1,          // 1 = 向右卷扑，-1 = 向左卷扑
    clawLen = 58,     // 浪尖主爪长度
    spread = 1.0,     // 张开幅度
    thick = 22,       // 浪冠根部厚度
    seed = 1101,
    sprayCount = 15,
  } = opts;
  const r = rng(seed);
  const m = spinePts.length;
  if (m < 3) return;

  const norms = spinePts.map((p, i) => {
    const a = spinePts[Math.max(0, i - 1)], b = spinePts[Math.min(m - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1;
    const tx = dx / d, ty = dy / d;
    const nx = dir > 0 ? ty : -ty;
    const ny = dir > 0 ? -tx : tx;
    return { tx, ty, nx, ny };
  });

  // 1. 沿浪脊的连续流线泡沫冠 + 浪尖前扑钩爪（后段贴浪脊低伏，前段向卷浪方向张爪下扑！）
  const buildFoamPath = (c) => {
    c.beginPath();
    c.moveTo(spinePts[0][0], spinePts[0][1]);
    for (let i = 0; i < m - 1; i++) {
      const p0 = spinePts[i], p1 = spinePts[i + 1];
      const u = (i + 0.5) / (m - 1);
      // 后段低伏流线，过半程后骤然蓄力爆发成浪花爪！
      const crestWeight = Math.pow(u, 1.35);
      const { tx, ty, nx, ny } = norms[i];

      const isMajor = i % 2 === 1;
      const len = clawLen * spread * (0.16 + 0.92 * crestWeight) * (isMajor ? (0.95 + r() * 0.25) : (0.55 + r() * 0.22));
      // 关键：方向顺切线向前延伸并随重力微向下勾（像北斋真正扑下的浪爪，不再垂直朝天！）
      const reachX = tx * (len * 0.85) + nx * (len * (0.38 - 0.16 * u)) + dir * len * 0.28 * u;
      const reachY = ty * (len * 0.85) + ny * (len * (0.38 - 0.16 * u)) + len * 0.36 * crestWeight;

      const baseMx = (p0[0] + p1[0]) * 0.5;
      const baseMy = (p0[1] + p1[1]) * 0.5;
      const tipX = baseMx + reachX;
      const tipY = baseMy + reachY;

      // 饱满上拱爪背 → 锐利尖钩 → 内凹深爪腹
      const c1x = p0[0] + reachX * 0.55 + nx * len * 0.28;
      const c1y = p0[1] + reachY * 0.55 + ny * len * 0.28 - len * 0.15;
      const c2x = baseMx + reachX * 0.36 - nx * len * 0.10;
      const c2y = baseMy + reachY * 0.36 - ny * len * 0.10 + len * 0.12;
      const valX = p1[0] - nx * (thick * (0.12 + 0.20 * crestWeight));
      const valY = p1[1] - ny * (thick * (0.12 + 0.20 * crestWeight));

      c.quadraticCurveTo(c1x, c1y, tipX, tipY);
      c.quadraticCurveTo(c2x, c2y, valX, valY);
    }

    // 浪尖最前端补三根最标志性的下扑主浪爪（北斋大浪的视觉焦点！）
    const tip = spinePts[m - 1];
    const tn = norms[m - 1];
    const L = clawLen * spread;
    const leadClaws = [
      [dir * 0.95, 0.25, 0.55, -0.18],
      [dir * 0.82, 0.72, 0.42,  0.22],
      [dir * 0.45, 0.92, 0.18,  0.55],
    ];
    let curX = tip[0], curY = tip[1];
    for (const [fx, fy, vx, vy] of leadClaws) {
      const tx0 = tip[0] + fx * L * 0.95;
      const ty0 = tip[1] + fy * L * 0.85;
      const ctrl1x = curX + dir * L * 0.55;
      const ctrl1y = curY - L * 0.12;
      const valX = tip[0] + dir * vx * L * 0.42 - tn.nx * thick * 0.25;
      const valY = tip[1] + vy * L * 0.48 - tn.ny * thick * 0.25;
      c.quadraticCurveTo(ctrl1x, ctrl1y, tx0, ty0);
      c.quadraticCurveTo(tx0 - dir * L * 0.28, ty0 + L * 0.08, valX, valY);
      curX = valX; curY = valY;
    }

    // 浪冠内底缘（流畅圆扇贝形嵌回普鲁士蓝浪身）
    for (let i = m - 1; i >= 0; i--) {
      const p = spinePts[i];
      const u = i / (m - 1);
      const { nx, ny } = norms[i];
      const dep = thick * (0.28 + 0.78 * Math.pow(u, 0.85)) * (0.85 + 0.20 * Math.sin(i * 2.1));
      c.lineTo(p[0] - nx * dep, p[1] - ny * dep);
    }
    c.closePath();
  };

  woodblockShape(ctx, buildFoamPath, PAL.foam, 2.3, PAL.ink, REG_DX, REG_DY);

  // 泡沫冠内部浅蓝木刻阴纹（顺浪势勾勒立体泡沫团）
  ctx.save();
  ctx.strokeStyle = PAL.lightBlue;
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 2; i < m - 1; i++) {
    const p = spinePts[i - 1], q = spinePts[i];
    const { nx, ny } = norms[i];
    ctx.moveTo(p[0] - nx * thick * 0.35, p[1] - ny * thick * 0.35);
    ctx.quadraticCurveTo(
      (p[0] + q[0]) * 0.5 - nx * thick * 0.12,
      (p[1] + q[1]) * 0.5 - ny * thick * 0.12,
      q[0] - nx * thick * 0.38,
      q[1] - ny * thick * 0.38,
    );
  }
  ctx.stroke();
  ctx.restore();

  // 从浪尖与钩爪间四散飞溅的圆润木刻水珠（集中在浪尖前方下扑扇面）
  const tipP = spinePts[m - 1];
  for (let i = 0; i < sprayCount; i++) {
    const fromTip = i < sprayCount * 0.65;
    let sx, sy;
    if (fromTip) {
      const a = (dir > 0 ? -0.95 : Math.PI - 0.85) + r() * 1.85;
      const dist = clawLen * spread * (0.65 + r() * 1.15);
      sx = tipP[0] + Math.cos(a) * dist;
      sy = tipP[1] + Math.sin(a) * dist;
    } else {
      const idx = Math.floor((0.45 + r() * 0.5) * (m - 1));
      const p = spinePts[idx];
      const { tx, ty, nx, ny } = norms[idx];
      const dist = clawLen * spread * (0.45 + r() * 0.65);
      sx = p[0] + nx * dist * 0.55 + tx * dist * 0.85;
      sy = p[1] + ny * dist * 0.55 + ty * dist * 0.85;
    }
    const rad = 1.9 + r() * 3.3;
    const dp = (c) => { c.beginPath(); c.arc(sx, sy, rad, 0, Math.PI * 2); };
    woodblockShape(ctx, dp, PAL.foam, 1.5, PAL.ink, 1.0, 0.8);
  }
}

/** 从三次贝塞尔曲线上采样 n 点（用来构造平滑浪脊） */
function sampleBezier(p0, p1, p2, p3, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), mt = 1 - t;
    const x = mt * mt * mt * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t * t * t * p3[0];
    const y = mt * mt * mt * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t * t * t * p3[1];
    out.push([x, y]);
  }
  return out;
}

// ---------- 大铁锅内翻滚的浮世绘"大浪"（主浪峰 + 2.0 强拍弯卷溅浪爪 + 锅内涌浪） ----------
function drawBoilingGreatWave(ctx, tau) {
  const { cx, rimY, rx } = POT;
  const boilPhase = tau * 3.0;
  const tumbleBoost = win(tau, 2.2, 3.4) * (1 - win(tau, 4.3, 5.5));

  // --- 层 A：后排中蓝涌浪（层叠错落，衬托主浪）---
  const backWave = (c) => {
    c.beginPath();
    c.moveTo(cx - rx + 10, rimY + 38);
    c.lineTo(cx - rx + 14, rimY - 10);
    for (let i = 0; i <= 16; i++) {
      const u = i / 16;
      const x = (cx - rx + 14) + u * (rx * 2 - 28);
      const arch = Math.sin(u * Math.PI);
      const y = rimY - 22 - arch * (62 + 24 * tumbleBoost)
        + Math.sin(u * 10 - boilPhase * 1.1) * (16 + 7 * tumbleBoost)
        + Math.cos(u * 5 + boilPhase * 0.7) * 10;
      c.lineTo(x, y);
    }
    c.lineTo(cx + rx - 10, rimY + 38);
    c.closePath();
  };
  woodblockShape(ctx, backWave, PAL.midBlue, 2.4, PAL.ink);

  // 后浪上的浅蓝波筋
  ctx.save();
  backWave(ctx);
  ctx.clip();
  ctx.strokeStyle = PAL.lightBlue;
  ctx.lineWidth = 4.2;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      const x = (cx - rx + 14) + u * (rx * 2 - 28);
      const arch = Math.sin(u * Math.PI);
      const y = rimY + 2 + k * 18 - arch * (48 + 20 * tumbleBoost) + Math.sin(u * 10 - boilPhase * 1.1 + k * 0.4) * 13;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // --- 层 B：左侧北斋式"大浪主峰"（从锅左腾起向右卷曲，拱腹框出远景面团山）---
  const surge = Math.sin(tau * 2.4) * 14 + tumbleBoost * 24;
  const crestX = 528 + Math.sin(tau * 1.9) * 18;
  const crestY = 474 - surge * 0.68;

  const heroWave = (c) => {
    c.beginPath();
    c.moveTo(182, rimY + 30);
    c.bezierCurveTo(174, 618, 232, 514, 336, 462 - surge * 0.48);
    c.bezierCurveTo(418, 422 - surge * 0.72, 488, 434 - surge * 0.72, crestX, crestY);
    // 经典圆弧内扣浪腹
    c.bezierCurveTo(458, 518 - surge * 0.18, 424, 600, 496, 670);
    // 接右半锅滚沸浪谷
    c.quadraticCurveTo(628, 622 - Math.sin(boilPhase) * 15, 768, 672 + Math.cos(boilPhase) * 13);
    c.quadraticCurveTo(898, 636 + Math.sin(boilPhase * 1.2) * 13, 1022, rimY + 6);
    c.lineTo(1022, rimY + 52);
    c.lineTo(182, rimY + 52);
    c.closePath();
  };

  woodblockShape(ctx, heroWave, PAL.prussian, 0);
  ctx.save();
  ctx.translate(REG_DX, REG_DY);
  heroWave(ctx);
  ctx.clip();
  // 浅蓝-普鲁士蓝-深蓝三层套色层次
  const wg = ctx.createLinearGradient(230, 420, 560, 740);
  wg.addColorStop(0, 'rgba(109, 155, 195, 0.80)');
  wg.addColorStop(0.30, 'rgba(53, 95, 140, 0.42)');
  wg.addColorStop(0.65, 'rgba(29, 53, 87, 0)');
  wg.addColorStop(1, 'rgba(18, 34, 56, 0.48)');
  ctx.fillStyle = wg;
  ctx.fillRect(160, 390, 880, 400);

  // 北斋招牌的流畅弯曲波筋（明暗交错的平行木刻水纹）
  for (let i = 0; i < 7; i++) {
    const off = i * 20;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(109, 155, 195, 0.78)' : 'rgba(244, 234, 210, 0.36)';
    ctx.lineWidth = i === 0 ? 5.8 : 3.0;
    ctx.beginPath();
    ctx.moveTo(190 + off * 0.5, rimY + 26);
    ctx.bezierCurveTo(
      228 + off * 0.82, 604 + off * 0.34,
      338 + off * 0.56, 484 + off * 0.52 - surge * 0.44,
      crestX - 10 - off * 0.36, crestY + 14 + off * 0.52,
    );
    ctx.stroke();
  }
  // 深墨蓝刀刻暗纹
  ctx.strokeStyle = 'rgba(14, 26, 46, 0.72)';
  ctx.lineWidth = 2.0;
  for (let i = 0; i < 4; i++) {
    const off = 12 + i * 25;
    ctx.beginPath();
    ctx.moveTo(208 + off * 0.5, rimY + 30);
    ctx.bezierCurveTo(254 + off * 0.78, 616 + off * 0.3, 358 + off * 0.48, 502 + off * 0.48 - surge * 0.4, crestX - 18 - off * 0.32, crestY + 30 + off * 0.48);
    ctx.stroke();
  }
  ctx.restore();
  woodblockShape(ctx, heroWave, null, 2.7, PAL.ink);

  // 沿整个主浪脊铺展的北斋锐利浪花爪！（连续 10 根大小参差钩爪 + 飞珠）
  const mainRidge = sampleBezier(
    [296, 492 - surge * 0.35],
    [372, 434 - surge * 0.65],
    [462, 430 - surge * 0.72],
    [crestX + 16, crestY + 16],
    10,
  );
  drawHokusaiClawRidge(ctx, mainRidge, {
    dir: 1,
    clawLen: 54,
    spread: 0.92 + tumbleBoost * 0.22 + Math.sin(tau * 2.4) * 0.06,
    thick: 20,
    seed: 1141,
    sprayCount: 15,
  });

  // --- 层 C：2.0 强拍溅起的英雄北斋弯卷浪花爪（1.42–3.05s，恰在 local = 2.0 绽放到极致！）---
  const splashEnv = splashEnvelope(tau);
  if (splashEnv > 0.01) {
    drawBeat2SplashWave(ctx, tau, splashEnv);
  }
}

/** 2.0 强拍溅浪包络：1.42 起势 → 2.00 恰达 1.0 峰值 → 3.05 舒缓落回 */
function splashEnvelope(tau) {
  if (tau < 1.42 || tau > 3.05) return 0;
  if (tau < 2.0) return smooth((tau - 1.42) / 0.58);
  return 1 - smooth((tau - 2.0) / 1.05);
}

/** 2.0 强拍：优雅弯卷的浮世绘溅浪 + 满冠锐利钩曲浪花爪！（不再是僵硬锥体） */
function drawBeat2SplashWave(ctx, tau, env) {
  const bx = 825, by = 718;
  const h = 232 * env;
  // 浪峰向左上方自然弯卷，呼应右侧面条入水冲力！
  const tipX = bx - 122 * env;
  const tipY = by - h;

  // 有机弯卷的普鲁士蓝水浪体（C 形浪弧，而非直立三角形）
  const splashBody = (c) => {
    c.beginPath();
    c.moveTo(bx - 135 * env, by + 18);
    // 左内腹：圆润上凹（与主大浪遥相呼应）
    c.bezierCurveTo(bx - 68 * env, by - h * 0.25, tipX + 46 * env, tipY + h * 0.42, tipX, tipY + 12 * env);
    // 右浪背：饱满向右上方拱起再回卷
    c.bezierCurveTo(tipX + 68 * env, tipY - 18 * env, bx + 46 * env, by - h * 0.58, bx + 86 * env, by + 18);
    c.closePath();
  };

  woodblockShape(ctx, splashBody, PAL.prussian, 0);
  ctx.save();
  ctx.translate(REG_DX, REG_DY);
  splashBody(ctx);
  ctx.clip();
  // 浪身浅蓝套色与流畅波筋
  const sg = ctx.createLinearGradient(bx + 60, by, tipX, tipY);
  sg.addColorStop(0, 'rgba(29, 53, 87, 0.2)');
  sg.addColorStop(0.55, 'rgba(109, 155, 195, 0.72)');
  sg.addColorStop(1, 'rgba(244, 234, 210, 0.45)');
  ctx.fillStyle = sg;
  ctx.fillRect(tipX - 60, tipY - 40, 320, 320);

  for (let i = 0; i < 4; i++) {
    const off = i * 16 * env;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(109, 155, 195, 0.82)' : 'rgba(244, 234, 210, 0.45)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(bx + 62 * env - off, by + 14);
    ctx.bezierCurveTo(bx + 34 * env - off, by - h * 0.52, tipX + 52 * env - off * 0.4, tipY + 10 * env + off * 0.4, tipX + 12 * env, tipY + 18 * env + off * 0.35);
    ctx.stroke();
  }
  ctx.restore();
  woodblockShape(ctx, splashBody, null, 2.5, PAL.ink);

  // 沿着弯卷浪脊盛开的锐利北斋浪花爪（向左上方张牙舞爪！）
  const splashRidge = sampleBezier(
    [bx + 44 * env, by - h * 0.42],
    [bx + 8 * env,  tipY - 8 * env],
    [tipX + 42 * env, tipY - 12 * env],
    [tipX - 8 * env, tipY + 18 * env],
    9,
  );
  drawHokusaiClawRidge(ctx, splashRidge, {
    dir: -1,
    clawLen: 52 * env,
    spread: 0.65 + 0.55 * env,
    thick: 18 * env,
    seed: 1152,
    sprayCount: 14,
  });

  // 飞溅出的弹道水花珠
  const r = rng(1153);
  const dt = Math.max(0, tau - 1.52);
  for (let i = 0; i < 14; i++) {
    const vx = -140 + (r() - 0.35) * 320;
    const vy = -(280 + r() * 260);
    const x = bx - 30 + (r() - 0.5) * 80 + vx * dt;
    const y = by - 55 + vy * dt + 0.5 * 580 * dt * dt;
    if (y > by + 8) continue;
    const rad = (2.2 + r() * 3.6) * env;
    const dp = (c) => { c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); };
    woodblockShape(ctx, dp, PAL.foam, 1.6, PAL.ink, 1.0, 0.8);
  }
}

// ---------- 前景锅内翻涌小浪（重绘为真实浮世绘重叠扇贝浪与小浪爪，告别鹅卵石！） ----------
function drawFrontBoilingRipple(ctx, tau) {
  const { cx, rimY, rx } = POT;
  const ph = tau * 3.6;

  // 第一排浅蓝涌浪
  const fWave = (c) => {
    c.beginPath();
    c.moveTo(cx - rx + 10, rimY + 55);
    c.lineTo(cx - rx + 12, rimY - 2);
    for (let i = 0; i <= 18; i++) {
      const u = i / 18;
      const x = (cx - rx + 12) + u * (rx * 2 - 24);
      const y = rimY + 10 + Math.sin(u * Math.PI) * 14
        + Math.sin(u * 13 + ph) * 12
        + Math.cos(u * 6 - ph * 0.85) * 7;
      c.lineTo(x, y);
    }
    c.lineTo(cx + rx - 10, rimY + 55);
    c.closePath();
  };
  woodblockShape(ctx, fWave, PAL.lightBlue, 2.3, PAL.ink);

  // 三朵交错的浮世绘小浪卷（带浅蓝波筋和钩曲浪白滚边）
  const wavelets = [
    { x: 315, dir: 1,  sc: 0.95, phOff: 0.2 },
    { x: 565, dir: -1, sc: 0.85, phOff: 2.1 },
    { x: 845, dir: -1, sc: 0.92, phOff: 4.0 },
  ];
  for (const wl of wavelets) {
    const wx = wl.x + Math.sin(ph * 0.7 + wl.phOff) * 20;
    const wy = rimY + 20 + Math.cos(ph + wl.phOff) * 6;
    const s = wl.sc, d = wl.dir;
    // 深蓝小浪峰
    const wBody = (c) => {
      c.beginPath();
      c.moveTo(wx - 72 * s, wy + 22);
      c.bezierCurveTo(wx - 35 * s, wy - 22 * s, wx + d * 18 * s, wy - 28 * s, wx + d * 42 * s, wy - 14 * s);
      c.bezierCurveTo(wx + d * 24 * s, wy - 2 * s, wx + 52 * s, wy + 8, wx + 78 * s, wy + 22);
      c.closePath();
    };
    woodblockShape(ctx, wBody, PAL.prussian, 2.0, PAL.ink, 1.5, 1.0);

    // 小浪峰顶端一簇精巧的勾爪浪白
    const crest = (c) => {
      c.beginPath();
      c.moveTo(wx - d * 22 * s, wy - 10 * s);
      c.quadraticCurveTo(wx + d * 4 * s, wy - 30 * s, wx + d * 28 * s, wy - 24 * s);
      c.quadraticCurveTo(wx + d * 42 * s, wy - 22 * s, wx + d * 48 * s, wy - 12 * s);
      c.quadraticCurveTo(wx + d * 34 * s, wy - 12 * s, wx + d * 38 * s, wy - 5 * s);
      c.quadraticCurveTo(wx + d * 16 * s, wy - 10 * s, wx - d * 22 * s, wy - 10 * s);
      c.closePath();
    };
    woodblockShape(ctx, crest, PAL.foam, 1.8, PAL.ink, 1.2, 0.9);
  }
}

// ---------- 浮世绘装饰性副卷云蒸汽（4–6s 呼应主卷云一同袅袅升起） ----------
function drawAmbientSteamCurls(ctx, tau) {
  const a = smooth(inv(3.3, 4.5, tau));
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = a * 0.78;
  const wisps = [
    { x0: 365, y0: 545, dx: 95,  dy: -195, ph: 0.4, sc: 0.75 },
    { x0: 825, y0: 595, dx: 150, dy: -225, ph: 1.9, sc: 0.68 },
  ];
  for (const w of wisps) {
    const drift = (tau - 3.3) * 22;
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const s = i / 16;
      const x = w.x0 + w.dx * s + Math.sin(s * 5.0 - tau * 2.0 + w.ph) * 20 * s;
      const y = w.y0 + w.dy * s - drift * s;
      pts.push([x, y]);
    }
    const poly = ribbonPolygon(pts, (s) => 17 * w.sc * Math.sin(Math.PI * s) * (1 + 0.25 * Math.sin(s * 18)));
    const path = (c) => polyPath(c, poly, true);
    woodblockShape(ctx, path, 'rgba(244, 234, 210, 0.88)', 1.7, 'rgba(29, 53, 87, 0.52)', 1.3, 0.9);
  }
  ctx.restore();
}

export default {
  id: 's11_ukiyoe',

  // 60fps 流畅镜头：强拍 2.0 溅浪轻推，段首/段尾 ±0.3s 严守 {zoom:1, cx:500, cy:500}
  camera(c) {
    const tau = c.local;
    if (tau <= 0.3 || tau >= 5.7) return { zoom: 1, cx: 500, cy: 500 };
    const env = smooth(inv(0.3, 1.0, tau)) * (1 - smooth(inv(5.0, 5.7, tau)));
    const splashZoom = 0.024 * pulse(tau, 2.0, 0.55);
    const zoom = 1 + (0.018 + splashZoom) * env;
    const cx = 500 + (12 * smooth(inv(3.8, 5.2, tau)) - 10 * smooth(inv(1.2, 2.5, tau))) * env;
    const cy = 500 + (14 * smooth(inv(1.0, 2.2, tau)) - 22 * smooth(inv(3.8, 5.2, tau))) * env;
    return { zoom, cx, cy };
  },

  draw(g, c) {
    const ctx = g.drawingContext;
    const tau = clamp(c.local, -0.3, 6.3);

    // 1. 静态木刻版画底图
    ctx.drawImage(bgLayer(), VIEW.x0, BG_Y0, VIEW.x1 - VIEW.x0, BG_H);

    // 2. 灶膛木刻火纹
    drawHearthFlames(ctx, tau);

    // 3. 大铁锅里翻滚的浮世绘普鲁士蓝大浪 + 2.0 强拍弯卷浪花爪
    drawBoilingGreatWave(ctx, tau);

    // 4. 4–6s 辅助淡卷云蒸汽
    drawAmbientSteamCurls(ctx, tau);
  },

  // 2.5–4s 面条在滚水浪里翻转变形（main 自动在段首/段尾 0.6s 混回 rig）
  shapeRibbon(rib, c) {
    const tau = clamp(c.local, 0, 6);
    const pts = rib.pts, n = pts.length;
    const tumble = win(tau, 1.9, 2.65) * (1 - win(tau, 3.8, 4.65));
    const floatW = win(tau, 3.9, 4.6) * (1 - win(tau, 5.1, 5.65));
    if (tumble < 0.005 && floatW < 0.005) return null;

    const out = pts.map((p, i) => {
      const u = i / (n - 1);
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const d = Math.hypot(dx, dy) || 1;
      const nx = -dy / d, ny = dx / d;

      const bell = Math.sin(Math.PI * u);
      // 滚水浪中翻转起伏波
      const waveOff = tumble * bell * (
        24 * Math.sin(u * 12.0 - tau * 6.8) +
        10 * Math.cos(u * 20.0 + tau * 4.8)
      );
      // 卷云蒸汽优雅飘摆
      const cloudOff = floatW * bell * 14 * Math.sin(u * 6.8 - tau * 3.0);
      const off = waveOff + cloudOff;
      return [p[0] + nx * off, p[1] + ny * off];
    });

    const wMod = rib.w * (1 + 0.14 * tumble * Math.sin(tau * 5.8) + 0.14 * floatW);
    return { pts: out, w: wMod };
  },

  // 面带画法：前段白里带黄宽面 + 木刻均匀墨线；4–6s 化为浮世绘条状卷云蒸汽（圆润云朵 + 鲜明云涡螺旋）
  drawRibbon(g, rib, c) {
    if (!rib.visible || rib.pts.length < 2) return;
    const ctx = g.drawingContext;
    const pts = rib.pts, n = pts.length, w = rib.w;
    const tau = clamp(c.local, -0.3, 6.3);

    // 从头部向尾部依次化为浮世绘卷云蒸汽
    const cloudAt = (u) => smooth(inv(3.35 + (1 - u) * 0.85, 4.25 + (1 - u) * 0.85, tau));
    const headCloud = cloudAt(1);
    const midCloud = cloudAt(0.5);

    const widthFn = (u) => {
      const cm = cloudAt(u);
      const endTaper = Math.min(1, u * 12 + 0.42, (1 - u) * 10 + 0.45);
      const noodleW = w * (0.92 + 0.08 * Math.sin(u * 14 - tau * 4)) * endTaper;
      // 浮世绘卷云：波浪状蓬松云朵鼓包，前端圆润收云头
      const puff = 1 + 0.36 * Math.sin(u * 24 - tau * 2.8) * Math.sin(Math.PI * u);
      const cloudW = w * 1.15 * puff * endTaper;
      return lerp(noodleW, cloudW, cm);
    };

    const poly = ribbonPolygon(pts, widthFn);

    // 1. 套色底色版（轻微错位 REG_DX, REG_DY）
    ctx.save();
    ctx.translate(REG_DX, REG_DY);
    polyPath(ctx, poly, true);
    const p0 = pts[0], p1 = pts[n - 1];
    const gr = ctx.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
    gr.addColorStop(0, rgba(mix(cNoodle, cFoam, cloudAt(0)), 0.98));
    gr.addColorStop(0.5, rgba(mix(cNoodle, cFoam, midCloud), 0.98));
    gr.addColorStop(1, rgba(mix(cNoodle, cFoam, headCloud), 0.97));
    ctx.fillStyle = gr;
    ctx.fill();

    // 下缘套色阴影带（面条为浅麦影，卷云为广重浅蓝 bokashi 云底）
    ctx.clip();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    polyPath(ctx, pts.map((p) => [p[0] + 3, p[1] + w * 0.28]));
    const shCol = mix(cNoodleShade, cLightBlue, midCloud);
    ctx.strokeStyle = rgba(shCol, lerp(0.56, 0.42, midCloud));
    ctx.lineWidth = w * 0.46;
    ctx.stroke();
    ctx.restore();

    // 2. 均匀木刻主版墨线勾边
    ctx.save();
    polyPath(ctx, poly, true);
    ctx.strokeStyle = rgba(mix(cInk, cPrussian, midCloud * 0.48), lerp(0.95, 0.88, midCloud));
    ctx.lineWidth = lerp(2.7, 2.3, midCloud);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();

    // 3. 面条段内部木刻折纹（表现宽面韧性与翻滚褶皱）
    if (midCloud < 0.85) {
      ctx.strokeStyle = rgba(cInk, 0.40 * (1 - midCloud));
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      for (let i = 4; i < n - 4; i += 6) {
        const u = i / (n - 1);
        if (cloudAt(u) > 0.65) continue;
        const a = pts[i - 1], b = pts[i + 1];
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const d = Math.hypot(dx, dy) || 1;
        const nx = -dy / d, ny = dx / d;
        const hw = widthFn(u) * 0.28;
        ctx.moveTo(pts[i][0] - nx * hw, pts[i][1] - ny * hw);
        ctx.lineTo(pts[i][0] + nx * hw * 0.65, pts[i][1] + ny * hw * 0.65);
      }
      ctx.stroke();
    }

    // 4. 浮世绘条状卷云蒸汽：鲜明圆润的江户云涡螺旋（雲渦）与云头！
    if (headCloud > 0.08) {
      for (let i = 8; i < n - 4; i += 9) {
        const u = i / (n - 1);
        const cm = cloudAt(u);
        if (cm < 0.14) continue;
        const a = pts[i - 1], b = pts[i + 1];
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const d = Math.hypot(dx, dy) || 1;
        const ang = Math.atan2(dy, dx);
        const nx = -dy / d, ny = dx / d;
        const side = (Math.floor(i / 9)) % 2 === 0 ? 1 : -1;
        const hw = widthFn(u) * 0.54;
        const cx0 = pts[i][0] + nx * hw * side;
        const cy0 = pts[i][1] + ny * hw * side;
        const rad = (10 + 7 * Math.sin(u * Math.PI)) * cm;

        ctx.save();
        ctx.translate(cx0, cy0);
        ctx.rotate(ang);
        // 浅蓝云底套色 + 浪白云朵主体
        ctx.fillStyle = rgba(cLightBlue, 0.35 * cm);
        ctx.beginPath(); ctx.arc(REG_DX + 2, REG_DY + 3, rad * 1.05, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = rgba(cFoam, 0.96 * cm);
        ctx.beginPath(); ctx.arc(REG_DX * 0.6, REG_DY * 0.6, rad, 0, Math.PI * 2); ctx.fill();
        // 鲜明江户螺旋墨线（雲渦）
        ctx.strokeStyle = rgba(mix(cInk, cPrussian, 0.42), 0.90 * cm);
        ctx.lineWidth = 2.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let k = 0; k <= 16; k++) {
          const t = k / 16;
          const sr = rad * (1.02 - t * 0.76);
          const sa = side * (t * Math.PI * 2.25);
          const sx = Math.cos(sa) * sr, sy = Math.sin(sa) * sr;
          if (k === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        ctx.restore();
      }

      // 云头圆润卷涡（消除尖嘴，优雅汇入 12 格 H11！）
      if (headCloud > 0.25) {
        const hp = pts[n - 1], hq = pts[n - 3];
        const hang = Math.atan2(hp[1] - hq[1], hp[0] - hq[0]);
        const rHead = w * 0.44 * headCloud;
        ctx.save();
        ctx.translate(hp[0], hp[1]);
        ctx.rotate(hang);
        ctx.fillStyle = rgba(cFoam, 0.96 * headCloud);
        ctx.beginPath(); ctx.arc(REG_DX * 0.5, REG_DY * 0.5, rHead, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = rgba(mix(cInk, cPrussian, 0.45), 0.88 * headCloud);
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.arc(0, 0, rHead, -Math.PI * 0.7, Math.PI * 0.95);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  },

  // 前景：锅内前排小浪 + 铸铁前锅沿 + 轻薄和纸木纹覆膜
  drawFront(g, c) {
    const ctx = g.drawingContext;
    const tau = clamp(c.local, -0.3, 6.3);

    drawFrontBoilingRipple(ctx, tau);
    ctx.drawImage(frontRimLayer(), VIEW.x0, BG_Y0, VIEW.x1 - VIEW.x0, BG_H);

    ctx.save();
    ctx.globalAlpha = 0.20;
    ctx.drawImage(grainOverlay(), VIEW.x0, BG_Y0, VIEW.x1 - VIEW.x0, BG_H);
    ctx.restore();
  },
};
