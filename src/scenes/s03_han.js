// 03 · 汉画像石拓片 · Han Stone Relief Rubbing（全片 17–23 s，local 0–6）
// 黑底白纹阴刻拓片（延展区为宣纸边与托裱浅褐绫），复用 ink.js（rubbingLayer、paper、seal）。
// 0–2 s：接上一格左下「安徽」二字汉隶阴刻，白线（面带）从字下方 H2(300,640) 抽出，沿车辙路与水波河铺开汉画像石地图；
// 2–3.5 s：镜头推近太和，拓包踩 2.0/2.5/3.0 拍墨显出汉隶题榜「安徽阜阳·太和」与石刻碗；
// 3.5–4.5 s：碗身与云气纹（热气）拍墨成型；
// 4–6 s：镜头平缓回退至 zoom:1，白线在碗中绕一圈后如挑起面条般向上扬起，交给第 04 格 H3(720,210)。
import { polyPath, vnoise, hash2, cached, makeCanvas } from '../kit/kit.js';
import { headAt } from '../rig/rig.js';
import { inv, easeOut, easeInOut, clamp, pulse } from '../beat/beat.js';
import { PAL3, SLAB, mountingBackdrop, mainRubbingSlab } from './lib/s03_slab.js';
import { drawHeroRelief, drawInkDabber } from './lib/s03_relief.js';

/** 拓包颗粒灰点平铺图（固定在石板空间中，使白色阴刻面带呈现“白中带灰、线边有拓包颗粒”） */
function dabberGrainTile() {
  return cached('s03:ribGrain', () => {
    const S = 96;
    const cv = makeCanvas(S, S);
    const ctx = cv.getContext('2d');
    for (let i = 0; i < 210; i++) {
      const x = hash2(i, 1, 461) * S;
      const y = hash2(i, 2, 461) * S;
      const r = 0.55 + 1.5 * Math.pow(hash2(i, 3, 461), 2);
      const a = (0.18 + 0.42 * hash2(i, 4, 461)).toFixed(2);
      ctx.fillStyle = i % 3 === 0 ? `rgba(22,22,26,${a})` : `rgba(88,86,82,${a})`;
      for (const ox of [-S, 0, S]) {
        for (const oy of [-S, 0, S]) {
          ctx.beginPath();
          ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    return cv;
  });
}

const _patCache = new WeakMap();
function grainPattern(ctx) {
  if (!_patCache.has(ctx)) _patCache.set(ctx, ctx.createPattern(dabberGrainTile(), 'repeat'));
  return _patCache.get(ctx);
}

/** 汉画像石白色阴刻线面带（细线 w≈8，凿边微抖，白中带灰，线边带拓包颗粒） */
function drawHanIntaglioRibbon(ctx, rib) {
  if (!rib.visible || rib.pts.length < 2) return;
  const pts = rib.pts;
  const n = pts.length;
  const w = rib.w || 8;

  // 按石板空间坐标取噪声调制线宽，模拟阴刻刀痕与拓包蘸墨不均（不随流动游走）
  const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    const u = i / (n - 1);
    const taper = Math.min(1, u * 9) * (u > 0.96 ? 0.55 + (1 - u) * 11 : 1);
    const px = pts[i][0], py = pts[i][1];
    const nl = 0.72 + 0.56 * vnoise(px * 0.065, py * 0.065, 479);
    const nr = 0.72 + 0.56 * vnoise(px * 0.065, py * 0.065, 487);
    const wl = w * 0.5 * taper * nl;
    const wr = w * 0.5 * taper * nr;
    L.push([px - dy * wl, py + dx * wl]);
    R.push([px + dy * wr, py - dx * wr]);
  }
  const poly = L.concat(R.slice().reverse());

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 1) 线外微暗墨晕护边（让细白线在石刻花纹上依然极度清晰可辨）
  ctx.strokeStyle = 'rgba(14,14,18,0.68)';
  ctx.lineWidth = w * 1.95;
  polyPath(ctx, pts, false);
  ctx.stroke();

  // 2) 主体宣纸白阴刻凹线（偏暖纸白 #e9e3d4）
  polyPath(ctx, poly, true);
  ctx.fillStyle = PAL3.paper;
  ctx.fill();

  // 3) 线内拓包灰墨颗粒 + 细微飞白缺口（白中带灰、边带颗粒）
  ctx.save();
  polyPath(ctx, poly, true);
  ctx.clip();
  ctx.fillStyle = grainPattern(ctx);
  ctx.fillRect(-450, -40, 1900, 1080);

  // 线芯微亮纸白高光脊（阴刻沟底最不易吃墨，略显洁白）
  ctx.strokeStyle = 'rgba(246,241,230,0.68)';
  ctx.lineWidth = Math.max(1.4, w * 0.34);
  polyPath(ctx, pts, false);
  ctx.stroke();
  ctx.restore();

  // 4) 沿线边点缀极细拓包外渗散粒（仅少量确定性点，廉价而真实）
  ctx.fillStyle = 'rgba(233,227,212,0.52)';
  for (let i = 2; i < n - 1; i += 2) {
    const px = pts[i][0], py = pts[i][1];
    const h = hash2(px | 0, py | 0, 491);
    if (h < 0.45) {
      const ox = (hash2(i, 1, 499) - 0.5) * w * 1.4;
      const oy = (hash2(i, 2, 499) - 0.5) * w * 1.4;
      ctx.beginPath();
      ctx.arc(px + ox, py + oy, 0.7 + h * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 5) 凿刻尖头收笔
  const hd = pts[n - 1];
  ctx.fillStyle = PAL3.paper;
  ctx.beginPath();
  ctx.arc(hd[0], hd[1], w * 0.36, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export default {
  id: 's03_han',

  camera(c) {
    const L = c.local;
    // 段首尾 ±0.35s 严格回到 {zoom:1, cx:500, cy:500}，确保过框 H2/H3 零跳变
    if (L <= 0.35 || L >= 5.65) return { zoom: 1, cx: 500, cy: 500 };

    // 1.45–2.30 推近太和题榜与石刻碗；2.30–4.25 停留近景欣赏拍墨（由题榜微移向碗）；4.25–5.50 平缓退回全幅
    const pushIn = easeInOut(inv(1.45, 2.30, L));
    const pullOut = easeInOut(inv(4.25, 5.50, L));
    const k = pushIn * (1 - pullOut);

    // 拍墨三拍/五拍微弱镜头叩击感（克制而有金石份量）
    const dabPulse =
      0.008 * pulse(L, 2.0, 0.36) +
      0.008 * pulse(L, 2.5, 0.36) +
      0.009 * pulse(L, 3.0, 0.36) +
      0.009 * pulse(L, 3.5, 0.36) +
      0.007 * pulse(L, 4.0, 0.36);

    // 近景中心从题榜+碗之间 (585, 435) 微缓移向碗与云气 (630, 448)
    const drift = easeInOut(inv(2.4, 3.8, L));
    const targetCx = 585 + (635 - 585) * drift;
    const targetCy = 435 + (450 - 435) * drift;

    return {
      zoom: 1 + 0.36 * k + dabPulse * k,
      cx: 500 + (targetCx - 500) * k,
      cy: 500 + (targetCy - 500) * k,
    };
  },

  shapeRibbon(rib, c) {
    // 0.6–5.4s 把上格遗留的长横拖尾收束到「安徽」正下方 H2(300,640) 起点，
    // 使白线真正像“从「安徽」下方抽出”、沿河道车辙进入碗中再挑起，避免旧横线横切石刻碗；
    // main.js 会在段首尾各 0.6s 自动平滑混回纯 rig 轨迹，确保 H2 / H3 交接零跳变。
    const t0 = 17.0;
    const tNow = clamp(c.t, t0 + 0.04, 23.0);
    const n = rib.pts.length || 96;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const tau = t0 + (tNow - t0) * u;
      pts.push(headAt(tau).p);
    }
    return { pts };
  },

  draw(g, c) {
    const ctx = g.drawingContext;
    const L = clamp(c.local, 0, 6);

    // 1) 托裱浅褐绫 + 宣纸边 + 收藏朱印（铺满含左右延展区）
    const bg = mountingBackdrop();
    ctx.drawImage(bg.cv, bg.x0, bg.y0, bg.w, bg.h);

    // 2) 汉画像石拓片主体底图（黑墨底、白线纹：边饰、山水、城邑、车辙轺车、水波河、左下「安徽」汉隶）
    const slab = mainRubbingSlab();
    ctx.drawImage(slab.cv, slab.x0, slab.y0, slab.w, slab.h);

    // 3) 太和题榜「安徽阜阳·太和」+ 石刻碗 + 云气纹（先凹凸压印，再随 2.0/2.5/3.0/3.5/4.0 拍墨显影）
    drawHeroRelief(ctx, L);
  },

  drawRibbon(g, rib, c) {
    drawHanIntaglioRibbon(g.drawingContext, rib);
  },

  drawFront(g, c) {
    const ctx = g.drawingContext;
    const L = clamp(c.local, 0, 6);

    // 1) 前景丝绸拓包拍墨动画（盖在拓片与白线上方，极具临场纪录片感）
    drawInkDabber(ctx, L);

    // 2) 博物馆展柜极克制的暖顶柔光（微提中央、轻收远边，不压黑拓片细节）
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const gr = ctx.createRadialGradient(500, 440, 320, 500, 500, 1140);
    gr.addColorStop(0, 'rgb(255,254,250)');
    gr.addColorStop(0.75, 'rgb(248,244,236)');
    gr.addColorStop(1, 'rgb(220,214,202)');
    ctx.fillStyle = gr;
    ctx.fillRect(-440, -30, 1880, 1060);
    ctx.restore();
  },
};
