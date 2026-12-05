// s06 市井界画：宋代界画建筑与市井元素私有绘图库（石家庄街市木构店铺、斗拱、瓦檐、门窗格、幌子、点景人物、室内青砖灶台与老卤铁锅、羊肉碗/牛肉碗/长柄勺）。
// 全部确定性，无 Math.random；大面积界画街景与室内背景离屏缓存，逐帧只合成与少量动态元素。
import { VIEW, LS, BLEED_X, rng, hex, rgba, cached, makeCanvas, polyPath, FONTS } from '../../kit/kit.js';
import { drawPaper } from '../../kit/ink.js';
import { clamp, smooth, lerp } from '../../beat/beat.js';

export const PAL = {
  silk: '#d9c9a0',
  silkL: '#ebe0c2',
  silkD: '#b59d6e',
  ink: '#3a2a1c',
  inkD: '#24180f',
  inkSoft: '#6d5842',
  ochre: '#a8743e',
  ochreL: '#c99b66',
  ochreD: '#794d24',
  qing: '#4f7a86',
  qingD: '#32515a',
  qingL: '#7a9ea6',
  zhu: '#b0412a',
  zhuD: '#7f2716',
  noodle: '#efe2b8',
};
const cINK = hex(PAL.ink), cINKD = hex(PAL.inkD), cOCHRE = hex(PAL.ochre), cQING = hex(PAL.qing), cZHU = hex(PAL.zhu);

export const BG_Y0 = -60, BG_H = 1120;
// 匹配转场共享碗口椭圆（前景羊肉碗滑出前与后景牛肉碗完全重合于此！）
export const RIM = { cx: 500, cy: 585, rx: 186, ry: 57 };
// 店铺大门洞口逻辑坐标（镜头穿过此门）
export const DOOR = { x: 404, y: 446, w: 192, h: 268, cx: 500, cy: 580 };

// ---------- 界尺基础笔法 ----------
export function ruledLine(ctx, x1, y1, x2, y2, w = 1.2, col = PAL.ink, a = 0.88) {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.globalAlpha *= a;
  ctx.lineWidth = w;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

export function ruledRect(ctx, x, y, w, h, fill, strokeW = 1.2, strokeCol = PAL.ink) {
  ctx.save();
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
  if (strokeW > 0) {
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = strokeW;
    ctx.strokeRect(x, y, w, h);
  }
  ctx.restore();
}

/** 宋代斗拱（一攒精细界画斗拱） */
export function drawDougong(ctx, cx, y, sc = 1) {
  ctx.save();
  ctx.translate(cx, y);
  ctx.scale(sc, sc);
  ruledRect(ctx, -9, 0, 18, 8, PAL.ochreD, 1.0, PAL.inkD);
  ruledRect(ctx, -18, -7, 36, 7, PAL.ochre, 1.0, PAL.inkD);
  for (const dx of [-15, 0, 15]) ruledRect(ctx, dx - 4, -12, 8, 5, PAL.ochreL, 0.9, PAL.inkD);
  ruledRect(ctx, -22, -18, 44, 6, PAL.ochre, 1.0, PAL.inkD);
  ctx.restore();
}

/** 宋代青瓦飞檐屋顶（石青敷色 + 界尺瓦垄 + 滴水瓦当 + 正脊鸱吻） */
export function drawTiledRoof(ctx, x, y, w, h, lift = 18, ridgeInset = 32) {
  ctx.save();
  const xL = x, xR = x + w;
  const rL = x + ridgeInset, rR = x + w - ridgeInset;
  const topY = y - h;

  ctx.beginPath();
  ctx.moveTo(xL - 10, y - lift);
  ctx.quadraticCurveTo(xL + w * 0.12, y + 4, xL + w * 0.5, y + 3);
  ctx.quadraticCurveTo(xR - w * 0.12, y + 4, xR + 10, y - lift);
  ctx.quadraticCurveTo(rR + ridgeInset * 0.45, topY + h * 0.45, rR, topY);
  ctx.lineTo(rL, topY);
  ctx.quadraticCurveTo(rL - ridgeInset * 0.45, topY + h * 0.45, xL - 10, y - lift);
  ctx.closePath();

  const gr = ctx.createLinearGradient(0, topY, 0, y + 4);
  gr.addColorStop(0, '#3d616b');
  gr.addColorStop(0.55, PAL.qing);
  gr.addColorStop(1, '#2f4c54');
  ctx.fillStyle = gr;
  ctx.fill();

  ctx.save();
  ctx.clip();
  const nTiles = Math.max(12, Math.round(w / 11));
  for (let i = 0; i <= nTiles; i++) {
    const u = i / nTiles;
    const bx = lerp(xL - 8, xR + 8, u);
    const tx = lerp(rL, rR, u);
    const edgeDrop = Math.pow(Math.abs(u - 0.5) * 2, 2.4) * lift;
    const by = y + 3 - edgeDrop;
    ruledLine(ctx, tx, topY, bx, by, 1.15, PAL.inkD, 0.54);
    ruledLine(ctx, tx + 2.2, topY, bx + 2.4, by, 0.8, PAL.qingL, 0.36);
  }
  for (let r = 1; r <= 4; r++) {
    const v = r / 5;
    const yy = lerp(topY, y, v);
    ruledLine(ctx, xL - 12, yy, xR + 12, yy, 0.65, PAL.inkD, 0.25);
  }
  ctx.restore();

  ctx.strokeStyle = PAL.inkD;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const nDrip = Math.max(10, Math.round(w / 13));
  ctx.fillStyle = PAL.silkL;
  ctx.strokeStyle = PAL.inkD;
  ctx.lineWidth = 0.85;
  for (let i = 1; i < nDrip; i++) {
    const u = i / nDrip;
    const dx = lerp(xL - 4, xR + 4, u);
    const edgeDrop = Math.pow(Math.abs(u - 0.5) * 2, 2.4) * lift;
    const dy = y + 3 - edgeDrop;
    ctx.beginPath();
    ctx.arc(dx, dy + 1, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ruledRect(ctx, rL - 3, topY - 6, rR - rL + 6, 7, '#2f4950', 1.3, PAL.inkD);
  ruledLine(ctx, rL - 2, topY - 3, rR + 2, topY - 3, 0.9, PAL.silkL, 0.45);
  for (const [sx, dir] of [[rL - 3, -1], [rR + 3, 1]]) {
    ctx.fillStyle = PAL.qingD;
    ctx.strokeStyle = PAL.inkD;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sx, topY + 1);
    ctx.lineTo(sx + dir * 8, topY - 12);
    ctx.lineTo(sx + dir * 2, topY - 14);
    ctx.lineTo(sx - dir * 3, topY - 5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

/** 宋代格子门窗（精细木棂格 + 桑皮纸淡暖色） */
export function drawLattice(ctx, x, y, w, h, cols = 4, rows = 5, paperCol = '#e9ddb8') {
  ctx.save();
  ruledRect(ctx, x, y, w, h, paperCol, 1.4, PAL.inkD);
  ruledRect(ctx, x + 3, y + 3, w - 6, h - 6, null, 0.9, PAL.ochreD);
  for (let c = 1; c < cols; c++) {
    const lx = x + (w * c) / cols;
    ruledLine(ctx, lx, y + 3, lx, y + h - 3, 0.9, PAL.ink, 0.65);
  }
  for (let r = 1; r < rows; r++) {
    const ly = y + (h * r) / rows;
    ruledLine(ctx, x + 3, ly, x + w - 3, ly, 0.9, PAL.ink, 0.65);
  }
  const skirtH = h * 0.24;
  ruledRect(ctx, x + 2, y + h - skirtH, w - 4, skirtH - 2, PAL.ochreL, 1.0, PAL.ink);
  ruledRect(ctx, x + 6, y + h - skirtH + 4, w - 12, skirtH - 10, null, 0.75, PAL.ochreD);
  ctx.restore();
}

function drawStreetTree(ctx, x, y, h, seed) {
  const r = rng(seed);
  ctx.save();
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x - 8, y - h * 0.45, x + 5, y - h * 0.72);
  ctx.stroke();
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    const bx = x + (i - 1.5) * 14, by = y - h * (0.62 + r() * 0.16);
    ctx.beginPath(); ctx.moveTo(x + 2, y - h * 0.56); ctx.lineTo(bx + (r() - 0.5) * 28, by - 18); ctx.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const lx = x + (r() - 0.5) * h * 0.85, ly = y - h * (0.58 + r() * 0.34);
    ctx.fillStyle = rgba(hex(i % 2 ? '#6e8462' : '#566d5e'), 0.28);
    ctx.beginPath(); ctx.ellipse(lx, ly, 16 + r() * 14, 9 + r() * 7, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(58,42,28,0.34)';
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 24; i++) {
    const lx = x + (r() - 0.5) * h * 0.82, ly = y - h * (0.62 + r() * 0.25);
    const len = 18 + r() * 34;
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.quadraticCurveTo(lx + 4, ly + len * 0.5, lx + 2, ly + len); ctx.stroke();
  }
  ctx.restore();
}

// ---------- 缓存层 1：石家庄宋代界画街市（大门洞口透明，透出室内！） ----------
export function streetLayer() {
  return cached('s06:street-v2', () => {
    const W = 1920, H = Math.ceil(BG_H * LS);
    const cv = makeCanvas(W, H), ctx = cv.getContext('2d');
    ctx.setTransform(LS, 0, 0, LS, BLEED_X * LS, -BG_Y0 * LS);

    // 1) 旧绢底
    ctx.fillStyle = PAL.silk;
    ctx.fillRect(VIEW.x0 - 10, BG_Y0, VIEW.x1 - VIEW.x0 + 20, BG_H);
    drawPaper(ctx, 'silk', 0, 6);

    const sky = ctx.createLinearGradient(0, 0, 0, 320);
    sky.addColorStop(0, 'rgba(235,224,194,0.40)');
    sky.addColorStop(1, 'rgba(217,201,160,0)');
    ctx.fillStyle = sky;
    ctx.fillRect(VIEW.x0, 0, VIEW.x1 - VIEW.x0, 320);

    // 2) 远景：淡青远山 + 石家庄东门城楼 + 远瓦檐
    ctx.save();
    ctx.globalAlpha = 0.52;
    ctx.fillStyle = 'rgba(130,148,142,0.22)';
    ctx.beginPath();
    ctx.moveTo(VIEW.x0, 220);
    ctx.quadraticCurveTo(-80, 125, 220, 195);
    ctx.quadraticCurveTo(640, 110, 1080, 185);
    ctx.quadraticCurveTo(1280, 140, VIEW.x1, 210);
    ctx.lineTo(VIEW.x1, 340); ctx.lineTo(VIEW.x0, 340); ctx.closePath();
    ctx.fill();
    // 城墙与城楼（左远）
    ruledRect(ctx, -370, 185, 290, 140, '#b9a67d', 1.0, PAL.inkSoft);
    for (let x = -360; x < -90; x += 26) ruledRect(ctx, x, 174, 15, 11, '#b9a67d', 0.9, PAL.inkSoft);
    ruledRect(ctx, -295, 125, 130, 52, '#c8b082', 1.0, PAL.inkSoft);
    drawTiledRoof(ctx, -312, 132, 164, 46, 10, 26);
    drawTiledRoof(ctx, 880, 195, 260, 56, 12, 34);
    drawTiledRoof(ctx, 1110, 225, 270, 52, 10, 30);
    const mist = ctx.createLinearGradient(0, 150, 0, 330);
    mist.addColorStop(0, 'rgba(222,208,172,0)');
    mist.addColorStop(0.6, 'rgba(222,208,172,0.55)');
    mist.addColorStop(1, 'rgba(222,208,172,0)');
    ctx.fillStyle = mist;
    ctx.fillRect(VIEW.x0, 150, VIEW.x1 - VIEW.x0, 180);
    ctx.restore();

    drawStreetTree(ctx, 178, 435, 170, 610);
    drawStreetTree(ctx, 845, 445, 155, 611);

    // 3) 街道石板路面（y: 715..1000，底部柔和留白给字幕）
    const roadG = ctx.createLinearGradient(0, 710, 0, 1000);
    roadG.addColorStop(0, '#c7b284');
    roadG.addColorStop(0.55, '#d5c398');
    roadG.addColorStop(1, '#cbb688');
    ctx.fillStyle = roadG;
    ctx.fillRect(VIEW.x0, 712, VIEW.x1 - VIEW.x0, 340);
    ruledLine(ctx, VIEW.x0, 715, VIEW.x1, 715, 1.8, PAL.ink, 0.72);
    ruledLine(ctx, VIEW.x0, 725, VIEW.x1, 725, 1.1, PAL.ink, 0.48);
    const slabRows = [748, 778, 814, 856, 905];
    slabRows.forEach((ry, idx) => {
      const a = 0.34 - idx * 0.055;
      ruledLine(ctx, VIEW.x0, ry, VIEW.x1, ry, 0.9, PAL.ink, a);
      const step = 95 + idx * 18;
      const off = (idx % 2) * (step * 0.5);
      for (let sx = -360 + off; sx < 1380; sx += step) {
        const nextY = slabRows[idx + 1] ?? 960;
        ruledLine(ctx, sx, ry, sx + (sx - 500) * 0.06, nextY, 0.75, PAL.ink, a * 0.75);
      }
    });

    // 4) 左侧邻铺：茶肆米行
    ruledRect(ctx, -350, 388, 520, 326, '#e2d3ad', 1.4, PAL.ink);
    ctx.fillStyle = 'rgba(48,34,20,0.14)';
    ctx.fillRect(-350, 388, 520, 26); // 檐下深影
    for (const px of [-342, -165, 12, 160]) {
      ruledRect(ctx, px, 388, 16, 326, PAL.ochre, 1.2, PAL.inkD);
      ruledRect(ctx, px - 3, 704, 22, 10, '#8d8572', 1.0, PAL.inkD);
    }
    ruledRect(ctx, -352, 384, 530, 18, PAL.ochreD, 1.2, PAL.inkD);
    drawLattice(ctx, -315, 422, 138, 175, 4, 5);
    drawLattice(ctx, -138, 422, 138, 175, 4, 5);
    ruledRect(ctx, 32, 575, 124, 138, PAL.ochreL, 1.2, PAL.inkD);
    for (let s = 0; s < 3; s++) {
      ctx.fillStyle = '#d4c399'; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.ellipse(58 + s * 32, 566, 17, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    for (const dx of [-255, -75, 92]) drawDougong(ctx, dx, 384, 0.92);
    drawTiledRoof(ctx, -372, 372, 565, 106, 16, 38);

    // 5) 右侧邻铺：干椒香料肉铺
    ruledRect(ctx, 822, 392, 550, 322, '#e2d2ab', 1.4, PAL.ink);
    ctx.fillStyle = 'rgba(48,34,20,0.14)';
    ctx.fillRect(822, 392, 550, 26);
    for (const px of [828, 1005, 1185, 1350]) {
      ruledRect(ctx, px, 392, 16, 322, PAL.ochre, 1.2, PAL.inkD);
      ruledRect(ctx, px - 3, 704, 22, 10, '#8d8572', 1.0, PAL.inkD);
    }
    ruledRect(ctx, 818, 388, 560, 18, PAL.ochreD, 1.2, PAL.inkD);
    drawLattice(ctx, 1030, 426, 145, 168, 4, 5);
    drawLattice(ctx, 1208, 426, 134, 168, 4, 5);
    ruledRect(ctx, 850, 568, 148, 145, PAL.ochreL, 1.2, PAL.inkD);
    for (let k = 0; k < 5; k++) {
      const cx = 870 + k * 27;
      ruledLine(ctx, cx, 406, cx, 495, 0.9, PAL.ink, 0.7);
      for (let j = 0; j < 4; j++) {
        ctx.fillStyle = PAL.zhu; ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.ellipse(cx + (j % 2 ? 3 : -3), 426 + j * 16, 3.2, 7.5, (j % 2 ? 0.25 : -0.25), 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
    }
    for (const dx of [916, 1095, 1272]) drawDougong(ctx, dx, 388, 0.92);
    drawTiledRoof(ctx, 804, 376, 588, 104, 16, 40);

    // 6) 中央主铺：两层宋代木构「板面馆」
    ruledRect(ctx, 232, 198, 536, 134, '#e6d8b4', 1.4, PAL.inkD);
    ctx.fillStyle = 'rgba(48,34,20,0.14)';
    ctx.fillRect(232, 198, 536, 20);
    for (const px of [238, 380, 608, 748]) ruledRect(ctx, px, 198, 14, 134, PAL.ochre, 1.2, PAL.inkD);
    drawLattice(ctx, 260, 212, 112, 92, 4, 3, '#efe4c4');
    drawLattice(ctx, 402, 212, 196, 92, 6, 3, '#f2e8c9');
    drawLattice(ctx, 628, 212, 112, 92, 4, 3, '#efe4c4');
    ruledRect(ctx, 224, 304, 552, 26, '#c79a61', 1.2, PAL.inkD);
    ruledLine(ctx, 224, 312, 776, 312, 1.0, PAL.inkD, 0.8);
    for (let bx = 240; bx <= 760; bx += 22) ruledLine(ctx, bx, 304, bx, 330, 1.0, PAL.inkD, 0.72);
    for (const dx of [268, 384, 500, 616, 732]) drawDougong(ctx, dx, 198, 0.98);
    drawTiledRoof(ctx, 192, 184, 616, 122, 22, 54);

    // 一楼檐口大梁与平座屋檐
    drawTiledRoof(ctx, 182, 366, 636, 52, 12, 24);
    ruledRect(ctx, 198, 366, 604, 22, PAL.ochreD, 1.4, PAL.inkD);
    ruledLine(ctx, 198, 372, 802, 372, 0.9, PAL.ochreL, 0.7);
    ruledLine(ctx, 198, 382, 802, 382, 0.9, PAL.inkD, 0.75);
    for (const dx of [224, 340, 448, 552, 660, 776]) drawDougong(ctx, dx, 388, 0.95);

    // 一楼立面墙体与门窗
    ruledRect(ctx, 202, 388, 596, 326, '#e7d9b5', 1.5, PAL.inkD);
    ctx.fillStyle = 'rgba(48,34,20,0.16)';
    ctx.fillRect(202, 388, 596, 26); // 檐下深影
    ruledRect(ctx, 204, 612, 188, 102, '#9fa59f', 1.2, PAL.inkD);
    ruledRect(ctx, 608, 612, 188, 102, '#9fa59f', 1.2, PAL.inkD);
    for (const bx0 of [204, 608]) {
      for (let by = 626; by < 712; by += 14) {
        ruledLine(ctx, bx0, by, bx0 + 188, by, 0.7, PAL.ink, 0.45);
        const off = ((by / 14) | 0) % 2 ? 16 : 0;
        for (let bx = bx0 + off; bx < bx0 + 188; bx += 32) ruledLine(ctx, bx, by, bx, by + 14, 0.65, PAL.ink, 0.35);
      }
    }
    drawLattice(ctx, 228, 434, 152, 172, 5, 5, '#f2e5be');
    drawLattice(ctx, 620, 434, 152, 172, 5, 5, '#f2e5be');
    for (const px of [202, 386, 598, 780]) {
      ruledRect(ctx, px, 388, 18, 326, PAL.ochre, 1.3, PAL.inkD);
      ruledLine(ctx, px + 4, 390, px + 4, 712, 0.8, PAL.ochreL, 0.55);
      ruledRect(ctx, px - 4, 702, 26, 12, '#8b8372', 1.1, PAL.inkD);
    }

    // 门楣横匾「板面馆」
    ruledRect(ctx, 412, 392, 176, 44, '#2d2016', 1.6, PAL.inkD);
    ruledRect(ctx, 417, 397, 166, 34, null, 1.0, '#d8b468');
    ctx.save();
    ctx.fillStyle = '#efe0b0';
    ctx.font = `bold 24px ${FONTS.song}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('板 面 馆', 500, 415);
    ctx.restore();

    // 门框雕花雀替
    ctx.fillStyle = PAL.ochreD; ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 1.0;
    for (const [qx, dir] of [[404, 1], [596, -1]]) {
      ctx.beginPath();
      ctx.moveTo(qx, 446); ctx.lineTo(qx + dir * 28, 446);
      ctx.quadraticCurveTo(qx + dir * 10, 456, qx, 476);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // 门前石阶
    ruledRect(ctx, 382, 712, 236, 12, '#b9ae92', 1.2, PAL.inkD);
    ruledRect(ctx, 368, 724, 264, 11, '#c4b89c', 1.1, PAL.inkD);

    // 7) 挖空店门洞口
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    ctx.fillRect(DOOR.x, DOOR.y, DOOR.w, DOOR.h);
    ctx.restore();
    ruledRect(ctx, DOOR.x, DOOR.y, DOOR.w, DOOR.h, null, 2.2, PAL.inkD);

    // 门左暖红纸灯笼
    ruledLine(ctx, 374, 388, 374, 416, 1.1, PAL.inkD, 0.85);
    ctx.fillStyle = 'rgba(176,65,42,0.90)'; ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.ellipse(374, 434, 15, 19, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ruledRect(ctx, 367, 414, 14, 5, PAL.inkD, 0.8, PAL.inkD);
    ruledRect(ctx, 368, 452, 12, 5, PAL.inkD, 0.8, PAL.inkD);
    ruledLine(ctx, 374, 457, 374, 472, 1.2, PAL.zhu, 0.85);

    return cv;
  });
}

/** 动态摇曳的店前幌子（招子）：醒目「板面」 */
export function drawShopBanner(ctx, t) {
  const sway = Math.sin(t * 2.5) * 0.045;
  ctx.save();
  ruledLine(ctx, 606, 422, 722, 374, 3.4, PAL.ochreD, 0.95);
  ruledLine(ctx, 606, 422, 722, 374, 1.2, PAL.inkD, 0.78);
  ctx.translate(702, 382);
  ctx.rotate(sway);
  ruledRect(ctx, -32, 0, 64, 5, PAL.ochreD, 1.0, PAL.inkD);
  const wave = Math.sin(t * 3.1) * 4.2;
  ctx.beginPath();
  ctx.moveTo(-29, 5);
  ctx.lineTo(29, 5);
  ctx.quadraticCurveTo(31 + wave * 0.5, 80, 29 + wave, 156);
  ctx.lineTo(-29 + wave, 156);
  ctx.quadraticCurveTo(-27 + wave * 0.5, 80, -29, 5);
  ctx.closePath();
  ctx.fillStyle = '#f3e7c4';
  ctx.fill();
  ctx.strokeStyle = PAL.inkD;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = PAL.zhu;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-23, 11); ctx.lineTo(23, 11);
  ctx.quadraticCurveTo(25 + wave * 0.45, 80, 23 + wave * 0.95, 149);
  ctx.lineTo(-23 + wave * 0.95, 149);
  ctx.quadraticCurveTo(-21 + wave * 0.45, 80, -23, 11);
  ctx.closePath();
  ctx.stroke();
  for (const sx of [-18, 0, 18]) {
    ctx.strokeStyle = PAL.zhu; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sx + wave, 156);
    ctx.quadraticCurveTo(sx + wave * 1.4, 168, sx + wave * 1.7, 179);
    ctx.stroke();
  }
  ctx.fillStyle = PAL.inkD;
  ctx.font = `bold 36px ${FONTS.song}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('板', wave * 0.25, 56);
  ctx.fillText('面', wave * 0.55, 109);
  ctx.restore();
}

function drawPerson(ctx, x, y, sc, dir, phase, robeCol, hatKind = 'cap') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * sc, sc);
  const step = Math.sin(phase) * 7;
  ctx.fillStyle = 'rgba(58,42,28,0.16)';
  ctx.beginPath(); ctx.ellipse(0, 2, 13, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-2, -20); ctx.lineTo(-3 - step, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(3, -20); ctx.lineTo(4 + step, 0); ctx.stroke();
  ctx.fillStyle = robeCol;
  ctx.strokeStyle = PAL.inkD;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-10, -54); ctx.lineTo(10, -54);
  ctx.lineTo(14 + step * 0.2, -16); ctx.lineTo(-13 - step * 0.2, -16);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ruledLine(ctx, -11, -35, 11, -35, 1.8, PAL.inkD, 0.8);
  ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 2.0;
  ctx.beginPath(); ctx.moveTo(5, -48); ctx.lineTo(14 + step * 0.5, -33); ctx.stroke();
  ctx.fillStyle = '#e7d0ab';
  ctx.beginPath(); ctx.arc(0, -64, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (hatKind === 'hat') {
    ctx.fillStyle = '#b99b66';
    ctx.beginPath(); ctx.moveTo(-15, -67); ctx.quadraticCurveTo(0, -78, 15, -67); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.fillStyle = PAL.inkD;
    ctx.beginPath(); ctx.arc(0, -68, 7.2, Math.PI, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawStreetFigures(ctx, L, t) {
  drawPerson(ctx, 135 + L * 28, 764, 1.05, 1, t * 4.2, PAL.qingL, 'cap');
  drawPerson(ctx, 296, 744, 0.96, 1, 0.3, '#cbb587', 'cap');
  drawPerson(ctx, 336, 748, 0.96, -1, 1.1, '#a9855a', 'cap');
  const p3x = 875 - L * 24;
  drawPerson(ctx, p3x, 768, 1.04, -1, t * 4.5 + 1.2, '#b99364', 'hat');
  ctx.save();
  const bob = Math.sin(t * 9) * 1.6;
  ruledLine(ctx, p3x - 36, 714 + bob, p3x + 36, 714 + bob, 2.2, PAL.ochreD, 0.92);
  for (const dx of [-32, 32]) {
    ruledLine(ctx, p3x + dx, 714 + bob, p3x + dx, 738 + bob, 0.9, PAL.ink, 0.7);
    ruledRect(ctx, p3x + dx - 10, 738 + bob, 20, 14, PAL.ochreL, 1.0, PAL.inkD);
  }
  ctx.restore();
  drawPerson(ctx, -110 + L * 22, 756, 0.94, 1, t * 3.8 + 2, '#7d928e', 'hat');
  drawPerson(ctx, 1110 - L * 18, 758, 0.95, -1, t * 4.0, '#c7a474', 'cap');
}

// ---------- 缓存层 2：板面馆室内宋代界画背景（木构板壁、烟罩、干椒串、青砖砌灶、老卤铁锅） ----------
export function interiorLayer() {
  return cached('s06:interior-v2', () => {
    const W = 1920, H = Math.ceil(BG_H * LS);
    const cv = makeCanvas(W, H), ctx = cv.getContext('2d');
    ctx.setTransform(LS, 0, 0, LS, BLEED_X * LS, -BG_Y0 * LS);

    // 1) 旧绢暖底
    ctx.fillStyle = PAL.silk;
    ctx.fillRect(VIEW.x0 - 10, BG_Y0, VIEW.x1 - VIEW.x0 + 20, BG_H);
    drawPaper(ctx, 'silk', 0, 606);

    // 2) 后墙精细木构护壁板与腰枋（丰富室内宋画建筑层次，告别空墙）
    ruledRect(ctx, VIEW.x0, 340, VIEW.x1 - VIEW.x0, 182, '#d5c195', 0);
    ruledLine(ctx, VIEW.x0, 340, VIEW.x1, 340, 2.0, PAL.ochreD, 0.85);
    ruledLine(ctx, VIEW.x0, 350, VIEW.x1, 350, 1.0, PAL.ink, 0.45);
    for (let wx = -360; wx < 1380; wx += 48) {
      ruledLine(ctx, wx, 350, wx, 520, 0.8, PAL.ink, 0.22);
    }

    // 室内暖光晕
    const glow = ctx.createRadialGradient(500, 470, 90, 500, 520, 900);
    glow.addColorStop(0, 'rgba(248,236,204,0.34)');
    glow.addColorStop(0.65, 'rgba(217,201,160,0.04)');
    glow.addColorStop(1, 'rgba(64,44,26,0.30)');
    ctx.fillStyle = glow;
    ctx.fillRect(VIEW.x0, BG_Y0, VIEW.x1 - VIEW.x0, BG_H);

    // 上方梁枋与斗拱
    ruledRect(ctx, VIEW.x0, 44, VIEW.x1 - VIEW.x0, 34, PAL.ochreD, 1.5, PAL.inkD);
    ruledRect(ctx, VIEW.x0, 78, VIEW.x1 - VIEW.x0, 12, PAL.ochre, 1.1, PAL.inkD);
    for (const dx of [-180, 120, 420, 720, 1020, 1280]) drawDougong(ctx, dx, 104, 0.9);
    // 室内重柱
    for (const px of [-240, 106, 738, 1220]) {
      ruledRect(ctx, px, 78, 24, 520, PAL.ochre, 1.4, PAL.inkD);
      ruledLine(ctx, px + 6, 80, px + 6, 598, 1.0, PAL.ochreL, 0.55);
    }

    // 后墙格子高窗
    drawLattice(ctx, 182, 128, 236, 174, 6, 4, '#f1e5c4');
    drawLattice(ctx, 456, 128, 236, 174, 6, 4, '#f1e5c4');
    // 斜射暖窗光
    ctx.save();
    ctx.fillStyle = 'rgba(250,242,216,0.12)';
    ctx.beginPath();
    ctx.moveTo(184, 302); ctx.lineTo(690, 302); ctx.lineTo(620, 560); ctx.lineTo(120, 560); ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 左壁挂水牌（牛肉朱底醒目、羊肉、宽面、细面）
    const tags = ['牛 肉', '羊 肉', '宽 面', '细 面'];
    ruledRect(ctx, -172, 158, 224, 16, PAL.ochreD, 1.2, PAL.inkD);
    tags.forEach((txt, i) => {
      const tx = -158 + i * 52, ty = 181;
      ruledLine(ctx, tx + 18, 174, tx + 18, ty, 1.0, PAL.inkD, 0.7);
      ruledRect(ctx, tx, ty, 36, 102, i === 0 ? '#9d3d28' : '#d8c394', 1.2, PAL.inkD);
      ruledRect(ctx, tx + 4, ty + 4, 28, 94, null, 0.7, i === 0 ? '#ebd39a' : PAL.ochreD);
      ctx.save();
      ctx.fillStyle = i === 0 ? '#f4e7c6' : PAL.inkD;
      ctx.font = `bold 18px ${FONTS.song}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const chars = txt.split(' ');
      ctx.fillText(chars[0], tx + 18, ty + 34);
      ctx.fillText(chars[1], tx + 18, ty + 70);
      ctx.restore();
    });

    // 右侧灶台上方：宋代木构烟罩 + 悬垂干辣椒串 + 调料木架
    ruledRect(ctx, 762, 130, 420, 34, PAL.ochreD, 1.4, PAL.inkD);
    // 烟罩斜檐
    ctx.fillStyle = '#8b5c2f'; ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(762, 164); ctx.lineTo(1182, 164); ctx.lineTo(1148, 222); ctx.lineTo(796, 222); ctx.closePath();
    ctx.fill(); ctx.stroke();
    for (let sx = 810; sx <= 1135; sx += 36) ruledLine(ctx, sx, 164, sx, 222, 0.85, PAL.inkD, 0.45);
    // 烟罩下挂干红辣椒串（极具太和/石家庄板面铺子风物感）
    for (const cx of [794, 832, 1110, 1146]) {
      ruledLine(ctx, cx, 222, cx, 326, 0.9, PAL.ink, 0.72);
      for (let j = 0; j < 5; j++) {
        ctx.fillStyle = PAL.zhu; ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 0.85;
        ctx.beginPath(); ctx.ellipse(cx + (j % 2 ? 4 : -4), 240 + j * 17, 3.6, 8.2, (j % 2 ? 0.3 : -0.3), 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
    }
    // 调料木架与陶罐（位于灶台右后）
    ruledRect(ctx, 886, 314, 212, 13, PAL.ochreD, 1.2, PAL.inkD);
    for (let j = 0; j < 3; j++) {
      const jx = 924 + j * 64;
      ctx.fillStyle = j % 2 ? PAL.qingL : PAL.ochreL;
      ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(jx, 290, 18, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ruledRect(ctx, jx - 10, 264, 20, 7, PAL.ochreD, 1.0, PAL.inkD);
    }

    // 3) 后景青砖木沿灶台（y: 518 .. 820）
    const cg = ctx.createLinearGradient(0, 518, 0, 760);
    cg.addColorStop(0, '#c8b68c');
    cg.addColorStop(0.5, '#bca77c');
    cg.addColorStop(1, '#a69168');
    ctx.fillStyle = cg;
    ctx.fillRect(VIEW.x0, 518, VIEW.x1 - VIEW.x0, 242);
    ruledLine(ctx, VIEW.x0, 518, VIEW.x1, 518, 2.0, PAL.inkD, 0.85);
    ruledLine(ctx, VIEW.x0, 530, VIEW.x1, 530, 1.1, PAL.ochreD, 0.65);
    for (let sx = -320; sx <= 1340; sx += 160) {
      ruledLine(ctx, sx, 518, sx + (sx - 500) * 0.14, 756, 0.8, PAL.ink, 0.24);
    }
    ruledRect(ctx, VIEW.x0, 756, VIEW.x1 - VIEW.x0, 20, PAL.ochreD, 1.4, PAL.inkD);

    // 灶台正面砌砖与底部柔和暖暗过渡（保护 y>890 字幕可读性）
    const floorG = ctx.createLinearGradient(0, 776, 0, 1000);
    floorG.addColorStop(0, '#887658');
    floorG.addColorStop(0.45, '#9d8a68');
    floorG.addColorStop(1, '#a79572');
    ctx.fillStyle = floorG;
    ctx.fillRect(VIEW.x0, 776, VIEW.x1 - VIEW.x0, 280);
    for (const by of [804, 834]) ruledLine(ctx, VIEW.x0, by, VIEW.x1, by, 0.8, PAL.ink, 0.22);

    // 4) 灶台右侧：宋式青砖砌灶台 + 滚沸老卤牛肉大铁锅（x: 890, y: 572）
    // 砌砖灶肚（略高出木台，真实灶口微火）
    ruledRect(ctx, 730, 538, 326, 218, '#8f938d', 1.4, PAL.inkD);
    for (let by = 560; by < 756; by += 18) {
      ruledLine(ctx, 730, by, 1056, by, 0.85, PAL.inkD, 0.42);
      const off = ((by / 18) | 0) % 2 ? 22 : 0;
      for (let bx = 730 + off; bx < 1056; bx += 44) ruledLine(ctx, bx, by, bx, by + 18, 0.75, PAL.inkD, 0.35);
    }
    // 灶口拱门（内里微红炭火光，极为生动）
    ctx.fillStyle = '#2d1c14'; ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(852, 756); ctx.lineTo(852, 706); ctx.arc(893, 706, 41, Math.PI, Math.PI * 2); ctx.lineTo(934, 756); ctx.closePath();
    ctx.fill(); ctx.stroke();
    const fireG = ctx.createRadialGradient(893, 736, 4, 893, 730, 38);
    fireG.addColorStop(0, 'rgba(235,126,54,0.85)');
    fireG.addColorStop(0.55, 'rgba(176,65,42,0.45)');
    fireG.addColorStop(1, 'rgba(45,28,20,0)');
    ctx.fillStyle = fireG;
    ctx.beginPath(); ctx.arc(893, 732, 38, 0, Math.PI * 2); ctx.fill();

    // 嵌于灶台的滚沸老卤牛肉铁锅
    const px = 893, py = 548, prx = 136, pry = 42;
    ctx.fillStyle = '#38302b'; ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(px, py + 12, prx + 12, pry + 14, 0, 0, Math.PI);
    ctx.lineTo(px - prx - 12, py);
    ctx.ellipse(px, py, prx + 12, pry + 4, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4c423b';
    ctx.beginPath(); ctx.ellipse(px, py, prx + 12, pry + 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    const bg = ctx.createRadialGradient(px - 18, py - 4, 14, px, py, prx);
    bg.addColorStop(0, '#c04b28');
    bg.addColorStop(0.55, '#8f2e19');
    bg.addColorStop(1, '#581c10');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.ellipse(px, py + 2, prx - 4, pry - 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 1.2; ctx.stroke();
    const r = rng(622);
    for (let i = 0; i < 6; i++) {
      const bx = px + (r() - 0.5) * 150, by = py + (r() - 0.5) * 32;
      ctx.fillStyle = '#5f2514'; ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.ellipse(bx, by, 13 + r() * 6, 8 + r() * 4, r() * 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const cx = px + (r() - 0.5) * 165, cy = py + (r() - 0.5) * 30;
      ctx.fillStyle = PAL.zhu; ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.ellipse(cx, cy, 14, 4.2, (r() - 0.5) * 1.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // 5) 灶台左侧：一摞青花碗、竹筷筒、青釉醋壶
    for (let k = 0; k < 3; k++) {
      const by = 594 - k * 15;
      ctx.fillStyle = '#e5dbc0'; ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(104, by, 44, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = PAL.qing; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(104, by + 6, 38, 10, 0, 0.15, Math.PI - 0.15); ctx.stroke();
    }
    ruledRect(ctx, 178, 520, 44, 72, PAL.ochreL, 1.3, PAL.inkD);
    for (let k = 0; k < 5; k++) ruledLine(ctx, 186 + k * 7, 486 + (k % 2) * 5, 189 + k * 6, 520, 1.6, PAL.ochreD, 0.9);
    ctx.fillStyle = PAL.qing; ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(252, 578, 22, 26, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ruledRect(ctx, 244, 542, 16, 12, PAL.qingD, 1.1, PAL.inkD);

    return cv;
  });
}

// ---------- 后景碗（石家庄牛肉板面碗，锁定于共享椭圆 RIM） ----------
export function drawBeefBowlBack(ctx, pourAmt, t) {
  const { cx, cy, rx, ry } = RIM;
  ctx.save();
  ctx.fillStyle = 'rgba(42,28,16,0.22)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 144, rx * 0.62, 18, 0, 0, Math.PI * 2); ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx - rx, cy);
  ctx.bezierCurveTo(cx - rx + 14, cy + 104, cx - 115, cy + 138, cx - 72, cy + 140);
  ctx.lineTo(cx + 72, cy + 140);
  ctx.bezierCurveTo(cx + 115, cy + 138, cx + rx - 14, cy + 104, cx + rx, cy);
  ctx.closePath();
  const bodyG = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy + 140);
  bodyG.addColorStop(0, '#ddd2b2');
  bodyG.addColorStop(0.55, '#c7b892');
  bodyG.addColorStop(1, '#9d8c68');
  ctx.fillStyle = bodyG;
  ctx.fill();
  ctx.strokeStyle = PAL.inkD;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  ctx.strokeStyle = PAL.qingD;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 44, rx * 0.90, ry * 0.62, 0, 0.14, Math.PI - 0.14);
  ctx.stroke();
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 54, rx * 0.87, ry * 0.58, 0, 0.16, Math.PI - 0.16);
  ctx.stroke();

  ctx.fillStyle = '#a89670';
  ctx.strokeStyle = PAL.inkD;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 74, cy + 136); ctx.lineTo(cx - 78, cy + 150);
  ctx.quadraticCurveTo(cx, cy + 162, cx + 78, cy + 150);
  ctx.lineTo(cx + 74, cy + 136);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  ctx.fillStyle = '#e7ddc0';
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 2.0; ctx.stroke();

  ctx.save();
  ctx.beginPath(); ctx.ellipse(cx, cy + 7, rx - 10, ry - 7, 0, 0, Math.PI * 2); ctx.clip();
  const brothBase = ctx.createRadialGradient(cx, cy + 6, 12, cx, cy + 6, rx);
  brothBase.addColorStop(0, '#e3d0a0');
  brothBase.addColorStop(1, '#c2aa76');
  ctx.fillStyle = brothBase;
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2 + 20);

  if (pourAmt > 0.01) {
    const redG = ctx.createRadialGradient(cx + 6, cy + 4, 14, cx, cy + 8, (rx - 6) * (0.38 + 0.62 * pourAmt));
    redG.addColorStop(0, `rgba(182,62,34,${0.95 * pourAmt})`);
    redG.addColorStop(0.55, `rgba(142,44,24,${0.92 * pourAmt})`);
    redG.addColorStop(1, `rgba(104,34,18,${0.84 * pourAmt})`);
    ctx.fillStyle = redG;
    ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2 + 20);
  }

  const baseStrands = [
    [[cx - 120, cy + 8], [cx - 42, cy - 8], [cx + 46, cy + 18], [cx + 126, cy - 4]],
    [[cx - 95, cy + 28], [cx - 12, cy + 8], [cx + 76, cy + 30], [cx + 138, cy + 12]],
    [[cx - 135, cy + 20], [cx - 66, cy + 36], [cx + 18, cy + 18], [cx + 96, cy + 34]],
  ];
  for (const pts of baseStrands) {
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 17;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.bezierCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
    ctx.stroke();
    ctx.strokeStyle = pourAmt > 0.2 ? '#ead49d' : PAL.noodle;
    ctx.lineWidth = 14;
    ctx.stroke();
  }

  if (pourAmt > 0.05) {
    const beefChunks = [
      [cx - 56, cy + 2, 20, 12, -0.2],
      [cx + 16, cy - 6, 22, 13, 0.15],
      [cx - 12, cy + 18, 19, 11, 0.3],
      [cx + 68, cy + 8, 18, 11, -0.25],
      [cx - 88, cy + 20, 16, 10, 0.1],
    ];
    ctx.globalAlpha = smooth(pourAmt);
    for (const [bx, by, brx, bry, rot] of beefChunks) {
      ctx.save();
      ctx.translate(bx, by); ctx.rotate(rot);
      ctx.fillStyle = '#5e2916'; ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.roundRect(-brx, -bry, brx * 2, bry * 2, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(180,96,52,0.55)';
      ctx.beginPath(); ctx.roundRect(-brx + 3, -bry + 2, brx * 1.4, bry * 0.75, 3); ctx.fill();
      ctx.restore();
    }
    for (const [lx, ly, rot] of [[cx + 42, cy + 24, -0.22], [cx - 38, cy - 14, 0.28]]) {
      ctx.save();
      ctx.translate(lx, ly); ctx.rotate(rot);
      ctx.fillStyle = PAL.zhu; ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(0, 0, 22, 6.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(245,190,130,0.45)';
      ctx.beginPath(); ctx.ellipse(-3, -2, 11, 1.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#567848'; ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 0.8;
    for (const [sx, sy] of [[cx - 28, cy + 4], [cx + 32, cy + 8], [cx + 4, cy + 28], [cx - 64, cy + 26], [cx + 88, cy + 20]]) {
      ctx.beginPath(); ctx.ellipse(sx, sy, 5.2, 3.0, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    const rip = clamp((pourAmt - 0.05) / 0.85, 0, 1);
    if (rip > 0 && rip < 1) {
      ctx.strokeStyle = `rgba(246,214,156,${0.68 * (1 - rip)})`;
      ctx.lineWidth = 1.9;
      ctx.beginPath(); ctx.ellipse(cx + 4, cy + 6, 30 + rip * 145, 10 + rip * 44, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.restore();
  ctx.restore();
}

export function drawBeefBowlFrontRim(ctx, rightExitLift = 0) {
  const { cx, cy, rx, ry } = RIM;
  ctx.save();
  const startA = lerp(0.02, 0.36, rightExitLift);
  ctx.strokeStyle = PAL.inkD;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, startA, Math.PI - 0.02);
  ctx.stroke();
  ctx.strokeStyle = PAL.silkL;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 1.5, rx - 2, ry - 1.5, 0, startA + 0.04, Math.PI - 0.06);
  ctx.stroke();
  ctx.restore();
}

// ---------- 前景滑出碗：清汤羊肉板面碗（含精致木案与竹筷，初始碗口与 RIM 100% 重合！） ----------
export function drawMuttonBowlForeground(ctx, slideX, alpha) {
  if (alpha <= 0.005 || slideX < -1230) return;
  const { cx, cy, rx, ry } = RIM;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(slideX, 0);

  // 前景宋式木案桌边（随羊肉碗一同向左滑走）
  const tblY = cy + 92;
  ctx.fillStyle = 'rgba(136,92,46,0.94)';
  ctx.strokeStyle = PAL.inkD;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 460, tblY); ctx.lineTo(cx + 310, tblY);
  ctx.lineTo(cx + 265, tblY + 128); ctx.lineTo(cx - 500, tblY + 128);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ruledLine(ctx, cx - 458, tblY + 12, cx + 305, tblY + 12, 0.9, PAL.ochreL, 0.55);
  ruledLine(ctx, cx - 472, tblY + 42, cx + 292, tblY + 42, 0.8, PAL.inkD, 0.35);

  // 碗影
  ctx.fillStyle = 'rgba(40,26,14,0.28)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 144, rx * 0.64, 19, 0, 0, Math.PI * 2); ctx.fill();

  // 素雅白瓷碗身（太和清汤羊肉板面）
  ctx.beginPath();
  ctx.moveTo(cx - rx, cy);
  ctx.bezierCurveTo(cx - rx + 12, cy + 104, cx - 115, cy + 138, cx - 72, cy + 140);
  ctx.lineTo(cx + 72, cy + 140);
  ctx.bezierCurveTo(cx + 115, cy + 138, cx + rx - 12, cy + 104, cx + rx, cy);
  ctx.closePath();
  const wg = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy + 140);
  wg.addColorStop(0, '#f3ebd4');
  wg.addColorStop(0.6, '#e2d5b2');
  wg.addColorStop(1, '#c3b289');
  ctx.fillStyle = wg;
  ctx.fill();
  ctx.strokeStyle = PAL.inkD;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(58,42,28,0.48)';
  ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.ellipse(cx, cy + 36, rx * 0.92, ry * 0.64, 0, 0.14, Math.PI - 0.14); ctx.stroke();

  ctx.fillStyle = '#cfc09b';
  ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 74, cy + 136); ctx.lineTo(cx - 78, cy + 150);
  ctx.quadraticCurveTo(cx, cy + 162, cx + 78, cy + 150);
  ctx.lineTo(cx + 74, cy + 136);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // 碗口椭圆（与 RIM 精确重合）
  ctx.fillStyle = '#f3ecd8';
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 2.2; ctx.stroke();

  ctx.save();
  ctx.beginPath(); ctx.ellipse(cx, cy + 6, rx - 10, ry - 7, 0, 0, Math.PI * 2); ctx.clip();
  const clearG = ctx.createRadialGradient(cx, cy + 4, 15, cx, cy + 6, rx);
  clearG.addColorStop(0, '#ede0b8');
  clearG.addColorStop(1, '#d1be8e');
  ctx.fillStyle = clearG;
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2 + 20);

  for (const pts of [
    [[cx - 96, cy + 24], [cx - 20, cy + 4], [cx + 58, cy + 28], [cx + 126, cy + 8]],
    [[cx - 40, cy + 36], [cx + 28, cy + 14], [cx + 95, cy + 32], [cx + 146, cy + 16]],
  ]) {
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 15; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.bezierCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]); ctx.stroke();
    ctx.strokeStyle = '#f5ebd0'; ctx.lineWidth = 12; ctx.stroke();
  }

  const slices = [
    [cx - 72, cy - 2, 34, 14, -0.18],
    [cx - 8, cy - 10, 38, 15, 0.10],
    [cx + 52, cy - 4, 34, 14, -0.12],
    [cx - 98, cy + 16, 30, 13, 0.16],
  ];
  for (const [sx, sy, srx, sry, rot] of slices) {
    ctx.save();
    ctx.translate(sx, sy); ctx.rotate(rot);
    ctx.fillStyle = '#d8bc93'; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(0, 0, srx, sry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(248,238,214,0.72)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-srx * 0.65, -2); ctx.quadraticCurveTo(0, -6, srx * 0.65, 1); ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#5f7d52'; ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 0.8;
  for (const [gx, gy] of [[cx + 12, cy + 14], [cx + 26, cy + 8], [cx - 32, cy + 20], [cx + 84, cy + 14]]) {
    ctx.beginPath(); ctx.ellipse(gx, gy, 7.5, 4.2, 0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();

  // 桌畔一双竹筷（随碗同滑，增强前景层次）
  ruledLine(ctx, cx - 325, tblY + 58, cx - 150, tblY + 26, 3.5, '#c99b66', 0.95);
  ruledLine(ctx, cx - 325, tblY + 58, cx - 150, tblY + 26, 1.0, PAL.inkD, 0.8);
  ruledLine(ctx, cx - 318, tblY + 68, cx - 144, tblY + 34, 3.5, '#c99b66', 0.95);
  ruledLine(ctx, cx - 318, tblY + 68, cx - 144, tblY + 34, 1.0, PAL.inkD, 0.8);
  ctx.restore();
}

// ---------- 长柄卤勺与 3.00s 强拍牛肉浇头精准落碗 ----------
export function drawBeefLadleAndPour(ctx, L) {
  // 2.46s 从老卤锅提起 → 2.82s 到位微倾 → 3.00s 强拍浇头精准落碗炸开红油！→ 3.58s 优雅收勺
  const enter = smooth(clamp((L - 2.46) / 0.36));
  const exit = smooth(clamp((L - 3.58) / 0.46));
  const alpha = smooth(clamp((L - 2.44) / 0.14)) * (1 - smooth(clamp((L - 3.92) / 0.20)));
  if (alpha <= 0.005) return;

  const tiltIn = smooth(clamp((L - 2.80) / 0.16));
  const tiltOut = smooth(clamp((L - 3.36) / 0.24));
  const tilt = tiltIn * (1 - tiltOut);

  const lx = lerp(875, 558, enter) + exit * 320;
  const ly = lerp(520, 444, enter) + exit * 62 - Math.sin(enter * Math.PI) * 34;
  const rot = -0.10 - 0.68 * tilt + exit * 0.18;

  ctx.save();
  ctx.globalAlpha *= alpha;

  // 1) 倾倒中的浓香牛肉红卤汁瀑（2.86s 起流，3.00s 整精准落碗！）
  const pourA = smooth(clamp((L - 2.85) / 0.08)) * (1 - smooth(clamp((L - 3.34) / 0.16)));
  if (pourA > 0.01) {
    const prog = clamp((L - 2.85) / 0.13, 0, 1);
    const sx = lx - 48, sy = ly + 18;
    const ex = RIM.cx + 10, ey = lerp(sy + 12, RIM.cy + 10, prog);

    ctx.save();
    ctx.strokeStyle = PAL.inkD;
    ctx.lineWidth = 23 * pourA;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx - 18, (sy + ey) * 0.5, ex, ey); ctx.stroke();

    const sg = ctx.createLinearGradient(sx, sy, ex, ey);
    sg.addColorStop(0, '#b53f22');
    sg.addColorStop(0.6, '#8f2c17');
    sg.addColorStop(1, '#c44d28');
    ctx.strokeStyle = sg;
    ctx.lineWidth = 19 * pourA;
    ctx.stroke();

    ctx.strokeStyle = `rgba(246,204,138,${0.64 * pourA})`;
    ctx.lineWidth = 3.2 * pourA;
    ctx.beginPath(); ctx.moveTo(sx - 2, sy + 4); ctx.quadraticCurveTo(sx - 15, (sy + ey) * 0.5, ex - 2, ey - 4); ctx.stroke();

    // 随浇头落下的卤牛肉块与干辣椒（正好在 3.00s 前后落入碗面）
    const dropU = clamp((L - 2.86) / 0.22, 0, 1);
    if (dropU > 0 && dropU < 1) {
      const bx = lerp(sx - 6, ex - 12, dropU), by = lerp(sy + 14, RIM.cy + 6, dropU * dropU);
      ctx.fillStyle = '#5c2614'; ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(bx - 12, by - 8, 24, 16, 4); ctx.fill(); ctx.stroke();
    }
    const dropU2 = clamp((L - 2.96) / 0.22, 0, 1);
    if (dropU2 > 0 && dropU2 < 1) {
      const bx = lerp(sx - 2, ex + 16, dropU2), by = lerp(sy + 12, RIM.cy + 8, dropU2 * dropU2);
      ctx.fillStyle = PAL.zhu; ctx.strokeStyle = PAL.inkD; ctx.lineWidth = 1.0;
      ctx.beginPath(); ctx.ellipse(bx, by, 14, 4.5, 0.5 + dropU2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // 3.00s 落碗油珠飞溅
    if (L >= 2.96 && L <= 3.34) {
      const su = (L - 2.96) / 0.38;
      const r = rng(630);
      for (let i = 0; i < 7; i++) {
        const vx = (r() - 0.5) * 150, vy = -(105 + r() * 88);
        const dx = RIM.cx + 8 + vx * su;
        const dy = RIM.cy + 4 + vy * su + 0.5 * 640 * su * su;
        ctx.fillStyle = i % 2 ? PAL.zhu : '#d27c34';
        ctx.beginPath(); ctx.arc(dx, dy, 3.0 * (1 - su * 0.6), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  // 2) 长柄铁/铜卤勺
  ctx.translate(lx, ly);
  ctx.rotate(rot);
  ctx.fillStyle = PAL.ochreD;
  ctx.strokeStyle = PAL.inkD;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(42, -7); ctx.lineTo(395, -84); ctx.lineTo(399, -68); ctx.lineTo(44, 7);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ruledLine(ctx, 56, -3, 386, -77, 1.0, PAL.ochreL, 0.55);

  ctx.fillStyle = '#4e3c2f';
  ctx.strokeStyle = PAL.inkD;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-54, -2);
  ctx.bezierCurveTo(-50, 44, 34, 46, 52, -2);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#6c5340';
  ctx.beginPath(); ctx.ellipse(-1, -2, 53, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#922e18';
  ctx.beginPath(); ctx.ellipse(-1, 0, 46, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawJiehuaSteam(ctx, t, emitters, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.lineCap = 'round';
  emitters.forEach(([ex, ey, H], ei) => {
    for (let k = 0; k < 2; k++) {
      const ph = (t * 0.28 + k * 0.5 + ei * 0.27) % 1;
      const a = Math.sin(Math.PI * ph) * alpha * 0.28;
      if (a <= 0.01) continue;
      ctx.strokeStyle = `rgba(246,238,214,${a})`;
      ctx.lineWidth = 3.2 - ph * 1.4;
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) {
        const u = i / 16;
        const y = ey - (u * 0.65 + ph * 0.45) * H;
        const x = ex + (k - 0.5) * 32 + Math.sin(u * 4.8 + t * 1.5 + ei + k * 2) * (8 + 16 * u);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
  });
  ctx.restore();
}

export { cINK, cINKD, cOCHRE, cQING, cZHU };
