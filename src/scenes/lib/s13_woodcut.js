// s13 德国表现主义电影与木刻版画：倾斜布景、尖锐斜光束、锯齿阴影、木刻刀痕、碗与锅底图（确定性缓存）。
import { VIEW, LS, BLEED_X, rng, hash2, vnoise, hex, rgba, cached, makeCanvas } from '../../kit/kit.js';

export const PAL = {
  purple: '#3a2b3c',
  purpleDeep: '#241928',
  purpleLight: '#564159',
  black: '#111015',
  yellow: '#e9d58a',
  yellowDim: '#b8a562',
  green: '#8a9a5a',
  greenDark: '#556135',
  blood: '#a3243a',
  white: '#e9e2c9',
};

export const BG_Y0 = -60, BG_H = 1140;

// 场景核心几何常量（供 s13_expr.js 共用）
export const BOWL = { cx: 560, cy: 742, rx: 218, ry: 62, tilt: -0.105 };
export const POT_RIGHT = { cx: 1095, cy: 618, rx: 215, ry: 74, tilt: 0.14 };
export const CLOCK_SHADOW = { cx: 185, cy: 278, rx: 148, ry: 175, tilt: -0.24 };

/** 木刻刀痕辅助：沿方向刻出尖锐菱形/楔形刀口（白刻或黑刻） */
export function woodcutGouge(ctx, x, y, len, wid, ang, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-len * 0.5, 0);
  ctx.lineTo(-len * 0.12, -wid * 0.5);
  ctx.lineTo(len * 0.5, 0);
  ctx.lineTo(-len * 0.12, wid * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** 表现主义折线锯齿阴影多边形 */
export function drawJaggedPoly(ctx, pts, fill, stroke = null, strokeW = 3) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeW;
    ctx.lineJoin = 'miter';
    ctx.stroke();
  }
}

// ---------- 1. 静态表现主义厨房倾斜布景 + 木刻肌理 + 倾斜桌台 + 右侧煮锅 + 碗身后壁 ----------
export function exprBgLayer() {
  return cached('s13:bg', () => {
    const W = 1920, H = Math.ceil(BG_H * LS);
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');
    const r = rng(1301);

    // 深炭黑基底
    ctx.fillStyle = PAL.black;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.setTransform(LS, 0, 0, LS, BLEED_X * LS, -BG_Y0 * LS);

    // --- A. 扭曲倾斜的《卡里加利》式墙面分块（暗紫、深黑、病绿高反差斜墙） ---
    // 左歪斜后墙（暗紫）
    drawJaggedPoly(ctx, [
      [VIEW.x0 - 40, -60], [520, -60], [345, 720], [VIEW.x0 - 40, 860],
    ], PAL.purple);

    // 中央深暗倾斜壁龛（深暗紫）
    drawJaggedPoly(ctx, [
      [520, -60], [1045, -60], [875, 690], [345, 720],
    ], PAL.purpleDeep);

    // 右歪斜墙面（暗紫混病绿）
    drawJaggedPoly(ctx, [
      [1045, -60], [VIEW.x1 + 40, -60], [VIEW.x1 + 40, 740], [875, 690],
    ], '#2c2233');

    // 右上尖锐畸形高窗（苍黄与冷白刺眼光口，斜光束源头！）
    const winPts = [[1040, -15], [1345, -45], [1285, 225], [975, 192]];
    drawJaggedPoly(ctx, winPts, PAL.yellow, PAL.black, 12);
    // 歪斜十字窗棂（炭黑粗框）
    ctx.strokeStyle = PAL.black;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(1185, -35); ctx.lineTo(1118, 215);
    ctx.moveTo(1008, 92); ctx.lineTo(1320, 74);
    ctx.stroke();

    // --- B. 极具表现主义张力的尖锐斜光束（由右上高窗斜劈向中下方碗与左墙！） ---
    // 主光束（苍黄病绿光锥）
    ctx.save();
    drawJaggedPoly(ctx, [
      [975, 192], [1285, 225], [760, 865], [170, 960], [360, 560],
    ], 'rgba(233, 213, 138, 0.24)');
    // 核心锋利冷白斜光柱（切过漏勺与碗的悬疑舞台聚光！）
    drawJaggedPoly(ctx, [
      [1045, 195], [1210, 218], [675, 815], [395, 845],
    ], 'rgba(233, 226, 201, 0.26)');
    // 左墙高反差苍黄/病绿受光多边形（托出歪斜的钟影！）
    drawJaggedPoly(ctx, [
      [-150, 70], [450, 12], [355, 515], [-210, 620],
    ], 'rgba(138, 154, 90, 0.34)');
    drawJaggedPoly(ctx, [
      [-40, 110], [410, 58], [320, 485], [-90, 535],
    ], 'rgba(233, 213, 138, 0.36)');
    ctx.restore();

    // --- C. 锯齿状表现主义墙角阴影（《卡里加利》招牌尖牙暗影） ---
    // 左上角锯齿阴影
    drawJaggedPoly(ctx, [
      [VIEW.x0 - 40, -60], [285, -60], [115, 78], [195, 108], [30, 215], [105, 248], [-115, 385], [VIEW.x0 - 40, 420],
    ], PAL.black);

    // 墙面中缝垂直锯齿裂影（分隔左右墙面，增强神经质张力）
    drawJaggedPoly(ctx, [
      [485, -60], [565, -60], [468, 125], [538, 162], [428, 340], [492, 382], [372, 620], [322, 610], [435, 368], [378, 330], [478, 148], [418, 115],
    ], PAL.black);

    // 墙上挂着的歪斜厨刀与勺架投影（深黑剪影，增强诡异厨房氛围）
    drawJaggedPoly(ctx, [
      [665, 110], [875, 65], [870, 90], [662, 136],
    ], PAL.black);
    // 锯齿状挂钩与歪斜菜刀影
    drawJaggedPoly(ctx, [
      [720, 118], [735, 114], [748, 225], [692, 238], [705, 168],
    ], PAL.black);
    drawJaggedPoly(ctx, [
      [808, 96], [824, 92], [848, 265], [818, 272], [798, 178],
    ], PAL.black);

    // --- D. 木刻版画粗犷刀痕（大面积黑底白刻与亮面黑刻排线，奠定木刻版画质感） ---
    // 暗紫墙面上的苍黄/冷白斜向木刻刀痕
    for (let i = 0; i < 310; i++) {
      const gx = VIEW.x0 + r() * (VIEW.x1 - VIEW.x0);
      const gy = -30 + r() * 720;
      const inLight = gx > 350 && gx < 1080 && gy > 120 && gy < 680;
      const ang = -0.68 + (r() - 0.5) * 0.24 + (gx < 420 ? 0.35 : 0);
      const len = 24 + r() * 68;
      const wid = 2.0 + r() * 3.8;
      const col = inLight
        ? (r() < 0.55 ? 'rgba(17, 16, 21, 0.52)' : 'rgba(233, 226, 201, 0.38)')
        : (r() < 0.65 ? 'rgba(233, 213, 138, 0.16)' : 'rgba(138, 154, 90, 0.22)');
      woodcutGouge(ctx, gx, gy, len, wid, ang, col);
    }

    // 放射状尖锐木刻排线（从右上高窗劈下）
    for (let i = 0; i < 48; i++) {
      const u = i / 47;
      const x0 = 960 + u * 350;
      const y0 = 180 + u * 45;
      const len = 180 + r() * 520;
      const ang = 2.26 + (u - 0.5) * 0.24;
      const col = i % 3 === 0 ? 'rgba(233, 226, 201, 0.24)' : 'rgba(17, 16, 21, 0.38)';
      woodcutGouge(ctx, x0 + Math.cos(ang) * len * 0.45, y0 + Math.sin(ang) * len * 0.45, len * 0.65, 2.2 + r() * 2.5, ang, col);
    }

    // --- E. 剧烈倾斜的前景厨房台面与锯齿阴影（避开右下风格卡区，右下保持安静炭黑） ---
    // 斜向透视台面（从左高 y=715 向右急斜到 y=645 再跌落）
    drawJaggedPoly(ctx, [
      [VIEW.x0 - 40, 745], [220, 675], [890, 620], [VIEW.x1 + 40, 680],
      [VIEW.x1 + 40, 1080], [VIEW.x0 - 40, 1080],
    ], PAL.black);

    // 台面受光病绿/暗紫木刻棱面（仅在中左区，右下保持深黑安静）
    drawJaggedPoly(ctx, [
      [VIEW.x0 - 40, 755], [218, 684], [870, 632], [935, 785], [755, 868], [160, 920], [VIEW.x0 - 40, 895],
    ], PAL.greenDark, PAL.black, 6);

    // 台面中央冷白/苍黄斜光切片（承托主角大碗！）
    drawJaggedPoly(ctx, [
      [255, 690], [830, 640], [860, 795], [205, 872],
    ], PAL.green);
    drawJaggedPoly(ctx, [
      [345, 682], [755, 648], [762, 815], [295, 858],
    ], 'rgba(233, 213, 138, 0.52)');

    // 台面锯齿木刻明暗刀痕
    for (let i = 0; i < 110; i++) {
      const gx = -320 + r() * 1240;
      const gy = 655 + r() * 245;
      if (gx > 920 && gy > 800) continue; // 右下风格卡区安静
      const ang = -0.10 + (r() - 0.5) * 0.16;
      const col = r() < 0.55 ? 'rgba(17, 16, 21, 0.65)' : 'rgba(233, 226, 201, 0.28)';
      woodcutGouge(ctx, gx, gy, 32 + r() * 64, 2.5 + r() * 3.5, ang, col);
    }

    // 大碗向左下方拉长的夸张锯齿状投影！
    drawJaggedPoly(ctx, [
      [348, 762], [680, 825], [475, 925], [352, 890], [185, 975], [95, 925], [-65, 995], [-165, 895], [160, 815],
    ], PAL.black);

    // --- F. 右侧斜置煮锅木刻剪影（0–1.5s 漏勺从此锅中捞起宽面！） ---
    drawStaticRightPot(ctx, r);

    // --- G. 下方主角大碗（后壁与碗身底座；前碗沿在 drawFront 中画，让宽面与水滴落入碗内） ---
    drawStaticBowlBody(ctx, r);

    ctx.restore();
    return cv;
  });
}

function drawStaticRightPot(ctx, r) {
  const { cx, cy, rx, ry, tilt } = POT_RIGHT;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);

  // 尖锐表现主义多边形铁锅身
  drawJaggedPoly(ctx, [
    [-rx, 0], [-rx * 0.90, 148], [-rx * 0.45, 198], [rx * 0.52, 192], [rx * 0.94, 135], [rx, 0],
  ], PAL.black, PAL.black, 6);

  // 锅身受光面（左侧被高窗斜光照出苍黄/病绿木刻棱面）
  drawJaggedPoly(ctx, [
    [-rx * 0.96, 8], [-rx * 0.25, 36], [-rx * 0.38, 178], [-rx * 0.85, 142],
  ], PAL.purpleLight);
  for (let i = 0; i < 24; i++) {
    woodcutGouge(ctx, -rx * (0.35 + r() * 0.55), 25 + r() * 135, 36 + r() * 28, 3.2, 1.35 + (r() - 0.5) * 0.2,
      i % 2 ? PAL.yellow : PAL.black);
  }

  // 锅口椭圆（暗紫沸水深渊 + 冷白粗刻锅沿）
  ctx.fillStyle = PAL.purpleDeep;
  ctx.strokeStyle = PAL.black;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 锅沿锋利冷白受光边
  ctx.strokeStyle = PAL.white;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, -2, rx - 4, ry - 4, 0, Math.PI * 0.95, Math.PI * 1.88);
  ctx.stroke();

  // 锅内木刻水波刻纹
  ctx.strokeStyle = PAL.green;
  ctx.lineWidth = 3.2;
  for (let k = -2; k <= 2; k++) {
    ctx.beginPath();
    ctx.moveTo(-rx * 0.72, k * 14);
    ctx.lineTo(-rx * 0.22, k * 14 - 8);
    ctx.lineTo(rx * 0.25, k * 14 + 7);
    ctx.lineTo(rx * 0.68, k * 14 - 4);
    ctx.stroke();
  }

  ctx.restore();
}

function drawStaticBowlBody(ctx, r) {
  const { cx, cy, rx, ry, tilt } = BOWL;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);

  // 碗内深黑背景（让苍黄色宽面对比极强！）
  ctx.fillStyle = PAL.black;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // 碗内后壁斜光亮带（冷白与苍黄）
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx - 8, ry - 6, 0, 0, Math.PI * 2);
  ctx.clip();
  drawJaggedPoly(ctx, [
    [-rx, -ry], [rx * 0.65, -ry], [rx * 0.25, 18], [-rx, 24],
  ], PAL.purple);
  for (let i = 0; i < 16; i++) {
    woodcutGouge(ctx, -rx * 0.75 + i * 20, -14 + (i % 3) * 8, 34, 3.0, -0.55, PAL.white);
  }
  ctx.restore();

  // 后半碗沿冷白粗木刻边
  ctx.strokeStyle = PAL.white;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = PAL.black;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, -3, rx + 4, ry + 3, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

// ---------- 2. 碗身前景缓存（下半碗沿 + 表现主义棱面碗腹 + 血红点缀饰带，包住落入碗中的面与水滴） ----------
export function bowlFrontLayer() {
  return cached('s13:bowlFront', () => {
    const W = 540, H = 320;
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');
    const r = rng(1333);

    ctx.save();
    ctx.translate(W * 0.5, 95);
    ctx.rotate(BOWL.tilt);
    const { rx, ry } = BOWL;

    // 棱角分明的木刻大碗外腹（白/苍黄受光左侧 + 深黑/病绿暗面右侧）
    const bowlOuter = [
      [-rx, 0], [-rx * 0.86, 86], [-rx * 0.52, 138], [-rx * 0.44, 166],
      [rx * 0.44, 166], [rx * 0.52, 138], [rx * 0.86, 86], [rx, 0],
      [rx * 0.72, ry * 0.72], [0, ry], [-rx * 0.72, ry * 0.72],
    ];
    drawJaggedPoly(ctx, bowlOuter, PAL.black, PAL.black, 8);

    // 碗腹受光几何切片（冷白与苍黄）
    drawJaggedPoly(ctx, [
      [-rx + 6, 4], [-rx * 0.35, ry * 0.92], [-rx * 0.16, 138], [-rx * 0.50, 136], [-rx * 0.82, 82],
    ], PAL.white);
    drawJaggedPoly(ctx, [
      [-rx * 0.35, ry * 0.92], [rx * 0.22, ry * 0.95], [rx * 0.08, 138], [-rx * 0.16, 138],
    ], PAL.yellow);
    drawJaggedPoly(ctx, [
      [rx * 0.22, ry * 0.95], [rx * 0.72, ry * 0.68], [rx * 0.54, 128], [rx * 0.08, 138],
    ], PAL.greenDark);

    // 血红点缀表现主义折线碗饰（高反差戏剧点睛！）
    drawJaggedPoly(ctx, [
      [-rx * 0.87, 44], [-rx * 0.30, 84], [rx * 0.28, 84], [rx * 0.84, 42],
      [rx * 0.80, 62], [rx * 0.25, 102], [-rx * 0.32, 102], [-rx * 0.83, 64],
    ], PAL.blood, PAL.black, 3.5);

    // 碗身木刻黑刀痕
    for (let i = 0; i < 28; i++) {
      const u = i / 27;
      const bx = -rx * 0.78 + u * rx * 1.48;
      const by = 48 + Math.sin(u * Math.PI) * 58 + (r() - 0.5) * 18;
      woodcutGouge(ctx, bx, by, 26 + r() * 24, 3.2, 1.4 + (u - 0.5) * 0.6, u < 0.45 ? PAL.black : PAL.white);
    }

    // 碗足冷白高光
    drawJaggedPoly(ctx, [
      [-rx * 0.44, 144], [0, 146], [-rx * 0.06, 165], [-rx * 0.42, 164],
    ], PAL.white, PAL.black, 4);

    // 前半圈粗黑 + 锐白碗沿
    ctx.strokeStyle = PAL.black;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI);
    ctx.stroke();
    ctx.strokeStyle = PAL.white;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.ellipse(0, -1, rx - 3, ry - 3, 0, 0.12, Math.PI * 0.88);
    ctx.stroke();

    ctx.restore();
    return cv;
  });
}

// ---------- 3. 木刻版画粗糙纸纹与版印颗粒叠层 ----------
export function woodcutGrainLayer() {
  return cached('s13:grain', () => {
    const W = 640, H = 360;
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(W, H);
    const px = img.data;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const g = hash2(x, y, 1377);
        const streak = vnoise(x * 0.03, y * 0.42, 1378);
        const v = (g * 0.55 + streak * 0.45) > 0.55 ? 235 : 18;
        const i = 4 * (y * W + x);
        px[i] = v; px[i + 1] = v - 2; px[i + 2] = v - 6;
        px[i + 3] = 24;
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  });
}
