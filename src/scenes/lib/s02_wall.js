// 02 埃及壁画 · 灰泥墙面、裂纹剥落、顶饰分栏、神庙柱、石碑路牌「石家庄」、店招「安徽牛肉板面」、
// 原创象形风格小图标竖栏、以及左下「安徽」王名圈（全部离屏缓存，确保单帧极快）。
import { makeCanvas, vnoise, fbm, hash2, rng, cached, hex, FONTS } from '../../kit/kit.js';

export const WALL = { x0: -430, y0: -25, w: 1860, h: 1050 };

// 色票（严格遵循 briefs/s02_egypt.md）
export const PAL = {
  plaster: '#e2cf9e',
  plasterLight: '#efe2bc',
  plasterDark: '#c5ae78',
  mud: '#98794e',
  red: '#a8442a',
  redDark: '#7c2e1b',
  blue: '#2f6f8f',
  blueDark: '#1f4e67',
  green: '#3f8f74',
  greenDark: '#2b6752',
  ink: '#1d1b22',
  gold: '#d8a838',
  goldLight: '#ebd070',
  white: '#f4ecd6',
  cream: '#efe4c4',
};

export const RES = 1.25;

export function makeLayer(x0, y0, w, h, drawFn, res = RES) {
  const cv = makeCanvas(Math.ceil(w * res), Math.ceil(h * res));
  const ctx = cv.getContext('2d');
  ctx.scale(res, res);
  ctx.translate(-x0, -y0);
  drawFn(ctx);
  return { cv, x0, y0, w, h, res };
}

export function blitLayer(ctx, L, dx = 0, dy = 0, alpha = 1) {
  if (!L || alpha <= 0.002) return;
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * Math.min(1, alpha);
  ctx.drawImage(L.cv, L.x0 + dx, L.y0 + dy, L.w, L.h);
  ctx.globalAlpha = prev;
}

/** 给矿物颜料图层加上灰泥透底颗粒感（仅缓存时运行一次） */
export function weatherPigment(cv, seed, opts = {}) {
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  const sc = opts.scale ?? 0.022;
  const dens = opts.density ?? 0.24;
  const chip = opts.chip ?? 0.035;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (d[i + 3] === 0) continue;
      const n = fbm(x * sc, y * sc, seed, 3);
      let a = 1 - dens * Math.max(0, 0.62 - n) * 1.8;
      // 细小剥落针孔
      const h = hash2(x >> 1, y >> 1, seed + 13);
      if (h < chip) a *= 0.28;
      else if (h < chip * 2.3) a *= 0.72;
      // 轻微色相温润
      const grain = 0.96 + 0.08 * hash2(x, y, seed + 29);
      d[i] = Math.min(255, d[i] * grain);
      d[i + 1] = Math.min(255, d[i + 1] * grain);
      d[i + 2] = Math.min(255, d[i + 2] * grain);
      d[i + 3] = d[i + 3] * Math.max(0, Math.min(1, a));
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

/** 灰泥墙面颗粒平铺块（用于动态人物与面带的颜料透底） */
export function plasterSpeckTile() {
  return cached('s02:speck', () => {
    const S = 112;
    const cv = makeCanvas(S, S);
    const ctx = cv.getContext('2d');
    for (let i = 0; i < 160; i++) {
      const x = hash2(i, 1, 211) * S;
      const y = hash2(i, 2, 211) * S;
      const r = 0.5 + 1.4 * Math.pow(hash2(i, 3, 211), 2);
      const a = (0.14 + 0.24 * hash2(i, 4, 211)).toFixed(2);
      ctx.fillStyle = i % 3 === 0 ? `rgba(182,155,105,${a})` : `rgba(226,207,158,${a})`;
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

const _patMap = new WeakMap();
export function getPattern(ctx, tile) {
  let m = _patMap.get(ctx);
  if (!m) { m = new Map(); _patMap.set(ctx, m); }
  if (!m.has(tile)) m.set(tile, ctx.createPattern(tile, 'repeat'));
  return m.get(tile);
}

// ---------- 1. 米黄灰泥墙面底图（含草筋、裂纹、剥落与微弱红赭比例网格） ----------
export function plasterWall() {
  return cached('s02:wall', () => {
    const { x0: X0, y0: Y0, w: W, h: H } = WALL;
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const base = hex(PAL.plaster);
    const light = hex(PAL.plasterLight);
    const dark = hex(PAL.plasterDark);
    const mud = hex(PAL.mud);

    for (let y = 0; y < H; y++) {
      const Y = y + Y0;
      for (let x = 0; x < W; x++) {
        const X = x + X0;
        // 灰泥批刮起伏 + 斑驳水渍
        const blot = fbm(X * 0.0032, Y * 0.0038, 201, 4);
        const trowel = fbm(X * 0.011, Y * 0.0022, 207, 3);
        const fine = fbm(X * 0.032, Y * 0.032, 213, 2);
        const peel = fbm(X * 0.0075 + 4.1, Y * 0.009 + 2.3, 229, 3);
        const gr = hash2(x, y, 241);

        let r = base[0], g = base[1], b = base[2];
        // 亮部石膏粉层
        const uLight = Math.max(0, blot - 0.52) * 1.25;
        r += (light[0] - r) * uLight;
        g += (light[1] - g) * uLight;
        b += (light[2] - b) * uLight;
        // 岁月泛黄暗斑
        const uDark = Math.max(0, 0.49 - blot) * 1.15 + Math.max(0, trowel - 0.56) * 0.38;
        r += (dark[0] - r) * uDark;
        g += (dark[1] - g) * uDark;
        b += (dark[2] - b) * uDark;

        // 局部灰泥剥落（露出底层草泥灰浆，主要分布在边缘与中上部，避开人物面部、文字区与下方字幕区）
        const edgeDist = Math.min(1, Math.hypot((X - 500) / 760, (Y - 430) / 480));
        const inCaptionZone = Y > 815 && X > 80 && X < 920;
        const peelThresh = (inCaptionZone ? 0.84 : 0.735) - edgeDist * 0.07;
        if (peel > peelThresh) {
          const pu = Math.min(0.75, (peel - peelThresh) * 9.5);
          r += (mud[0] - r) * pu;
          g += (mud[1] - g) * pu;
          b += (mud[2] - b) * pu;
        } else if (peel > peelThresh - 0.014) {
          // 剥落坑边缘微暗影
          const rim = 1 - Math.abs(peel - (peelThresh - 0.007)) / 0.008;
          r *= 1 - 0.14 * rim;
          g *= 1 - 0.14 * rim;
          b *= 1 - 0.14 * rim;
        }

        // 微弱沙砾颗粒 + 轻微墓室顶光衰减
        const warmGlow = 1.03 - 0.10 * Math.pow((X - 500) / 960, 2) - 0.07 * Math.max(0, (Y - 560) / 480);
        const micro = 0.94 + 0.08 * fine + 0.055 * gr;
        const L = warmGlow * micro;
        const i = (y * W + x) * 4;
        d[i] = Math.min(255, r * L);
        d[i + 1] = Math.min(255, g * L);
        d[i + 2] = Math.min(255, b * L);
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    ctx.translate(-X0, -Y0);

    // 1) 极淡的红赭埃及比例网格残迹（真实底比斯墓室草稿线）
    ctx.save();
    ctx.strokeStyle = 'rgba(168,68,42,0.065)';
    ctx.lineWidth = 1;
    const gridStep = 28;
    for (let x = -400; x <= 1400; x += gridStep) {
      ctx.beginPath();
      ctx.moveTo(x, 155);
      ctx.lineTo(x, 555);
      ctx.stroke();
    }
    for (let y = 155; y <= 555; y += gridStep) {
      ctx.beginPath();
      ctx.moveTo(-400, y);
      ctx.lineTo(1400, y);
      ctx.stroke();
    }
    ctx.restore();

    // 2) 细微麦秸草筋痕
    const R = rng(257);
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 420; i++) {
      const sx = X0 + R() * W;
      const sy = Y0 + R() * H;
      const len = 5 + R() * 16;
      const ang = (R() - 0.5) * 0.55;
      ctx.strokeStyle = R() < 0.5 ? 'rgba(148,118,74,0.18)' : 'rgba(246,236,204,0.22)';
      ctx.lineWidth = 0.8 + R() * 0.9;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      ctx.stroke();
    }
    ctx.restore();

    // 3) 真实灰泥细裂纹（树状分叉，暗缝 + 受光白唇）
    const drawCrack = (x, y, ang, len, w0, depth) => {
      const pts = [[x, y]];
      let a = ang, px = x, py = y;
      const steps = Math.ceil(len / 8);
      for (let s = 0; s < steps; s++) {
        a += (R() - 0.5) * 0.52 + (ang - a) * 0.14;
        px += Math.cos(a) * 8;
        py += Math.sin(a) * 8;
        pts.push([px, py]);
        if (depth < 2 && R() < 0.065) {
          drawCrack(px, py, a + (R() < 0.5 ? -1 : 1) * (0.55 + R() * 0.55), len * 0.36, w0 * 0.58, depth + 1);
        }
      }
      ctx.lineCap = 'round';
      for (let i = 1; i < pts.length; i++) {
        const u = i / pts.length;
        const w = w0 * (1 - u * 0.72);
        ctx.strokeStyle = `rgba(68,50,32,${0.48 - depth * 0.11})`;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(pts[i - 1][0], pts[i - 1][1]);
        ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
        // 右侧亮唇
        ctx.strokeStyle = `rgba(250,242,216,${0.32 - depth * 0.08})`;
        ctx.lineWidth = Math.max(0.5, w * 0.55);
        ctx.beginPath();
        ctx.moveTo(pts[i - 1][0] + w * 0.9, pts[i - 1][1] + 0.5);
        ctx.lineTo(pts[i][0] + w * 0.9, pts[i][1] + 0.5);
        ctx.stroke();
      }
    };

    const mainCracks = [
      [-340, 120, 1.38, 390, 2.0],
      [-120, 620, -1.42, 260, 1.7],
      [60, 118, 1.62, 220, 1.6],
      [225, 760, -1.68, 180, 1.5],
      [445, 116, 1.48, 155, 1.4],
      [780, 122, 1.66, 210, 1.6],
      [940, 610, -1.45, 210, 1.6],
      [1140, 145, 1.52, 430, 1.9],
      [1310, 480, 1.78, 300, 1.8],
      [-260, 810, 0.18, 220, 1.4],
      [530, 845, -0.22, 190, 1.2],
    ];
    mainCracks.forEach(([x, y, a, l, w]) => drawCrack(x, y, a, l, w, 0));
    for (let i = 0; i < 45; i++) {
      drawCrack(X0 + R() * W, Y0 + R() * H, R() * Math.PI * 2, 18 + R() * 48, 0.75, 2);
    }

    return { cv, x0: X0, y0: Y0, w: W, h: H };
  });
}

// ---------- 2. 建筑框架、凯克尔顶饰(Kheker Frieze)、彩格分栏、左右延展神庙柱与供品静物 ----------
function drawBlockBorder(ctx, x0, x1, y, h) {
  // 经典新王国彩格分栏带（蓝/红/绿/金交替，黑细轮廓+白隔条）
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(x0, y, x1 - x0, h);
  const innerY = y + 2.5, innerH = h - 5;
  ctx.fillStyle = PAL.cream;
  ctx.fillRect(x0, innerY, x1 - x0, innerH);
  const colors = [PAL.blue, PAL.red, PAL.green, PAL.gold];
  const segW = 28;
  let idx = 0;
  for (let x = x0; x < x1; x += segW) {
    // 彩色块
    ctx.fillStyle = colors[idx % 4];
    ctx.fillRect(x + 2, innerY + 1, segW - 11, innerH - 2);
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x + 2, innerY + 1, segW - 11, innerH - 2);
    // 窄黑白三道竖条隔断
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(x + segW - 7, innerY, 2, innerH);
    ctx.fillRect(x + segW - 3, innerY, 2, innerH);
    idx++;
  }
}

function drawKheker(ctx, cx, baseY, h) {
  // 埃及墓室经典顶饰 Kheker（束扎芦苇莲茎结）
  const w = 13;
  ctx.save();
  ctx.translate(cx, baseY);
  // 下方圆盘结（红心绿蓝环）
  ctx.fillStyle = PAL.blue;
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.24, w * 0.76, h * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = PAL.green;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.24, w * 0.50, h * 0.145, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = PAL.red;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.24, w * 0.26, h * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();

  // 顶部尖束
  ctx.fillStyle = PAL.gold;
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, -h * 0.44);
  ctx.quadraticCurveTo(-w * 0.18, -h * 0.72, 0, -h);
  ctx.quadraticCurveTo(w * 0.18, -h * 0.72, w * 0.42, -h * 0.44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 束腰三道横箍
  ctx.fillStyle = PAL.red;
  ctx.fillRect(-w * 0.46, -h * 0.48, w * 0.92, 6);
  ctx.strokeRect(-w * 0.46, -h * 0.48, w * 0.92, 6);

  // 底座竖茎
  ctx.fillStyle = PAL.green;
  ctx.fillRect(-w * 0.34, -h * 0.05, w * 0.68, h * 0.06);
  ctx.strokeRect(-w * 0.34, -h * 0.05, w * 0.68, h * 0.06);
  ctx.restore();
}

function drawLotusColumn(ctx, cx, yTop, yBot) {
  // 新王国莲花/纸莎草柱（用于左右延展区框景）
  const shaftW = 34;
  ctx.save();
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 2.2;

  // 柱身（金黄与浅米竖棱）
  ctx.fillStyle = PAL.gold;
  ctx.fillRect(cx - shaftW / 2, yTop + 46, shaftW, yBot - yTop - 68);
  ctx.strokeRect(cx - shaftW / 2, yTop + 46, shaftW, yBot - yTop - 68);
  // 柱身彩箍（五色横带）
  for (const bandY of [yTop + 62, yTop + 175, yBot - 110]) {
    const bandCols = [PAL.red, PAL.blue, PAL.green, PAL.gold];
    bandCols.forEach((col, bi) => {
      ctx.fillStyle = col;
      ctx.fillRect(cx - shaftW / 2, bandY + bi * 7, shaftW, 7);
      ctx.strokeRect(cx - shaftW / 2, bandY + bi * 7, shaftW, 7);
    });
  }
  // 莲花柱头（敞口钟形）
  ctx.fillStyle = PAL.green;
  ctx.beginPath();
  ctx.moveTo(cx - shaftW * 0.52, yTop + 48);
  ctx.quadraticCurveTo(cx - shaftW * 0.72, yTop + 18, cx - shaftW * 1.05, yTop + 6);
  ctx.lineTo(cx + shaftW * 1.05, yTop + 6);
  ctx.quadraticCurveTo(cx + shaftW * 0.72, yTop + 18, cx + shaftW * 0.52, yTop + 48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 莲瓣纹
  for (let i = -2; i <= 2; i++) {
    ctx.fillStyle = i % 2 === 0 ? PAL.blue : PAL.red;
    ctx.beginPath();
    ctx.moveTo(cx + i * 10 - 5, yTop + 8);
    ctx.quadraticCurveTo(cx + i * 10, yTop + 34, cx + i * 10 + 5, yTop + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // 柱顶方帽
  ctx.fillStyle = PAL.red;
  ctx.fillRect(cx - shaftW * 0.78, yTop - 4, shaftW * 1.56, 11);
  ctx.strokeRect(cx - shaftW * 0.78, yTop - 4, shaftW * 1.56, 11);

  // 柱础（梯形基座）
  ctx.fillStyle = PAL.blue;
  ctx.beginPath();
  ctx.moveTo(cx - shaftW * 0.65, yBot - 22);
  ctx.lineTo(cx + shaftW * 0.65, yBot - 22);
  ctx.lineTo(cx + shaftW * 0.92, yBot);
  ctx.lineTo(cx - shaftW * 0.92, yBot);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawOfferingTable(ctx, cx, groundY, flip = false) {
  // 左右延展区背景壁画：埃及供桌、陶罐、面包、莲花（增加壁画叙事丰富度）
  ctx.save();
  ctx.translate(cx, groundY);
  if (flip) ctx.scale(-1, 1);
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 2;

  // 供桌高脚座
  ctx.fillStyle = PAL.gold;
  ctx.beginPath();
  ctx.moveTo(-18, 0); ctx.lineTo(-10, -82); ctx.lineTo(10, -82); ctx.lineTo(18, 0);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = PAL.red;
  ctx.fillRect(-62, -92, 124, 12);
  ctx.strokeRect(-62, -92, 124, 12);

  // 桌下两只尖底红陶罐
  for (const jx of [-42, 42]) {
    ctx.fillStyle = PAL.red;
    ctx.beginPath();
    ctx.ellipse(jx, -34, 13, 24, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = PAL.cream;
    ctx.fillRect(jx - 7, -64, 14, 10);
    ctx.strokeRect(jx - 7, -64, 14, 10);
    // 泥封尖盖
    ctx.fillStyle = PAL.ink;
    ctx.beginPath();
    ctx.moveTo(jx - 6, -64); ctx.lineTo(jx, -75); ctx.lineTo(jx + 6, -64);
    ctx.closePath(); ctx.fill();
  }

  // 桌上供品：叠放的锥形面包、圆饼与一只蓝莲花
  for (let i = 0; i < 4; i++) {
    const lx = -40 + i * 26;
    ctx.fillStyle = i % 2 ? PAL.goldLight : PAL.cream;
    ctx.beginPath();
    ctx.moveTo(lx - 10, -92);
    ctx.quadraticCurveTo(lx, -138, lx + 10, -92);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  // 大蓝莲花平卧供品顶上
  ctx.fillStyle = PAL.green;
  ctx.beginPath();
  ctx.moveTo(-46, -136); ctx.quadraticCurveTo(-5, -148, 34, -138);
  ctx.lineWidth = 3.5; ctx.strokeStyle = PAL.green; ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = PAL.ink;
  ctx.fillStyle = PAL.blue;
  ctx.beginPath();
  ctx.moveTo(28, -138); ctx.lineTo(54, -152); ctx.lineTo(44, -138); ctx.lineTo(56, -124); ctx.closePath();
  ctx.fill(); ctx.stroke();

  ctx.restore();
}

function drawLotusDado(ctx, x0, x1, yTop, yBot) {
  // 下分栏区安静的纸莎草与莲花苞重复花带（避开中央字幕区，低对比度装饰）
  ctx.save();
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 1.8;
  const step = 46;
  for (let x = x0 + 22; x < x1 - 16; x += step) {
    const isOpen = Math.round((x - x0) / step) % 2 === 0;
    // 花茎
    ctx.strokeStyle = PAL.green;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, yBot);
    ctx.lineTo(x, yTop + 26);
    ctx.stroke();

    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 1.6;
    if (isOpen) {
      // 盛开蓝莲花
      ctx.fillStyle = PAL.blue;
      ctx.beginPath();
      ctx.moveTo(x, yTop + 32);
      ctx.lineTo(x - 16, yTop + 6);
      ctx.lineTo(x - 6, yTop + 14);
      ctx.lineTo(x, yTop + 2);
      ctx.lineTo(x + 6, yTop + 14);
      ctx.lineTo(x + 16, yTop + 6);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else {
      // 莲花苞
      ctx.fillStyle = PAL.green;
      ctx.beginPath();
      ctx.moveTo(x, yTop + 32);
      ctx.quadraticCurveTo(x - 10, yTop + 18, x, yTop + 6);
      ctx.quadraticCurveTo(x + 10, yTop + 18, x, yTop + 32);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------- 3. 两块核心牌子 + 原创象形风格图标竖栏 + 左下「安徽」王名圈 ----------
function drawSteleShijiazhuang(ctx) {
  // 埃及圆顶石碑形路牌「石家庄」：x=282..424, y=214..550
  const x0 = 282, x1 = 424, cx = (x0 + x1) / 2, yTop = 214, yBot = 550;
  const w = x1 - x0, r = w / 2;
  ctx.save();

  // 石碑底座（双阶石台）
  ctx.fillStyle = PAL.blueDark;
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 2.4;
  ctx.fillRect(x0 - 14, yBot - 16, w + 28, 16);
  ctx.strokeRect(x0 - 14, yBot - 16, w + 28, 16);
  ctx.fillStyle = PAL.gold;
  ctx.fillRect(x0 - 6, yBot - 26, w + 12, 10);
  ctx.strokeRect(x0 - 6, yBot - 26, w + 12, 10);

  // 石碑主体（圆拱顶石灰岩碑）
  const stelePath = () => {
    ctx.beginPath();
    ctx.moveTo(x0, yBot - 26);
    ctx.lineTo(x0, yTop + r);
    ctx.arc(cx, yTop + r, r, Math.PI, 0, false);
    ctx.lineTo(x1, yBot - 26);
    ctx.closePath();
  };
  stelePath();
  ctx.fillStyle = PAL.cream;
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = PAL.ink;
  ctx.stroke();

  // 内框蓝金线
  ctx.beginPath();
  ctx.moveTo(x0 + 9, yBot - 33);
  ctx.lineTo(x0 + 9, yTop + r);
  ctx.arc(cx, yTop + r, r - 9, Math.PI, 0, false);
  ctx.lineTo(x1 - 9, yBot - 33);
  ctx.closePath();
  ctx.strokeStyle = PAL.blue;
  ctx.lineWidth = 3.2;
  ctx.stroke();
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 碑额圆拱内：埃及双翼太阳盘（Behdety 经典石碑顶饰）
  const sunY = yTop + 36;
  // 双翼（青金蓝+绿+金分羽）
  for (const dir of [-1, 1]) {
    ctx.fillStyle = PAL.blue;
    ctx.beginPath();
    ctx.moveTo(cx + dir * 10, sunY - 4);
    ctx.quadraticCurveTo(cx + dir * 36, sunY - 12, cx + dir * 56, sunY + 14);
    ctx.quadraticCurveTo(cx + dir * 34, sunY + 12, cx + dir * 10, sunY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.5; ctx.stroke();

    ctx.fillStyle = PAL.green;
    ctx.beginPath();
    ctx.moveTo(cx + dir * 12, sunY - 1);
    ctx.quadraticCurveTo(cx + dir * 32, sunY - 5, cx + dir * 46, sunY + 9);
    ctx.quadraticCurveTo(cx + dir * 28, sunY + 6, cx + dir * 12, sunY + 2);
    ctx.closePath();
    ctx.fill();
  }
  // 太阳圆盘（赭红+金环）
  ctx.fillStyle = PAL.red;
  ctx.beginPath();
  ctx.arc(cx, sunY, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.8; ctx.stroke();

  // 碑额横隔条
  ctx.fillStyle = PAL.gold;
  ctx.fillRect(x0 + 11, yTop + 64, w - 22, 10);
  ctx.strokeRect(x0 + 11, yTop + 64, w - 22, 10);

  // 碑身中文路牌字：「石」「家」「庄」（竖排厚重碑刻感，清晰易读）
  const chars = ['石', '家', '庄'];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 58px ${FONTS.song}`;
  chars.forEach((ch, i) => {
    const cy = yTop + 116 + i * 74;
    // 轻浅石刻分格线
    if (i > 0) {
      ctx.strokeStyle = 'rgba(29,27,34,0.28)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x0 + 22, cy - 37);
      ctx.lineTo(x1 - 22, cy - 37);
      ctx.stroke();
    }
    // 淡淡金赭描底增加碑感
    ctx.fillStyle = 'rgba(216,168,56,0.28)';
    ctx.fillText(ch, cx + 1.5, cy + 1.5);
    ctx.fillStyle = PAL.ink;
    ctx.fillText(ch, cx, cy);
  });

  // 底部路标箭头小纹（暗示“路牌”身份，但完全埃及石刻风）
  ctx.fillStyle = PAL.blue;
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 26, yBot - 44);
  ctx.lineTo(cx + 12, yBot - 44);
  ctx.lineTo(cx + 12, yBot - 51);
  ctx.lineTo(cx + 28, yBot - 39);
  ctx.lineTo(cx + 12, yBot - 27);
  ctx.lineTo(cx + 12, yBot - 34);
  ctx.lineTo(cx - 26, yBot - 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawShopSignBanmian(ctx) {
  // 红底白字平涂店招「安徽牛肉板面」（埃及壁画式木构悬牌）：x=564..738, y=224..480
  const x0 = 564, x1 = 738, cx = (x0 + x1) / 2, y0 = 224, y1 = 480, yBot = 550;
  const w = x1 - x0, h = y1 - y0;
  ctx.save();
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 2.4;

  // 埃及风格彩绘木立柱与双莲花顶饰（支撑店招到地平线）
  for (const px of [x0 + 24, x1 - 24]) {
    ctx.fillStyle = PAL.gold;
    ctx.fillRect(px - 7, y1 - 2, 14, yBot - y1 + 2);
    ctx.strokeRect(px - 7, y1 - 2, 14, yBot - y1 + 2);
    // 柱箍
    ctx.fillStyle = PAL.blue;
    ctx.fillRect(px - 9, y1 + 18, 18, 9);
    ctx.strokeRect(px - 9, y1 + 18, 18, 9);
    ctx.fillStyle = PAL.green;
    ctx.fillRect(px - 11, yBot - 12, 22, 12);
    ctx.strokeRect(px - 11, yBot - 12, 22, 12);
  }

  // 招牌顶部埃及凹檐顶（Cavetto cornice — 极度地道！）
  ctx.fillStyle = PAL.cream;
  ctx.beginPath();
  ctx.moveTo(x0 - 14, y0 - 20);
  ctx.lineTo(x1 + 14, y0 - 20);
  ctx.quadraticCurveTo(x1 + 4, y0 - 6, x1, y0 + 2);
  ctx.lineTo(x0, y0 + 2);
  ctx.quadraticCurveTo(x0 - 4, y0 - 6, x0 - 14, y0 - 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 凹檐彩叶竖条纹
  const leafCols = [PAL.blue, PAL.red, PAL.green, PAL.gold];
  const nLeaves = 13;
  for (let i = 0; i < nLeaves; i++) {
    const lx0 = x0 - 9 + (i / nLeaves) * (w + 18);
    const lw = (w + 18) / nLeaves;
    ctx.fillStyle = leafCols[i % 4];
    ctx.fillRect(lx0 + 1, y0 - 18, lw - 2, 17);
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.1;
    ctx.strokeRect(lx0 + 1, y0 - 18, lw - 2, 17);
  }
  // 绳索圆线脚（Torus molding）
  ctx.fillStyle = PAL.gold;
  ctx.lineWidth = 2;
  ctx.fillRect(x0 - 3, y0 - 2, w + 6, 8);
  ctx.strokeRect(x0 - 3, y0 - 2, w + 6, 8);

  // 店招红底主体（矿物赭红平涂）
  ctx.fillStyle = PAL.red;
  ctx.lineWidth = 3;
  ctx.fillRect(x0, y0 + 6, w, h - 6);
  ctx.strokeRect(x0, y0 + 6, w, h - 6);

  // 内框金黄细边 + 四角青金方钉
  ctx.strokeStyle = PAL.gold;
  ctx.lineWidth = 3;
  ctx.strokeRect(x0 + 8, y0 + 14, w - 16, h - 22);
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x0 + 11, y0 + 17, w - 22, h - 28);
  for (const [qx, qy] of [[x0 + 10, y0 + 16], [x1 - 10, y0 + 16], [x0 + 10, y1 - 10], [x1 - 10, y1 - 10]]) {
    ctx.fillStyle = PAL.blue;
    ctx.fillRect(qx - 4, qy - 4, 8, 8);
    ctx.strokeRect(qx - 4, qy - 4, 8, 8);
  }

  // 红底白字「安徽 / 牛肉 / 板面」（清晰平涂白颜料，视觉一眼秒读）
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // 首行「安徽」略大且下方有一条金黄细横线（呼应本片主题）
  ctx.font = `900 54px ${FONTS.hei}`;
  ctx.fillStyle = PAL.white;
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 2.6;
  ctx.strokeText('安 徽', cx, y0 + 64);
  ctx.fillText('安 徽', cx, y0 + 64);

  // 金色分隔细带
  ctx.fillStyle = PAL.gold;
  ctx.fillRect(x0 + 24, y0 + 98, w - 48, 4.5);

  // 二三行「牛肉」「板面」（必须恢复纯白平涂颜料！）
  ctx.font = `800 48px ${FONTS.hei}`;
  ctx.fillStyle = PAL.white;
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 2.6;
  ctx.strokeText('牛 肉', cx, y0 + 146);
  ctx.fillText('牛 肉', cx, y0 + 146);
  ctx.strokeText('板 面', cx, y0 + 210);
  ctx.fillText('板 面', cx, y0 + 210);

  ctx.restore();
}

function drawHieroglyphColumn(ctx) {
  // 中央原创象形风格小图标竖栏（x=456..534, y=184..544）：碗、面条、麦穗、牛
  const x0 = 458, x1 = 532, cx = (x0 + x1) / 2, y0 = 186, y1 = 542;
  ctx.save();
  // 象形文字竖栏双细黑边线（经典底比斯壁画文字栏）
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x0, y0); ctx.lineTo(x0, y1);
  ctx.moveTo(x1, y0); ctx.lineTo(x1, y1);
  ctx.stroke();
  // 微弱浅米底提亮
  ctx.fillStyle = 'rgba(244,236,214,0.34)';
  ctx.fillRect(x0 + 2, y0, x1 - x0 - 4, y1 - y0);

  // 分格小横点缀
  for (let i = 1; i < 4; i++) {
    const yy = y0 + (y1 - y0) * (i / 4);
    ctx.strokeStyle = 'rgba(29,27,34,0.35)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x0 + 8, yy); ctx.lineTo(x1 - 8, yy);
    ctx.stroke();
  }

  ctx.strokeStyle = PAL.ink;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 1) 图标一：碗 + 热气（y ≈ 232）
  {
    const cy = 238;
    // 碗身（青金蓝平涂 + 赭红腰带）
    ctx.fillStyle = PAL.blue;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy - 2);
    ctx.quadraticCurveTo(cx - 22, cy + 22, cx, cy + 22);
    ctx.quadraticCurveTo(cx + 22, cy + 22, cx + 24, cy - 2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // 碗腰金饰
    ctx.fillStyle = PAL.gold;
    ctx.fillRect(cx - 20, cy + 2, 40, 6);
    ctx.strokeRect(cx - 20, cy + 2, 40, 6);
    // 碗足
    ctx.fillStyle = PAL.red;
    ctx.fillRect(cx - 10, cy + 21, 20, 5);
    ctx.strokeRect(cx - 10, cy + 21, 20, 5);
    // 埃及锯齿热气三条（类似水波符但竖立）
    ctx.strokeStyle = PAL.red;
    ctx.lineWidth = 2.2;
    for (const sx of [-11, 0, 11]) {
      ctx.beginPath();
      ctx.moveTo(cx + sx, cy - 6);
      ctx.lineTo(cx + sx - 3.5, cy - 13);
      ctx.lineTo(cx + sx + 3.5, cy - 20);
      ctx.lineTo(cx + sx - 3.5, cy - 27);
      ctx.lineTo(cx + sx, cy - 33);
      ctx.stroke();
    }
  }

  // 2) 图标二：面条（三条起伏平涂宽面带，金黄+黑细轮廓，y ≈ 322）
  {
    const cy = 320;
    ctx.lineWidth = 1.9;
    for (let k = -1; k <= 1; k++) {
      const y = cy + k * 14;
      ctx.fillStyle = k === 0 ? PAL.gold : PAL.cream;
      ctx.strokeStyle = PAL.ink;
      ctx.beginPath();
      ctx.moveTo(cx - 24, y - 3.5);
      ctx.bezierCurveTo(cx - 8, y - 11, cx + 8, y + 4, cx + 24, y - 3.5);
      ctx.lineTo(cx + 24, y + 3.5);
      ctx.bezierCurveTo(cx + 8, y + 11, cx - 8, y - 4, cx - 24, y + 3.5);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    // 两侧竖立小筷/挑棒符号
    ctx.strokeStyle = PAL.red;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy - 26); ctx.lineTo(cx + 18, cy - 22);
    ctx.stroke();
  }

  // 3) 图标三：麦穗（对称金黄麦粒 + 孔雀绿叶，y ≈ 412）
  {
    const cy = 412;
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 1.8;
    // 主茎
    ctx.beginPath();
    ctx.moveTo(cx, cy + 32); ctx.lineTo(cx, cy - 26);
    ctx.stroke();
    // 两片绿叶
    for (const dir of [-1, 1]) {
      ctx.fillStyle = PAL.green;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 26);
      ctx.quadraticCurveTo(cx + dir * 20, cy + 16, cx + dir * 22, cy + 4);
      ctx.quadraticCurveTo(cx + dir * 10, cy + 14, cx, cy + 20);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    // 对称麦粒
    for (let r = 0; r < 4; r++) {
      const my = cy + 6 - r * 10;
      for (const dir of [-1, 1]) {
        ctx.fillStyle = PAL.gold;
        ctx.beginPath();
        ctx.ellipse(cx + dir * 8.5, my, 4.5, 7.5, dir * 0.45, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
    }
    // 顶麦芒
    ctx.beginPath();
    ctx.moveTo(cx, cy - 26); ctx.lineTo(cx, cy - 35);
    ctx.moveTo(cx - 4, cy - 25); ctx.lineTo(cx - 11, cy - 34);
    ctx.moveTo(cx + 4, cy - 25); ctx.lineTo(cx + 11, cy - 34);
    ctx.stroke();
  }

  // 4) 图标四：牛（原创埃及壁画风牛头与竖琴形长角，赭红+黑轮廓，y ≈ 500）
  {
    const cy = 500;
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 2;
    // 竖琴形弯角（米白）
    ctx.fillStyle = PAL.white;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 9, cy - 8);
      ctx.bezierCurveTo(cx + dir * 28, cy - 12, cx + dir * 28, cy - 28, cx + dir * 16, cy - 34);
      ctx.bezierCurveTo(cx + dir * 21, cy - 24, cx + dir * 19, cy - 16, cx + dir * 6, cy - 13);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    // 两角间小金圆点（埃及圣牛致敬纹）
    ctx.fillStyle = PAL.gold;
    ctx.beginPath();
    ctx.arc(cx, cy - 22, 6, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // 牛耳
    ctx.fillStyle = PAL.red;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + dir * 17, cy - 3, 7, 3.5, dir * -0.25, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    // 牛脸（倒梯形红赭）
    ctx.fillStyle = PAL.red;
    ctx.beginPath();
    ctx.moveTo(cx - 13, cy - 10);
    ctx.lineTo(cx + 13, cy - 10);
    ctx.lineTo(cx + 9, cy + 16);
    ctx.quadraticCurveTo(cx, cy + 23, cx - 9, cy + 16);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // 鼻梁金纹 + 双眼 + 鼻孔
    ctx.fillStyle = PAL.white;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + dir * 6.5, cy - 1, 3.2, 2.2, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = PAL.ink;
      ctx.beginPath();
      ctx.arc(cx + dir * 6.5, cy - 1, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PAL.white;
    }
    ctx.fillStyle = PAL.cream;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 13, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = PAL.ink;
    ctx.beginPath();
    ctx.arc(cx - 3.5, cy + 13, 1.4, 0, Math.PI * 2);
    ctx.arc(cx + 3.5, cy + 13, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawAnhuiCartouche(ctx) {
  // 左下分栏区内的埃及王名圈（Cartouche）「安徽」：
  // 中心 (326, 600)，宽 150、高 56，正好坐在出框交接点 H2 (300, 640) 正上方！
  // 4-6s 面带从左绕过名框左端 (238, 632)，从「安徽」正下方交给第 03 格汉隶「安徽」。
  const x0 = 252, x1 = 402, y0 = 571, y1 = 629;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = (y1 - y0) / 2;
  ctx.save();

  // 王名圈外框（金黄绳环 + 黑细轮廓）
  const ringPath = (pad) => {
    ctx.beginPath();
    ctx.moveTo(x0 + r, y0 + pad);
    ctx.lineTo(x1 - r, y0 + pad);
    ctx.arc(x1 - r, cy, r - pad, -Math.PI / 2, Math.PI / 2, false);
    ctx.lineTo(x0 + r, y1 - pad);
    ctx.arc(x0 + r, cy, r - pad, Math.PI / 2, -Math.PI / 2, false);
    ctx.closePath();
  };

  ringPath(0);
  ctx.fillStyle = PAL.gold;
  ctx.fill();
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ringPath(5.5);
  ctx.fillStyle = PAL.cream;
  ctx.fill();
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 右端绳结竖杠（经典王名圈特征）
  ctx.fillStyle = PAL.gold;
  ctx.fillRect(x1 - 1, y0 + 1, 8, y1 - y0 - 2);
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 2.2;
  ctx.strokeRect(x1 - 1, y0 + 1, 8, y1 - y0 - 2);
  // 绳纹斜线
  ctx.lineWidth = 1.2;
  for (let sy = y0 + 8; sy < y1 - 4; sy += 9) {
    ctx.beginPath();
    ctx.moveTo(x1, sy); ctx.lineTo(x1 + 6, sy + 4);
    ctx.stroke();
  }

  // 「安 徽」二字（庄重黑墨碑体）
  ctx.font = `900 38px ${FONTS.song}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PAL.ink;
  ctx.fillText('安', cx - 26, cy + 2);
  ctx.fillText('徽', cx + 24, cy + 2);

  ctx.restore();
}

function drawSmallGlyphBand(ctx, x0, y0, count, seed) {
  // 人物头顶上方的次要装饰性原创小符文竖列（营造丰富底比斯壁画氛围，不抢主视觉）
  ctx.save();
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 0.72;
  for (let c = 0; c < count; c++) {
    const cx = x0 + c * 28;
    ctx.beginPath();
    ctx.moveTo(cx - 13, y0); ctx.lineTo(cx - 13, y0 + 78);
    ctx.moveTo(cx + 13, y0); ctx.lineTo(cx + 13, y0 + 78);
    ctx.stroke();
    // 3 个原创小几何/饮食符号
    for (let r = 0; r < 3; r++) {
      const gy = y0 + 14 + r * 24;
      const k = (c * 3 + r + seed) % 5;
      if (k === 0) {
        // 小太阳圈
        ctx.fillStyle = PAL.red;
        ctx.beginPath(); ctx.arc(cx, gy, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, gy, 2, 0, Math.PI * 2); ctx.fillStyle = PAL.gold; ctx.fill();
      } else if (k === 1) {
        // 小波纹
        ctx.strokeStyle = PAL.blue; ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let j = 0; j <= 4; j++) {
          const px = cx - 8 + j * 4, py = gy + (j % 2 ? -3 : 3);
          j ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.stroke(); ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.4;
      } else if (k === 2) {
        // 半圆碗形
        ctx.fillStyle = PAL.green;
        ctx.beginPath(); ctx.arc(cx, gy - 2, 7.5, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (k === 3) {
        // 三角山形
        ctx.fillStyle = PAL.gold;
        ctx.beginPath(); ctx.moveTo(cx - 8, gy + 5); ctx.lineTo(cx, gy - 6); ctx.lineTo(cx + 8, gy + 5); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else {
        // 双竖柱
        ctx.fillStyle = PAL.blue;
        ctx.fillRect(cx - 5, gy - 6, 3.5, 12); ctx.strokeRect(cx - 5, gy - 6, 3.5, 12);
        ctx.fillRect(cx + 1.5, gy - 6, 3.5, 12); ctx.strokeRect(cx + 1.5, gy - 6, 3.5, 12);
      }
    }
  }
  ctx.restore();
}

/** 静态壁画中景层（分栏顶饰、神庙柱、供桌、两块牌子、象形文字柱、「安徽」王名圈），一次性缓存并做颜料风化 */
export function muralStaticLayer() {
  return cached('s02:muralStatic', () => {
    const L = makeLayer(WALL.x0, WALL.y0, WALL.w, WALL.h, (ctx) => {
      // 1) 顶部凯克尔饰带 (Kheker Frieze) y = 20..88
      for (let x = -400; x <= 1410; x += 28) {
        drawKheker(ctx, x, 88, 66);
      }
      // 2) 顶部彩格分栏带 y = 92..118
      drawBlockBorder(ctx, -430, 1430, 92, 26);

      // 3) 上分栏线槽（淡线引导，面带 0-2s 沿 y=148 流过）
      ctx.strokeStyle = 'rgba(29,27,34,0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-430, 138); ctx.lineTo(1430, 138);
      ctx.moveTo(-430, 158); ctx.lineTo(1430, 158);
      ctx.stroke();

      // 4) 主栏人物脚下地平线分栏带（y = 550..566，4-6s 面带沿此处向左流回）
      ctx.fillStyle = 'rgba(47,111,143,0.18)';
      ctx.fillRect(-430, 550, 1860, 16);
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-430, 550); ctx.lineTo(1430, 550);
      ctx.moveTo(-430, 566); ctx.lineTo(1430, 566);
      ctx.stroke();

      // 5) 下分栏底线彩格带（y = 746..770 — 位于字幕安全区 y>890 上方留足喘息空间）
      drawBlockBorder(ctx, -430, 1430, 746, 24);

      // 6) 左右延展区：神庙莲花柱 + 墓室供桌静物
      drawLotusColumn(ctx, -64, 160, 550);
      drawLotusColumn(ctx, 1064, 160, 550);
      drawOfferingTable(ctx, -238, 550, false);
      drawOfferingTable(ctx, 1236, 550, true);

      // 下分栏区左右安静的莲花苞饰带（中央留出给「安徽」王名圈和下方呼吸感，右下避开风格卡）
      drawLotusDado(ctx, -400, 210, 668, 744);
      drawLotusDado(ctx, 455, 965, 668, 744);
      // 右侧下栏保留简洁供瓶与水平细线，不扰右下风格卡
      ctx.strokeStyle = 'rgba(29,27,34,0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-430, 818); ctx.lineTo(1430, 818);
      ctx.stroke();

      // 7) 人物头顶两侧微弱装饰符文列
      drawSmallGlyphBand(ctx, 42, 174, 3, 1);
      drawSmallGlyphBand(ctx, 886, 174, 3, 4);

      // 8) 核心三件：石碑「石家庄」+ 象形图标竖栏 + 店招「安徽牛肉板面」
      drawSteleShijiazhuang(ctx);
      drawHieroglyphColumn(ctx);
      drawShopSignBanmian(ctx);

      // 9) 下分栏「安徽」王名圈（精准对位 H2 (300, 640) 上方）
      drawAnhuiCartouche(ctx);
    });
    weatherPigment(L.cv, 311, { scale: 0.022, density: 0.18, chip: 0.024 });
    return L;
  });
}

/** 固定铺在左上分栏槽的静态段（x=-430..620, y=148），用于 0-2s 面带衔接视觉 */
export function upperBandLeadLayer() {
  return cached('s02:upperLead', () => {
    const L = makeLayer(-430, 134, 1070, 30, (ctx) => {
      const y = 148, h = 18;
      ctx.fillStyle = PAL.blue;
      ctx.fillRect(-430, y - h / 2, 1060, h);
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(-430, y - h / 2, 1060, h);
      // 几何小方格/锯齿纹饰
      const cols = [PAL.gold, PAL.red, PAL.green, PAL.white];
      for (let x = -422, idx = 0; x < 620; x += 22, idx++) {
        ctx.fillStyle = cols[idx % 4];
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 6, y - 4.8);
        ctx.lineTo(x + 12, y);
        ctx.lineTo(x + 6, y + 4.8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    });
    weatherPigment(L.cv, 319, { scale: 0.03, density: 0.2, chip: 0.025 });
    return L;
  });
}
