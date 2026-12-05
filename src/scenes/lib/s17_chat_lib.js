// s17 早期聊天窗口共享绘制库（100% 虚构原创 UI、图标、头像、像素表情、Bayer 抖动板面动图）。
// 严禁出现任何真实品牌/产品标志；完全确定性（禁 Math.random）。
import { cached, makeCanvas, hash2 } from '../../kit/kit.js';
import { drawPixelBowl, PAL as P16 } from './s16_pixel_lib.js';

// 90s 经典桌面与聊天窗口色票
export const CHAT_PAL = {
  desk: '#3a6ea5',
  deskDark: '#2a5380',
  deskHi: '#4a80b8',
  face: '#c0c0c0',
  hi: '#ffffff',
  light: '#dfdfdf',
  shadow: '#808080',
  dark: '#0a0a0a',
  titleL: '#0a246a',
  titleM: '#2d5ea8',
  titleR: '#7aa4d9',
  bubbleW: '#ffffff',
  bubbleOther: '#f0f5fc',
  bubbleSelf: '#b5e7a0',
  bubbleBorder: '#7c93b2',
  bubbleSelfBorder: '#6fa45d',
  text: '#0a0a0a',
  muted: '#5c5c66',
};

// 经典 3D 凸起斜边矩形
export function bevelRaised(ctx, x, y, w, h, face = CHAT_PAL.face) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  ctx.fillStyle = face;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = CHAT_PAL.hi;
  ctx.fillRect(x, y, w - 1, 2);
  ctx.fillRect(x, y, 2, h - 1);
  ctx.fillStyle = CHAT_PAL.light;
  ctx.fillRect(x + 2, y + 2, w - 4, 1);
  ctx.fillRect(x + 2, y + 2, 1, h - 4);
  ctx.fillStyle = CHAT_PAL.dark;
  ctx.fillRect(x, y + h - 2, w, 2);
  ctx.fillRect(x + w - 2, y, 2, h);
  ctx.fillStyle = CHAT_PAL.shadow;
  ctx.fillRect(x + 2, y + h - 4, w - 4, 2);
  ctx.fillRect(x + w - 4, y + 2, 2, h - 4);
}

// 经典 3D 凹陷斜边矩形
export function bevelSunken(ctx, x, y, w, h, face = CHAT_PAL.hi) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  ctx.fillStyle = face;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = CHAT_PAL.shadow;
  ctx.fillRect(x, y, w - 1, 2);
  ctx.fillRect(x, y, 2, h - 1);
  ctx.fillStyle = CHAT_PAL.dark;
  ctx.fillRect(x + 2, y + 2, w - 4, 1);
  ctx.fillRect(x + 2, y + 2, 1, h - 4);
  ctx.fillStyle = CHAT_PAL.hi;
  ctx.fillRect(x, y + h - 2, w, 2);
  ctx.fillRect(x + w - 2, y, 2, h);
  ctx.fillStyle = CHAT_PAL.light;
  ctx.fillRect(x + 2, y + h - 3, w - 4, 1);
  ctx.fillRect(x + w - 3, y + 2, 1, h - 4);
}

// 像素矩阵精灵渲染器（缓存成小 canvas）
function bakeSprite(key, rows, palette) {
  return cached(`s17:sp:${key}`, () => {
    const h = rows.length;
    const w = rows[0].length;
    const cv = makeCanvas(w, h);
    const ctx = cv.getContext('2d');
    for (let y = 0; y < h; y++) {
      const r = rows[y];
      for (let x = 0; x < w; x++) {
        const ch = r[x];
        if (ch === '.' || ch === ' ') continue;
        const col = palette[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return cv;
  });
}

// ---------- 缓存青蓝 CRT 复古桌面背景（含细微 Bayer 抖动与微暗角） ----------
export function getDesktopWallpaper() {
  return cached('s17:desktop:v1', () => {
    const W = 470, H = 270; // 4 逻辑单位一格，放大铺满 [-440,1440]×[-40,1040]
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');
    const bayer = [
      [0, 8, 2, 10],
      [12, 4, 14, 6],
      [3, 11, 1, 9],
      [15, 7, 13, 5],
    ];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const dx = (x - W * 0.48) / (W * 0.55);
        const dy = (y - H * 0.44) / (H * 0.62);
        const r2 = dx * dx + dy * dy;
        const th = bayer[y & 3][x & 3] / 16;
        let col = CHAT_PAL.desk;
        if (r2 < 0.25 && th < (0.25 - r2) * 1.4) col = CHAT_PAL.deskHi;
        else if (r2 > 0.55 && th < (r2 - 0.55) * 1.05) col = CHAT_PAL.deskDark;
        // 极轻复古细网格纹理
        if ((y & 1) === 0 && (x & 3) === 0 && hash2(x, y, 171) > 0.85) col = CHAT_PAL.deskHi;
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return cv;
  });
}

// ---------- 原创 16×16 桌面像素图标（零真实商标） ----------
export function getDesktopIcon(kind) {
  if (kind === 'computer') {
    return bakeSprite('ico_pc', [
      '................',
      '..kkkkkkkkkkkk..',
      '.kwwwwwwwwwwwwk.',
      '.kwkkkkkkkkkkwk.',
      '.kwkbbbbbbbbkwk.',
      '.kwkbbccbbbbkwk.',
      '.kwkbcbbbbbbkwk.',
      '.kwkbbbbbbbbkwk.',
      '.kwkkkkkkkkkkwk.',
      '.kwwwwwwwwggwwk.',
      '..kkkkkkkkkkkk..',
      '.....kssssk.....',
      '..kkkkkkkkkkkk..',
      '.kwwwwwwkkggggk.',
      '.kssssssssssssk.',
      '..kkkkkkkkkkkk..',
    ], { k: '#111', w: '#e6e2d5', s: '#9a968a', g: '#3fae5a', b: '#2b6b9e', c: '#78d5f5' });
  }
  if (kind === 'folder') {
    return bakeSprite('ico_dir', [
      '................',
      '................',
      '.kkkkkk.........',
      'kyyyyyyk........',
      'kyyyyyykkkkkkkk.',
      'kyyyyyyyyyyyyyyk',
      'kwwwwwwwwwwwwwwk',
      'kyyyyyyyyyyyyyyk',
      'kyyyyyyyyyyyyyyk',
      'kyyyyyyyyyyyyyyk',
      'kyyyyyyyyyyyyyyk',
      'kyyyyyyyyyyyyyyk',
      'kddddddddddddddk',
      '.kkkkkkkkkkkkkk.',
      '................',
      '................',
    ], { k: '#221808', y: '#f2c94c', w: '#fff1a8', d: '#c99322' });
  }
  if (kind === 'chatapp') {
    // 虚构原创软件「午饭通」图标：对话气泡 + 一碗红汤面
    return bakeSprite('ico_lunch', [
      '..kkkkkkkkkkkk..',
      '.kwwwwwwwwwwwwk.',
      'kwwwwwwwwwwwwwwk',
      'kwwwwswwswwswwwk',
      'kwwwswwswwswwwwk',
      'kwwkkkkkkkkkkwwk',
      'kwwkrrrrrrrrkwwk',
      'kwwkwwwwwwwwkwwk',
      'kwwwkbbbbbbkwwwk',
      'kwwwwkkkkkkwwwwk',
      '.kwwwwwwwwwwwwk.',
      '..kkkkkkwwwkkk..',
      '.......kwwk.....',
      '......kwwk......',
      '......kkk.......',
      '................',
    ], { k: '#102040', w: '#ffffff', r: '#d63a2f', b: '#325b96', s: '#ffaa33' });
  }
  if (kind === 'note') {
    return bakeSprite('ico_note', [
      '...kkkkkkkkkk...',
      '..kwwkwwkwwkwk..',
      '..kwwwwwwwwwwk..',
      '..kwbbbbbbbbwk..',
      '..kwwwwwwwwwwk..',
      '..kwggggggggwk..',
      '..kwwwwwwwwwwk..',
      '..kwbbbbbbwwwk..',
      '..kwwwwwwwwwwk..',
      '..kwbbbbbbbbwk..',
      '..kwwwwwwwwwwk..',
      '..kwbbbbwwwrwk..',
      '..kwwwwwwwwwwk..',
      '..kddddddddddk..',
      '...kkkkkkkkkk...',
      '................',
    ], { k: '#1a1a2a', w: '#fffdf2', d: '#d6cfb8', b: '#4a6b9e', g: '#c8342a', r: '#f28530' });
  }
  // 回收桶
  return bakeSprite('ico_bin', [
    '.....kkkkkk.....',
    '..kkkkkkkkkkkk..',
    '.kwwwwwwwwwwwwk.',
    '..kkkkkkkkkkkk..',
    '...kssssssssk...',
    '...ksgskksgsk...',
    '...ksgskksgsk...',
    '...ksgskksgsk...',
    '...ksgskksgsk...',
    '...ksgskksgsk...',
    '...ksgskksgsk...',
    '...ksgskksgsk...',
    '...kddddddddk...',
    '....kkkkkkkk....',
    '................',
    '................',
  ], { k: '#1a1a1a', w: '#e0e0e0', s: '#b5b8c2', g: '#707582', d: '#7d828f' });
}

// ---------- 原创 16×16 联系人像素头像（老张 / 小王 / 我） ----------
export function getAvatarSprite(who) {
  if (who === 'laozhang') {
    return bakeSprite('av_zhang', [
      'bbbbbbbbbbbbbbbb',
      'bbbbkkkkkkkkbbbb',
      'bbbkkkkkkkkkkbbb',
      'bbkksssssssskkbb',
      'bbksssssssssskbb',
      'bbkskkksskkkskbb',
      'bbkskwkkkkwkskbb',
      'bbkskkksskkkskbb',
      'bbksssssssssskbb',
      'bbbksscmmcsskbbb',
      'bbbbksssssskbbbb',
      'bbkkttwwwwttkkbb',
      'bkttttwwwwttttkb',
      'bkttttttttttttkb',
      'bkttttttttttttkb',
      'bbbbbbbbbbbbbbbb',
    ], { b: '#dce8f5', k: '#1c1c28', s: '#f5cfa8', w: '#ffffff', m: '#9e533e', c: '#e8a88a', t: '#2e6b62' });
  }
  if (who === 'xiaowang') {
    return bakeSprite('av_wang', [
      'bbbbbbbbbbbbbbbb',
      'bbbkkbkkbkkbbbbb',
      'bbkkkkkkkkkkbbbb',
      'bbkkkkkkkkkkkbbb',
      'bbksssssssskkbbb',
      'bbkssksssksskbbb',
      'bbkssksssksskbbb',
      'bbkssssssssskbbb',
      'bbksswwwwssskbbb',
      'bbbksrrrrsskbbbb',
      'bbbbkssssskbbbbb',
      'bbkkoooooookkbbb',
      'bkooooyyyyooookb',
      'bkooooooooooookb',
      'bkooooooooooookb',
      'bbbbbbbbbbbbbbbb',
    ], { b: '#fff0d6', k: '#221814', s: '#f8d3ad', w: '#ffffff', r: '#d9534f', o: '#e8762c', y: '#ffd166' });
  }
  // 我
  return bakeSprite('av_me', [
    'bbbbbbbbbbbbbbbb',
    'bbbbkkkkkkkkbbbb',
    'bbbkuuuuuuuukbbb',
    'bbkuuuuuuuuuukbb',
    'bbkkkkkkkkkkkkbb',
    'bbksssssssssskbb',
    'bbksskssssksskbb',
    'bbksssssssssskbb',
    'bbksscssssccskbb',
    'bbbkssttttskbbbb',
    'bbbbkssssskbbbbb',
    'bbkkggggggggkkbb',
    'bkggggwwwwggggkb',
    'bkggggggggggggkb',
    'bkggggggggggggkb',
    'bbbbbbbbbbbbbbbb',
  ], { b: '#dff5e6', k: '#1a2433', u: '#305c9c', s: '#f5cfa8', c: '#f29e8e', t: '#8c4030', g: '#3fae5a', w: '#ffffff' });
}

// ---------- 原创 16×16 动画像素表情：竖大拇指像素手（8Hz） ----------
export function getEmojiThumbsUp(frame) {
  const f = frame & 1;
  return bakeSprite(`em_thumb_${f}`, [
    f ? '......kkkk......' : '................',
    f ? '.....kyyyyk.....' : '......kkkk......',
    '.....kywwyk.....',
    '.....kyyyyk.....',
    '....kyyyyyk.....',
    '..kkkyyyyykkkk..',
    '.kbbkyyyyyyyyyk.',
    '.kbbkyyyyywyyyk.',
    '.kbbkyyyyykkkk..',
    '.kbbkyyyyyyyyyk.',
    '.kbbkyyyyykkkk..',
    '.kbbkyyyyyyyyk..',
    '.kbbkyyyyykkk...',
    '.kbbkdddddk.....',
    '..kkkkkkkk......',
    '................',
  ], { k: '#2b1b0e', y: '#ffd166', w: '#fff6d6', d: '#d99a2b', b: '#325b96' });
}

// ---------- 原创 16×16 动画像素表情：流口水小圆脸（8Hz） ----------
export function getEmojiDrool(frame) {
  const f = frame % 3;
  const d1 = f === 0 ? 'ccc' : f === 1 ? 'ccc' : 'cc.';
  const d2 = f === 0 ? '.c.' : f === 1 ? 'cc.' : 'ccc';
  const d3 = f === 2 ? '.c.' : '...';
  return bakeSprite(`em_drool_${f}`, [
    '....kkkkkkkk....',
    '..kkyyyyyyyykk..',
    '.kyyywwyyyyyyyk.',
    '.kyywyyyyyyyyyk.',
    'kyyykkyyyykkyyyk',
    'kyyk..kyyk..kyyk',
    'kyyyyyyyyyyyyyyk',
    'kyyppyyyyyyppyyk',
    'kyyyykkkkkkyyyyk',
    'kyyyykrrrrkyyyyk',
    '.kyyykrr' + d1 + 'yyyk.',
    '.kyyyykk' + d1 + 'yyk.',
    '..kkyyy' + d2 + 'yykk..',
    '....kkk' + d2 + 'kkk...',
    '.......' + d3 + '......',
    '................',
  ], { k: '#2b1c0e', y: '#ffd166', w: '#fff7d6', p: '#ff8a8a', r: '#c8342a', c: '#66d9ff' });
}

// ---------- 核心亮点：带 4×4 Bayer 有序抖动的 8Hz 冒热气板面 GIF 动图 ----------
// 预渲染 8 帧（对应 8 Hz 的 1 秒循环）并做真正的 Bayer 抖动量化，零运行期开销！
const GIF_W = 122, GIF_H = 88;
const GIF_PALETTE = [
  [18, 16, 30],    // 深墨轮廓
  [54, 34, 40],    // 暗店背景
  [92, 54, 48],    // 暖暗墙
  [164, 114, 72],  // 木桌暗
  [212, 168, 112], // 木桌亮
  [248, 244, 227], // 瓷白 / 宽面亮
  [228, 214, 178], // 面条暖影
  [186, 166, 126], // 面条深影
  [50, 91, 150],   // 青花蓝
  [98, 148, 212],  // 青花亮蓝
  [124, 26, 24],   // 深红汤
  [200, 52, 42],   // 红汤主红
  [234, 82, 56],   // 辣椒亮红
  [244, 138, 48],  // 红油橙
  [255, 209, 102], // 蛋黄 / 高光黄
  [74, 34, 16],    // 深卤牛肉 / 蛋暗
  [140, 74, 32],   // 卤蛋中棕
  [196, 114, 54],  // 卤蛋油亮
  [30, 92, 48],    // 青菜深绿
  [64, 176, 92],   // 葱花绿
  [136, 226, 144], // 葱花亮绿
  [255, 255, 255], // 蒸汽纯白
];

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function nearestPalColor(r, g, b) {
  let best = 0, bestD = 1e9;
  for (let i = 0; i < GIF_PALETTE.length; i++) {
    const p = GIF_PALETTE[i];
    const dr = r - p[0], dg = g - p[1], db = b - p[2];
    const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
    if (d < bestD) { bestD = d; best = i; }
  }
  return GIF_PALETTE[best];
}

export function getBanmianGifFrame(frameIdx) {
  const fi = ((frameIdx % 8) + 8) % 8;
  return cached(`s17:gif:v1:${fi}`, () => {
    const cv = makeCanvas(GIF_W, GIF_H);
    const ctx = cv.getContext('2d');

    // 1. 暖色复古餐桌背景（带渐变，经 Bayer 抖动后出现极地道 90s GIF 颗粒感！）
    const bgGrd = ctx.createLinearGradient(0, 0, 0, 44);
    bgGrd.addColorStop(0, '#2a1d28');
    bgGrd.addColorStop(1, '#5e3830');
    ctx.fillStyle = bgGrd;
    ctx.fillRect(0, 0, GIF_W, 44);

    // 背景暖光圆晕
    const rad = ctx.createRadialGradient(61, 36, 4, 61, 36, 56);
    rad.addColorStop(0, 'rgba(255,209,102,0.34)');
    rad.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, GIF_W, 50);

    // 餐桌木面
    const tbGrd = ctx.createLinearGradient(0, 42, 0, GIF_H);
    tbGrd.addColorStop(0, '#c89660');
    tbGrd.addColorStop(1, '#8c5a34');
    ctx.fillStyle = tbGrd;
    ctx.fillRect(0, 42, GIF_W, GIF_H - 42);
    // 复古格子桌布斜线
    ctx.fillStyle = 'rgba(255,244,220,0.16)';
    for (let x = -20; x < GIF_W + 20; x += 14) {
      ctx.fillRect(x, 42, 6, GIF_H - 42);
    }

    // 2. 冒热气板面碗（继承第 16 格加了卤蛋的宽面红汤碗！）
    drawPixelBowl(ctx, 61, 56, { scale: 1.18, hasEgg: true, frame: fi });

    // 3. 动图内三股上升白色热气（8Hz 循环，向上抵达顶缘）
    for (let k = 0; k < 3; k++) {
      const bx = 43 + k * 18;
      ctx.strokeStyle = 'rgba(255,255,255,0.78)';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let s = 0; s <= 12; s++) {
        const u = s / 12;
        const ph = (fi / 8 + k * 0.33) * Math.PI * 2;
        const sx = bx + Math.sin(u * 4.5 - ph) * (4 + u * 4);
        const sy = 44 - u * 42;
        if (s === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    // 4. 对整张 122×88 动图执行 4×4 Bayer 有序抖动量化到 22 色 GIF 调色板！
    const img = ctx.getImageData(0, 0, GIF_W, GIF_H);
    const d = img.data;
    const spread = 34; // 有序抖动幅度，显出地道早期 GIF 网点感
    for (let y = 0; y < GIF_H; y++) {
      for (let x = 0; x < GIF_W; x++) {
        const i = (y * GIF_W + x) * 4;
        const m = (BAYER4[y & 3][x & 3] / 16 - 0.5) * spread;
        const r = Math.max(0, Math.min(255, d[i] + m));
        const g = Math.max(0, Math.min(255, d[i + 1] + m));
        const b = Math.max(0, Math.min(255, d[i + 2] + m));
        const q = nearestPalColor(r, g, b);
        d[i] = q[0];
        d[i + 1] = q[1];
        d[i + 2] = q[2];
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // 5. 右上角精致小「GIF」像素标签（硬边缘）
    ctx.fillStyle = '#0a246a';
    ctx.fillRect(GIF_W - 21, 3, 18, 9);
    ctx.fillStyle = '#ffffff';
    // 3x5 微型字母 G I F
    const gifBits = [
      '111.1.111',
      '1...1.1..',
      '1.1.1.11.',
      '1.1.1.1..',
      '111.1.1..',
    ];
    for (let ry = 0; ry < 5; ry++) {
      for (let rx = 0; rx < 9; rx++) {
        if (gifBits[ry][rx] === '1') ctx.fillRect(GIF_W - 17 + rx, 5 + ry, 1, 1);
      }
    }

    // 外细黑框
    ctx.strokeStyle = '#181422';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, GIF_W - 1, GIF_H - 1);

    return cv;
  });
}

// 供 0-1s 无缝承接 16 格缩小的碗使用的小离屏精灵
export function getHandoffBowlSprite(frame) {
  const f = ((frame % 4) + 4) % 4;
  return cached(`s17:handoff_bowl:${f}`, () => {
    const cv = makeCanvas(80, 56);
    const ctx = cv.getContext('2d');
    drawPixelBowl(ctx, 40, 30, { scale: 1, hasEgg: true, frame: f });
    return cv;
  });
}

export { GIF_W, GIF_H, P16 };
