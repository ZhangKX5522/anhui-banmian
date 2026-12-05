// 07 · 玛雅抄本 · Maya Codex（全片 41–47 s，local 0–6）
// 0–1.5 s：手风琴折页踩拍（0.5 / 1.0 / 1.5）依次展开成小店菜单；
// 1.5–2 s：两栏出现一宽一细两条面带（宽面由 rig/shapeRibbon 表现，细面为场景副带）；
// 2–3.5 s：玛雅式食客手指在「宽」「细」之间加速犹豫（2.0 宽、2.5 细、3.0 宽、3.25 细…）；
// 3.5 s：落定「宽」并盖上红色手刷圆圈；4–6 s：宽面带向右延伸出框交给 08 格 H7 (1250, 500)。
import { VIEW, ribbonPolygon, polyPath, resample, vnoise, hex, rgba, rng } from '../kit/kit.js';
import { clamp, lerp, smooth, inv, easeOut, easeInOut, backOut, pulse, nudgeZoom, PANEL } from '../beat/beat.js';
import { PAL, PAGES, PAGE_Y0, PAGE_H, REG, tableLayer, codexPages, inkPoly } from './lib/s07_codex.js';

// ---------- 宽面带（C1 栏）与细面带（C2 栏）标准菜单造型 ----------
function menuCurvePts(x0, x1, yMid, ampY, n, phase = 0) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const x = lerp(x0, x1, u);
    // 典雅的 S 形抄本展示波浪，微带呼吸
    const wave = Math.sin(u * Math.PI * 2.1 - 0.35) * ampY * (0.85 + 0.15 * Math.sin(u * Math.PI));
    const breath = Math.sin(u * Math.PI * 3 + phase) * 3.5;
    pts.push([x, yMid + wave + breath]);
  }
  return pts;
}

// 玛雅抄本面带画法：粗黑轮廓 + 暖白平涂 + 细赭黄内筋（可选高光/淡出）
function drawMayaRibbon(ctx, pts, w, opts = {}) {
  if (!pts || pts.length < 2) return;
  const alpha = opts.alpha ?? 1;
  if (alpha <= 0.01) return;
  const n = pts.length;
  const outlineW = opts.outlineW ?? Math.max(3.2, Math.min(6.4, w * 0.24));
  const poly = ribbonPolygon(pts, (u) => {
    const endTaper = Math.min(1, u * 16 + 0.35, (1 - u) * 16 + 0.35);
    const j = 1 + 0.045 * (vnoise(u * 14, opts.seed || 7, 707) - 0.5);
    return w * endTaper * j;
  });

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 纸面极淡落影
  ctx.save();
  ctx.translate(3, 5);
  polyPath(ctx, poly, true);
  ctx.fillStyle = 'rgba(43,26,18,0.16)';
  ctx.fill();
  ctx.restore();

  // 粗黑轮廓（外描，保持平涂边缘饱满）
  polyPath(ctx, poly, true);
  ctx.fillStyle = opts.fill || PAL.noodle;
  ctx.fill();
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = outlineW;
  ctx.stroke();

  // 宽面内部增加一条极细的玛雅赭色中筋与端头装饰点
  if (w >= 16) {
    ctx.strokeStyle = rgba(hex(PAL.ochreDark), 0.38);
    ctx.lineWidth = Math.max(1.8, w * 0.09);
    polyPath(ctx, pts.slice(2, n - 2), false);
    ctx.stroke();
    // 边缘内高光（暖白）
    const hiPts = pts.slice(3, n - 3).map((p) => [p[0], p[1] - w * 0.22]);
    ctx.strokeStyle = 'rgba(255,252,242,0.55)';
    ctx.lineWidth = Math.max(1.4, w * 0.1);
    polyPath(ctx, hiPts, false);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- 折页翻开绘制（带真实透视、背面切换、折痕光影与桌面投影） ----------
function drawFoldedPage(ctx, frontCv, backCv, spec, openU) {
  // openU: 0 = 完全合拢（叠在折缝另一侧），1 = 完全平展
  if (openU <= 0.001) return;
  const ang = (1 - clamp(openU, 0, 1)) * Math.PI; // π → 0
  const cosA = Math.cos(ang); // -1 → +1
  const sinA = Math.sin(ang); // 0 → 1 → 0
  const showingFront = cosA >= 0;
  const scaleX = Math.max(0.012, Math.abs(cosA));
  // 翻起时的透视微斜（让手风琴折页有明显立体高度感）
  const skewY = -sinA * 0.075 * (spec.dir >= 0 ? 1 : -1);
  const liftY = -sinA * 10;

  ctx.save();
  // 投影落在桌面上
  const sxDir = showingFront ? spec.dir : -spec.dir;
  const projW = spec.w * scaleX;
  const shadowX = sxDir >= 0 ? spec.hinge : spec.hinge - projW;
  ctx.fillStyle = `rgba(14,7,3,${0.26 + 0.16 * sinA})`;
  ctx.fillRect(shadowX + 8, PAGE_Y0 + 12 + sinA * 10, projW, PAGE_H);

  // 变换到折缝原点
  ctx.translate(spec.hinge, PAGE_Y0 + liftY);
  // 方向：dir > 0 往右展，dir < 0 往左展
  if (spec.dir > 0) {
    // cosA < 0 时翻到折缝左侧（显示背面）；cosA >= 0 展到右侧（显示正面）
    ctx.transform(cosA, skewY, 0, 1, 0, 0);
    ctx.drawImage(showingFront ? frontCv : backCv, 0, 0, spec.w, PAGE_H);
  } else {
    // 左侧页（hinge=55, dir=-1）：未展开时叠在右侧（+x），展开后展到左侧（-x）
    ctx.transform(cosA, skewY, 0, 1, 0, 0);
    ctx.drawImage(showingFront ? frontCv : backCv, -spec.w, 0, spec.w, PAGE_H);
  }

  // 翻折时的受光/背光明暗变化
  const shade = showingFront ? (1 - cosA) * 0.28 : 0.18 + (1 - Math.abs(cosA)) * 0.24;
  if (shade > 0.01) {
    ctx.fillStyle = `rgba(38,22,12,${shade.toFixed(3)})`;
    ctx.fillRect(spec.dir > 0 ? 0 : -spec.w, 0, spec.w, PAGE_H);
  }
  // 折缝高亮纸棱
  if (sinA > 0.05) {
    ctx.fillStyle = `rgba(255,248,230,${(sinA * 0.35).toFixed(3)})`;
    ctx.fillRect(spec.dir > 0 ? 0 : -4, 0, 4, PAGE_H);
  }
  ctx.restore();
}

// 合拢时的书脊厚度与页边叠层（0–0.5 s 时增强立体手风琴质感）
function drawStackedThickness(ctx, xRight, layers) {
  if (layers <= 0.01) return;
  const thick = Math.round(layers * 18);
  if (thick < 1) return;
  ctx.save();
  // 阴影
  ctx.fillStyle = 'rgba(12,6,2,0.34)';
  ctx.fillRect(xRight + thick, PAGE_Y0 + 14, 14, PAGE_H);
  // 叠纸侧棱
  const gr = ctx.createLinearGradient(xRight, 0, xRight + thick, 0);
  gr.addColorStop(0, '#c6b08a');
  gr.addColorStop(0.5, '#e2d2b0');
  gr.addColorStop(1, '#9c825c');
  ctx.fillStyle = gr;
  ctx.fillRect(xRight, PAGE_Y0 + 3, thick, PAGE_H - 6);
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 1.4;
  for (let i = 1; i <= 3; i++) {
    const lx = xRight + (thick * i) / 4;
    ctx.beginPath(); ctx.moveTo(lx, PAGE_Y0 + 4); ctx.lineTo(lx, PAGE_Y0 + PAGE_H - 4); ctx.stroke();
  }
  ctx.restore();
}

// ---------- 3.5 s 红色手刷圆圈（圈中「宽」字符块） ----------
function drawRedStampCircle(ctx, tau) {
  if (tau < 3.48) return;
  const u = easeOut(inv(3.48, 3.74, tau), 2.4);
  const pop = 1 + 0.06 * pulse(tau, 3.50, 0.28);
  const cx = PAGES.C1.x0 + PAGES.C1.w / 2;
  const cy = PAGE_Y0 + (REG.r1Top + REG.r1Bot) / 2 + 2;
  const rx = 114 * pop, ry = 98 * pop;
  const totalAng = Math.PI * 2.18;
  const steps = Math.max(2, Math.floor(64 * u));

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // 主朱红刷笔圆环（微微超出 360° 形成手绘圈选收笔）
  for (const [lw, a, dr] of [[15, 0.24, 2.5], [10.5, 0.92, 0], [5.5, 0.55, -2.5]]) {
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const f = i / 64;
      const th = -Math.PI * 0.62 + f * totalAng;
      const wob = (vnoise(f * 8, dr + 5, 777) - 0.5) * 7;
      const rShift = (1 - f) * 5 + dr;
      const x = cx + Math.cos(th) * (rx + wob + rShift);
      const y = cy + Math.sin(th) * (ry + wob + rShift * 0.8);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = rgba(hex(PAL.red), a);
    ctx.lineWidth = lw;
    ctx.stroke();
  }
  // 几滴朱红飞墨点（在落定瞬间出现）
  if (u > 0.35) {
    const rr = rng(788);
    const dotA = clamp((u - 0.35) / 0.35);
    ctx.fillStyle = rgba(hex(PAL.red), 0.72 * dotA);
    for (let k = 0; k < 7; k++) {
      const a = rr() * Math.PI * 2;
      const d = 1.07 + rr() * 0.14;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, 2.2 + rr() * 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ---------- 玛雅式食客手指（粗轮廓 + 蓝玉赭金腕饰，2–3.5s 来回犹豫） ----------
function handState(tau) {
  // 1.72 之前未入画，4.35 之后离画
  if (tau < 1.70 || tau > 4.40) return null;
  const xWide = 275; // C1 「宽」正中
  const xThin = 715; // C2 「细」正中
  const yTap = 318;  // 指尖落在字符块正下方，绝不遮挡「宽」「细」文字

  // 入画与退画纵向位移
  const enterU = easeOut(inv(1.72, 2.00, tau), 2.5);
  const exitU = easeInOut(inv(3.84, 4.18, tau));
  let yOff = (1 - enterU) * 440 + exitU * 520;

  let x = xWide;
  let arcY = 0;
  let tap = 0;

  if (tau < 2.0) {
    x = lerp(xWide - 50, xWide, enterU);
  } else if (tau < 2.5) {
    // 2.0 宽 → 2.5 细
    const u = easeInOut(inv(2.14, 2.48, tau));
    x = lerp(xWide, xThin, u);
    arcY = -Math.sin(u * Math.PI) * 34;
    tap = pulse(tau, 2.00, 0.20);
  } else if (tau < 3.0) {
    // 2.5 细 → 3.0 宽
    const u = easeInOut(inv(2.64, 2.98, tau));
    x = lerp(xThin, xWide, u);
    arcY = -Math.sin(u * Math.PI) * 34;
    tap = pulse(tau, 2.50, 0.20);
  } else if (tau < 3.25) {
    // 3.0 宽 → 3.25 细（犹豫加速！）
    const u = easeInOut(inv(3.06, 3.24, tau));
    x = lerp(xWide, xThin, u);
    arcY = -Math.sin(u * Math.PI) * 26;
    tap = pulse(tau, 3.00, 0.16);
  } else if (tau < 3.40) {
    // 3.25 细 轻点后急促左右微晃犹豫
    const u = inv(3.25, 3.40, tau);
    x = lerp(xThin, 470, easeInOut(u)) + Math.sin(u * Math.PI * 2) * 36;
    arcY = -22 * Math.sin(u * Math.PI);
    tap = pulse(tau, 3.25, 0.12);
  } else if (tau < 3.50) {
    // 3.40 → 3.50 果断落定「宽」
    const u = easeOut(inv(3.40, 3.50, tau), 2.2);
    x = lerp(470, xWide, u);
    arcY = -Math.sin(u * Math.PI) * 20;
  } else {
    // 3.50 落定拍下 + 轻微按压回弹
    x = xWide;
    tap = 1.35 * pulse(tau, 3.50, 0.26);
  }

  // 倾斜角随水平位置略转（手臂根部在画面下方居中）
  const tilt = (x - 495) * 0.00085;
  const y = yTap + yOff + arcY + tap * 14;
  return { x, y, tilt, tap, alpha: clamp(enterU * (1 - exitU) * 1.4) };
}

function drawMayaHand(ctx, st) {
  if (!st || st.alpha <= 0.01) return;
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate(st.tilt);
  ctx.scale(0.86, 0.86);
  ctx.globalAlpha *= st.alpha;
  // 原点 (0,0) = 食指指尖

  // 柔和投在抄本上的阴影
  ctx.save();
  ctx.translate(10, 14);
  ctx.fillStyle = 'rgba(26,14,7,0.22)';
  ctx.beginPath();
  ctx.ellipse(2, 165, 58, 120, 0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 1. 小臂（充分延伸至画面底部之外，不出现悬空断臂）
  inkPoly(ctx, [
    [-40, 268], [44, 268], [76, 920], [-72, 920],
  ], PAL.skin, PAL.ink, 5.2, 790, 1.2);
  // 小臂暗部平涂（玛雅双阶设色）
  ctx.fillStyle = PAL.skinShade;
  ctx.beginPath();
  ctx.moveTo(14, 272); ctx.lineTo(42, 272); ctx.lineTo(70, 910); ctx.lineTo(20, 910); ctx.closePath();
  ctx.fill();

  // 2. 玛雅蓝玉与赭金串珠护腕
  inkPoly(ctx, [[-48, 224], [52, 224], [56, 274], [-52, 274]], PAL.blue, PAL.ink, 4.8, 791, 1.0);
  inkPoly(ctx, [[-48, 240], [52, 240], [54, 258], [-50, 258]], PAL.red, PAL.ink, 2.8, 792, 0.7);
  for (let i = -2; i <= 2; i++) {
    ctx.fillStyle = PAL.ochreLight; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(i * 20 + 2, 249, 7, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // 3. 手掌与伸直的食指（经典德累斯顿抄本修长手势，粗黑轮廓）
  const palm = [
    [-11, 8], [-4, -2], [8, -2], [15, 10], // 食指指尖
    [18, 92],                               // 食指根
    [48, 106], [62, 142], [58, 198], [44, 226], // 尺侧（蜷曲三指）
    [-42, 226], [-54, 194], [-50, 148],     // 桡侧手掌
    [-34, 118], [-15, 96],                  // 食指左侧
  ];
  inkPoly(ctx, palm, PAL.skin, PAL.ink, 5.2, 793, 1.1);

  // 4. 蜷曲的中指、无名指、小指（玛雅式分段弧线）
  for (let i = 0; i < 3; i++) {
    const fx = 22 + i * 13, fy = 104 + i * 13;
    inkPoly(ctx, [
      [fx - 10, fy], [fx + 10, fy + 2], [fx + 12, fy + 44], [fx - 10, fy + 46],
    ], i === 2 ? PAL.skinShade : PAL.skin, PAL.ink, 4.2, 794 + i, 0.8);
    // 蜷指关节折线
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(fx - 7, fy + 22); ctx.lineTo(fx + 8, fy + 22); ctx.stroke();
  }

  // 5. 拇指（从左侧扣向掌心，经典玛雅手势特征）
  inkPoly(ctx, [
    [-46, 174], [-64, 144], [-58, 114], [-34, 108], [-16, 126], [-24, 152], [-18, 178],
  ], PAL.skin, PAL.ink, 4.8, 798, 1.0);
  // 拇指指甲
  ctx.fillStyle = PAL.paperLight; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(-34, 120, 9, 6.5, -0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // 6. 食指指甲与指节纹
  ctx.fillStyle = PAL.paperLight; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(2, 16, 8.5, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-9, 54); ctx.quadraticCurveTo(2, 50, 12, 54);
  ctx.moveTo(-11, 86); ctx.quadraticCurveTo(2, 82, 14, 86);
  ctx.stroke();

  // 轻敲拍点时的微弱玛雅圆波提示（2.0 / 2.5 / 3.0 / 3.25 / 3.5）
  if (st.tap > 0.12) {
    ctx.strokeStyle = rgba(hex(PAL.red), st.tap * 0.55);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(2, -4, 12 + (1 - st.tap) * 26, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- 场景导出 ----------
export default {
  id: 's07_maya',

  camera(c) {
    const L = clamp(c.local, 0, PANEL);
    // 3.5 s 落定「宽」盖红圈时郑重轻推一点，段首尾 ±0.3 s 严格回到 1
    const base = nudgeZoom(L, PANEL, 0.022);
    const pick = 0.028 * easeOut(inv(3.46, 3.74, L), 2.5) * (1 - easeInOut(inv(4.3, 5.4, L)));
    const cx = 500 - 38 * (pick / 0.028);
    const cy = 500 - 24 * (pick / 0.028);
    if (c.local < 0.3 || c.local > 5.7) return { zoom: 1, cx: 500, cy: 500 };
    return { zoom: base + pick, cx, cy };
  },

  draw(g, c) {
    const ctx = g.drawingContext;
    const tau = clamp(c.local, -0.3, 6.3);
    // 1. 背景：博物馆深色编织苇席展台（画满左右延展区）
    ctx.drawImage(tableLayer(), VIEW.x0, VIEW.y0, VIEW.x1 - VIEW.x0, VIEW.y1 - VIEW.y0);

    const pgs = codexPages();
    // 2. 四折页手风琴展开（0.5 翻开 C2、1.0 翻开 L、1.5 翻开 R）
    const uC2 = backOut(inv(0.46, 0.92, tau), 1.15);
    const uL  = backOut(inv(0.96, 1.42, tau), 1.15);
    const uR  = backOut(inv(1.46, 1.92, tau), 1.15);

    // 主锚页 C1（始终平展在画面中左，作为展开起点；未展开前右侧显示折叠纸厚）
    ctx.save();
    ctx.fillStyle = 'rgba(12,6,2,0.34)';
    ctx.fillRect(PAGES.C1.x0 + 8, PAGE_Y0 + 12, PAGES.C1.w, PAGE_H);
    ctx.drawImage(pgs.C1, PAGES.C1.x0, PAGE_Y0, PAGES.C1.w, PAGE_H);
    ctx.restore();

    // 未完全展开前，C1 右边显示手风琴书叠厚度
    const remainStack = clamp(1 - inv(0.46, 0.72, tau));
    drawStackedThickness(ctx, PAGES.C1.x1, remainStack);

    // 依次翻开各页（注意遮挡顺序：先画已平展外页，正在翻越 90° 的页盖在上方）
    if (uL > 0.001) drawFoldedPage(ctx, pgs.L, pgs.back, PAGES.L, clamp(uL, 0, 1));
    if (uC2 > 0.001) drawFoldedPage(ctx, pgs.C2, pgs.back, PAGES.C2, clamp(uC2, 0, 1));
    if (uR > 0.001) drawFoldedPage(ctx, pgs.R, pgs.back, PAGES.R, clamp(uR, 0, 1));

    // 展平后沿三条真实折缝叠加一道极细的立体折痕线
    const drawCreaseLine = (x, vis) => {
      if (vis < 0.7) return;
      const a = smooth((vis - 0.7) / 0.3);
      ctx.save();
      ctx.strokeStyle = `rgba(54,34,18,${(0.32 * a).toFixed(3)})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.moveTo(x, PAGE_Y0 + 2); ctx.lineTo(x, PAGE_Y0 + PAGE_H - 2); ctx.stroke();
      ctx.strokeStyle = `rgba(255,248,232,${(0.28 * a).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x + 2, PAGE_Y0 + 2); ctx.lineTo(x + 2, PAGE_Y0 + PAGE_H - 2); ctx.stroke();
      ctx.restore();
    };
    drawCreaseLine(PAGES.C2.hinge, uC2);
    drawCreaseLine(PAGES.L.hinge, uL);
    drawCreaseLine(PAGES.R.hinge, uR);

    // 3. 宽面带离开 C1 后，在 C1 中栏留下一道淡红墨印（菜单原图不至于空掉）
    if (tau > 3.95) {
      const ghostA = smooth(inv(3.95, 4.45, tau)) * 0.24;
      const gPts = menuCurvePts(PAGES.C1.x0 + 54, PAGES.C1.x1 - 54, PAGE_Y0 + 432, 62, 48, 0);
      drawMayaRibbon(ctx, gPts, 34, { alpha: ghostA, fill: PAL.paperLight, outlineW: 3.0, seed: 3 });
    }

    // 4. 1.5–2.0 s 在右栏（C2「细」）出现场景副带：极细面带（与宽面带形成鲜明对照）
    if (tau > 1.48) {
      const grow = easeOut(inv(1.50, 2.00, tau), 2.2);
      const fullThin = menuCurvePts(PAGES.C2.x0 + 58, PAGES.C2.x1 - 58, PAGE_Y0 + 432, 62, 56, tau * 1.6);
      const keep = Math.max(2, Math.round(fullThin.length * grow));
      const thinPts = fullThin.slice(0, keep);
      // 当 3.5 s 选中「宽」后，细面略微退居配角但依然清晰可见
      const dim = 1 - 0.25 * smooth(inv(3.55, 4.10, tau));
      // 2.5 / 3.25 手指点到「细」栏时，细面轻颤一下
      const wiggle = pulse(tau, 2.50, 0.22) + pulse(tau, 3.25, 0.18);
      drawMayaRibbon(ctx, thinPts, 9 + wiggle * 1.4, { alpha: dim, outlineW: 3.0, seed: 19 });
    }

    // 5. 3.5 s 落定「宽」时盖上红色手刷圆圈
    drawRedStampCircle(ctx, tau);
  },

  shapeRibbon(rib, c) {
    const tau = clamp(c.local, 0, 6);
    const n = rib.pts.length;
    // 菜单宽面造型：稳踞 C1 中栏（1.5–4.0 s）
    const menuPts = menuCurvePts(PAGES.C1.x0 + 54, PAGES.C1.x1 - 54, PAGE_Y0 + 432, 62, n, tau * 1.4);

    // 0.0–1.5 s：从 rig 轨迹顺滑汇入 C1 中栏菜单宽面
    // 1.5–4.0 s：宽面带在 C1 栏中饱满展示（2.0 / 3.0 / 3.5 被手指点到时微弹）
    // 4.0–5.3 s：宽面带向右展开、平顺汇回无折返的单条 rig 轨迹出框至 H7 (1250, 500)
    const settleIn = easeInOut(inv(0.75, 1.85, tau));
    const leaveOut = easeInOut(inv(3.96, 5.15, tau));
    const holdW = settleIn * (1 - leaveOut);

    if (holdW <= 0.001) return null;

    const pts = rib.pts.map((rp, i) => [
      lerp(rp[0], menuPts[i][0], holdW),
      lerp(rp[1], menuPts[i][1], holdW),
    ]);
    // 宽面展示时加宽到 40，点中「宽」拍点微弹
    const widePop = pulse(tau, 2.00, 0.22) + pulse(tau, 3.00, 0.20) + 1.5 * pulse(tau, 3.50, 0.30);
    const w = lerp(rib.w, 40 + widePop * 4.5, holdW);
    return { pts, w };
  },

  drawRibbon(g, rib, c) {
    if (!rib.visible || rib.pts.length < 2) return;
    const ctx = g.drawingContext;
    drawMayaRibbon(ctx, rib.pts, rib.w, { alpha: 1, seed: 7 });
  },

  drawFront(g, c) {
    const ctx = g.drawingContext;
    const tau = clamp(c.local, -0.3, 6.3);
    // 玛雅式食客手指在最前景，压过折页与面带
    const st = handState(tau);
    if (st) drawMayaHand(ctx, st);
  },
};
