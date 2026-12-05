// 15 · 示波器 · Oscilloscope Art（89–95 s，local 0–6）
// 1950s 示波器 CRT（圆角墨绿荧光屏、暗绿刻度网格、扫描线、复古金属面板「BM-1」）。
// 89.000s 强拍硬切：与第 14 格共享同一 ladle(t) 与 bowl(t)，黑色剪影瞬间通电变成绿色发光矢量轮廓
// （附 2–3 帧旧剪影残影快速衰减 + 通电电弧/闪烁），卤汁流精准衔接 H14 (560,430) 浇入宽面；
// 93.0s 轻敲碗沿激起锐利示波器波峰（带确定性历史余辉），4–6s 波形线向右推出至 H15 (1250,520)。
import {
  VIEW, hash2, polyPath, ribbonPolygon, resample,
} from '../kit/kit.js';
import { smooth, smoother, clamp, lerp } from '../beat/beat.js';
import { bowl, ladle, steam } from '../rig/rig.js';
import { ladleGeometry, T_CUT, T_TAP } from '../rig/ladle.js';
import { bowlGeometry } from './lib/s14_shared.js';
import { CRT, W_VIEW, H_VIEW, roundRectPath, getScopeChassisCanvas } from './lib/s15_panel.js';

// ---------- 快速荧光矢量描边引擎（多层 lighter 辉光 + 亮芯，极低耗时且高度拟真） ----------
function glowStroke(ctx, pts, opts = {}) {
  if (!pts || pts.length < 2) return;
  const close = !!opts.close;
  const intensity = opts.intensity ?? 1.0; // 亮度等级（用于区分普通宽面与红卤覆盖后的高亮）
  const coreW = opts.width ?? 2.0;
  const alpha = opts.alpha ?? 1.0;
  const useShadow = !!opts.shadow;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';

  // 外层宽绿辉光
  ctx.strokeStyle = `rgba(42, 220, 118, ${clamp(0.18 * alpha * intensity, 0, 0.75)})`;
  ctx.lineWidth = coreW * 5.2;
  polyPath(ctx, pts, close);
  ctx.stroke();

  // 中层荧光绿 #58ff9a
  if (useShadow) {
    ctx.shadowColor = '#58ff9a';
    ctx.shadowBlur = opts.shadowBlur ?? 18;
  }
  ctx.strokeStyle = `rgba(88, 255, 154, ${clamp(0.55 * alpha * intensity, 0, 1)})`;
  ctx.lineWidth = coreW * 2.1;
  polyPath(ctx, pts, close);
  ctx.stroke();

  // 炽热亮芯 #d8ffe8
  ctx.shadowBlur = 0;
  const coreA = clamp((0.68 + 0.32 * intensity) * alpha, 0, 1);
  ctx.strokeStyle = intensity > 1.08
    ? `rgba(238, 255, 246, ${coreA})`
    : `rgba(216, 255, 232, ${coreA})`;
  ctx.lineWidth = coreW;
  polyPath(ctx, pts, close);
  ctx.stroke();
  ctx.restore();
}

/** 仅绘制单层淡绿余辉（用于确定性历史帧叠加，速度极快） */
function ghostStroke(ctx, pts, alpha, width = 2.6, close = false) {
  if (!pts || pts.length < 2 || alpha <= 0.008) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = `rgba(54, 232, 126, ${alpha})`;
  ctx.lineWidth = width;
  polyPath(ctx, pts, close);
  ctx.stroke();
  ctx.restore();
}

/** 绘制长柄勺在任意时刻的发光矢量轮廓（用于主帧与确定性历史余辉帧） */
function drawLadleVector(ctx, L, lg, opts = {}) {
  const isGhost = !!opts.ghost;
  const a = opts.alpha ?? 1;
  const intensity = opts.intensity ?? 1;

  if (isGhost) {
    ghostStroke(ctx, lg.handlePoly, a * 0.75, 2.4, true);
    ghostStroke(ctx, lg.cupOuter, a, 2.8, false);
    ghostStroke(ctx, lg.rimBack, a * 0.6, 2.0, false);
    ghostStroke(ctx, lg.rimFront, a * 0.85, 2.2, false);
    if (lg.streamPoly) ghostStroke(ctx, lg.streamPoly, a * 1.1, 3.0, true);
    return;
  }

  // 主帧：长柄、勺斗外轮廓、勺口前后沿、晃动液面、牛肉块与干辣椒、卤汁流
  glowStroke(ctx, lg.handlePoly, { width: 1.8, alpha: a * 0.88, intensity, close: true });
  // 长柄中心轴微弱构造线（增加 1950s 示波器矢量工程感）
  ghostStroke(ctx, lg.handleCenter, a * 0.24, 1.2, false);

  // 勺斗外轮廓与勺口
  glowStroke(ctx, lg.cupOuter, { width: 2.3, alpha: a, intensity: intensity * 1.05 });
  glowStroke(ctx, lg.rimBack, { width: 1.4, alpha: a * 0.58, intensity });
  glowStroke(ctx, lg.rimFront, { width: 2.1, alpha: a * 0.95, intensity });

  // 勺内牛肉块与干辣椒矢量轮廓
  for (const ch of lg.chunks) {
    glowStroke(ctx, ch, { width: 1.5, alpha: a * 0.78, intensity: intensity * 1.1, close: true });
  }
  // 勺内荧光液面波纹线（略亮，标示滚烫红卤）
  glowStroke(ctx, lg.meniscus, { width: 2.0, alpha: a * 0.92, intensity: intensity * 1.22 });

  // 倾倒中的荧光卤汁流（高亮度 + shadowBlur，视觉焦点！）
  if (lg.streamPoly && L.stream.length >= 2) {
    glowStroke(ctx, lg.streamPoly, {
      width: 2.1,
      alpha: a,
      intensity: intensity * 1.32,
      close: true,
      shadow: true,
      shadowBlur: 18,
    });
    // 流心高亮示波光束
    glowStroke(ctx, L.stream, {
      width: 1.7,
      alpha: a * 0.95,
      intensity: intensity * 1.4,
    });
  }
}

/** 89.000s 强拍硬切通电特效：2–3 帧旧剪影残影衰减 + 高压电弧/荧光闪烁 */
function drawElectrificationCut(ctx, local, L, lg, bg) {
  // 1. 前 3–4 帧（0.000..0.068s）：旧默片黑色剪影作为残影快速衰减
  if (local >= 0 && local < 0.072) {
    const ghostA = Math.pow(1 - local / 0.072, 1.5) * 0.62;
    ctx.save();
    ctx.globalAlpha = ghostA;
    // 略带默片暖灰残像底闪（仅前 2 帧，迅速消退为墨绿）
    if (local < 0.036) {
      const wallFlash = (1 - local / 0.036) * 0.24;
      ctx.fillStyle = `rgba(216, 210, 194, ${wallFlash})`;
      ctx.fillRect(CRT.x, CRT.y, CRT.w, CRT.h);
    }
    ctx.fillStyle = '#070907';
    polyPath(ctx, lg.handlePoly, true); ctx.fill();
    polyPath(ctx, lg.cupPoly, true); ctx.fill();
    for (const ch of lg.chunks) { polyPath(ctx, ch, true); ctx.fill(); }
    if (lg.streamPoly) { polyPath(ctx, lg.streamPoly, true); ctx.fill(); }
    polyPath(ctx, bg.fullSilhouette, true); ctx.fill();
    ctx.restore();
  }

  // 2. 通电瞬间的荧光激发闪耀与确定性高压电弧（0.000..0.15s，克制光斑以突出精准轮廓对齐！）
  if (local >= 0 && local < 0.15) {
    const surge = Math.exp(-local * 26);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // 紧致而锐利的绿白电离光晕（不淹没勺口和卤汁流线轮廓）
    const grd = ctx.createRadialGradient(
      L.lip[0], L.lip[1] + 18, 4,
      L.cupCenter[0] - 25, L.cupCenter[1] + 25, 195,
    );
    grd.addColorStop(0, `rgba(216, 255, 232, ${0.26 * surge})`);
    grd.addColorStop(0.45, `rgba(88, 255, 154, ${0.14 * surge})`);
    grd.addColorStop(1, 'rgba(88, 255, 154, 0)');
    ctx.fillStyle = grd;
    ctx.fillRect(CRT.x, CRT.y, CRT.w, CRT.h);

    // 确定性微电弧（围绕勺口、卤汁头部 H14、勺底与勺颈跳动，通电质感鲜明！）
    const q60 = Math.floor(local * 60);
    const anchors = [L.lip, L.streamTip, L.cupBottom, L.neck, L.cupCenter];
    ctx.strokeStyle = `rgba(220, 255, 238, ${0.92 * surge})`;
    ctx.lineWidth = 1.9;
    for (let a = 0; a < anchors.length; a++) {
      const p0 = anchors[a];
      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      let x = p0[0], y = p0[1];
      const baseAng = hash2(q60, a, 1501) * Math.PI * 2;
      for (let s = 1; s <= 5; s++) {
        const len = 11 + hash2(q60, a * 13 + s, 1511) * 15;
        const ang = baseAng + (hash2(q60, a * 19 + s, 1523) - 0.5) * 1.55;
        x += Math.cos(ang) * len;
        y += Math.sin(ang) * len;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** 绘制共享碗、碗内宽面（0–2s 普通荧光 → 2–3.5s 被更亮荧光卤汁覆盖）及落汤波纹 */
function drawBowlVector(ctx, bg, L, t, local, fadeEnv) {
  // 卤汁覆盖进度（1.0s 卤汁落入碗中 → 3.5s 全面浸透高亮）
  const coat = smooth(clamp((local - 1.05) / 2.35));

  // 1. 碗身外轮廓与圈足（精准对应 14 格的 bowlGeometry）
  glowStroke(ctx, bg.bodyCurve, { width: 2.1, alpha: 0.85 * fadeEnv, intensity: 0.92 });
  glowStroke(ctx, bg.footPoly, { width: 1.7, alpha: 0.72 * fadeEnv, intensity: 0.82, close: true });
  glowStroke(ctx, bg.rimBack, { width: 1.5, alpha: 0.56 * fadeEnv, intensity: 0.85 });

  // 2. 碗内宽板面与卤汁荧光覆盖（在碗口椭圆内裁剪）
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(bg.c[0], bg.c[1], bg.rx - 8, bg.ry - 4, 0, 0, Math.PI * 2);
  ctx.clip();

  // 卤汁液面覆盖辉光（用绿色亮度与扫描光带区分「红卤」）
  if (coat > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const be = bg.brothEllipse;
    const grd = ctx.createRadialGradient(522, be.cy, 12, be.cx, be.cy, be.rx);
    grd.addColorStop(0, `rgba(170, 255, 206, ${0.30 * coat * fadeEnv})`);
    grd.addColorStop(0.55, `rgba(88, 255, 154, ${0.18 * coat * fadeEnv})`);
    grd.addColorStop(1, `rgba(24, 140, 74, ${0.05 * coat * fadeEnv})`);
    ctx.fillStyle = grd;
    ctx.fillRect(bg.c[0] - bg.rx, bg.c[1] - bg.ry, bg.rx * 2, bg.ry * 2);

    // 卤汁光带水平扫描纹理（模拟示波器高密度电子束填充）
    ctx.strokeStyle = `rgba(120, 255, 178, ${0.14 * coat * fadeEnv})`;
    ctx.lineWidth = 1.2;
    for (let y = be.cy - be.ry; y <= be.cy + be.ry; y += 7) {
      const dy = (y - be.cy) / be.ry;
      if (Math.abs(dy) >= 1) continue;
      const half = be.rx * Math.sqrt(1 - dy * dy);
      const wave = Math.sin(y * 0.25 + t * 5) * 4;
      ctx.beginPath();
      ctx.moveTo(be.cx - half, y);
      ctx.quadraticCurveTo(be.cx, y + wave, be.cx + half, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 5 条宽板面矢量带（随卤汁浇入从平静荧光绿 → 炽亮白绿发光面带！）
  for (let i = 0; i < bg.noodleRibbons.length; i++) {
    const nr = bg.noodleRibbons[i];
    // 按距落点距离分批被卤汁浸亮
    const localCoat = smooth(clamp((coat * 1.35) - i * 0.12));
    const nInt = lerp(0.76, 1.36, localCoat);
    const poly = ribbonPolygon(nr.pts, (u) => nr.w * (0.76 + 0.24 * Math.sin(u * Math.PI)));
    // 宽面轮廓双边
    glowStroke(ctx, poly, { width: lerp(1.3, 1.9, localCoat), alpha: 0.78 * fadeEnv, intensity: nInt, close: true });
    // 面带中心亮筋线
    glowStroke(ctx, nr.pts, { width: lerp(1.1, 2.0, localCoat), alpha: 0.88 * fadeEnv, intensity: nInt * 1.08 });
  }

  // 卤汁落入碗中激起的同心椭圆荧光波纹（local ≈ 1.0..3.6）
  if (L.impact && L.impact.strength > 0.02) {
    const ix = L.impact.p[0];
    const iy = L.impact.p[1];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let r = 0; r < 4; r++) {
      const ph = (L.impact.tSinceHit * 1.45 + r * 0.25) % 1;
      const radX = 14 + ph * 195;
      const radY = 5 + ph * 56;
      const ra = Math.sin(ph * Math.PI) * (1 - ph * 0.5) * L.impact.strength * fadeEnv;
      if (ra <= 0.02) continue;
      // 波形略有高频抖动，像真正的示波器李萨茹波纹
      const ringPts = [];
      for (let k = 0; k <= 36; k++) {
        const th = (k / 36) * Math.PI * 2;
        const jit = 1 + Math.sin(th * 6 + t * 14 + r) * 0.035;
        ringPts.push([ix + Math.cos(th) * radX * jit, iy + Math.sin(th) * radY * jit]);
      }
      glowStroke(ctx, ringPts, { width: 1.6, alpha: ra * 0.9, intensity: 1.25, close: true });
    }
    ctx.restore();
  }
  ctx.restore(); // end bowl interior clip

  // 3. 碗口前沿（最前景，压在宽面上方）与内沿
  glowStroke(ctx, bg.rimFront, { width: 2.3, alpha: 0.95 * fadeEnv, intensity: lerp(0.95, 1.18, coat) });
  glowStroke(ctx, bg.rimInner, { width: 1.1, alpha: 0.34 * fadeEnv, intensity: 0.85, close: true });

  // 4. 卤汁溅起的小荧光水珠（确定性抛物线，带微余辉）
  if (L.impact && L.impact.strength > 0.1) {
    const ix = L.impact.p[0], iy = L.impact.p[1];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let d = 0; d < 6; d++) {
      const ph = (t * 2.1 + d * 0.17) % 1;
      const side = d % 2 === 0 ? 1 : -1;
      const vx = side * (26 + hash2(d, 7, 159) * 58);
      const vy = -(58 + hash2(d, 13, 163) * 55);
      const px = ix + vx * ph;
      const py = iy + vy * ph + 145 * ph * ph;
      const da = Math.sin(ph * Math.PI) * L.impact.strength * fadeEnv;
      if (da <= 0.02) continue;
      ctx.fillStyle = `rgba(216, 255, 232, ${da * 0.9})`;
      ctx.beginPath();
      ctx.arc(px, py, 2.4, 0, Math.PI * 2);
      ctx.fill();
      // 余辉拖尾
      const phPrev = Math.max(0, ph - 0.06);
      ctx.strokeStyle = `rgba(88, 255, 154, ${da * 0.55})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(ix + vx * phPrev, iy + vy * phPrev + 145 * phPrev * phPrev);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 5. 碗上升腾的微弱荧光矢量热气曲线
  const stLines = steam(t, [[bg.c[0] - 85, bg.c[1] - 34], [bg.c[0] + 65, bg.c[1] - 30]], 2, 165);
  for (const sl of stLines) {
    ghostStroke(ctx, sl.pts, sl.alpha * 0.16 * fadeEnv, 1.5, false);
  }
}

/**
 * 计算时刻 t 的示波器水平波形曲线（93.0s 勺子轻敲碗沿时弹起清晰锐利的尖峰！）。
 * 用于主波形（4–6s 向右推出至 H15）以及确定性历史余辉重算。
 */
function buildOscilloscopeWave(t, xStart, xEnd, baseY = 520, nPts = 120) {
  const dtTap = t - T_TAP; // 0 = 93.0s 轻敲强拍瞬间！
  // 尖峰包络：在 93.0s 瞬间跃起，随后以经典阻尼正弦衰减并向右传播
  const spikeEnv = dtTap >= -0.025
    ? smooth(clamp((dtTap + 0.025) / 0.032)) * Math.exp(-Math.max(0, dtTap) * 1.45)
    : 0;
  // 尖峰波包中心从敲击点 x=650 起向右推移（93.0 → 95.0 扫向右框外）
  const spikeX = 650 + Math.max(0, dtTap) * 285;
  const pts = [];
  for (let i = 0; i <= nPts; i++) {
    const u = i / nPts;
    const x = lerp(xStart, xEnd, u);
    // 细微底噪正弦（1950s 模拟示波器活信号呼吸）
    let y = baseY + Math.sin(x * 0.038 - t * 14) * 3.2;
    if (spikeEnv > 0.002) {
      const dx = x - spikeX;
      // 主锐利尖峰（窄高斯包络 + 高频阻尼振荡，一眼可读的示波器「嘀」波峰！）
      const mainPeak = Math.exp(-(dx * dx) / (2 * 24 * 24)) * Math.cos(dx * 0.085);
      // 紧随其后的次级阻尼振铃波纹（偏左尾随波）
      const ringMask = dx < 0 ? Math.exp(dx / 95) : Math.exp(-dx / 42);
      const ring = ringMask * Math.sin(dx * 0.16 - dtTap * 28) * 0.38;
      // 向上为主的锐利尖峰（高达 ~175 逻辑单位）
      y -= (mainPeak * 172 + ring * 95) * spikeEnv;
    }
    pts.push([x, y]);
  }
  return { pts, spikeEnv, spikeX };
}

/** 绘制仪器面板动态指示灯（电源绿灯 + 93.0s 轻敲触发闪烁灯） */
function drawPanelLamps(ctx, t, local) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 左侧电源指示灯 (-108, 665)：89.000 通电瞬间即刻亮起
  const pOn = 0.72 + 0.28 * smooth(clamp(local / 0.05));
  const pPulse = 0.92 + 0.08 * Math.sin(t * 9);
  const g1 = ctx.createRadialGradient(-108, 665, 2, -108, 665, 24);
  g1.addColorStop(0, `rgba(220, 255, 234, ${0.95 * pOn})`);
  g1.addColorStop(0.4, `rgba(88, 255, 154, ${0.65 * pOn * pPulse})`);
  g1.addColorStop(1, 'rgba(88, 255, 154, 0)');
  ctx.fillStyle = g1;
  ctx.beginPath(); ctx.arc(-108, 665, 24, 0, Math.PI * 2); ctx.fill();

  // 右侧触发灯 TRIG (1085, 588)：平素微亮，93.0s 轻敲瞬间强烈闪亮！
  const trigFlash = t >= T_TAP - 0.02 ? Math.exp(-Math.max(0, t - T_TAP) * 3.8) : 0;
  const trigLevel = 0.22 + 0.78 * trigFlash;
  const g2 = ctx.createRadialGradient(1085, 588, 2, 1085, 588, 22 + trigFlash * 16);
  g2.addColorStop(0, `rgba(232, 255, 240, ${trigLevel})`);
  g2.addColorStop(0.45, `rgba(88, 255, 154, ${0.68 * trigLevel})`);
  g2.addColorStop(1, 'rgba(88, 255, 154, 0)');
  ctx.fillStyle = g2;
  ctx.beginPath(); ctx.arc(1085, 588, 22 + trigFlash * 16, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

export default {
  id: 's15_scope',

  camera(c) {
    // 示波器稳坐实验台，且 89.0±0.5s 与 95.0±0.5s 必须严格为 {zoom:1, cx:500, cy:500}，
    // 保证 14→15 硬切与 15→16 过框零误差。
    const l = clamp(c.local, 0, 6);
    const mid = smooth(clamp((l - 0.8) / 1.0)) * (1 - smooth(clamp((l - 4.4) / 0.9)));
    return {
      zoom: 1 + mid * 0.012,
      cx: 500,
      cy: 500,
    };
  },

  shapeRibbon(rib, c) {
    const t = c.t;
    const l = clamp(c.local, 0, 6);
    // 3.1s 后将面带塑形为水平示波器基线 + 93.0s 锐利尖峰；5.4–6.0s main 自动平滑混回纯水平 H15 轨迹
    const waveBlend = smooth(clamp((l - 3.0) / 0.65));
    if (waveBlend <= 0.001) return null;

    const headX = Math.max(CRT.x + 80, rib.head.p[0]);
    const headY = lerp(520, rib.head.p[1], smooth(clamp((l - 4.8) / 0.7)));
    const xStart = Math.max(CRT.x + 14, headX - 900);
    const wv = buildOscilloscopeWave(t, xStart, headX, headY, rib.pts.length - 1);
    const pts = resample(wv.pts, rib.pts.length);
    return { pts, w: lerp(rib.w, 6, waveBlend * (1 - smooth(clamp((l - 5.1) / 0.6)))) };
  },

  draw(g, c) {
    const ctx = g.drawingContext;
    const t = c.t;
    const l = clamp(c.local, 0, 6);

    // 1. 静态仪器底盘 + CRT 墨绿荧光屏 + 暗绿网格 + 扫描线（缓存单次绘制）
    const chassis = getScopeChassisCanvas();
    ctx.drawImage(chassis, VIEW.x0, VIEW.y0, W_VIEW, H_VIEW);

    // 2. 面板动态指示灯（电源灯 + 93.0s 触发灯）
    drawPanelLamps(ctx, t, l);

    // 3. 共享几何（与 14 格同一时刻完全重合）
    const b = bowl(t);
    const bg = bowlGeometry(b, t);
    const L = ladle(t);
    const lg = ladleGeometry(L);

    // 4.2s 之后勺子与碗略微柔和退暗，把绝对视觉重心让给向右扫出的示波器主波形
    const sceneFade = lerp(1.0, 0.56, smooth(clamp((l - 4.35) / 1.15)));
    const ladleFade = lerp(1.0, 0.34, smooth(clamp((l - 4.25) / 1.15)));

    // 4. 在圆角 CRT 荧光屏内部绘制全部矢量示波图形
    ctx.save();
    roundRectPath(ctx, CRT.x, CRT.y, CRT.w, CRT.h, CRT.r);
    ctx.clip();

    // 4a. 89.000s 强拍硬切：2–3 帧旧默片剪影残影 + 通电电弧/闪烁
    drawElectrificationCut(ctx, l, L, lg, bg);

    // 4b. 碗、宽面、卤汁覆盖亮度变化、落汤同心荧光波纹与热气
    drawBowlVector(ctx, bg, L, t, l, sceneFade);

    // 4c. 长柄勺与卤汁流的确定性历史余辉（重算 t-0.017 / t-0.034 / t-0.060 / t-0.095，绝不读上一帧）
    const histDts = [0.095, 0.060, 0.034, 0.017];
    const histAlphas = [0.06, 0.12, 0.21, 0.34];
    for (let i = 0; i < histDts.length; i++) {
      const th = t - histDts[i];
      if (th < T_CUT) continue; // 89.0 之前属于默片，不画绿色历史余辉
      const Lh = ladle(th);
      const lgh = ladleGeometry(Lh);
      drawLadleVector(ctx, Lh, lgh, { ghost: true, alpha: histAlphas[i] * ladleFade });
    }

    // 4d. 当前时刻的长柄勺与卤汁流主矢量（89.000s 瞬间通电高亮）
    const cutBoost = 1 + 0.45 * Math.exp(-Math.max(0, l) * 14);
    drawLadleVector(ctx, L, lg, { alpha: ladleFade, intensity: cutBoost });

    // 4e. 93.0s（local=4.0）勺底轻敲碗沿的接触光点与涟漪
    if (t >= T_TAP - 0.04 && t < T_TAP + 0.55) {
      const dtTap = t - T_TAP;
      const flash = dtTap < 0
        ? smooth((dtTap + 0.04) / 0.04) * 0.5
        : Math.exp(-dtTap * 7.5);
      const [tx, ty] = L.tapPoint;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const grd = ctx.createRadialGradient(tx, ty, 2, tx, ty, 52 * (1 + Math.max(0, dtTap) * 2.5));
      grd.addColorStop(0, `rgba(240, 255, 248, ${0.95 * flash})`);
      grd.addColorStop(0.35, `rgba(88, 255, 154, ${0.55 * flash})`);
      grd.addColorStop(1, 'rgba(88, 255, 154, 0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(tx, ty, 52 * (1 + Math.max(0, dtTap) * 2.5), 0, Math.PI * 2);
      ctx.fill();

      // 敲击瞬间扩散的示波圆环
      if (dtTap >= 0) {
        const rr = 8 + dtTap * 160;
        ctx.strokeStyle = `rgba(180, 255, 214, ${0.8 * Math.exp(-dtTap * 5.5)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(tx, ty, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4f. 3.3–5.2s 屏幕全宽示波器辅助基线与 93.0s 尖峰的历史余辉层
    const baseVis = smooth(clamp((l - 3.25) / 0.45)) * (1 - smooth(clamp((l - 5.15) / 0.55)));
    if (baseVis > 0.01) {
      const waveHist = [0.095, 0.062, 0.036, 0.018];
      const waveA = [0.08, 0.16, 0.28, 0.42];
      for (let i = 0; i < waveHist.length; i++) {
        const th = t - waveHist[i];
        const wh = buildOscilloscopeWave(th, CRT.x + 10, CRT.x + CRT.w - 10, 520, 110);
        ghostStroke(ctx, wh.pts, waveA[i] * baseVis, 2.8, false);
      }
      // 实时满屏示波基线（4.0s 尖峰清晰锐利！）
      const wNow = buildOscilloscopeWave(t, CRT.x + 10, CRT.x + CRT.w - 10, 520, 120);
      glowStroke(ctx, wNow.pts, {
        width: 2.3,
        alpha: 0.92 * baseVis,
        intensity: 1.15 + wNow.spikeEnv * 0.45,
        shadow: true,
        shadowBlur: 18,
      });
    }

    ctx.restore(); // end CRT clip
  },

  drawRibbon(g, rib, c) {
    if (!rib.visible || rib.pts.length < 2) return;
    const ctx = g.drawingContext;
    const t = c.t;
    const l = clamp(c.local, 0, 6);

    // 1. 段首 0–0.6s：精准高亮 H14 (560,430) 处的荧光卤汁头部光点（与 drawLadleVector 完美叠加）
    const headPop = 1 - smooth(clamp((l - 0.15) / 0.55));
    if (headPop > 0.01) {
      const hp = rib.head.p;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.shadowColor = '#58ff9a';
      ctx.shadowBlur = 16;
      ctx.fillStyle = `rgba(216, 255, 232, ${0.9 * headPop})`;
      ctx.beginPath();
      ctx.arc(hp[0], hp[1], 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. 段后半 3.4–6.0s：绿色发光细线波形面带（2–3px 核心 + 辉光 + 电子束扫描亮点），向右推出交给 16 格 H15 (1250,520)！
    const waveOut = smooth(clamp((l - 3.35) / 0.55));
    if (waveOut > 0.01) {
      // 确定性余辉微移线（给高速推进的波形带出余辉拖尾）
      const pts = rib.pts;
      ghostStroke(ctx, pts.map(([x, y]) => [x - 10, y + 2]), 0.20 * waveOut, 3.2, false);
      ghostStroke(ctx, pts.map(([x, y]) => [x - 20, y - 1]), 0.10 * waveOut, 2.6, false);

      // 主发光波形线（2.5px 亮芯 + #58ff9a shadowBlur 辉光）
      glowStroke(ctx, pts, {
        width: 2.6,
        alpha: waveOut,
        intensity: 1.32,
        shadow: true,
        shadowBlur: 20,
      });

      // 示波器电子束扫描前端亮斑（跟随头部冲向 H15）
      const hp = rib.head.p;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const beam = ctx.createRadialGradient(hp[0], hp[1], 1, hp[0], hp[1], 24);
      beam.addColorStop(0, `rgba(244, 255, 248, ${0.98 * waveOut})`);
      beam.addColorStop(0.35, `rgba(88, 255, 154, ${0.62 * waveOut})`);
      beam.addColorStop(1, 'rgba(88, 255, 154, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.arc(hp[0], hp[1], 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  },

  drawFront(g, c) {
    const ctx = g.drawingContext;
    const t = c.t;

    // 极轻柔的 CRT 凸面玻璃高光反射（仅覆于屏幕内部，绝不遮挡向右推出框的波形面带）
    ctx.save();
    roundRectPath(ctx, CRT.x, CRT.y, CRT.w, CRT.h, CRT.r);
    ctx.clip();

    const glare = ctx.createLinearGradient(CRT.x + 20, CRT.y + 10, CRT.x + 360, CRT.y + 340);
    glare.addColorStop(0, 'rgba(216, 255, 232, 0.075)');
    glare.addColorStop(0.45, 'rgba(216, 255, 232, 0.02)');
    glare.addColorStop(1, 'rgba(216, 255, 232, 0)');
    ctx.fillStyle = glare;
    ctx.beginPath();
    ctx.ellipse(CRT.x + 210, CRT.y + 130, 290, 120, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // 极微弱 CRT 刷新扫描光带缓慢向下滚动（模拟 1950s 示波器阴极刷新感）
    const rollY = CRT.y + ((t * 140) % CRT.h);
    const bar = ctx.createLinearGradient(0, rollY - 26, 0, rollY + 26);
    bar.addColorStop(0, 'rgba(88, 255, 154, 0)');
    bar.addColorStop(0.5, 'rgba(88, 255, 154, 0.032)');
    bar.addColorStop(1, 'rgba(88, 255, 154, 0)');
    ctx.fillStyle = bar;
    ctx.fillRect(CRT.x, rollY - 26, CRT.w, 52);

    ctx.restore();
  },
};
