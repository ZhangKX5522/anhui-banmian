// 14 · 默片剪影 · Silent-Film Silhouette（83–89 s，local 0–6）
// 1910–1920s 默片质感：暖灰粉墙、确定性胶片颗粒、垂直划痕、轻微亮度闪烁、暗角晕影圈、雅致默片装饰边框。
// 与第 15 格共享 ladle(t) 与 bowl(t)，在 89.0s 强拍硬切实现全片主匹配转场。
import {
  VIEW, cached, makeCanvas, fbm, hash2, vnoise, rng,
  polyPath, ribbonPolygon, hex,
} from '../kit/kit.js';
import { smooth, smoother, clamp, lerp } from '../beat/beat.js';
import { bowl, ladle, steam } from '../rig/rig.js';
import { ladleGeometry } from '../rig/ladle.js';
import { bowlGeometry } from './lib/s14_shared.js';

const W_VIEW = VIEW.x1 - VIEW.x0;
const H_VIEW = VIEW.y1 - VIEW.y0;

// ---------- 确定性缓存：暖灰粉墙底图 ----------
function getWallCanvas() {
  return cached('s14:wall:960x540', () => {
    const W = 960, H = 540;
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const base = hex('#d8d2c2'); // 墙灰
    const warm = hex('#e8dcc0'); // 胶片暖
    const dark = hex('#8a857a'); // 暗灰

    for (let y = 0; y < H; y++) {
      const ny = y / H;
      for (let x = 0; x < W; x++) {
        const nx = x / W;
        // 放映机灯斑（略偏中上，烘托勺影）
        const dx = (nx - 0.51) * 1.45;
        const dy = (ny - 0.44) * 1.15;
        const dist = Math.hypot(dx, dy);
        const spot = clamp(1 - dist * 0.72, 0, 1);

        // 灰墙斑驳肌理 + 细微抹灰横纹
        const n1 = fbm(x * 0.009, y * 0.009, 141, 4);
        const n2 = vnoise(x * 0.035, y * 0.008, 147);
        const fine = hash2(x, y, 149) - 0.5;

        // 混合暖光与墙灰，边缘沉向暗灰
        const mSpot = spot * spot;
        let r = lerp(dark[0] * 0.88, lerp(base[0], warm[0], 0.55), mSpot);
        let g = lerp(dark[1] * 0.87, lerp(base[1], warm[1], 0.55), mSpot);
        let b = lerp(dark[2] * 0.85, lerp(base[2], warm[2], 0.55), mSpot);

        // 墙面斑驳与微颗粒
        const blot = (n1 - 0.5) * 24 + (n2 - 0.5) * 10 + fine * 9;
        const i = 4 * (y * W + x);
        d[i] = clamp(r + blot, 0, 255);
        d[i + 1] = clamp(g + blot * 0.96, 0, 255);
        d[i + 2] = clamp(b + blot * 0.88, 0, 255);
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // 墙面细微年代水渍与裂纹（极轻，衬托默片质感）
    const R = rng(1404);
    ctx.strokeStyle = 'rgba(70, 64, 54, 0.06)';
    ctx.lineWidth = 1;
    for (let k = 0; k < 6; k++) {
      let px = R.range(60, W - 60);
      let py = R.range(30, H - 80);
      ctx.beginPath();
      ctx.moveTo(px, py);
      for (let s = 0; s < 14; s++) {
        px += R.range(-12, 12);
        py += R.range(4, 16);
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    return cv;
  });
}

// ---------- 确定性缓存：4 帧 35mm 胶片银盐颗粒片 ----------
function getGrainFrames() {
  return cached('s14:grain4', () => {
    const W = 480, H = 270;
    const frames = [];
    for (let f = 0; f < 4; f++) {
      const cv = makeCanvas(W, H);
      const ctx = cv.getContext('2d');
      const img = ctx.createImageData(W, H);
      const d = img.data;
      const seed = 14000 + f * 97;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const v = hash2(x, y, seed);
          const i = 4 * (y * W + x);
          if (v > 0.62) {
            d[i] = 248; d[i + 1] = 240; d[i + 2] = 216;
            d[i + 3] = Math.floor((v - 0.62) * 72);
          } else if (v < 0.36) {
            d[i] = 16; d[i + 1] = 14; d[i + 2] = 12;
            d[i + 3] = Math.floor((0.36 - v) * 86);
          } else {
            d[i + 3] = 0;
          }
        }
      }
      ctx.putImageData(img, 0, 0);
      frames.push(cv);
    }
    return frames;
  });
}

// ---------- 确定性缓存：默片装饰画框（1920s 字幕卡卷草边饰 + 暗角晕影圈） ----------
function getFrameOverlay() {
  return cached('s14:frame:1440x810', () => {
    const W = 1440, H = 810;
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');
    const sx = W / W_VIEW;
    const sy = H / H_VIEW;

    // 1. 默片圆弧晕影圈（四周柔和暗角）
    const grd = ctx.createRadialGradient(W * 0.5, H * 0.48, H * 0.34, W * 0.5, H * 0.5, W * 0.64);
    grd.addColorStop(0, 'rgba(13, 12, 10, 0)');
    grd.addColorStop(0.68, 'rgba(13, 12, 10, 0.16)');
    grd.addColorStop(0.88, 'rgba(13, 12, 10, 0.52)');
    grd.addColorStop(1, 'rgba(10, 9, 8, 0.84)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);

    // 2. 典雅双线装饰框（逻辑坐标映射至缓存）
    ctx.save();
    ctx.scale(sx, sy);
    ctx.translate(-VIEW.x0, -VIEW.y0);

    const x0 = VIEW.x0 + 36, x1 = VIEW.x1 - 36;
    const y0 = 28, y1 = 972;

    // 外粗细双线
    ctx.strokeStyle = 'rgba(232, 220, 192, 0.38)';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    ctx.strokeStyle = 'rgba(13, 13, 13, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x0 + 7, y0 + 7, x1 - x0 - 14, y1 - y0 - 14);
    ctx.strokeStyle = 'rgba(232, 220, 192, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x0 + 11, y0 + 11, x1 - x0 - 22, y1 - y0 - 22);

    // 默片卷草角花（左上、右上、左下；右下风格卡区保持低调克制）
    const drawCorner = (cx, cy, fx, fy, quiet = false) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(fx, fy);
      ctx.strokeStyle = quiet ? 'rgba(232, 220, 192, 0.18)' : 'rgba(232, 220, 192, 0.45)';
      ctx.fillStyle = quiet ? 'rgba(232, 220, 192, 0.16)' : 'rgba(232, 220, 192, 0.42)';
      ctx.lineWidth = 2;
      // 角折饰条
      ctx.beginPath();
      ctx.moveTo(12, 62); ctx.lineTo(12, 12); ctx.lineTo(62, 12);
      ctx.stroke();
      // 几何菱形与卷须（Art Deco / 1920s 默片花边）
      ctx.beginPath();
      ctx.moveTo(22, 22); ctx.lineTo(36, 15); ctx.lineTo(42, 22); ctx.lineTo(36, 29); ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(22, 22); ctx.lineTo(15, 36); ctx.lineTo(22, 42); ctx.lineTo(29, 36); ctx.closePath();
      ctx.fill();
      if (!quiet) {
        ctx.beginPath();
        ctx.arc(22, 22, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(46, 18); ctx.quadraticCurveTo(64, 18, 74, 28);
        ctx.moveTo(18, 46); ctx.quadraticCurveTo(18, 64, 28, 74);
        ctx.stroke();
      }
      ctx.restore();
    };
    drawCorner(x0, y0, 1, 1, false);
    drawCorner(x1, y0, -1, 1, false);
    drawCorner(x0, y1, 1, -1, false);
    drawCorner(x1, y1, -1, -1, true);

    // 顶部中央极简默片菱形纹饰（无文字，纯装饰）
    const mx = 500;
    ctx.strokeStyle = 'rgba(232, 220, 192, 0.35)';
    ctx.fillStyle = 'rgba(232, 220, 192, 0.32)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(mx - 64, y0 + 7); ctx.lineTo(mx - 14, y0 + 7);
    ctx.moveTo(mx + 14, y0 + 7); ctx.lineTo(mx + 64, y0 + 7);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mx, y0); ctx.lineTo(mx + 10, y0 + 7); ctx.lineTo(mx, y0 + 14); ctx.lineTo(mx - 10, y0 + 7); ctx.closePath();
    ctx.fill();

    ctx.restore();
    return cv;
  });
}

// ---------- 辅助绘制：投影柔影 + 锐利黑影 ----------
function drawShadowPoly(ctx, pts, penumbraDx = -12, penumbraDy = 14) {
  if (!pts || pts.length < 3) return;
  // 外层扩散柔影（模拟油灯/弧光灯投在粉墙上的半影边缘）
  ctx.save();
  ctx.translate(penumbraDx * 1.45, penumbraDy * 1.45);
  ctx.fillStyle = 'rgba(24, 21, 17, 0.08)';
  polyPath(ctx, pts, true);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(penumbraDx * 0.75, penumbraDy * 0.75);
  ctx.fillStyle = 'rgba(20, 18, 15, 0.16)';
  polyPath(ctx, pts, true);
  ctx.fill();
  ctx.restore();

  // 核心锐利黑影
  ctx.fillStyle = '#0d0d0d';
  polyPath(ctx, pts, true);
  ctx.fill();
}

/** 绘制左右延展区的剪影道具（老式油灯/干辣椒串与灶台暗影），营造洛特·赖尼格剧场氛围 */
function drawStageProps(ctx, t, tableY) {
  // 1. 底部案台剪影（托住面碗，不侵占字幕视觉）
  ctx.fillStyle = '#0d0d0d';
  ctx.fillRect(VIEW.x0 - 20, tableY - 4, W_VIEW + 40, VIEW.y1 - tableY + 30);
  // 案台顶部细微高光边缘（区分桌面与墙面）
  ctx.strokeStyle = 'rgba(216, 210, 194, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(VIEW.x0, tableY - 3);
  ctx.lineTo(VIEW.x1, tableY - 3);
  ctx.stroke();

  // 2. 左延展区：悬挂的一串干辣椒剪影（微轻摇曳，呼应安徽红卤）+ 灶台醋壶/油罐小剪影
  const sway = Math.sin(t * 1.4 + 0.5) * 4;
  ctx.save();
  // 半影
  const drawChiliCluster = (ox, oy, fill) => {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.fillStyle = fill;
    ctx.strokeStyle = fill;
    ctx.lineWidth = 3;
    // 挂绳
    ctx.beginPath();
    ctx.moveTo(-255, 0);
    ctx.quadraticCurveTo(-255 + sway * 0.5, 110, -250 + sway, 220);
    ctx.stroke();
    // 5 颗错落悬挂的弯月干辣椒剪影
    const chilies = [
      [-253, 85, -0.6, 1.0],
      [-252, 122, 0.55, 0.92],
      [-251, 156, -0.5, 1.05],
      [-250, 192, 0.65, 0.88],
      [-250, 224, -0.2, 0.95],
    ];
    for (let i = 0; i < chilies.length; i++) {
      const [cx, cy, ang, sc] = chilies[i];
      ctx.save();
      ctx.translate(cx + sway * (cy / 220), cy);
      ctx.rotate(ang + sway * 0.008);
      ctx.scale(sc, sc);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(22, 10, 34, 42);
      ctx.quadraticCurveTo(10, 34, -4, 10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // 案台左侧老式辣椒油小罐与小勺剪影
    ctx.beginPath();
    ctx.moveTo(-260, tableY - 4);
    ctx.lineTo(-266, tableY - 72);
    ctx.quadraticCurveTo(-268, tableY - 98, -242, tableY - 104);
    ctx.lineTo(-242, tableY - 116);
    ctx.lineTo(-194, tableY - 116);
    ctx.lineTo(-194, tableY - 104);
    ctx.quadraticCurveTo(-168, tableY - 98, -170, tableY - 72);
    ctx.lineTo(-176, tableY - 4);
    ctx.closePath();
    ctx.fill();
    // 罐内斜插的小调羹柄
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-210, tableY - 110);
    ctx.lineTo(-168, tableY - 168);
    ctx.stroke();
    ctx.restore();
  };
  drawChiliCluster(-10, 12, 'rgba(20, 18, 14, 0.14)');
  drawChiliCluster(0, 0, '#0d0d0d');
  ctx.restore();

  // 3. 右延展区上方：轻垂的布帘角剪影（平衡画面，避开右下风格卡区 x>980, y>840）
  ctx.save();
  ctx.fillStyle = 'rgba(20, 18, 14, 0.12)';
  ctx.beginPath();
  ctx.moveTo(1180, -10);
  ctx.quadraticCurveTo(1230, 180, 1395, 290);
  ctx.lineTo(1395, -10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0d0d0d';
  ctx.beginPath();
  ctx.moveTo(1210, -10);
  ctx.quadraticCurveTo(1255, 165, 1395, 260);
  ctx.lineTo(1395, -10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** 绘制共享碗与碗内宽面剪影 */
function drawBowlSilhouette(ctx, bg, t) {
  // 碗身半影与核心剪影
  drawShadowPoly(ctx, bg.fullSilhouette, -10, 10);

  // 碗内宽面剪影（纸雕感：黑面条 + 极细米灰镂空线区分宽面层叠层次）
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(bg.c[0], bg.c[1], bg.rx - 10, bg.ry - 6, 0, 0, Math.PI * 2);
  ctx.clip();

  // 碗口内暗影底
  ctx.fillStyle = '#181613';
  ctx.fillRect(bg.c[0] - bg.rx, bg.c[1] - bg.ry, bg.rx * 2, bg.ry * 2);

  // 5 条层叠宽板面（浅米灰边缘细线 + 深黑面体，像赖尼格镂空剪纸）
  for (let i = 0; i < bg.noodleRibbons.length; i++) {
    const nr = bg.noodleRibbons[i];
    const poly = ribbonPolygon(nr.pts, (u) => nr.w * (0.78 + 0.22 * Math.sin(u * Math.PI)));
    ctx.fillStyle = '#0b0b0a';
    polyPath(ctx, poly, true);
    ctx.fill();
    ctx.strokeStyle = 'rgba(216, 210, 194, 0.24)';
    ctx.lineWidth = 1.6;
    polyPath(ctx, nr.pts, false);
    ctx.stroke();
  }
  ctx.restore();

  // 碗口前后沿极细米灰剪影轮廓线（凸显椭圆碗口立体感）
  ctx.save();
  ctx.strokeStyle = 'rgba(216, 210, 194, 0.30)';
  ctx.lineWidth = 2.0;
  polyPath(ctx, bg.rimFront, false);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(216, 210, 194, 0.16)';
  ctx.lineWidth = 1.4;
  polyPath(ctx, bg.rimBack, false);
  ctx.stroke();
  ctx.restore();

  // 碗上升起的淡灰水汽剪影
  const stLines = steam(t, [[bg.c[0] - 85, bg.c[1] - 32], [bg.c[0] + 65, bg.c[1] - 28]], 2, 175);
  ctx.save();
  ctx.lineCap = 'round';
  for (const sl of stLines) {
    ctx.strokeStyle = `rgba(42, 38, 32, ${0.13 * sl.alpha})`;
    ctx.lineWidth = 9;
    polyPath(ctx, sl.pts, false);
    ctx.stroke();
    ctx.strokeStyle = `rgba(232, 220, 192, ${0.10 * sl.alpha})`;
    ctx.lineWidth = 3;
    polyPath(ctx, sl.pts, false);
    ctx.stroke();
  }
  ctx.restore();
}

/** 绘制共享长柄勺剪影与卤汁晃动、第一道卤汁流 */
function drawLadleSilhouette(ctx, L, lg, t) {
  // 1. 勺内飘出的细微热气剪影
  const ladleSteam = steam(t + 1.3, [[L.cupCenter[0] - 12, L.cupCenter[1] - 24]], 2, 130);
  ctx.save();
  ctx.lineCap = 'round';
  for (const sl of ladleSteam) {
    ctx.strokeStyle = `rgba(36, 32, 26, ${0.14 * sl.alpha})`;
    ctx.lineWidth = 7;
    polyPath(ctx, sl.pts, false);
    ctx.stroke();
  }
  ctx.restore();

  // 2. 长柄与勺斗的巨大投墙柔影（偏左下略放大，模拟近灯投射在粉墙上的夸张半影！）
  const castPenumbra = (ox, oy, sc, alpha) => {
    ctx.save();
    ctx.translate(L.cupCenter[0] + ox, L.cupCenter[1] + oy);
    ctx.scale(sc, sc);
    ctx.translate(-L.cupCenter[0], -L.cupCenter[1]);
    ctx.fillStyle = `rgba(20, 18, 14, ${alpha})`;
    polyPath(ctx, lg.handlePoly, true); ctx.fill();
    polyPath(ctx, lg.cupPoly, true); ctx.fill();
    for (const ch of lg.chunks) { polyPath(ctx, ch, true); ctx.fill(); }
    if (lg.streamPoly) { polyPath(ctx, lg.streamPoly, true); ctx.fill(); }
    ctx.restore();
  };
  castPenumbra(-34, 38, 1.07, 0.055);
  castPenumbra(-20, 23, 1.04, 0.11);
  castPenumbra(-10, 12, 1.018, 0.18);

  // 3. 勺内牛肉块与干辣椒剪影（微探出勺沿）
  ctx.fillStyle = '#0d0d0d';
  for (const ch of lg.chunks) {
    polyPath(ctx, ch, true);
    ctx.fill();
  }

  // 4. 长柄与勺斗核心黑影
  polyPath(ctx, lg.handlePoly, true);
  ctx.fill();
  polyPath(ctx, lg.cupPoly, true);
  ctx.fill();

  // 5. 勺口微弱米灰高光线与勺内晃动的卤汁液面线（让 2–4s 液面轻晃清晰可读！）
  ctx.save();
  ctx.strokeStyle = 'rgba(216, 210, 194, 0.32)';
  ctx.lineWidth = 2.2;
  polyPath(ctx, lg.rimFront, false);
  ctx.stroke();

  // 晃动的液面细亮线（在勺口略下处轻晃，2–4s 特写期尤为明显）
  ctx.strokeStyle = 'rgba(232, 220, 192, 0.50)';
  ctx.lineWidth = 2.8;
  polyPath(ctx, lg.meniscus, false);
  ctx.stroke();

  // 牛肉块与干辣椒微弱轮廓高光，让剪影内部层次分明
  ctx.strokeStyle = 'rgba(216, 210, 194, 0.30)';
  ctx.lineWidth = 1.6;
  for (const ch of lg.chunks) {
    polyPath(ctx, ch, false);
    ctx.stroke();
  }
  ctx.restore();

  // 6. 88.58–89.0s 溢出的第一道卤汁流（黑色剪影，头部精确衔接 H14 (560,430)）
  if (lg.streamPoly) {
    ctx.fillStyle = '#0d0d0d';
    polyPath(ctx, lg.streamPoly, true);
    ctx.fill();
    // 卤汁前沿一缕微弱胶片反光，增强液体垂坠质感
    if (L.stream.length >= 4) {
      ctx.strokeStyle = 'rgba(232, 220, 192, 0.26)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      const s0 = L.stream[1];
      const s1 = L.stream[Math.min(L.stream.length - 1, Math.floor(L.stream.length * 0.72))];
      ctx.moveTo(s0[0] + 2.5, s0[1]);
      ctx.lineTo(s1[0] + 2.0, s1[1]);
      ctx.stroke();
    }
  }
}

export default {
  id: 's14_silent',

  camera(c) {
    const l = clamp(c.local, 0, 6);
    // 段首 0–0.3s 与段尾 5.3–6.0s 严格保持 {zoom:1, cx:500, cy:500}，确保 89.0 硬切零镜头误差
    const pushIn = smooth(clamp((l - 1.2) / 0.9)) * (1 - smooth(clamp((l - 3.3) / 1.6)));
    return {
      zoom: 1 + pushIn * 0.042,
      cx: lerp(500, 545, pushIn),
      cy: lerp(500, 442, pushIn),
    };
  },

  draw(g, c) {
    const ctx = g.drawingContext;
    const t = c.t;
    const l = clamp(c.local, 0, 6);

    // 1. 暖灰粉墙底图（缓存，单次 drawImage）
    const wall = getWallCanvas();
    ctx.drawImage(wall, VIEW.x0, VIEW.y0, W_VIEW, H_VIEW);

    // 2. 0–2s 墙面亮起 + 确定性默片放映机亮度闪烁（20fps 量化，无随机）
    const q20 = Math.floor(t * 20);
    const flicker = (hash2(q20, 14, 71) - 0.5) * 0.075 + (hash2(q20, 19, 83) - 0.5) * 0.035;
    const lampWarmUp = lerp(0.68, 1.0, smooth(clamp(l / 1.5)));
    const darkness = clamp(1 - lampWarmUp + Math.max(0, -flicker), 0, 0.55);
    if (darkness > 0.002) {
      ctx.fillStyle = `rgba(14, 12, 10, ${darkness})`;
      ctx.fillRect(VIEW.x0 - 20, VIEW.y0 - 20, W_VIEW + 40, H_VIEW + 40);
    }
    if (flicker > 0.005) {
      ctx.fillStyle = `rgba(244, 232, 200, ${flicker * 0.65})`;
      ctx.fillRect(VIEW.x0 - 20, VIEW.y0 - 20, W_VIEW + 40, H_VIEW + 40);
    }

    // 3. 共享几何：碗与长柄勺
    const b = bowl(t);
    const bg = bowlGeometry(b, t);
    const L = ladle(t);
    const lg = ladleGeometry(L);

    // 4. 案台与左右延展区剪影道具
    drawStageProps(ctx, t, bg.tableY);

    // 5. 碗与宽面剪影
    drawBowlSilhouette(ctx, bg, t);

    // 6. 巨大长柄勺剪影（含晃动卤汁与 88.58–89.0 第一道卤汁流）
    drawLadleSilhouette(ctx, L, lg, t);
  },

  drawRibbon(g, rib, c) {
    if (!rib.visible || rib.pts.length < 2) return;
    const ctx = g.drawingContext;
    const l = clamp(c.local, 0, 6);

    // 前半（local 0–1.0）：从 13 格 H13 (640,690) 落入碗中的宽面剪影，随重力顺势滑入碗中面堆
    const inAlpha = 1 - smooth(clamp((l - 0.55) / 0.55));
    if (inAlpha > 0.01) {
      // 随时间把尾部从上方迅速收进碗里（避免细条悬在空中淡出）
      const trimFrac = smooth(clamp((l - 0.08) / 0.65)) * 0.72;
      const startIdx = Math.min(rib.pts.length - 3, Math.floor(rib.pts.length * trimFrac));
      const subPts = rib.pts.slice(startIdx);
      ctx.save();
      ctx.globalAlpha = inAlpha;
      const poly = ribbonPolygon(subPts, (u) => rib.w * (0.55 + 0.45 * smooth(u)));
      ctx.fillStyle = '#0d0d0d';
      polyPath(ctx, poly, true);
      ctx.fill();
      // 默片剪纸感细米灰脊线
      ctx.strokeStyle = 'rgba(216, 210, 194, 0.28)';
      ctx.lineWidth = 1.6;
      polyPath(ctx, subPts, false);
      ctx.stroke();
      ctx.restore();
    }

    // 后半（local 5.55–6.0，t=88.55–89.0）：卤汁流已在 drawLadleSilhouette 中由共享 ladleGeometry 绘制，
    // 这里在头部 H14 叠加微细液滴边缘，确保过框帧与 rig 头部 100% 统一。
    const outAlpha = smooth(clamp((l - 5.58) / 0.25));
    if (outAlpha > 0.01) {
      const hp = rib.head.p;
      ctx.save();
      ctx.globalAlpha = outAlpha;
      ctx.fillStyle = '#0d0d0d';
      ctx.beginPath();
      ctx.arc(hp[0], hp[1], 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  },

  drawFront(g, c) {
    const ctx = g.drawingContext;
    const t = c.t;
    const q24 = Math.floor(t * 24);

    // 默片边框、暗角晕影圈、胶片颗粒与划痕均属于「片门/胶片层」，在屏幕像素空间绘制，
    // 确保 2.0s 镜头轻推时边框始终严丝合缝贴合四边！
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;

    // 1. 默片装饰边框 + 暗角晕影圈（缓存；极轻微片门抖动，88.8 后衰减至 0）
    const gateEnv = 1 - smooth(clamp((c.local - 5.65) / 0.25));
    const gx = (hash2(q24, 3, 14) - 0.5) * 1.5 * gateEnv;
    const gy = (hash2(q24, 7, 14) - 0.5) * 1.5 * gateEnv;
    const frame = getFrameOverlay();
    ctx.drawImage(frame, gx, gy, W, H);

    // 2. 确定性 35mm 胶片颗粒层（4 帧缓存循环）
    const grains = getGrainFrames();
    const gf = grains[((q24 % 4) + 4) % 4];
    ctx.save();
    ctx.globalAlpha = 0.50;
    ctx.drawImage(gf, 0, 0, W, H);
    ctx.restore();

    // 3. 确定性垂直胶片划痕与偶发灰尘微点
    for (let s = 0; s < 3; s++) {
      const slot = Math.floor(t * (3.5 + s * 2.1));
      if (hash2(slot, s, 401) > 0.58) continue;
      const sx = hash2(slot, s + 11, 409) * W + Math.sin(t * 4 + s) * 6;
      const bright = hash2(slot, s + 23, 419) > 0.5;
      ctx.strokeStyle = bright ? 'rgba(240, 232, 206, 0.24)' : 'rgba(18, 16, 14, 0.22)';
      ctx.lineWidth = bright ? 1.2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + (hash2(q24, s, 431) - 0.5) * 3, H);
      ctx.stroke();
    }
    for (let d = 0; d < 4; d++) {
      if (hash2(q24, d, 503) < 0.72) continue;
      const dx = 90 + hash2(q24, d + 7, 509) * (W - 180);
      const dy = 70 + hash2(q24, d + 19, 521) * (H - 140);
      const r = 1.3 + hash2(q24, d + 31, 541) * 2.3;
      ctx.fillStyle = hash2(q24, d + 41, 547) > 0.5 ? 'rgba(20, 18, 14, 0.38)' : 'rgba(244, 236, 212, 0.34)';
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },
};
