// 16 · 8-bit 像素游戏 · Pixel Art（95–101 s，local 0–6）
// 低分辨率离屏画布（470×270，每格 4 逻辑单位）10 Hz 量化更新，imageSmoothingEnabled=false 放大；
// 镜头运动保持 60fps 平滑；全部 UI、图标、文字 100% 原创。
import { cached, makeCanvas, hash2 } from '../kit/kit.js';
import { clamp, smooth, easeOut, easeInOut, nudgeZoom, inv } from '../beat/beat.js';
import {
  PX_OX, PX_OY, PX_SIZE, PX_W, PX_H, toPxX, toPxY,
  PAL, drawPixelAscii, getPixelTextSprite, drawPixelBox,
  drawPixelEgg, drawPixelLanhuagan, drawPixelBowl,
  drawPixelCursor, getPixelBackground, drawPixelStar,
} from './lib/s16_pixel_lib.js';

function getWorkCanvas() {
  return cached('s16:work', () => makeCanvas(PX_W, PX_H));
}
function getFrontCanvas() {
  return cached('s16:front', () => makeCanvas(PX_W, PX_H));
}

// 计算 10Hz 量化后的碗位置与缩放（draw 与 drawFront 共用）
function bowlStateAt(tq) {
  let bowlX = 235;
  let bowlY = 186;
  let bowlScale = 1.42;
  if (tq < 1.5) {
    const u = easeOut(inv(0, 1.5, tq), 3);
    bowlX = 395 + (235 - 395) * u;
  } else if (tq >= 4.0) {
    const u = easeInOut(inv(4.0, 5.8, tq));
    const nudgeX = Math.sin(Math.PI * u) * 20;
    bowlX = 235 + nudgeX;
    bowlY = 186 + (142 - 186) * u;
    bowlScale = 1.42 + (0.68 - 1.42) * u;
  }
  const recoil = (tq >= 3.4 && tq < 3.6) ? (tq < 3.5 ? 2 : -1) : 0;
  const hasEggInBowl = tq >= 3.4;
  return { bowlX, bowlY, bowlScale, recoil, hasEggInBowl };
}

// 绘制顶部原创 8-bit HUD：「板面 · 配菜台」 + 配菜格 + 原创积分栏
function drawHUD(ctx, tq, frame) {
  const hx = 102, hy = 11, hw = 266, hh = 26;
  drawPixelBox(ctx, hx, hy, hw, hh, {
    fill: PAL.ink,
    border: PAL.white,
    inner: PAL.grayDark,
    shadow: true,
  });

  // 左侧原创小碗图标
  ctx.fillStyle = PAL.bowlBlueHi;
  ctx.fillRect(hx + 8, hy + 13, 12, 5);
  ctx.fillStyle = PAL.white;
  ctx.fillRect(hx + 7, hy + 11, 14, 2);
  ctx.fillStyle = PAL.soupRed;
  ctx.fillRect(hx + 8, hy + 10, 12, 1);
  ctx.fillStyle = PAL.yellow;
  ctx.fillRect(hx + 10, hy + 6 + (frame & 1), 1, 3);
  ctx.fillRect(hx + 15, hy + 5 + ((frame + 1) & 1), 1, 3);

  // 原创中文点阵标题：「板面·配菜台」
  const titleSp = getPixelTextSprite('板面·配菜台', 12, PAL.white, { shadow: PAL.grayDark });
  ctx.drawImage(titleSp, hx + 25, hy + Math.round((hh - titleSp.height) / 2));

  // 中右：配菜槽位 [蛋] [干]
  const eggGot = tq >= 3.4;
  const sx = hx + 128, sy = hy + 6;
  // 蛋槽
  ctx.fillStyle = eggGot ? PAL.yellow : PAL.grayDark;
  ctx.fillRect(sx, sy, 16, 14);
  ctx.fillStyle = eggGot ? PAL.nightMid : PAL.ink;
  ctx.fillRect(sx + 1, sy + 1, 14, 12);
  if (eggGot) {
    drawPixelEgg(ctx, sx + 8, sy + 7, 0.48);
  } else {
    ctx.fillStyle = PAL.grayDark;
    ctx.fillRect(sx + 6, sy + 5, 4, 4);
  }
  // 干槽
  ctx.fillStyle = PAL.grayDark;
  ctx.fillRect(sx + 19, sy, 16, 14);
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(sx + 20, sy + 1, 14, 12);
  ctx.fillStyle = PAL.grayDark;
  ctx.fillRect(sx + 25, sy + 5, 4, 4);

  // 右侧原创积分栏（3.5s 加蛋后 00100 -> 00200）
  const scoreSp = getPixelTextSprite('积分', 11, PAL.grayHi, { shadow: PAL.ink });
  ctx.drawImage(scoreSp, hx + 170, hy + Math.round((hh - scoreSp.height) / 2));
  const scored = tq >= 3.5;
  const scoreFlash = scored && tq < 4.1 && (frame % 2 === 0);
  const scoreStr = scored ? '00200' : '00100';
  drawPixelAscii(ctx, scoreStr, hx + 201, hy + 10, scoreFlash ? PAL.white : PAL.yellow, 1, PAL.ink);
}

// 窗外闪烁的 8-bit 像素星光（10Hz）
function drawWindowStars(ctx, frame) {
  const stars = [
    [34, 44], [62, 50], [95, 42], [114, 52],
    [170, 44], [202, 40], [238, 48], [268, 41], [298, 51],
    [362, 43], [398, 49], [432, 42],
  ];
  for (let i = 0; i < stars.length; i++) {
    const [sx, sy] = stars[i];
    const ph = (frame + i * 3) % 10;
    const sz = ph === 0 ? 2 : 1;
    const col = ph < 2 ? PAL.white : ph < 6 ? PAL.yellow : PAL.grayHi;
    drawPixelStar(ctx, sx, sy, sz, col);
  }
}

// 碗口上升的 10Hz 像素热气小缕
function drawBowlSteamPx(ctx, cx, cy, scale, frame, alpha = 1) {
  if (alpha <= 0.05) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let k = 0; k < 3; k++) {
    const bx = Math.round(cx + (k - 1) * 11 * scale);
    for (let step = 0; step < 5; step++) {
      const ph = ((frame * 0.45 + k * 2.1 + step * 0.9) % 5);
      const y = Math.round(cy - (9 + ph * 4.2) * scale);
      const x = Math.round(bx + Math.sin(ph * 1.4 + k * 2) * 2.5);
      const sz = ph > 3.5 ? 1 : 2;
      ctx.fillStyle = ph > 3 ? PAL.grayHi : PAL.white;
      ctx.fillRect(x, y, sz, sz);
    }
  }
  ctx.restore();
}

// 溅起的红汤像素水花（3.4–4.05s）
function drawSplash(ctx, cx, cy, tq) {
  if (tq < 3.4 || tq > 4.05) return;
  const u = (tq - 3.4) / 0.65;
  const drops = [
    [-22, -26, PAL.soupRed, 2],
    [-14, -34, PAL.oil, 2],
    [-6, -30, PAL.yellow, 1],
    [7, -36, PAL.chili, 2],
    [16, -28, PAL.oil, 2],
    [24, -22, PAL.soupRed, 2],
    [-26, -15, PAL.white, 1],
    [26, -14, PAL.yellow, 1],
  ];
  for (let i = 0; i < drops.length; i++) {
    const [vx, vy, col, sz] = drops[i];
    const x = Math.round(cx + vx * u);
    const y = Math.round(cy + vy * u + 44 * u * u);
    if (y > cy + 6) continue;
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(x - 1, y - 1, sz + 2, sz + 2);
    ctx.fillStyle = col;
    ctx.fillRect(x, y, sz, sz);
  }
}

export default {
  id: 's16_pixel',

  camera(c) {
    // 镜头按 60fps 平滑微推，首尾 ±0.35s 严格归回 {zoom:1, cx:500, cy:500}
    const z = nudgeZoom(c.local, c.dur, 0.024);
    const hitPulse = c.local > 3.35 && c.local < 3.75
      ? Math.sin(Math.PI * clamp((c.local - 3.35) / 0.4)) * 0.014
      : 0;
    return { zoom: z + hitPulse, cx: 500, cy: 500 };
  },

  draw(g, c) {
    const ctx = g.drawingContext;
    const local = clamp(c.local, -0.5, 6.5);

    // 核心局部帧率量化：画面内容按 10 Hz 更新
    const tq = Math.floor(local * 10) / 10;
    const frame = Math.floor(tq * 10);

    const work = getWorkCanvas();
    const pctx = work.getContext('2d');
    pctx.imageSmoothingEnabled = false;

    // 1. 静态像素背景层（含延展区）
    pctx.drawImage(getPixelBackground(), 0, 0);

    // 2. 动态夜窗星光 & 配菜台传菜灯带脉冲
    drawWindowStars(pctx, frame);
    // 传菜轨 10Hz 流动箭头灯点
    const beltOff = ((1000 - frame * 3) % 24);
    for (let x = beltOff; x < PX_W; x += 24) {
      pctx.fillStyle = PAL.yellow;
      pctx.fillRect(x, 183, 3, 2);
    }

    // 3. 顶部原创 HUD
    drawHUD(pctx, tq, frame);

    // 4. 计算碗的位置与缩放（10Hz 量化）
    const { bowlX, bowlY, bowlScale, recoil, hasEggInBowl } = bowlStateAt(tq);

    // 5. 碗下方的缩略预览框预告（5.0–6.0s，自然衔接到 17 格聊天图片框）
    if (tq >= 4.9) {
      const fu = smooth(inv(4.9, 5.7, tq));
      const fw = Math.round(74 * fu);
      const fh = Math.round(56 * fu);
      const fx = Math.round(bowlX - fw / 2);
      const fy = Math.round(bowlY - fh / 2 - 4);
      if (fw > 16) {
        pctx.fillStyle = 'rgba(16,16,40,0.5)';
        pctx.fillRect(fx, fy, fw, fh);
        pctx.fillStyle = (frame % 2 === 0) ? PAL.white : PAL.grayHi;
        pctx.fillRect(fx, fy, 8, 1); pctx.fillRect(fx, fy, 1, 8);
        pctx.fillRect(fx + fw - 8, fy, 8, 1); pctx.fillRect(fx + fw - 1, fy, 1, 8);
        pctx.fillRect(fx, fy + fh - 1, 8, 1); pctx.fillRect(fx, fy + fh - 8, 1, 8);
        pctx.fillRect(fx + fw - 8, fy + fh - 1, 8, 1); pctx.fillRect(fx + fw - 1, fy + fh - 8, 1, 8);
      }
    }

    // 6. 绘制像素碗与热气（4.5s 之后由背景层画完整碗，让上升像素蒸汽面带从碗口浮出；
    //    0.4–4.5s 也在背景画底碗，并由 drawFront 压住面带让红汤/宽面/卤蛋落碗完全不被遮挡！）
    drawPixelBowl(pctx, bowlX, bowlY, {
      scale: bowlScale,
      hasEgg: hasEggInBowl,
      frame,
      recoil,
    });
    drawBowlSteamPx(pctx, bowlX, bowlY - 6 * bowlScale, bowlScale, frame, tq >= 1.2 ? 0.9 : 0.45);

    // 7. 2.0s 强拍弹出两个原创像素选项框：「卤蛋」「兰花干」
    if (tq >= 2.0 && tq < 4.35) {
      const popIn = easeOut(inv(2.0, 2.25, tq), 2);
      const fadeOut = 1 - smooth(inv(3.95, 4.35, tq));
      const scaleH = popIn * fadeOut;

      // 光标选择逻辑：2.0-2.45 左（卤蛋）→ 2.5-2.75 右（兰花干）→ 2.8+ 左（卤蛋），3.0 强拍锁定选中
      const onRight = tq >= 2.5 && tq < 2.8;
      const confirmed = tq >= 3.0;
      const confirmFlash = confirmed && tq < 3.3 && (frame % 2 === 0);

      const boxW = 88, boxH = Math.max(8, Math.round(44 * scaleH));
      const boxY = Math.round(54 + (44 - boxH) / 2);
      const leftX = 138, rightX = 244;

      // 左框：卤蛋
      const leftActive = !onRight;
      drawPixelBox(pctx, leftX, boxY, boxW, boxH, {
        fill: confirmFlash ? PAL.gold : leftActive ? PAL.nightMid : PAL.ink,
        border: confirmFlash ? PAL.white : leftActive ? PAL.yellow : PAL.gray,
        inner: leftActive ? PAL.gold : PAL.grayDark,
      });

      // 右框：兰花干（3.0 选中卤蛋后变暗）
      if (!confirmed || tq < 3.45) {
        pctx.save();
        if (confirmed) pctx.globalAlpha = 0.42;
        drawPixelBox(pctx, rightX, boxY, boxW, boxH, {
          fill: onRight ? PAL.nightMid : PAL.ink,
          border: onRight ? PAL.yellow : PAL.gray,
          inner: onRight ? PAL.gold : PAL.grayDark,
        });
        pctx.restore();
      }

      if (boxH >= 32) {
        // 卤蛋图标 + 文字
        drawPixelEgg(pctx, leftX + 22, boxY + 22, 1.25);
        const spEgg = getPixelTextSprite('卤蛋', 14, confirmFlash ? PAL.ink : leftActive ? PAL.yellow : PAL.white, {
          shadow: confirmFlash ? null : PAL.ink,
        });
        pctx.drawImage(spEgg, leftX + 41, boxY + Math.round((boxH - spEgg.height) / 2));

        // 兰花干图标 + 文字
        if (!confirmed || tq < 3.45) {
          pctx.save();
          if (confirmed) pctx.globalAlpha = 0.42;
          drawPixelLanhuagan(pctx, rightX + 21, boxY + 22, 1.18);
          const spTofu = getPixelTextSprite('兰花干', 13, onRight ? PAL.yellow : PAL.white, {
            shadow: PAL.ink,
          });
          pctx.drawImage(spTofu, rightX + 36, boxY + Math.round((boxH - spTofu.height) / 2));
          pctx.restore();
        }

        // 像素三角光标
        if (!confirmed && popIn > 0.8) {
          const curX = onRight ? rightX - 10 : leftX - 10;
          drawPixelCursor(pctx, curX, boxY + 22, frame);
        }
      }
    }

    // 8. 3.0–3.45s：选中的油亮像素卤蛋高抛弹进碗里！
    if (tq >= 3.0 && tq < 3.45) {
      const u = (tq - 3.0) / 0.45;
      const sx = 160, sy = 76;
      const ex = bowlX + Math.round(11 * bowlScale), ey = bowlY - Math.round(5 * bowlScale);
      const eggX = sx + (ex - sx) * u;
      const eggY = sy + (ey - sy) * u - Math.sin(Math.PI * u) * 52;
      if (u > 0.12) {
        const pu = u - 0.1;
        const px0 = sx + (ex - sx) * pu;
        const py0 = sy + (ey - sy) * pu - Math.sin(Math.PI * pu) * 52;
        drawPixelStar(pctx, px0, py0, 2, PAL.yellow);
      }
      drawPixelEgg(pctx, eggX, eggY, 1.32);
    }

    // 9. 3.4–4.05s：落碗溅起像素汤花
    drawSplash(pctx, bowlX + Math.round(11 * bowlScale), bowlY - Math.round(5 * bowlScale), tq);

    // 10. 3.5s：画面弹出明黄闪烁字「加蛋 +1」
    if (tq >= 3.5 && tq < 4.55) {
      const u = inv(3.5, 4.55, tq);
      const lift = easeOut(Math.min(1, u * 2.2), 2) * 20;
      const flash = (frame % 2 === 0);
      const col = flash ? PAL.yellow : PAL.white;
      const popSp = getPixelTextSprite('加蛋', 18, col, { outline: PAL.ink, shadow: PAL.soupDark });
      const totalW = popSp.width + 6 + 26;
      const px = Math.round(bowlX - totalW / 2);
      const py = Math.round(126 - lift);

      pctx.drawImage(popSp, px, py);
      drawPixelAscii(pctx, '+1', px + popSp.width + 6, py + 4, flash ? PAL.white : PAL.yellow, 2, PAL.ink);

      if (tq < 4.3) {
        const spk = (frame % 3 === 0) ? 3 : 2;
        drawPixelStar(pctx, px - 8, py + 4, spk, PAL.yellow);
        drawPixelStar(pctx, px + totalW + 7, py + 12, spk, PAL.white);
        drawPixelStar(pctx, px + Math.round(totalW * 0.5), py - 7, 2, PAL.yellow);
      }
    }

    // 11. 整张低分像素画布以 imageSmoothingEnabled = false 硬边缘放大到主画布
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(work, PX_OX, PX_OY, PX_W * PX_SIZE, PX_H * PX_SIZE);
    ctx.restore();
  },

  drawRibbon(g, rib, c) {
    if (!rib.visible || rib.pts.length < 2) return;
    const ctx = g.drawingContext;
    const local = clamp(c.local, 0, 6);
    const pts = rib.pts;
    const n = pts.length;
    const snap = (v) => Math.round(v / PX_SIZE) * PX_SIZE;

    // 后段（4.5–6s）朝 H16=(500,420) 向上交接时，逐渐过渡为像素化白热气感，便于无缝衔接 17 格
    const steamMix = smooth(inv(4.3, 5.8, local));

    ctx.save();
    // 逐点绘制 4 逻辑单位对齐的硬朗像素方块面带（带暗边与暖白/红油高光）
    const seen = new Set();
    const blockW = Math.max(PX_SIZE * 2, snap(rib.w));

    // 第一遍：深蓝黑像素描边
    ctx.fillStyle = steamMix > 0.6 ? 'rgba(27,27,58,0.45)' : PAL.ink;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const w = Math.max(PX_SIZE, snap(blockW * (0.4 + 0.6 * Math.min(1, u * 5)) * (u > 0.96 ? 0.8 : 1)));
      const gx = snap(pts[i][0] - w / 2);
      const gy = snap(pts[i][1] - w / 2);
      const key = `${gx},${gy},${w}`;
      if (seen.has(key)) continue;
      seen.add(key);
      ctx.fillRect(gx - PX_SIZE, gy - PX_SIZE, w + PX_SIZE * 2, w + PX_SIZE * 2);
    }

    // 第二遍：面带本体（暖白 + 像素阴影 + 少量红油斑点 / 尾部热气半透）
    seen.clear();
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const w = Math.max(PX_SIZE, snap(blockW * (0.4 + 0.6 * Math.min(1, u * 5)) * (u > 0.96 ? 0.8 : 1)));
      const gx = snap(pts[i][0] - w / 2);
      const gy = snap(pts[i][1] - w / 2);
      const key = `${gx},${gy},${w}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const alpha = steamMix > 0 ? (1 - steamMix * 0.25 * (1 - u * 0.5)) : 1;
      ctx.globalAlpha = alpha;
      // 阴影侧
      ctx.fillStyle = steamMix > 0.55 ? PAL.grayHi : PAL.tan;
      ctx.fillRect(gx, gy, w, w);
      // 暖白主面
      ctx.fillStyle = steamMix > 0.55 ? PAL.white : PAL.cream;
      ctx.fillRect(gx, gy, w - PX_SIZE, w - PX_SIZE);
      // 亮高光像素
      ctx.fillStyle = PAL.white;
      ctx.fillRect(gx, gy, Math.max(PX_SIZE, w - PX_SIZE * 2), PX_SIZE);

      // 少量像素红油点缀（中段面条质感）
      if (steamMix < 0.45 && hash2(i, 16, 99) > 0.82 && w >= PX_SIZE * 3) {
        ctx.fillStyle = PAL.oil;
        ctx.fillRect(gx + PX_SIZE, gy + PX_SIZE, PX_SIZE, PX_SIZE);
      }
    }
    ctx.restore();
  },

  // 前景层（0.3–4.6s）：让主角像素碗、高抛卤蛋、汤花与「加蛋 +1」压在面带前方，红汤宽面与卤蛋清晰无遮挡！
  drawFront(g, c) {
    const local = clamp(c.local, -0.5, 6.5);
    if (local < 0.25 || local > 4.65) return;
    const tq = Math.floor(local * 10) / 10;
    const frame = Math.floor(tq * 10);
    const { bowlX, bowlY, bowlScale, recoil, hasEggInBowl } = bowlStateAt(tq);

    const front = getFrontCanvas();
    const pctx = front.getContext('2d');
    pctx.clearRect(0, 0, PX_W, PX_H);
    pctx.imageSmoothingEnabled = false;

    // 碗本身（4.3–4.65s 淡出前景压层，让上升蒸汽自然从碗口浮出交接 H16）
    const bowlAlpha = 1 - smooth(inv(4.25, 4.6, local));
    if (bowlAlpha > 0.02) {
      pctx.save();
      pctx.globalAlpha = bowlAlpha;
      drawPixelBowl(pctx, bowlX, bowlY, {
        scale: bowlScale,
        hasEgg: hasEggInBowl,
        frame,
        recoil,
      });
      pctx.restore();
    }

    // 高抛卤蛋与落碗汤花压在最前
    if (tq >= 3.0 && tq < 3.45) {
      const u = (tq - 3.0) / 0.45;
      const sx = 160, sy = 76;
      const ex = bowlX + Math.round(11 * bowlScale), ey = bowlY - Math.round(5 * bowlScale);
      const eggX = sx + (ex - sx) * u;
      const eggY = sy + (ey - sy) * u - Math.sin(Math.PI * u) * 52;
      drawPixelEgg(pctx, eggX, eggY, 1.32);
    }
    drawSplash(pctx, bowlX + Math.round(11 * bowlScale), bowlY - Math.round(5 * bowlScale), tq);

    const ctx = g.drawingContext;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(front, PX_OX, PX_OY, PX_W * PX_SIZE, PX_H * PX_SIZE);
    ctx.restore();
  },
};
