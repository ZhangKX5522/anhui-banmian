// 02 · 埃及壁画 · Egyptian Tomb Mural（全片 11–17 s，local 0–6）
// 新王国时期底比斯墓室壁画：米黄灰泥裂纹墙面、凯克尔顶饰、彩格分栏带、
// 左右两位正侧混合姿态人物（男红赭/女金黄）、中间圆顶石碑路牌「石家庄」、
// 原创象形风格小图标竖栏（碗、面、麦穗、牛）与红底白字平涂店招「安徽牛肉板面」。
// 2.0 左人指「石家庄」；2.5 右人指「安徽牛肉板面」；3.0/3.5 僵硬转头互看（只动头不动身）；
// 4–6 s 青金石蓝几何纹分栏带下沉、沿地平线绕过左下「安徽」王名圈，从字下方 H2(300,640) 交给第 03 格。
import { polyPath, ribbonPolygon } from '../kit/kit.js';
import { inv, easeOut, easeInOut, smooth, clamp, pulse } from '../beat/beat.js';
import {
  PAL,
  plasterWall,
  muralStaticLayer,
  upperBandLeadLayer,
  plasterSpeckTile,
  getPattern,
  blitLayer,
} from './lib/s02_wall.js';
import { drawLeftMan, drawRightWoman } from './lib/s02_figures.js';

function drawEgyptianRibbon(ctx, rib) {
  if (!rib.visible || rib.pts.length < 2) return;
  const pts = rib.pts;
  const n = pts.length;
  const w = rib.w || 18;

  // 计算法线与从头部倒推的累计弧长（使几何纹饰稳定随带子行进，不抖动）
  const cumFromHead = new Float64Array(n);
  for (let i = n - 2; i >= 0; i--) {
    cumFromHead[i] = cumFromHead[i + 1] + Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  }
  const totalL = cumFromHead[0] || 1;

  // 左右边点列（尾部轻微收尖，主体等宽如壁画分栏带）
  const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    const u = i / (n - 1);
    const taper = Math.min(1, u * 12);
    const hw = (w * 0.52) * taper;
    L.push([pts[i][0] - dy * hw, pts[i][1] + dx * hw]);
    R.push([pts[i][0] + dy * hw, pts[i][1] - dx * hw]);
  }
  const poly = L.concat(R.slice().reverse());

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 1) 青金石蓝矿物平涂主体
  polyPath(ctx, poly, true);
  ctx.fillStyle = PAL.blue;
  ctx.fill();

  // 2) 带内规则几何纹饰（锯齿/菱方格交替，限制在带内）
  ctx.save();
  polyPath(ctx, poly, true);
  ctx.clip();

  // 两侧浅金细边条
  ctx.strokeStyle = 'rgba(216,168,56,0.55)';
  ctx.lineWidth = w * 0.72;
  polyPath(ctx, pts, false);
  ctx.stroke();

  ctx.strokeStyle = PAL.blue;
  ctx.lineWidth = w * 0.56;
  polyPath(ctx, pts, false);
  ctx.stroke();

  // 沿弧长等距绘制规则小菱格/方格 + 锯齿隔线
  const step = 20;
  const motifCols = [PAL.gold, PAL.red, PAL.green, PAL.white];
  // 从 head 往 tail 步进
  let segIdx = n - 1;
  const maxSteps = Math.floor(totalL / step);
  for (let m = 1; m <= maxSteps; m++) {
    const targetS = m * step;
    while (segIdx > 0 && cumFromHead[segIdx - 1] < targetS) segIdx--;
    if (segIdx <= 0) break;
    const sHi = cumFromHead[segIdx - 1];
    const sLo = cumFromHead[segIdx];
    const f = (targetS - sLo) / (sHi - sLo || 1);
    const px = pts[segIdx][0] + (pts[segIdx - 1][0] - pts[segIdx][0]) * f;
    const py = pts[segIdx][1] + (pts[segIdx - 1][1] - pts[segIdx][1]) * f;
    const tx = pts[segIdx][0] - pts[segIdx - 1][0];
    const ty = pts[segIdx][1] - pts[segIdx - 1][1];
    const ang = Math.atan2(ty, tx);

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    const mw = Math.max(3.2, w * 0.27);
    const mh = Math.max(2.6, w * 0.25);

    if (m % 2 === 0) {
      // 小菱形几何块
      ctx.fillStyle = motifCols[(m >> 1) % 4];
      ctx.beginPath();
      ctx.moveTo(-mw * 1.15, 0);
      ctx.lineTo(0, -mh);
      ctx.lineTo(mw * 1.15, 0);
      ctx.lineTo(0, mh);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    } else {
      // 规则小方格 + 双锯齿竖隔
      ctx.fillStyle = PAL.gold;
      ctx.fillRect(-mw * 0.65, -mh * 0.78, mw * 1.3, mh * 1.56);
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(-mw * 0.65, -mh * 0.78, mw * 1.3, mh * 1.56);
    }
    ctx.restore();
  }

  // 固定墙面空间的矿物透底细颗粒（不随带子游走）
  const pat = getPattern(ctx, plasterSpeckTile());
  ctx.fillStyle = pat;
  ctx.fillRect(-450, -40, 1900, 1080);
  ctx.restore();

  // 3) 上下黑色细轮廓线（埃及壁画标志性黑轮廓）
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 2.4;
  polyPath(ctx, L, false);
  ctx.stroke();
  polyPath(ctx, R, false);
  ctx.stroke();

  // 头部平切收口（带金色装饰头帽）
  const hL = L[n - 1], hR = R[n - 1];
  ctx.beginPath();
  ctx.moveTo(hL[0], hL[1]);
  ctx.lineTo(hR[0], hR[1]);
  ctx.stroke();

  ctx.restore();
}

export default {
  id: 's02_egypt',

  camera(c) {
    const L = c.local;
    // 段首尾 ±0.35s 严格锁定 {zoom:1, cx:500, cy:500}，确保过框零跳变
    if (L <= 0.35 || L >= 5.65) return { zoom: 1, cx: 500, cy: 500 };
    // 第 2 小节（2.0–4.0 两人指牌与僵硬转头）郑重轻推近 4.5%，4–5.4 平缓回落以便看清分栏带下沉入「安徽」
    const pushIn = easeInOut(inv(1.6, 2.35, L));
    const pullOut = easeInOut(inv(4.15, 5.45, L));
    const k = pushIn * (1 - pullOut);
    // 强拍 2.0 / 2.5 极微弱的纪录片节拍呼吸
    const beatBump = 0.008 * (pulse(L, 2.0, 0.45) + pulse(L, 2.5, 0.45));
    const z = 1 + 0.045 * k + beatBump * (1 - pullOut);
    return {
      zoom: z,
      cx: 500,
      cy: 500 + (410 - 500) * k * 0.55,
    };
  },

  shapeRibbon(rib, c) {
    // 0–4.3s 把仍处于左上角来自 s01 圈招牌的旧拖尾（y<320 且 x<680）平滑拉直为 y=148 的水平上分栏带；
    // 3.8–4.5s 平滑退回纯 rig 轨迹（此时旧拖尾早已滑出 1300 长度），保证 4–6s 零跳变下沉入「安徽」下方。
    const L = c.local;
    const straightW = 1 - smooth(inv(3.8, 4.5, L));
    if (straightW <= 0.001) return null;
    const pts = rib.pts.map(([x, y]) => {
      const xMask = smooth(inv(740, 560, x));
      const yMask = smooth(inv(440, 320, y));
      const w = straightW * xMask * yMask;
      return [x, y + (148 - y) * w];
    });
    return { pts };
  },

  draw(g, c) {
    const ctx = g.drawingContext;
    const L = clamp(c.local, 0, 6);

    // 1) 米黄灰泥裂纹墙面（铺满含左右延展区）
    const wall = plasterWall();
    ctx.drawImage(wall.cv, wall.x0, wall.y0, wall.w, wall.h);

    // 2) 静态壁画中景（凯克尔顶饰、彩格分栏、神庙柱、供桌、石碑「石家庄」、象形图标栏、店招「安徽牛肉板面」、左下「安徽」王名圈）
    blitLayer(ctx, muralStaticLayer());

    // 3) 0–4s 上分栏左侧静态续接段（与拉直后的面带尾段在 y=148 无缝接成完整上分栏带）
    const leadAlpha = easeOut(inv(0.0, 0.7, L), 1.8) * (1 - 0.52 * easeInOut(inv(3.6, 5.2, L)));
    if (leadAlpha > 0.01) {
      ctx.save();
      const reachX = -430 + (624 - -430) * easeOut(inv(0.0, 0.65, L), 1.6);
      ctx.beginPath();
      ctx.rect(-430, 130, reachX - -430, 38);
      ctx.clip();
      blitLayer(ctx, upperBandLeadLayer(), 0, 0, leadAlpha);
      ctx.restore();
    }

    // 4) 拍点微光强调（2.0 指「石家庄」、2.5 指「安徽牛肉板面」，极克制的暖金壁画提亮）
    const pLeft = pulse(L, 2.0, 0.55);
    if (pLeft > 0.01) {
      ctx.save();
      const gr = ctx.createRadialGradient(353, 375, 25, 353, 375, 145);
      gr.addColorStop(0, `rgba(244,220,140,${0.26 * pLeft})`);
      gr.addColorStop(1, 'rgba(244,220,140,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(210, 195, 290, 370);
      ctx.restore();
    }
    const pRight = pulse(L, 2.5, 0.55);
    if (pRight > 0.01) {
      ctx.save();
      const gr = ctx.createRadialGradient(651, 355, 25, 651, 355, 155);
      gr.addColorStop(0, `rgba(244,210,120,${0.28 * pRight})`);
      gr.addColorStop(1, 'rgba(244,210,120,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(500, 195, 310, 320);
      ctx.restore();
    }

    // 5) 左右两位新王国正侧混合姿态人物
    drawLeftMan(ctx, L);
    drawRightWoman(ctx, L);

    // 6) 4.6–6.0s 当面带卷到左下「安徽」王名圈附近时，王名圈微微受光呼应，引导视线交接给 03 格
    const cartGlow = easeInOut(inv(4.9, 5.7, L));
    if (cartGlow > 0.01) {
      ctx.save();
      const gr = ctx.createRadialGradient(326, 600, 15, 326, 600, 125);
      gr.addColorStop(0, `rgba(248,224,148,${0.22 * cartGlow})`);
      gr.addColorStop(1, 'rgba(248,224,148,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(195, 515, 265, 175);
      ctx.restore();
    }
  },

  drawRibbon(g, rib, c) {
    drawEgyptianRibbon(g.drawingContext, rib);
  },

  drawFront(g, c) {
    const ctx = g.drawingContext;
    ctx.save();
    // 墓室柔和斜照光感（左上暖亮、四角轻压暗，使人物、牌子、面带完全融在同一面古墙上）
    ctx.globalCompositeOperation = 'multiply';
    const gr = ctx.createRadialGradient(480, 380, 260, 500, 480, 1080);
    gr.addColorStop(0, 'rgb(255,252,244)');
    gr.addColorStop(0.68, 'rgb(246,238,222)');
    gr.addColorStop(1, 'rgb(212,196,168)');
    ctx.fillStyle = gr;
    ctx.fillRect(-440, -30, 1880, 1060);
    ctx.restore();
  },
};
