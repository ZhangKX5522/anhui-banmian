// s11 浮世绘木刻套色版画：宣纸木纹、广重 bokashi 蓝白渐变、远景面团小山、灶台与大铁锅（确定性缓存）。
import { VIEW, LS, BLEED_X, rng, hash2, vnoise, fbm, hex, rgba, mix, cached, makeCanvas, FONTS } from '../../kit/kit.js';

export const PAL = {
  prussian: '#1d3557',
  deepBlue: '#122238',
  midBlue: '#355f8c',
  lightBlue: '#6d9bc3',
  foam: '#f4ead2',
  paper: '#efe2c4',
  paperWarm: '#e2cba0',
  horizon: '#e4be92',
  fireRed: '#c8442a',
  fireOrange: '#e28833',
  fireYellow: '#f2cb63',
  ink: '#1a1a1a',
  iron: '#292d34',
  ironMid: '#3f4652',
  stoveLight: '#c7ae85',
  stoveMid: '#a78c64',
  stoveDark: '#7a6142',
  noodle: '#f6e3ae',
  noodleShade: '#ddc07a',
};

// 大铁锅几何常量（s11_ukiyoe.js 共用）
export const POT = {
  cx: 600,
  rimY: 734,
  rx: 432,
  ry: 72,
  bellyY: 846,
};

// 套色轻微错位量（逻辑单位）：色版相对主版墨线的偏移
export const REG_DX = 2.2;
export const REG_DY = 1.6;

/** 套色绘制辅助：先偏置涂色版，再归位勾均匀墨线 */
export function woodblockShape(ctx, buildPath, fillStyle, strokeW = 2.6, strokeStyle = PAL.ink, dx = REG_DX, dy = REG_DY) {
  if (fillStyle) {
    ctx.save();
    ctx.translate(dx, dy);
    buildPath(ctx);
    ctx.fillStyle = fillStyle;
    ctx.fill();
    ctx.restore();
  }
  if (strokeW > 0) {
    ctx.save();
    buildPath(ctx);
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = strokeW;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }
}

export const BG_Y0 = -60, BG_H = 1120;

const cPaper = hex(PAL.paper);
const cPrussian = hex(PAL.prussian);
const cLightBlue = hex(PAL.lightBlue);
const cHorizon = hex(PAL.horizon);

// ---------- 1. 静态木刻版画底图（宣纸木纹 + bokashi 蓝白渐变 + 远景面团山 + 灶台 + 后锅沿 + 题签） ----------
export function bgLayer() {
  return cached('s11:bg', () => {
    const W = 1920, H = Math.ceil(BG_H * LS);
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(W, H);
    const px = img.data;

    // 逐像素铺底：和纸纤维 + 山樱版木柔纹 + 广重式 bokashi 蓝白擦染天色 + 暖黄地平
    for (let py = 0; py < H; py++) {
      const ly = py / LS + BG_Y0;
      const woodBand = Math.sin(ly * 0.16 + vnoise(0.5, ly * 0.018, 111) * 4.5) * 0.5 + 0.5;
      for (let px0 = 0; px0 < W; px0++) {
        const lx = px0 / LS - BLEED_X;

        // 山樱版木柔韧年轮横纹（baren 擦拓肌理，柔和自然无扫描线感）
        const grainWave = Math.sin(ly * 0.14 + vnoise(lx * 0.0028, ly * 0.016, 112) * 5.2) * 0.5 + 0.5;
        const woodGrain = (grainWave * 0.65 + woodBand * 0.35 - 0.5) * 0.032;
        const paperFiber = (vnoise(lx * 0.32, ly * 0.08, 113) - 0.5) * 0.026 + (hash2(px0, py, 114) - 0.5) * 0.024;
        const blot = (fbm(lx * 0.0045, ly * 0.0045, 115, 3) - 0.5) * 0.055;

        // 广重 bokashi 天空蓝白擦染（顶部普鲁士蓝 → 浅蓝 → 宣纸暖白 → 地平暖霞）
        let col = cPaper.slice();
        const barenStreak = (vnoise(lx * 0.008, ly * 0.09, 116) - 0.5) * 28;
        const ySky = ly + barenStreak;
        if (ySky < 145) {
          const u = Math.max(0, Math.min(1, (ySky + 40) / 185));
          col = mix(cPrussian, cLightBlue, u * 0.82);
        } else if (ySky < 310) {
          const u = (ySky - 145) / 165;
          const s = u * u * (3 - 2 * u);
          col = mix(mix(cPrussian, cLightBlue, 0.82), cPaper, s);
        } else if (ySky > 405 && ySky < 585) {
          // 柔和暖霞带
          const u = Math.sin(((ySky - 405) / 180) * Math.PI);
          col = mix(cPaper, cHorizon, u * 0.55);
        }

        const mod = 1 + woodGrain + paperFiber + blot;
        const i = 4 * (py * W + px0);
        px[i]     = Math.max(0, Math.min(255, col[0] * mod));
        px[i + 1] = Math.max(0, Math.min(255, col[1] * mod));
        px[i + 2] = Math.max(0, Math.min(255, col[2] * mod));
        px[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // 切回逻辑坐标画版画中远景与灶台
    ctx.save();
    ctx.setTransform(LS, 0, 0, LS, BLEED_X * LS, -BG_Y0 * LS);

    // 1. 浮世绘经典横云霞（すやり霞），贯通左右延展区
    drawSuyariClouds(ctx);

    // 2. 远景冷笑点：浮世绘富士山构图的原创"面团小山"（白面粉雪顶 + 揉面褶皱 + 远景案板山麓）
    drawDoughMountain(ctx);

    // 3. 左右延展区江户灶房细节（左：木刻柴堆与木桶；右：安静暖白灰墙与木格，保护右下风格卡）
    drawKitchenSides(ctx);

    // 4. 下方木刻灶台（土坯砖石结构 + 拱形灶膛口）
    drawHearthStove(ctx);

    // 5. 大铁锅后半锅沿与深邃蓝黑锅内水底
    drawPotBack(ctx);

    // 6. 左上角木刻题签短册「大鍋浪裡」+ 朱文葫芦小印（不写年代，纯美术致敬）
    drawTitleCartouche(ctx);

    // 7. 极细的浮世绘墨线版框（上下微框，左右贯通全屏不割裂）
    ctx.strokeStyle = 'rgba(26,26,26,0.35)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(VIEW.x0, 14); ctx.lineTo(VIEW.x1, 14);
    ctx.stroke();

    ctx.restore();
    return cv;
  });
}

/** 浮世绘横云霞（すやり霞） */
function drawSuyariClouds(ctx) {
  const bands = [
    { x: -380, y: 205, w: 520, h: 36, col: 'rgba(109, 155, 195, 0.32)' },
    { x: -160, y: 255, w: 360, h: 28, col: 'rgba(228, 190, 146, 0.42)' },
    { x: 840,  y: 190, w: 560, h: 38, col: 'rgba(109, 155, 195, 0.30)' },
    { x: 1020, y: 315, w: 390, h: 30, col: 'rgba(228, 190, 146, 0.38)' },
  ];
  for (const b of bands) {
    const path = (c) => {
      c.beginPath();
      c.moveTo(b.x, b.y);
      c.lineTo(b.x + b.w - 30, b.y);
      c.quadraticCurveTo(b.x + b.w + 8, b.y + b.h * 0.5, b.x + b.w - 28, b.y + b.h);
      c.lineTo(b.x + 28, b.y + b.h);
      c.quadraticCurveTo(b.x - 10, b.y + b.h * 0.5, b.x, b.y);
      c.closePath();
    };
    woodblockShape(ctx, path, b.col, 1.4, 'rgba(29, 53, 87, 0.38)', 1.8, 1.2);
  }
}

/** 远景冷笑点：浮世绘式三角构图的原创"面团小山"（面粉雪顶 + 柔和揉面褶皱） */
function drawDoughMountain(ctx) {
  const mx = 232, baseY = 566, peakY = 398;

  // 远景淡淡的普鲁士蓝远山雾带（压住地平线，贯通全幅）
  ctx.save();
  const fogG = ctx.createLinearGradient(0, 515, 0, 595);
  fogG.addColorStop(0, 'rgba(109, 155, 195, 0)');
  fogG.addColorStop(0.52, 'rgba(109, 155, 195, 0.34)');
  fogG.addColorStop(1, 'rgba(29, 53, 87, 0.22)');
  ctx.fillStyle = fogG;
  ctx.fillRect(VIEW.x0, 515, VIEW.x1 - VIEW.x0, 82);
  ctx.restore();

  // 远方连绵低缓的蓝灰远丘与案板地平线（让面团小山自然融入浮世绘远景山川！）
  const farHills = (c) => {
    c.beginPath();
    c.moveTo(VIEW.x0, baseY + 28);
    c.lineTo(VIEW.x0, baseY - 2);
    c.quadraticCurveTo(-180, baseY - 26, -20, baseY - 6);
    c.quadraticCurveTo(230, baseY - 14, 480, baseY - 4);
    c.quadraticCurveTo(780, baseY - 22, 1080, baseY - 8);
    c.quadraticCurveTo(1260, baseY - 18, VIEW.x1, baseY - 2);
    c.lineTo(VIEW.x1, baseY + 28);
    c.closePath();
  };
  woodblockShape(ctx, farHills, 'rgba(109, 155, 195, 0.44)', 1.6, 'rgba(29, 53, 87, 0.42)', 1.5, 1.0);

  // 远山脚下几簇极小的江户木刻远松剪影（以宏大山水比例反衬"面团山"的冷幽默！）
  ctx.save();
  ctx.fillStyle = 'rgba(29, 53, 87, 0.52)';
  for (const [px0, py0, s] of [[24, baseY - 4, 1.0], [42, baseY - 3, 0.78], [418, baseY - 3, 0.9], [438, baseY - 2, 0.72]]) {
    ctx.beginPath();
    ctx.moveTo(px0, py0 - 18 * s);
    ctx.lineTo(px0 - 10 * s, py0 - 5 * s);
    ctx.lineTo(px0 - 5 * s, py0 - 5 * s);
    ctx.lineTo(px0 - 13 * s, py0 + 3 * s);
    ctx.lineTo(px0 + 13 * s, py0 + 3 * s);
    ctx.lineTo(px0 + 5 * s, py0 - 5 * s);
    ctx.lineTo(px0 + 10 * s, py0 - 5 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 面团小山主体：保留富士山的经典优美双曲面三角轮廓，但山顶微圆润饱满像一团醒好的面！
  const mountainPath = (c) => {
    c.beginPath();
    c.moveTo(mx - 196, baseY);
    c.bezierCurveTo(mx - 124, baseY - 22, mx - 76, peakY + 54, mx - 28, peakY + 6);
    // 圆润微隆的面团峰顶（带一个可爱的小揉面旋涡凹）
    c.bezierCurveTo(mx - 12, peakY - 7, mx + 14, peakY - 7, mx + 30, peakY + 7);
    c.bezierCurveTo(mx + 78, peakY + 56, mx + 128, baseY - 20, mx + 204, baseY);
    c.closePath();
  };

  // 先涂暖面团色（浅麦色 + 山脚微蓝阴影 bokashi）
  ctx.save();
  ctx.translate(REG_DX, REG_DY);
  mountainPath(ctx);
  const mg = ctx.createLinearGradient(mx, peakY, mx, baseY);
  mg.addColorStop(0, '#f3e5c5');
  mg.addColorStop(0.55, '#dfc492');
  mg.addColorStop(1, '#9fb1bd'); // 远山空气透视蓝灰
  ctx.fillStyle = mg;
  ctx.fill();
  ctx.restore();

  // 山顶"白面粉雪冠"（乍看像富士山积雪，细看是扑撒上去的面粉！）
  const flourCap = (c) => {
    c.beginPath();
    c.moveTo(mx - 62, peakY + 52);
    c.bezierCurveTo(mx - 44, peakY + 26, mx - 32, peakY + 10, mx - 28, peakY + 6);
    c.bezierCurveTo(mx - 12, peakY - 7, mx + 14, peakY - 7, mx + 30, peakY + 7);
    c.bezierCurveTo(mx + 36, peakY + 14, mx + 52, peakY + 34, mx + 68, peakY + 56);
    // 下垂的面粉粉迹（经典浮世绘雪冠锯齿感）
    c.quadraticCurveTo(mx + 42, peakY + 46, mx + 34, peakY + 64);
    c.quadraticCurveTo(mx + 18, peakY + 44, mx + 6, peakY + 66);
    c.quadraticCurveTo(mx - 10, peakY + 46, mx - 24, peakY + 62);
    c.quadraticCurveTo(mx - 40, peakY + 44, mx - 62, peakY + 52);
    c.closePath();
  };
  woodblockShape(ctx, flourCap, '#faf3e4', 1.6, 'rgba(130, 108, 78, 0.45)', 1.2, 0.8);

  // 均匀主版墨线勾出山体 + 几笔细致的揉面螺旋褶纹
  woodblockShape(ctx, mountainPath, null, 2.5, PAL.ink);
  ctx.save();
  ctx.strokeStyle = 'rgba(26,26,26,0.52)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  // 山顶揉面小旋涡（点睛冷笑点！）
  ctx.beginPath();
  ctx.arc(mx + 1, peakY + 12, 9, 0.4, Math.PI * 1.65);
  ctx.stroke();
  // 山坡柔和揉面褶皱（浮世绘山脊线风格）
  const folds = [
    [[mx - 42, peakY + 68], [mx - 74, peakY + 102], [mx - 118, baseY - 22]],
    [[mx - 8, peakY + 76],  [mx - 18, peakY + 115], [mx - 36, baseY - 18]],
    [[mx + 24, peakY + 72], [mx + 48, peakY + 112], [mx + 84, baseY - 20]],
    [[mx + 56, peakY + 66], [mx + 96, peakY + 106], [mx + 142, baseY - 18]],
  ];
  for (const f of folds) {
    ctx.beginPath();
    ctx.moveTo(f[0][0], f[0][1]);
    ctx.quadraticCurveTo(f[1][0], f[1][1], f[2][0], f[2][1]);
    ctx.stroke();
  }
  ctx.restore();

  // 面团山旁边落几粒小小的远景散面粉星点
  const r = rng(1108);
  ctx.fillStyle = '#faf3e4';
  for (let i = 0; i < 10; i++) {
    ctx.beginPath();
    ctx.arc(mx - 110 + r() * 220, baseY - 6 + r() * 12, 1.4 + r() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** 左右延展区的江户木刻灶房点缀（左：劈柴与木桶；右：素雅壁板与灶台延展，右下保持安静） */
function drawKitchenSides(ctx) {
  // 远背景淡淡的木格窗棂影（左延展区，增加层次不抢戏）
  ctx.save();
  ctx.strokeStyle = 'rgba(122, 97, 66, 0.22)';
  ctx.lineWidth = 2.4;
  for (let x = -340; x <= -120; x += 55) {
    ctx.beginPath(); ctx.moveTo(x, 60); ctx.lineTo(x, 580); ctx.stroke();
  }
  for (let y = 120; y <= 540; y += 84) {
    ctx.beginPath(); ctx.moveTo(-380, y); ctx.lineTo(-90, y); ctx.stroke();
  }
  ctx.restore();

  // 左侧木桶（江户水桶，桶箍墨线分明）
  const bucket = (c) => {
    c.beginPath();
    c.moveTo(-270, 610); c.lineTo(-140, 610);
    c.lineTo(-152, 765); c.lineTo(-258, 765);
    c.closePath();
  };
  woodblockShape(ctx, bucket, '#bfa177', 2.6, PAL.ink);
  // 桶身木板竖缝与竹箍
  ctx.save();
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.0;
  for (const bx of [-238, -205, -172]) {
    ctx.beginPath(); ctx.moveTo(bx, 612); ctx.lineTo(bx + (bx < -205 ? 4 : -4), 763); ctx.stroke();
  }
  // 两道竹箍
  for (const by of [652, 728]) {
    const hoop = (c) => { c.beginPath(); c.rect(-268 + (by - 610) * 0.06, by, 128 - (by - 610) * 0.12, 11); };
    woodblockShape(ctx, hoop, '#8b6a46', 2.0, PAL.ink, 1.5, 1.0);
  }
  // 桶口椭圆
  const rim = (c) => { c.beginPath(); c.ellipse(-205, 610, 65, 13, 0, 0, Math.PI * 2); };
  woodblockShape(ctx, rim, '#6d9bc3', 2.4, PAL.ink, 1.5, 1.0);
  ctx.restore();

  // 左下叠放的木刻柴火（几根圆木截断面）
  const logs = [
    [-315, 868, 30], [-255, 872, 28], [-196, 875, 29],
    [-286, 822, 27], [-228, 826, 26],
    [-258, 780, 24],
  ];
  for (const [lx, ly, lr] of logs) {
    const lp = (c) => { c.beginPath(); c.arc(lx, ly, lr, 0, Math.PI * 2); };
    woodblockShape(ctx, lp, '#c9ab7e', 2.4, PAL.ink);
    ctx.save();
    ctx.strokeStyle = 'rgba(26,26,26,0.45)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(lx, ly, lr * 0.58, 0.3, Math.PI * 1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(lx, ly, lr * 0.25, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // 右侧延展区：安静的木刻墙板与台面延续（绝不干扰右下风格卡 x>980, y>840）
  const rightCounter = (c) => {
    c.beginPath();
    c.moveTo(1015, 760); c.lineTo(1400, 760);
    c.lineTo(1400, 1050); c.lineTo(1015, 1050);
    c.closePath();
  };
  woodblockShape(ctx, rightCounter, '#cbb58d', 2.4, PAL.ink);
  // 灶台右墙一条极简水平砖缝线（偏上，远离风格卡）
  ctx.save();
  ctx.strokeStyle = 'rgba(26,26,26,0.30)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(1035, 804); ctx.lineTo(1400, 804); ctx.stroke();
  ctx.restore();
}

/** 木刻土灶台（承托大铁锅，中央拱形灶膛） */
function drawHearthStove(ctx) {
  // 灶台主体（贯穿全画幅底部 y = 762..1050）
  const body = (c) => {
    c.beginPath();
    c.moveTo(-140, 762);
    c.lineTo(1055, 762);
    c.lineTo(1065, 1050);
    c.lineTo(-150, 1050);
    c.closePath();
  };
  woodblockShape(ctx, body, PAL.stoveLight, 2.8, PAL.ink);

  // 灶台台面斜边阴影带
  const topLip = (c) => {
    c.beginPath();
    c.moveTo(-145, 762); c.lineTo(1058, 762);
    c.lineTo(1050, 796); c.lineTo(-140, 796);
    c.closePath();
  };
  woodblockShape(ctx, topLip, PAL.stoveMid, 2.4, PAL.ink);

  // 木刻砖石横竖接缝（粗细均匀的墨线，右下留白安静）
  ctx.save();
  ctx.strokeStyle = 'rgba(26,26,26,0.58)';
  ctx.lineWidth = 2.0;
  for (const y of [845, 908, 972]) {
    ctx.beginPath(); ctx.moveTo(-140, y); ctx.lineTo(410, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(785, y); ctx.lineTo(985, y); ctx.stroke();
  }
  const seams = [
    [-60, 796, 845], [80, 796, 845], [220, 796, 845], [355, 796, 845], [840, 796, 845],
    [10, 845, 908], [150, 845, 908], [290, 845, 908], [895, 845, 908],
    [-40, 908, 972], [105, 908, 972], [245, 908, 972], [370, 908, 972], [850, 908, 972],
  ];
  for (const [x, y0, y1] of seams) {
    ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
  }
  ctx.restore();

  // 灶膛外圈砖拱框
  const archOuter = (c) => {
    c.beginPath();
    c.moveTo(405, 1020);
    c.lineTo(405, 906);
    c.bezierCurveTo(405, 822, 790, 822, 790, 906);
    c.lineTo(790, 1020);
    c.closePath();
  };
  woodblockShape(ctx, archOuter, PAL.stoveDark, 2.8, PAL.ink);

  // 灶膛深黑火塘口
  const archInner = (c) => {
    c.beginPath();
    c.moveTo(432, 1020);
    c.lineTo(432, 912);
    c.bezierCurveTo(432, 845, 763, 845, 763, 912);
    c.lineTo(763, 1020);
    c.closePath();
  };
  woodblockShape(ctx, archInner, '#1a1210', 2.8, PAL.ink, 1.5, 1.0);

  // 灶膛内发光红炭底晕
  ctx.save();
  archInner(ctx);
  ctx.clip();
  const ember = ctx.createRadialGradient(598, 978, 20, 598, 965, 185);
  ember.addColorStop(0, 'rgba(226, 136, 51, 0.65)');
  ember.addColorStop(0.55, 'rgba(200, 68, 42, 0.35)');
  ember.addColorStop(1, 'rgba(26, 18, 16, 0)');
  ctx.fillStyle = ember;
  ctx.fillRect(420, 840, 360, 190);
  ctx.restore();
}

/** 大铁锅后半锅沿与锅内深蓝水底（在动态浪与面条之后，确保立体套叠） */
function drawPotBack(ctx) {
  const { cx, rimY, rx, ry } = POT;

  // 锅体后半弧外壁翻沿（厚重铸铁）
  const backRim = (c) => {
    c.beginPath();
    c.ellipse(cx, rimY, rx + 26, ry + 14, 0, Math.PI, Math.PI * 2);
    c.lineTo(cx + rx, rimY);
    c.ellipse(cx, rimY, rx, ry, 0, 0, Math.PI, true);
    c.closePath();
  };
  woodblockShape(ctx, backRim, PAL.ironMid, 3.0, PAL.ink);

  // 铁锅双耳（左右对称铸铁提耳）
  for (const s of [-1, 1]) {
    const ex = cx + s * (rx + 28);
    const ear = (c) => {
      c.beginPath();
      c.arc(ex, rimY + 6, 30, s > 0 ? -Math.PI * 0.45 : Math.PI * 0.55, s > 0 ? Math.PI * 0.45 : Math.PI * 1.45);
      c.arc(ex, rimY + 6, 17, s > 0 ? Math.PI * 0.45 : Math.PI * 1.45, s > 0 ? -Math.PI * 0.45 : Math.PI * 0.55, true);
      c.closePath();
    };
    woodblockShape(ctx, ear, PAL.iron, 2.8, PAL.ink);
  }

  // 锅内暗蓝开水底面
  const waterBase = (c) => {
    c.beginPath();
    c.ellipse(cx, rimY + 2, rx - 4, ry - 4, 0, 0, Math.PI * 2);
  };
  woodblockShape(ctx, waterBase, PAL.deepBlue, 2.4, PAL.ink, 0, 0);
}

/** 左上角江户木刻竖排题签短册「大鍋浪裡」+ 朱文小印 */
function drawTitleCartouche(ctx) {
  const x = 44, y = 52, w = 52, h = 196;
  // 外赭黄短册
  const box = (c) => { c.beginPath(); c.rect(x, y, w, h); };
  woodblockShape(ctx, box, '#e7cf9d', 2.4, PAL.ink, 2.0, 1.5);
  // 内细墨线框
  ctx.save();
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.2;
  ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
  // 竖排木刻宋体字「大鍋浪裡」
  ctx.fillStyle = PAL.ink;
  ctx.font = `bold 31px ${FONTS.song}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chars = ['大', '鍋', '浪', '裡'];
  chars.forEach((ch, i) => ctx.fillText(ch, x + w / 2, y + 34 + i * 42));

  // 短册左下方一枚小小朱红印章「麵」
  const sx = x + w + 14, sy = y + h - 42;
  ctx.fillStyle = PAL.fireRed;
  ctx.beginPath();
  ctx.roundRect(sx, sy, 32, 36, 4);
  ctx.fill();
  ctx.fillStyle = PAL.paper;
  ctx.font = `bold 21px ${FONTS.song}`;
  ctx.fillText('麵', sx + 16, sy + 19);
  ctx.restore();
}

// ---------- 2. 大铁锅前半沿与锅肚（缓存，画在 drawFront，包住沸水与面条） ----------
export function frontRimLayer() {
  return cached('s11:frontRim', () => {
    const W = 1920, H = Math.ceil(BG_H * LS);
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');
    ctx.setTransform(LS, 0, 0, LS, BLEED_X * LS, -BG_Y0 * LS);

    const { cx, rimY, rx, ry } = POT;

    // 锅肚前半弧（向下延伸至灶台口，带铸铁质感）
    const belly = (c) => {
      c.beginPath();
      c.ellipse(cx, rimY + 4, rx + 24, ry + 16, 0, 0.03 * Math.PI, 0.97 * Math.PI);
      c.lineTo(cx - rx + 18, rimY + 106);
      c.quadraticCurveTo(cx, rimY + 150, cx + rx - 18, rimY + 106);
      c.closePath();
    };
    woodblockShape(ctx, belly, PAL.iron, 3.0, PAL.ink, 1.8, 1.2);

    // 铸铁锅腹木刻高光排线
    ctx.save();
    belly(ctx);
    ctx.clip();
    ctx.strokeStyle = 'rgba(130, 148, 170, 0.34)';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(cx, rimY + 24 + i * 16, rx - 22, ry + 18, 0, 0.14 * Math.PI, 0.44 * Math.PI);
      ctx.stroke();
    }
    ctx.restore();

    // 厚实外翻前锅沿（高光浅灰铁色，明晰区分锅内外！）
    const frontLip = (c) => {
      c.beginPath();
      c.ellipse(cx, rimY + 2, rx + 26, ry + 16, 0, 0, Math.PI);
      c.ellipse(cx, rimY - 2, rx - 2, ry - 4, 0, Math.PI, 0, true);
      c.closePath();
    };
    woodblockShape(ctx, frontLip, PAL.ironMid, 3.0, PAL.ink, 1.8, 1.2);

    // 前锅沿顶面细亮边（套色铁光）
    ctx.save();
    ctx.strokeStyle = 'rgba(239, 226, 196, 0.42)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(cx, rimY + 4, rx + 12, ry + 6, 0, 0.08 * Math.PI, 0.92 * Math.PI);
    ctx.stroke();
    ctx.restore();

    return cv;
  });
}

// ---------- 3. 轻量木刻宣纸覆膜纹（叠在最前景，让动态浪与面条也带版木印刷颗粒） ----------
export function grainOverlay() {
  return cached('s11:grain', () => {
    const W = 960, H = 540; // 半分辨率放大铺设，极省显存与耗时
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(W, H);
    const px = img.data;
    for (let y = 0; y < H; y++) {
      const band = Math.sin(y * 0.72 + vnoise(1.2, y * 0.05, 118) * 4.0) * 0.5 + 0.5;
      for (let x = 0; x < W; x++) {
        const g = (hash2(x, y, 119) - 0.5) * 0.7 + (band - 0.5) * 0.55;
        const i = 4 * (y * W + x);
        if (g > 0) {
          px[i] = 248; px[i + 1] = 236; px[i + 2] = 208; px[i + 3] = Math.min(48, g * 62);
        } else {
          px[i] = 32; px[i + 1] = 26; px[i + 2] = 18; px[i + 3] = Math.min(42, -g * 52);
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  });
}
