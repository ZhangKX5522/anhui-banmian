// s16 8-bit 像素游戏共享像素绘制库（确定性，无 Math.random）。
// 低分辨率像素画布坐标系：逻辑 x∈[-440, 1440]（宽 1880）、y∈[-40, 1040]（高 1080），
// 每 1 像素 = 4 逻辑单位 → 470 × 270 像素，放大时 imageSmoothingEnabled = false 保证硬朗像素边缘。
import { cached, makeCanvas, hash2, FONTS } from '../../kit/kit.js';

export const PX_OX = -440;
export const PX_OY = -40;
export const PX_SIZE = 4;
export const PX_W = 470;
export const PX_H = 270;

export const toPxX = (lx) => Math.round((lx - PX_OX) / PX_SIZE);
export const toPxY = (ly) => Math.round((ly - PX_OY) / PX_SIZE);

// 8-bit 有限调色板（源于 briefs/s16_pixel.md）
export const PAL = {
  ink: '#101028',
  night: '#1b1b3a',
  nightMid: '#26264d',
  brickDark: '#2c2c58',
  brick: '#3b3b6b',
  brickHi: '#525285',
  tileDark: '#2a304f',
  tile: '#373e63',
  tileHi: '#4a5380',
  white: '#f8f4e3',
  cream: '#e6d7b3',
  tan: '#bda273',
  soupDark: '#7a1918',
  soupRed: '#c8342a',
  chili: '#e84a35',
  oil: '#f28530',
  yellow: '#ffd166',
  gold: '#e09f24',
  eggDark: '#47210e',
  eggMid: '#8a4820',
  eggHi: '#c46f35',
  tofuDark: '#663614',
  tofuMid: '#b86f2c',
  tofuHi: '#e6a54c',
  greenDark: '#1c5c30',
  green: '#3fae5a',
  greenHi: '#7ae088',
  grayDark: '#383852',
  gray: '#6b6b8a',
  grayHi: '#9ea0bd',
  steelDark: '#465066',
  steel: '#8390a8',
  steelHi: '#ced7e8',
  woodDark: '#361c0f',
  woodMid: '#63351b',
  woodHi: '#91542d',
  woodTop: '#b87644',
  bowlBlueDark: '#1e3963',
  bowlBlue: '#325b96',
  bowlBlueHi: '#5c8ed4',
};

// 4×4 Bayer 有序抖动矩阵（归一化 0..15）
const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
export function bayerPass(x, y, level) {
  return BAYER4[((y | 0) & 3)][((x | 0) & 3)] / 16 < level;
}

// 5×7 原创点阵 ASCII（数字、+、-、:、·、>）
const GLYPHS_5X7 = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  ':': ['00000', '00100', '00100', '00000', '00100', '00100', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

export function drawPixelAscii(ctx, str, x, y, color, scale = 1, shadowColor = PAL.ink) {
  let cx = x | 0;
  for (const ch of str) {
    const g = GLYPHS_5X7[ch] || GLYPHS_5X7[' '];
    for (let r = 0; r < 7; r++) {
      const row = g[r];
      for (let c = 0; c < 5; c++) {
        if (row[c] === '1') {
          if (shadowColor) {
            ctx.fillStyle = shadowColor;
            ctx.fillRect(cx + c * scale + scale, (y | 0) + r * scale + scale, scale, scale);
          }
          ctx.fillStyle = color;
          ctx.fillRect(cx + c * scale, (y | 0) + r * scale, scale, scale);
        }
      }
    }
    cx += 6 * scale;
  }
}

/**
 * 将中文点阵文字烘焙成 1-bit 硬边缘像素精灵并缓存（零抗锯齿糊边）。
 * size: 低分像素画布上的字号（例如 12、14、16）
 */
export function getPixelTextSprite(text, size, color, opts = {}) {
  const outline = opts.outline || null;
  const shadow = opts.shadow || null;
  const weight = opts.weight || '500';
  const thresh = opts.threshold ?? 138;
  const key = `s16:pxtxt:${text}:${size}:${color}:${outline || ''}:${shadow || ''}:${weight}:${thresh}`;
  return cached(key, () => {
    const pad = outline ? 2 : 1;
    const estW = Math.ceil(text.length * size * 1.18) + pad * 4 + 8;
    const estH = Math.ceil(size * 1.45) + pad * 4 + 4;
    const tmp = makeCanvas(estW, estH);
    const tctx = tmp.getContext('2d');
    tctx.clearRect(0, 0, estW, estH);
    tctx.font = `${weight} ${size}px ${FONTS.hei}`;
    tctx.textBaseline = 'top';
    tctx.fillStyle = '#ffffff';
    tctx.fillText(text, pad + 1, pad + 1);
    const raw = tctx.getImageData(0, 0, estW, estH).data;
    // 构建 1-bit 掩码并裁剪紧边界
    const mask = new Uint8Array(estW * estH);
    let minX = estW, minY = estH, maxX = -1, maxY = -1;
    for (let y = 0; y < estH; y++) {
      for (let x = 0; x < estW; x++) {
        if (raw[(y * estW + x) * 4 + 3] >= thresh) {
          mask[y * estW + x] = 1;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX) return makeCanvas(1, 1);
    const ex = outline ? 1 : 0;
    const sh = shadow ? 1 : 0;
    const w = maxX - minX + 1 + ex * 2 + sh;
    const h = maxY - minY + 1 + ex * 2 + sh;
    const out = makeCanvas(w, h);
    const octx = out.getContext('2d');

    if (shadow) {
      octx.fillStyle = shadow;
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          if (mask[y * estW + x]) octx.fillRect(x - minX + ex + 1, y - minY + ex + 1, 1, 1);
        }
      }
    }
    if (outline) {
      octx.fillStyle = outline;
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          if (!mask[y * estW + x]) continue;
          const ox = x - minX + ex, oy = y - minY + ex;
          octx.fillRect(ox - 1, oy, 1, 1);
          octx.fillRect(ox + 1, oy, 1, 1);
          octx.fillRect(ox, oy - 1, 1, 1);
          octx.fillRect(ox, oy + 1, 1, 1);
        }
      }
    }
    octx.fillStyle = color;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (mask[y * estW + x]) octx.fillRect(x - minX + ex, y - minY + ex, 1, 1);
      }
    }
    return out;
  });
}

// 绘制像素椭圆（无抗锯齿）
export function fillPxEllipse(ctx, cx, cy, rx, ry, color) {
  ctx.fillStyle = color;
  const x0 = Math.floor(cx - rx), x1 = Math.ceil(cx + rx);
  const y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
  const invRx2 = 1 / (rx * rx + 1e-6), invRy2 = 1 / (ry * ry + 1e-6);
  for (let y = y0; y <= y1; y++) {
    const dy = y - cy;
    const dy2 = dy * dy * invRy2;
    if (dy2 > 1) continue;
    let spanStart = -1;
    for (let x = x0; x <= x1 + 1; x++) {
      const dx = x - cx;
      const inside = x <= x1 && dx * dx * invRx2 + dy2 <= 1;
      if (inside && spanStart < 0) spanStart = x;
      else if (!inside && spanStart >= 0) {
        ctx.fillRect(spanStart, y, x - spanStart, 1);
        spanStart = -1;
      }
    }
  }
}

// 像素框（8-bit 缺角双边弹窗）
export function drawPixelBox(ctx, x, y, w, h, opts = {}) {
  const ix = x | 0, iy = y | 0, iw = w | 0, ih = h | 0;
  const fill = opts.fill || PAL.ink;
  const border = opts.border || PAL.white;
  const inner = opts.inner || PAL.gray;
  const shadow = opts.shadow !== false;
  if (shadow) {
    ctx.fillStyle = 'rgba(8,8,20,0.65)';
    ctx.fillRect(ix + 2, iy + 2, iw, ih);
  }
  // 外轮廓黑边
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(ix, iy + 1, iw, ih - 2);
  ctx.fillRect(ix + 1, iy, iw - 2, ih);
  // 填充底色
  ctx.fillStyle = fill;
  ctx.fillRect(ix + 2, iy + 2, iw - 4, ih - 4);
  // 外亮边框（缺四角像素）
  ctx.fillStyle = border;
  ctx.fillRect(ix + 2, iy + 1, iw - 4, 1);
  ctx.fillRect(ix + 2, iy + ih - 2, iw - 4, 1);
  ctx.fillRect(ix + 1, iy + 2, 1, ih - 4);
  ctx.fillRect(ix + iw - 2, iy + 2, 1, ih - 4);
  // 四角点缀
  ctx.fillStyle = inner;
  ctx.fillRect(ix + 2, iy + 2, 1, 1);
  ctx.fillRect(ix + iw - 3, iy + 2, 1, 1);
  ctx.fillRect(ix + 2, iy + ih - 3, 1, 1);
  ctx.fillRect(ix + iw - 3, iy + ih - 3, 1, 1);
  // 内细框
  ctx.fillRect(ix + 3, iy + 3, iw - 6, 1);
  ctx.fillRect(ix + 3, iy + ih - 4, iw - 6, 1);
  ctx.fillRect(ix + 3, iy + 3, 1, ih - 6);
  ctx.fillRect(ix + iw - 4, iy + 3, 1, ih - 6);
}

// 像素卤蛋图标（18×16 附近，中心对齐 cx, cy）
export function drawPixelEgg(ctx, cx, cy, scale = 1) {
  const s = scale;
  const p = (dx, dy, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(cx + dx * s), Math.round(cy + dy * s), Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)));
  };
  // 底部淡影
  p(-5, 6, 10, 2, PAL.ink);
  // 外轮廓
  p(-4, -7, 8, 1, PAL.ink);
  p(-6, -6, 12, 2, PAL.ink);
  p(-7, -4, 14, 7, PAL.ink);
  p(-6, 3, 12, 2, PAL.ink);
  p(-4, 5, 8, 1, PAL.ink);
  // 深酱色底
  p(-4, -6, 8, 11, PAL.eggDark);
  p(-5, -5, 10, 9, PAL.eggDark);
  p(-6, -3, 12, 5, PAL.eggDark);
  // 卤蛋主棕体
  p(-3, -5, 7, 9, PAL.eggMid);
  p(-5, -3, 10, 6, PAL.eggMid);
  // 油亮高光弧
  p(-3, -4, 5, 5, PAL.eggHi);
  p(-4, -2, 6, 3, PAL.eggHi);
  p(-2, -4, 2, 2, PAL.yellow);
  p(-3, -3, 1, 2, PAL.white);
  p(-2, -4, 1, 1, PAL.white);
  // 底部反光
  p(2, 2, 2, 1, PAL.eggHi);
}

// 像素兰花干图标（网格刀纹菱形豆干，中心对齐 cx, cy）
export function drawPixelLanhuagan(ctx, cx, cy, scale = 1) {
  const s = scale;
  const p = (dx, dy, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(cx + dx * s), Math.round(cy + dy * s), Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)));
  };
  // 菱形外框
  for (let r = -7; r <= 7; r++) {
    const hw = 8 - Math.abs(r);
    p(-hw, r, hw * 2, 1, PAL.ink);
  }
  // 豆干内体（金棕立体）
  for (let r = -6; r <= 6; r++) {
    const hw = 7 - Math.abs(r);
    p(-hw, r, hw * 2, 1, r < 0 ? PAL.tofuHi : PAL.tofuMid);
  }
  // 下侧厚度阴影
  for (let r = 1; r <= 6; r++) {
    const hw = 7 - Math.abs(r);
    p(0, r, hw, 1, PAL.tofuDark);
  }
  // 标志性斜交网格刀纹（兰花干精髓！）
  for (let r = -5; r <= 5; r++) {
    const hw = 6 - Math.abs(r);
    for (let c = -hw; c < hw; c++) {
      if (((c + r + 16) % 3 === 0) || ((c - r + 16) % 3 === 0)) {
        p(c, r, 1, 1, PAL.tofuDark);
      }
    }
  }
  // 顶部油光点
  p(-2, -4, 2, 1, PAL.yellow);
  p(-4, -1, 1, 1, PAL.white);
  p(1, -2, 1, 1, PAL.yellow);
}

// 像素红汤牛肉宽面碗（可缩放，供 s16 主画面与 s17 开场无缝衔接共用）
export function drawPixelBowl(ctx, cx, cy, opts = {}) {
  const scale = opts.scale ?? 1;
  const hasEgg = !!opts.hasEgg;
  const frame = opts.frame | 0;
  const recoil = opts.recoil || 0;

  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy + recoil));
  if (scale !== 1) ctx.scale(scale, scale);

  // 台面椭圆投影
  fillPxEllipse(ctx, 0, 18, 22, 4, PAL.ink);
  fillPxEllipse(ctx, 0, 17, 19, 3, PAL.woodDark);

  // 碗身轮廓（经典中式大碗：上宽下收 + 圈足）
  // 圈足
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(-13, 14, 26, 4);
  ctx.fillStyle = PAL.grayHi;
  ctx.fillRect(-11, 14, 22, 2);
  ctx.fillStyle = PAL.gray;
  ctx.fillRect(-11, 16, 22, 1);

  // 碗腹（逐行绘制外轮廓 + 瓷白底 + 青花纹）
  for (let y = -1; y <= 14; y++) {
    const t = (y + 1) / 15;
    const hw = Math.round(32 - t * t * 19);
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(-hw - 1, y, (hw + 1) * 2, 1);
    ctx.fillStyle = PAL.white;
    ctx.fillRect(-hw, y, hw * 2, 1);
    // 右侧明暗过渡
    const sh = Math.max(3, Math.round(hw * 0.45));
    ctx.fillStyle = PAL.cream;
    ctx.fillRect(hw - sh - 4, y, sh + 4, 1);
    ctx.fillStyle = PAL.grayHi;
    ctx.fillRect(hw - sh + 2, y, sh - 2, 1);
    ctx.fillStyle = PAL.gray;
    ctx.fillRect(hw - 4, y, 4, 1);
    // 青花回纹带（y = 3..7）
    if (y === 3 || y === 7) {
      ctx.fillStyle = PAL.bowlBlue;
      ctx.fillRect(-hw + 1, y, (hw - 1) * 2, 1);
    } else if (y >= 4 && y <= 6) {
      for (let x = -hw + 2; x < hw - 2; x++) {
        const pat = ((x + 40) % 6);
        const on = (y === 4 && pat < 4) || (y === 5 && (pat === 0 || pat === 3)) || (y === 6 && pat >= 2 && pat <= 5);
        if (on) {
          ctx.fillStyle = x > hw - 10 ? PAL.bowlBlueDark : PAL.bowlBlue;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }

  // 碗口椭圆外框与内沿
  fillPxEllipse(ctx, 0, -2, 33, 11, PAL.ink);
  fillPxEllipse(ctx, 0, -2, 32, 10, PAL.white);
  fillPxEllipse(ctx, 0, -2, 30, 9, PAL.bowlBlueHi);
  fillPxEllipse(ctx, 0, -1, 29, 8, PAL.soupDark);
  // 红汤汤面
  fillPxEllipse(ctx, 0, -1, 27, 7, PAL.soupRed);

  // 红油光晕（随 10Hz 帧微微闪烁）
  const oilShift = (frame % 4) - 1;
  ctx.fillStyle = PAL.oil;
  ctx.fillRect(-20 + oilShift, -4, 7, 1);
  ctx.fillRect(10 - oilShift, -5, 8, 1);
  ctx.fillRect(-12, 3, 9, 1);
  ctx.fillRect(14, 1, 6, 1);
  ctx.fillStyle = PAL.chili;
  ctx.fillRect(-22, -1, 5, 2);
  ctx.fillRect(16, -2, 6, 2);

  // 宽面条（交叠的暖白像素宽面带）
  const noodles = [
    [-19, -5, 16, 3],
    [-12, -2, 22, 3],
    [-16, 1, 19, 3],
    [-4, -6, 15, 3],
    [2, 0, 14, 3],
  ];
  for (const [nx, ny, nw, nh] of noodles) {
    ctx.fillStyle = PAL.tan;
    ctx.fillRect(nx, ny + nh, nw, 1);
    ctx.fillStyle = PAL.cream;
    ctx.fillRect(nx, ny + 1, nw, nh - 1);
    ctx.fillStyle = PAL.white;
    ctx.fillRect(nx + 1, ny, nw - 2, 2);
    // 挂在面上的红油点
    ctx.fillStyle = PAL.oil;
    ctx.fillRect(nx + 4, ny + 1, 2, 1);
  }

  // 大块卤牛肉粒（3 块）
  const beefs = [
    [-17, -6, 7, 5],
    [-4, -7, 8, 5],
    [-11, 0, 7, 4],
  ];
  for (const [bx, by, bw, bh] of beefs) {
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = PAL.eggDark;
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = PAL.eggMid;
    ctx.fillRect(bx, by, bw - 1, bh - 1);
    ctx.fillStyle = PAL.eggHi;
    ctx.fillRect(bx + 1, by, 2, 1);
  }

  // 青菜叶 + 葱花 + 干辣椒段
  ctx.fillStyle = PAL.greenDark;
  ctx.fillRect(-23, -4, 6, 4);
  ctx.fillStyle = PAL.green;
  ctx.fillRect(-22, -4, 5, 3);
  ctx.fillStyle = PAL.greenHi;
  ctx.fillRect(-21, -4, 3, 1);
  // 散落葱花
  const scallions = [[-7, -3], [5, -5], [1, 2], [14, -3], [-15, 3]];
  for (const [sx, sy] of scallions) {
    ctx.fillStyle = PAL.greenDark;
    ctx.fillRect(sx, sy + 1, 2, 1);
    ctx.fillStyle = PAL.greenHi;
    ctx.fillRect(sx, sy, 2, 1);
  }
  // 小红干辣椒
  ctx.fillStyle = PAL.chili;
  ctx.fillRect(15, -5, 5, 2);
  ctx.fillStyle = PAL.yellow;
  ctx.fillRect(19, -5, 1, 1);

  // 加上的油亮卤蛋！
  if (hasEgg) {
    drawPixelEgg(ctx, 11, -5, 0.92);
    // 蛋周红汤微涟漪
    ctx.fillStyle = PAL.oil;
    ctx.fillRect(3, 1, 16, 1);
  }

  // 碗边像素高光
  ctx.fillStyle = PAL.white;
  ctx.fillRect(-27, 1, 2, 4);
  ctx.fillRect(-26, 5, 1, 3);

  ctx.restore();
}

// 像素三角光标
export function drawPixelCursor(ctx, x, y, frame) {
  const bob = (frame % 4) < 2 ? 0 : 2;
  const ix = (x + bob) | 0, iy = y | 0;
  // 外黑边
  ctx.fillStyle = PAL.ink;
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(ix - 1 + i, iy - 6 + i, 2, 13 - i * 2);
  }
  // 明黄实心三角
  ctx.fillStyle = PAL.yellow;
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(ix + i, iy - 4 + i, 1, 9 - i * 2);
  }
  ctx.fillStyle = PAL.white;
  ctx.fillRect(ix + 1, iy - 3, 1, 3);
}

// 静态缓存：整个 470×270 像素背景（夜色窗景 + 砖墙 + 瓷砖 + 配菜台 + 卤蛋盆/兰花干盆/辣椒罐）
export function getPixelBackground() {
  return cached('s16:bg:v2', () => {
    const cv = makeCanvas(PX_W, PX_H);
    const ctx = cv.getContext('2d');

    // 1. 深蓝夜色墙面底色（含 Bayer 抖动渐变）
    ctx.fillStyle = PAL.night;
    ctx.fillRect(0, 0, PX_W, PX_H);
    for (let y = 0; y < 110; y++) {
      const grad = y / 110;
      for (let x = 0; x < PX_W; x++) {
        if (bayerPass(x, y, 0.45 * (1 - grad))) {
          ctx.fillStyle = PAL.ink;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }

    // 2. 像素砖墙（y = 26..108）
    const brickH = 8, brickW = 18;
    for (let row = 0; row < 11; row++) {
      const y = 24 + row * brickH;
      const off = (row & 1) ? (brickW >> 1) : 0;
      for (let bx = -brickW + off; bx < PX_W; bx += brickW) {
        const h = hash2(bx, row, 161);
        const col = h > 0.72 ? PAL.brickHi : h > 0.28 ? PAL.brick : PAL.brickDark;
        ctx.fillStyle = col;
        ctx.fillRect(bx + 1, y + 1, brickW - 2, brickH - 2);
        // 砖块顶缘亮边
        ctx.fillStyle = h > 0.5 ? PAL.brickHi : PAL.brick;
        ctx.fillRect(bx + 1, y + 1, brickW - 3, 1);
      }
    }

    // 3. 三扇夜市店铺玻璃窗（看到深蓝夜空与远方像素楼影）
    const windows = [
      [18, 34, 108, 64],
      [152, 34, 166, 64],
      [344, 34, 108, 64],
    ];
    for (const [wx, wy, ww, wh] of windows) {
      // 窗框外木沿
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
      ctx.fillStyle = PAL.woodMid;
      ctx.fillRect(wx - 1, wy - 1, ww + 2, wh + 2);
      // 窗内深夜空
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(wx, wy, ww, wh);
      for (let y = wy + 20; y < wy + wh; y++) {
        const lvl = (y - wy - 20) / (wh - 20);
        for (let x = wx; x < wx + ww; x++) {
          if (bayerPass(x, y, lvl * 0.7)) {
            ctx.fillStyle = PAL.night;
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      // 远处像素楼群剪影 + 暖黄小窗
      let bx = wx;
      let bi = 0;
      while (bx < wx + ww) {
        const bw = 10 + ((hash2(bx, wy, 162) * 14) | 0);
        const bh = 14 + ((hash2(bx, wy, 163) * 26) | 0);
        const by = wy + wh - bh;
        ctx.fillStyle = (bi & 1) ? '#171733' : '#202045';
        ctx.fillRect(bx, by, Math.min(bw, wx + ww - bx), bh);
        // 小灯窗
        for (let ly = by + 4; ly < wy + wh - 4; ly += 6) {
          for (let lx = bx + 2; lx < Math.min(bx + bw - 2, wx + ww - 2); lx += 4) {
            if (hash2(lx, ly, 164) > 0.68) {
              ctx.fillStyle = hash2(lx, ly, 165) > 0.5 ? PAL.yellow : PAL.oil;
              ctx.fillRect(lx, ly, 2, 2);
            }
          }
        }
        bx += bw + 1;
        bi++;
      }
      // 窗格木棂与玻璃反光斜纹
      ctx.fillStyle = PAL.woodDark;
      ctx.fillRect(wx + (ww >> 1), wy, 2, wh);
      ctx.fillRect(wx, wy + Math.round(wh * 0.55), ww, 2);
      ctx.fillStyle = 'rgba(248,244,227,0.12)';
      for (let d = 0; d < 18; d++) {
        ctx.fillRect(wx + 8 + d, wy + 22 - d, 2, 1);
        ctx.fillRect(wx + 13 + d, wy + 22 - d, 1, 1);
      }
    }

    // 4. 左右小黑板挂牌（增加面馆生活感，位于安全延展区）
    const drawMiniPlaque = (px, py, title) => {
      drawPixelBox(ctx, px, py, 44, 24, { fill: PAL.night, border: PAL.woodTop, inner: PAL.woodMid, shadow: true });
      const sp = getPixelTextSprite(title, 9, PAL.yellow, { shadow: PAL.ink });
      ctx.drawImage(sp, Math.round(px + (44 - sp.width) / 2), Math.round(py + (24 - sp.height) / 2));
    };
    drawMiniPlaque(130, 106, '宽面');
    drawMiniPlaque(296, 106, '红汤');

    // 5. 瓷砖防溅墙（y = 104..148）
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(0, 102, PX_W, 2);
    ctx.fillStyle = PAL.tileDark;
    ctx.fillRect(0, 104, PX_W, 44);
    for (let y = 104; y < 148; y += 11) {
      for (let x = 0; x < PX_W; x += 14) {
        const h = hash2(x, y, 166);
        ctx.fillStyle = h > 0.6 ? PAL.tileHi : PAL.tile;
        ctx.fillRect(x + 1, y + 1, 12, 9);
        ctx.fillStyle = 'rgba(248,244,227,0.08)';
        ctx.fillRect(x + 1, y + 1, 11, 1);
      }
    }

    // 6. 顶部三盏暖色吊灯（含像素灯罩与柔和抖动光锥）
    const lamps = [76, 235, 394];
    for (const lx of lamps) {
      // 柔和 Bayer 暖光锥
      for (let y = 38; y < 145; y++) {
        const span = Math.round(10 + (y - 38) * 0.45);
        const inten = Math.max(0, 1 - (y - 38) / 115) * 0.16;
        for (let x = lx - span; x <= lx + span; x++) {
          if (x < 0 || x >= PX_W) continue;
          const edge = 1 - Math.abs(x - lx) / (span + 1);
          if (bayerPass(x, y, inten * edge)) {
            ctx.fillStyle = 'rgba(255,209,102,0.22)';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      // 吊线与灯罩
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(lx - 1, 24, 2, 10);
      ctx.fillStyle = PAL.grayDark;
      ctx.fillRect(lx - 8, 34, 16, 3);
      ctx.fillStyle = PAL.grayHi;
      ctx.fillRect(lx - 6, 33, 12, 2);
      ctx.fillStyle = PAL.yellow;
      ctx.fillRect(lx - 3, 37, 6, 3);
      ctx.fillStyle = PAL.white;
      ctx.fillRect(lx - 1, 37, 2, 2);
    }

    // 7. 配菜台不锈钢后架（y = 136..162）
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(0, 143, PX_W, 2);
    ctx.fillStyle = PAL.steelDark;
    ctx.fillRect(0, 145, PX_W, 18);
    ctx.fillStyle = PAL.steel;
    ctx.fillRect(0, 145, PX_W, 11);
    ctx.fillStyle = PAL.steelHi;
    ctx.fillRect(0, 146, PX_W, 2);

    // ---- 配菜台盆罐 ----
    // 7a. 左侧延展区：红油辣椒罐 (x: 44..90)
    const drawChiliJar = (jx, jy) => {
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(jx - 1, jy - 1, 34, 28);
      ctx.fillStyle = PAL.steelHi;
      ctx.fillRect(jx, jy, 32, 4);
      ctx.fillStyle = PAL.soupDark;
      ctx.fillRect(jx + 1, jy + 4, 30, 22);
      ctx.fillStyle = PAL.soupRed;
      ctx.fillRect(jx + 3, jy + 5, 24, 19);
      ctx.fillStyle = PAL.oil;
      ctx.fillRect(jx + 5, jy + 7, 6, 12);
      // 勺柄斜插出罐口
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(jx + 22, jy - 10, 4, 12);
      ctx.fillStyle = PAL.steelHi;
      ctx.fillRect(jx + 23, jy - 9, 2, 10);
      // 罐身小红签
      ctx.fillStyle = PAL.white;
      ctx.fillRect(jx + 9, jy + 11, 14, 9);
      ctx.fillStyle = PAL.chili;
      ctx.fillRect(jx + 11, jy + 13, 10, 5);
    };
    drawChiliJar(52, 126);

    // 7b. 中左：卤蛋盆 (x: 112..182)
    const drawBasin = (bx, by, bw, bh, fillFn) => {
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = PAL.steelHi;
      ctx.fillRect(bx, by, bw, 3);
      ctx.fillStyle = PAL.steel;
      ctx.fillRect(bx, by + 3, bw, bh - 5);
      ctx.fillStyle = PAL.steelDark;
      ctx.fillRect(bx, by + bh - 2, bw, 2);
      // 盆内卤汤口
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(bx + 3, by + 2, bw - 6, bh - 7);
      ctx.fillStyle = PAL.eggDark;
      ctx.fillRect(bx + 4, by + 3, bw - 8, bh - 9);
      fillFn(bx + 4, by + 3, bw - 8, bh - 9);
      // 盆前缘
      ctx.fillStyle = PAL.steelHi;
      ctx.fillRect(bx + 2, by + bh - 6, bw - 4, 2);
    };

    drawBasin(112, 128, 72, 27, (ix, iy) => {
      const eggs = [[10, 9], [22, 7], [35, 9], [48, 7], [56, 10], [16, 13], [30, 13], [44, 13]];
      for (const [ex, ey] of eggs) {
        drawPixelEgg(ctx, ix + ex, iy + ey, 0.52);
      }
    });

    // 7c. 中右：兰花干盆 (x: 286..356)
    drawBasin(286, 128, 72, 27, (ix, iy) => {
      const tofus = [[11, 8], [24, 9], [37, 8], [50, 9], [18, 13], [32, 13], [46, 13]];
      for (const [tx, ty] of tofus) {
        drawPixelLanhuagan(ctx, ix + tx, iy + ty, 0.56);
      }
    });

    // 7d. 右侧延展区：葱花青菜盒 (x: 382..434)
    drawBasin(382, 130, 52, 25, (ix, iy, iw, ih) => {
      ctx.fillStyle = PAL.greenDark;
      ctx.fillRect(ix, iy + 2, iw, ih - 2);
      for (let k = 0; k < 46; k++) {
        const sx = ix + 2 + ((hash2(k, 1, 168) * (iw - 5)) | 0);
        const sy = iy + 2 + ((hash2(k, 2, 168) * (ih - 5)) | 0);
        ctx.fillStyle = (k % 3 === 0) ? PAL.greenHi : PAL.green;
        ctx.fillRect(sx, sy, 3, 2);
      }
    });

    // 8. 主配菜台木台面与滑轨（y = 160..210）
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(0, 160, PX_W, 2);
    ctx.fillStyle = PAL.woodTop;
    ctx.fillRect(0, 162, PX_W, 46);
    // 台面高光条
    ctx.fillStyle = PAL.cream;
    ctx.fillRect(0, 162, PX_W, 2);
    // 不锈钢滑动传菜轨道（y = 172..196）
    ctx.fillStyle = PAL.woodMid;
    ctx.fillRect(0, 171, PX_W, 27);
    ctx.fillStyle = PAL.steelDark;
    ctx.fillRect(0, 173, PX_W, 23);
    ctx.fillStyle = '#333b52';
    ctx.fillRect(0, 175, PX_W, 19);
    // 轨道上均匀分布的像素方向纹
    for (let x = 8; x < PX_W; x += 24) {
      ctx.fillStyle = PAL.steelDark;
      ctx.fillRect(x, 183, 8, 2);
      ctx.fillRect(x + 2, 181, 2, 6);
    }
    ctx.fillStyle = PAL.steel;
    ctx.fillRect(0, 174, PX_W, 1);
    ctx.fillRect(0, 194, PX_W, 1);

    // 9. 台面厚前缘与木条围板（y = 208..270）
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(0, 207, PX_W, 2);
    ctx.fillStyle = PAL.woodHi;
    ctx.fillRect(0, 209, PX_W, 6);
    ctx.fillStyle = PAL.woodMid;
    ctx.fillRect(0, 215, PX_W, 55);
    // 竖木条纹
    for (let x = 0; x < PX_W; x += 16) {
      ctx.fillStyle = PAL.woodDark;
      ctx.fillRect(x, 215, 2, 55);
      ctx.fillStyle = PAL.woodHi;
      ctx.fillRect(x + 2, 215, 1, 20);
    }
    // 底部柔和暗化抖动（让底部与右下风格卡区沉静耐看）
    for (let y = 224; y < PX_H; y++) {
      const lvl = Math.min(1, (y - 224) / 36);
      for (let x = 0; x < PX_W; x++) {
        if (bayerPass(x, y, lvl * 0.9)) {
          ctx.fillStyle = PAL.ink;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }

    return cv;
  });
}

// 像素星光 / 火花（用于夜窗与 "+1" 闪烁）
export function drawPixelStar(ctx, x, y, size, color) {
  const ix = x | 0, iy = y | 0;
  ctx.fillStyle = color;
  if (size <= 1) {
    ctx.fillRect(ix, iy, 1, 1);
  } else if (size === 2) {
    ctx.fillRect(ix, iy - 1, 1, 3);
    ctx.fillRect(ix - 1, iy, 3, 1);
  } else {
    ctx.fillRect(ix, iy - 2, 1, 5);
    ctx.fillRect(ix - 2, iy, 5, 1);
    ctx.fillStyle = PAL.white;
    ctx.fillRect(ix, iy, 1, 1);
  }
}
