// s20_code_art.js：第 20 格「代码美学 · Code Art」缓存静态层（深色网格画布底板、语法高亮代码面板、暖光厨房静物底板）与矢量控制点绘图工具。
// 全程确定性（禁 Math.random），重绘层均由 kit.cached 缓存为离屏 canvas。
import { cached, makeCanvas, FONTS, rng } from '../../kit/kit.js';

export const FULL_X0 = -410;
export const FULL_W = 1820;
export const FULL_H = 1000;

// 左侧代码编辑器面板尺寸（位于逻辑 x ∈ [-389, 206]，给右侧画布与居中碗口 c=(500,640), rx=280 留足清爽呼吸感）
export const PANEL_X0 = -389;
export const PANEL_W = 595;
export const CODE_TOP = 88;
export const LINE_H = 31;

// 原创语法高亮代码内容（每行由 [文本, 颜色] token 组成）
const C = {
  com: '#636b78',
  kw: '#c678dd',
  str: '#98c379',
  num: '#d19a66',
  fn: '#61afef',
  id: '#e5c07b',
  gold: '#ffcf70',
  txt: '#abb2bf',
  op: '#56b6c2',
};

export const CODE_LINES = [
  [['// bowl.js — 石家庄这一碗', C.com]],
  [['import', C.kw], [' { ', C.txt], ['bezier', C.id], [', ', C.txt], ['glow', C.id], [' } ', C.txt], ['from', C.kw], [" './art'", C.str], [';', C.txt]],
  [],
  [['export function', C.kw], [' ', C.txt], ['drawBowl', C.fn], ['(ctx, t) {', C.txt]],
  [['  // 1.0s 碗口 rim', C.com]],
  [['  const', C.kw], [' rim = ', C.txt], ['bowl', C.fn], ['(', C.txt], ['500', C.num], [', ', C.txt], ['640', C.num], [', ', C.txt], ['280', C.num], [', ', C.txt], ['84', C.num], [');', C.txt]],
  [['  rim.', C.txt], ['stroke', C.fn], ['(', C.txt], ["'#f4efe6'", C.str], [', ', C.txt], ['12', C.num], [');', C.txt]],
  [],
  [['  // 1.5s 碗身 body', C.com]],
  [['  const', C.kw], [' body = rim.', C.txt], ['extrude', C.fn], ['(', C.txt], ['190', C.num], [', ', C.txt], ['0.54', C.num], [');', C.txt]],
  [['  body.', C.txt], ['band', C.fn], ['(', C.txt], ["'#2f5d8a'", C.str], [', ', C.txt], ['0.20', C.num], [');', C.txt]],
  [],
  [['  // 2.0s 宽面带 ribbon', C.com]],
  [['  ribbon.', C.txt], ['bezierTo', C.fn], ['(', C.txt], ['638', C.num], [', ', C.txt], ['618', C.num], [', ', C.txt], ['368', C.num], [', ', C.txt], ['652', C.num], [');', C.txt]],
  [['  ribbon.', C.txt], ['width', C.fn], ['(', C.txt], ['26', C.num], [').', C.txt], ['fill', C.fn], ['(', C.txt], ["'#ffcf70'", C.str], [');', C.txt]],
  [],
  [['  // 2.5s 卤牛肉 beef', C.com]],
  [['  ', C.txt], ['beef', C.fn], ['({ ', C.txt], ['chunks', C.id], [': ', C.txt], ['7', C.num], [', ', C.txt], ['braise', C.id], [': ', C.txt], ['0.85', C.num], [' });', C.txt]],
  [],
  [['  // 3.0s 红油 chiliOil', C.com]],
  [['  ', C.txt], ['chiliOil', C.fn], ['({ ', C.txt], ['rings', C.id], [': ', C.txt], ['14', C.num], [', ', C.txt], ['tint', C.id], [': ', C.txt], ["'#d9481e'", C.str], [' });', C.txt]],
  [],
  [['  // 3.5s 热气 steam', C.com]],
  [['  ', C.txt], ['steam', C.fn], ['(', C.txt], ['3', C.num], [', { ', C.txt], ['amp', C.id], [': ', C.txt], ['22', C.num], [', ', C.txt], ['h', C.id], [': ', C.txt], ['280', C.num], [' });', C.txt]],
  [],
  [['  return', C.kw], [' ', C.txt], ['glow', C.fn], ['(', C.txt], ["'#ffb46a'", C.str], [', ', C.txt], ['0.92', C.num], [');', C.txt]],
  [['}', C.txt]],
];

/** 缓存：深色编辑器右侧精密矢量网格画布与坐标标尺 */
export function editorGridLayer() {
  return cached('s20_grid_v1', () => {
    const cv = makeCanvas(FULL_W, FULL_H);
    const ctx = cv.getContext('2d');
    ctx.translate(-FULL_X0, 0);

    // 1. 深色底 #1e1f24
    ctx.fillStyle = '#1e1f24';
    ctx.fillRect(FULL_X0, 0, FULL_W, FULL_H);

    // 细微径向环境微光（画布中央碗区略提亮）
    const bgG = ctx.createRadialGradient(540, 560, 40, 540, 560, 680);
    bgG.addColorStop(0, 'rgba(97,175,239,0.055)');
    bgG.addColorStop(0.55, 'rgba(255,207,112,0.025)');
    bgG.addColorStop(1, 'rgba(18,19,24,0.22)');
    ctx.fillStyle = bgG;
    ctx.fillRect(FULL_X0, 0, FULL_W, FULL_H);

    // 2. 次网格（25 单位）与主网格（100 单位）
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(160,178,214,0.045)';
    for (let x = -400; x <= 1400; x += 25) {
      ctx.beginPath(); ctx.moveTo(x + 0.5, 52); ctx.lineTo(x + 0.5, 1000); ctx.stroke();
    }
    for (let y = 75; y <= 1000; y += 25) {
      ctx.beginPath(); ctx.moveTo(FULL_X0, y + 0.5); ctx.lineTo(FULL_X0 + FULL_W, y + 0.5); ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(160,178,214,0.11)';
    for (let x = -400; x <= 1400; x += 100) {
      ctx.beginPath(); ctx.moveTo(x + 0.5, 52); ctx.lineTo(x + 0.5, 1000); ctx.stroke();
    }
    for (let y = 100; y <= 1000; y += 100) {
      ctx.beginPath(); ctx.moveTo(FULL_X0, y + 0.5); ctx.lineTo(FULL_X0 + FULL_W, y + 0.5); ctx.stroke();
    }

    // 十字校准星标
    ctx.strokeStyle = 'rgba(255,207,112,0.24)';
    ctx.lineWidth = 1.2;
    for (let x = 200; x <= 1200; x += 200) {
      for (let y = 200; y <= 800; y += 200) {
        ctx.beginPath();
        ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y);
        ctx.moveTo(x, y - 6); ctx.lineTo(x, y + 6);
        ctx.stroke();
      }
    }

    // 3. 顶部标尺与状态顶条
    ctx.fillStyle = '#17181d';
    ctx.fillRect(206, 0, FULL_X0 + FULL_W - 206, 52);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fillRect(206, 51, FULL_X0 + FULL_W - 206, 1);

    // 顶部标尺刻度
    ctx.fillStyle = '#5c6370';
    ctx.font = `12px ${FONTS.mono}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let x = 300; x <= 1300; x += 100) {
      ctx.fillStyle = x === 500 ? 'rgba(255,207,112,0.75)' : '#5c6370';
      ctx.fillText(String(x), x, 58);
      ctx.fillRect(x, 52, 1, 5);
    }

    // 顶部右侧画布信息徽标（纯原创开发参数）
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `14px ${FONTS.mono}`;
    ctx.fillStyle = '#98c379';
    ctx.beginPath(); ctx.arc(236, 26, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#abb2bf';
    ctx.fillText('CANVAS  1000×1000', 250, 26);
    ctx.fillStyle = '#5c6370';
    ctx.fillText('│   BEZIER C¹   │   ORIGIN (500, 640)', 430, 26);

    // 右侧竖向坐标刻度（仅画到 y=780，确保右下风格卡区域干净）
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = `12px ${FONTS.mono}`;
    for (let y = 100; y <= 760; y += 100) {
      ctx.fillStyle = y === 600 ? 'rgba(255,207,112,0.72)' : '#5c6370';
      ctx.fillText(String(y), 1372, y);
      ctx.fillRect(1378, y, 6, 1);
    }

    return cv;
  });
}

/** 缓存：左侧深色代码编辑器面板（含标签页 bowl.js、行号、语法高亮代码、底部栏） */
export function codePanelLayer() {
  return cached('s20_code_panel_v2', () => {
    const cv = makeCanvas(PANEL_W + 24, FULL_H);
    const ctx = cv.getContext('2d');

    // 右侧轻投影
    const sh = ctx.createLinearGradient(PANEL_W, 0, PANEL_W + 24, 0);
    sh.addColorStop(0, 'rgba(0,0,0,0.45)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh;
    ctx.fillRect(PANEL_W, 0, 24, FULL_H);

    // 面板主背景
    ctx.fillStyle = '#18191f';
    ctx.fillRect(0, 0, PANEL_W, FULL_H);
    // 行号槽略深
    ctx.fillStyle = '#15161b';
    ctx.fillRect(0, 52, 68, FULL_H - 92);

    // 顶部标签栏
    ctx.fillStyle = '#14151a';
    ctx.fillRect(0, 0, PANEL_W, 52);

    // 窗口三圆点
    [['#e06c75', 26], ['#e5c07b', 46], ['#98c379', 66]].forEach(([col, cx]) => {
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.arc(cx, 26, 5.5, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    // 激活标签页：bowl.js
    ctx.fillStyle = '#1e1f24';
    ctx.fillRect(92, 6, 152, 46);
    ctx.fillStyle = '#ffcf70';
    ctx.fillRect(92, 6, 152, 2.5);
    ctx.font = `600 15px ${FONTS.mono}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffcf70';
    ctx.fillText('JS', 108, 30);
    ctx.fillStyle = '#e8ecf5';
    ctx.fillText('bowl.js', 136, 30);
    // 未保存/运行圆点
    ctx.fillStyle = '#98c379';
    ctx.beginPath(); ctx.arc(224, 30, 3.8, 0, Math.PI * 2); ctx.fill();

    // 次标签页（非激活）：broth.vec
    ctx.fillStyle = '#5c6370';
    ctx.font = `14px ${FONTS.mono}`;
    ctx.fillText('broth.vec', 268, 30);

    // 顶栏底边与右侧分割线
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, 51, PANEL_W, 1);
    ctx.fillStyle = '#2b2e3a';
    ctx.fillRect(PANEL_W - 1, 0, 1, FULL_H);

    // 渲染行号与语法高亮代码（略提亮对比度与字号，清晰锐利）
    ctx.font = `500 18px ${FONTS.mono}`;
    ctx.textBaseline = 'middle';
    CODE_LINES.forEach((tokens, idx) => {
      const y = CODE_TOP + idx * LINE_H;
      // 行号
      ctx.textAlign = 'right';
      ctx.fillStyle = '#6c7484';
      ctx.fillText(String(idx + 1), 54, y);
      // 代码 token
      ctx.textAlign = 'left';
      let cx = 80;
      for (const [text, col] of tokens) {
        ctx.fillStyle = col;
        ctx.fillText(text, cx, y);
        cx += ctx.measureText(text).width;
      }
    });

    // 左下编辑器状态栏
    ctx.fillStyle = '#131419';
    ctx.fillRect(0, 960, PANEL_W, 40);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fillRect(0, 960, PANEL_W, 1);
    ctx.fillStyle = '#5c6370';
    ctx.font = `13px ${FONTS.mono}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('  bowl.js   ·   UTF-8   ·   60fps   ·   bezier(C¹)', 16, 980);

    return cv;
  });
}

/** 缓存：后厨般柔和暖光静物底板（4–6s 淡入，与片尾 7×3 画墙及出餐窗口暖光呼应） */
export function warmBackdropLayer() {
  return cached('s20_warm_bg_v1', () => {
    const cv = makeCanvas(FULL_W, FULL_H);
    const ctx = cv.getContext('2d');
    const R = rng(2020);
    ctx.translate(-FULL_X0, 0);

    // 1. 柔和深暖木色墙面渐变
    const wg = ctx.createLinearGradient(0, 0, 0, 1000);
    wg.addColorStop(0.0, '#22150e');
    wg.addColorStop(0.45, '#3b2416');
    wg.addColorStop(0.75, '#2b1a10');
    wg.addColorStop(1.0, '#1c110a');
    ctx.fillStyle = wg;
    ctx.fillRect(FULL_X0, 0, FULL_W, FULL_H);

    // 2. 头顶吊灯式柔暖光锥（#ffb46a，聚焦照亮 (500, 640) 的面碗）
    const lamp1 = ctx.createRadialGradient(500, 190, 20, 500, 380, 690);
    lamp1.addColorStop(0.0, 'rgba(255,214,148,0.68)');
    lamp1.addColorStop(0.35, 'rgba(255,180,106,0.34)');
    lamp1.addColorStop(0.72, 'rgba(180,104,48,0.10)');
    lamp1.addColorStop(1.0, 'rgba(34,21,14,0)');
    ctx.fillStyle = lamp1;
    ctx.fillRect(FULL_X0, 0, FULL_W, FULL_H);

    // 碗周核心暖光晕
    const halo = ctx.createRadialGradient(500, 610, 40, 500, 610, 480);
    halo.addColorStop(0.0, 'rgba(255,196,120,0.28)');
    halo.addColorStop(0.6, 'rgba(255,158,82,0.08)');
    halo.addColorStop(1.0, 'rgba(255,158,82,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(FULL_X0, 0, FULL_W, FULL_H);

    // 3. 温润深木纹桌台面（y = 742..1000，承托面碗的柔和底面）
    const tableY = 742;
    const tg = ctx.createLinearGradient(0, tableY, 0, 1000);
    tg.addColorStop(0.0, '#4c3221');
    tg.addColorStop(0.18, '#3d2719');
    tg.addColorStop(0.65, '#2c1b11');
    tg.addColorStop(1.0, '#1f130c');
    ctx.fillStyle = tg;
    ctx.fillRect(FULL_X0, tableY, FULL_W, 1000 - tableY);

    // 桌面上受顶光照亮的椭圆暖光斑
    const tSpot = ctx.createRadialGradient(500, 815, 40, 500, 815, 480);
    tSpot.addColorStop(0.0, 'rgba(255,194,122,0.26)');
    tSpot.addColorStop(0.55, 'rgba(255,168,94,0.09)');
    tSpot.addColorStop(1.0, 'rgba(255,168,94,0)');
    ctx.fillStyle = tSpot;
    ctx.fillRect(FULL_X0, tableY, FULL_W, 1000 - tableY);

    // 桌沿微弱暖高光边
    ctx.fillStyle = 'rgba(255,212,158,0.16)';
    ctx.fillRect(FULL_X0, tableY, FULL_W, 2);

    // 细微木纹与暖光尘埃颗粒（确定性 rng）
    ctx.strokeStyle = 'rgba(20,10,4,0.16)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 24; i++) {
      const y = tableY + 8 + i * 11 + R.range(-2, 2);
      ctx.beginPath();
      ctx.moveTo(FULL_X0, y);
      ctx.bezierCurveTo(100, y + R.range(-4, 4), 850, y + R.range(-4, 4), FULL_X0 + FULL_W, y);
      ctx.stroke();
    }
    // 暖光中悬浮的极细微光点（氛围感）
    for (let i = 0; i < 36; i++) {
      const px = R.range(120, 880);
      const py = R.range(80, 620);
      const pr = R.range(1.0, 2.6);
      const a = R.range(0.06, 0.22);
      ctx.fillStyle = `rgba(255,222,168,${a})`;
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
    }

    // 柔和四周暗角，突出中央 1000×1000 面碗构图（在 7×3 画墙上极耐看）
    const vig = ctx.createRadialGradient(500, 560, 260, 500, 540, 880);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(0.75, 'rgba(18,10,5,0.22)');
    vig.addColorStop(1, 'rgba(12,6,3,0.58)');
    ctx.fillStyle = vig;
    ctx.fillRect(FULL_X0, 0, FULL_W, FULL_H);

    return cv;
  });
}

/** 绘制贝塞尔锚点方块（代码美学标志元素） */
export function drawAnchor(ctx, x, y, alpha = 1, color = '#ffcf70', size = 7) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = '#1e1f24';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.fillRect(x - size / 2, y - size / 2, size, size);
  ctx.strokeRect(x - size / 2, y - size / 2, size, size);
  ctx.restore();
}

/** 绘制一对贝塞尔切线手柄与虚线控制杆 */
export function drawHandlePair(ctx, ax, ay, h1x, h1y, h2x, h2y, alpha = 1, col = '#61afef') {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(h1x, h1y); ctx.lineTo(ax, ay); ctx.lineTo(h2x, h2y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#1e1f24';
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.5;
  [[h1x, h1y], [h2x, h2y]].forEach(([hx, hy]) => {
    ctx.beginPath(); ctx.arc(hx, hy, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });
  ctx.restore();
}

/** 按比例 u ∈ [0,1] 绘制一条折线的前段（用于路径逐段描边动画） */
export function strokePartial(ctx, pts, u) {
  if (u <= 0 || pts.length < 2) return null;
  const n = pts.length;
  const maxIdx = Math.min(n - 1, Math.floor(u * (n - 1)));
  const frac = u * (n - 1) - maxIdx;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i <= maxIdx; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  let tip = pts[maxIdx];
  if (maxIdx < n - 1 && frac > 0) {
    const a = pts[maxIdx], b = pts[maxIdx + 1];
    tip = [a[0] + (b[0] - a[0]) * frac, a[1] + (b[1] - a[1]) * frac];
    ctx.lineTo(tip[0], tip[1]);
  }
  ctx.stroke();
  return tip;
}

/** 生成完整椭圆采样点列 */
export function sampleEllipse(cx, cy, rx, ry, a0 = 0, a1 = Math.PI * 2, segs = 72) {
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = a0 + ((a1 - a0) * i) / segs;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

/** 采样三次贝塞尔曲线 */
export function sampleCubic(p0, p1, p2, p3, segs = 28) {
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, m = 1 - u;
    pts.push([
      m * m * m * p0[0] + 3 * m * m * u * p1[0] + 3 * m * u * u * p2[0] + u * u * u * p3[0],
      m * m * m * p0[1] + 3 * m * m * u * p1[1] + 3 * m * u * u * p2[1] + u * u * u * p3[1],
    ]);
  }
  return pts;
}
