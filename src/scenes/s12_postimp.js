// s12 后印象派油画 · Post-Impressionism（全片 71–77s，local 0–6s）。
// 厚涂短笔触（方向性短块 + 亮脊高光 + 暗边）、钴蓝/群青与铬黄/朱红互补色对比、原创灶台与大卤锅。
// 0–1.5s 从左侧煮面锅的卷曲厚涂蒸汽（接 11 格）向右平滑移到旁边的大卤锅；
// 1.5–2s 卤锅全景，厚涂笔触随沸腾确定性微颤；
// 2–4s 木柄铁勺入画搅动（2.0、3.0 拍加速），红油与牛肉/辣椒/八角成旋涡，面带化为红橙厚涂油纹；
// 4–6s 油纹旋出沿对角线向右上离开，交接 H12 (1250,450)。
import { VIEW, hex, rgba, mix, polyPath, resample } from '../kit/kit.js';
import { clamp, smooth, smoother, lerp, inv, pulse, win } from '../beat/beat.js';
import {
  PAL, RGB, PAN_DIST, BOIL_POT_WORLD, BRAISE_POT_WORLD,
  SCENE_X0, SCENE_Y0, SCENE_W, SCENE_H,
  fastImpasto,
  bgHearthLayer, brothUnderLayer, frontRimLayer, canvasWeaveOverlay, INGREDIENTS,
} from './lib/s12_impasto.js';

function contentShiftX(tau) {
  return -PAN_DIST * smoother(inv(0.06, 1.55, tau));
}

function stirAngle(tau) {
  const baseSimmer = tau * 0.22;
  const burst1 = 2.65 * smoother(inv(1.95, 3.05, tau));
  const burst2 = 3.45 * smoother(inv(2.95, 4.35, tau));
  const coast = 0.65 * smooth(inv(4.35, 6.0, tau));
  return baseSimmer + burst1 + burst2 + coast;
}

function stirEnergy(tau) {
  return clamp(
    0.85 * pulse(tau, 2.0, 0.95) +
    1.00 * pulse(tau, 3.0, 1.05) +
    0.45 * win(tau, 2.0, 2.4) * (1 - win(tau, 4.0, 4.7)),
    0, 1.2
  );
}

// ---------- 1. 左侧煮面锅的丰盈卷曲厚涂蒸汽（承接 11 格浮世绘蒸汽，绝非直棍！） ----------
function drawBoilPotSteam(ctx, tau, shiftX) {
  const cx = BOIL_POT_WORLD.cx + shiftX;
  const cy = BOIL_POT_WORLD.cy - 22;
  if (cx < -560) return;

  const plumes = [
    { dx: -95, archX: 145, h: 355, ph: 0.0, sc: 1.05, curl: 1.0 },
    { dx: -10, archX: 280, h: 420, ph: 1.6, sc: 1.25, curl: -0.9 },
    { dx: 85,  archX: 330, h: 375, ph: 3.1, sc: 1.00, curl: 1.1 },
  ];

  for (const pm of plumes) {
    for (let i = 0; i < 20; i++) {
      const u = ((i / 20) + tau * 0.22 + pm.ph * 0.14) % 1;
      // 柔和的 S 形翻卷曲线 + 蓬松厚涂云朵双排笔触
      const wave = Math.sin(u * 6.2 - tau * 2.4 + pm.ph) * (36 + 34 * u) * pm.curl;
      const sx = cx + pm.dx + Math.pow(u, 1.2) * pm.archX + wave;
      const sy = cy - u * pm.h + Math.cos(u * 4.5 + tau * 1.8 + pm.ph) * 14 * u;
      const ang = Math.atan2(-pm.h, pm.archX * 1.2 + Math.cos(u * 6.2 - tau * 2.4 + pm.ph) * 190 * pm.curl);

      const a = Math.sin(u * Math.PI) * 0.78;
      const puff = 1 + 0.45 * Math.sin(u * Math.PI);
      const len = (24 + 22 * puff) * pm.sc;
      const wid = (11 + 8 * puff) * pm.sc;
      const warmMix = smooth(inv(0.18, 0.85, u));
      const bodyC = mix([215, 226, 245], RGB.cream, 0.52 + 0.38 * warmMix);
      const hiC = mix(RGB.cream, RGB.chrome, 0.36 * warmMix);
      const dkC = mix(RGB.ultramarine, RGB.cobalt, 0.55);

      // 主云团厚涂笔触 + 侧翼涡卷短笔，向上自然散开成丰润厚涂云雾
      fastImpasto(ctx, sx, sy, len, wid, ang, rgba(bodyC, a), rgba(hiC, a * 0.85), rgba(dkC, a * 0.38));
      const spread = 14 + 34 * u * u;
      const side = (i % 2 === 0 ? 1 : -1) * spread;
      fastImpasto(ctx, sx + side, sy - 6 - 8 * u, len * (0.68 + 0.25 * u), wid * (0.78 + 0.22 * u), ang + side * 0.014,
        rgba(hiC, a * 0.62), rgba([255, 250, 232], a * 0.68), rgba(dkC, a * 0.25));
      if (u > 0.35 && i % 3 === 0) {
        fastImpasto(ctx, sx - side * 0.85, sy - 14 * u, len * 0.64, wid * 0.72, ang - 0.35 * pm.curl,
          rgba(bodyC, a * 0.52), rgba(hiC, a * 0.60), null);
      }
    }
  }
}

// ---------- 2. 卤锅内醒目分明的厚涂食材（大块塞尚分面牛肉、鲜亮干辣椒、立体八角、葱姜） ----------
function drawBeefChunk(ctx, x, y, sz, rot, simmer) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const w = sz * 1.12, h = sz * 0.82;

  // 深蓝紫/暗褐浓重托底阴影，让大块卤牛肉在红油中浮雕般立体凸起！
  ctx.fillStyle = 'rgba(20, 6, 8, 0.88)';
  ctx.beginPath();
  ctx.ellipse(3, 7, w * 0.64, h * 0.58, 0.08, 0, Math.PI * 2);
  ctx.fill();

  // 塞尚式棱角分明厚涂牛肉块（深褐切面 + 焦红瘦肉 + 亮赭油润顶面 + 铬黄高光棱）
  fastImpasto(ctx, -w * 0.16, h * 0.18, w * 0.74, h * 0.60, 0.14 + simmer * 0.04, '#47150b', '#7f2f17', '#1c0504', 1.0);
  fastImpasto(ctx, w * 0.14, -h * 0.02, w * 0.74, h * 0.58, -0.16 - simmer * 0.03, '#8c3919', '#e88b3a', '#360d07', 1.0);
  fastImpasto(ctx, -w * 0.04, -h * 0.22, w * 0.66, h * 0.42, 0.05, '#d67830', '#fae07a', '#631a10', 0.99);
  // 焦糖亮油筋与纤维短笔
  fastImpasto(ctx, -w * 0.08, -h * 0.28, w * 0.48, h * 0.20, -0.10, '#f7d162', '#fff9d8', '#8a3412', 0.96);
  fastImpasto(ctx, w * 0.16, h * 0.14, w * 0.30, h * 0.16, 0.30, '#632010', '#ba5824', null, 0.90);
  ctx.restore();
}

function drawDriedChili(ctx, x, y, len, curve, rot, simmer) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot + simmer * 0.06);
  // 深暗轮廓影
  ctx.fillStyle = 'rgba(26, 5, 5, 0.72)';
  ctx.beginPath();
  ctx.ellipse(2, 5, len * 0.50, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // 三段饱满弯弧厚涂朱红/猩红辣椒身
  const segs = 3;
  for (let i = 0; i < segs; i++) {
    const u = i / (segs - 1) - 0.5;
    const px = u * len * 0.72;
    const py = (u * u - 0.25) * curve * 2.1;
    const ang = u * curve * 0.055;
    const sw = (1 - Math.abs(u) * 0.48) * 14.5;
    const col = i === 1 ? '#f05524' : '#c62414';
    fastImpasto(ctx, px, py, len * 0.44, sw, ang, col, '#ffe082', '#420905', 0.99);
  }
  // 醒目橄榄绿辣椒蒂（与朱红强烈互补！）
  fastImpasto(ctx, -len * 0.46, 0, 14, 7.2, -0.35, PAL.olive, PAL.oliveLight, '#222910', 0.98);
  ctx.restore();
}

function drawStarAnise(ctx, x, y, sz, rot, simmer) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot + simmer * 0.05);
  // 浓黑焦糖底影让八角八角星轮廓一目了然！
  ctx.fillStyle = 'rgba(20, 6, 4, 0.85)';
  ctx.beginPath();
  ctx.arc(2, 3.5, sz * 1.08, 0, Math.PI * 2);
  ctx.fill();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const px = Math.cos(a) * sz * 0.56;
    const py = Math.sin(a) * sz * 0.56;
    fastImpasto(ctx, px, py, sz * 0.84, sz * 0.34, a, '#521e0e', '#f0b652', '#1d0704', 0.99);
  }
  // 亮黄中心八角核
  fastImpasto(ctx, 0, 0, sz * 0.48, sz * 0.48, 0, '#9c4c20', '#fff0b2', '#2b0b05', 0.99);
  ctx.restore();
}

function drawOilStrokeList(ctx, list, cx, cy, rx, ry, sAng, energy, boilVib, tau, topOnly) {
  for (const st of list) {
    if (st.topLayer !== topOnly) continue;
    const a = st.ang + sAng * st.speedMul;
    const tremor = Math.sin(tau * st.freq + st.phase) * boilVib;
    const radialWobble = Math.cos(tau * (st.freq * 0.72) + st.phase) * 0.016 * boilVib;
    const rr = clamp(st.rad + radialWobble, 0.08, 0.94);
    const x = cx + Math.cos(a) * rx * rr;
    const y = cy + Math.sin(a) * ry * rr;
    const tx = -Math.sin(a) * rx;
    const ty = Math.cos(a) * ry;
    const spiralBias = 0.14 + 0.22 * energy;
    const ang = Math.atan2(ty, tx) + spiralBias + tremor * 0.11;
    const len = st.len * (1 + 0.24 * energy);
    const wid = st.wid * (topOnly ? 0.82 : 1.05) * (0.94 + 0.10 * Math.abs(tremor));
    const baseA = topOnly ? 0.68 : 0.86;
    const alpha = baseA + 0.16 * Math.sin(a * 2 + sAng * 0.5) * 0.5 + 0.10 * energy;
    fastImpasto(ctx, x, y, len, wid, ang, st.pal.b, st.pal.h, st.pal.d, clamp(alpha, 0.50, 0.95));
  }
}

// ---------- 3. 大卤锅内部：下层深红褐卤汁 → 下层红油涡流 → 牛肉/辣椒/八角 → 上层透亮流光红油 ----------
function drawBraisePotInterior(ctx, tau, shiftX) {
  const cx = BRAISE_POT_WORLD.cx + shiftX;
  const cy = BRAISE_POT_WORLD.cy;
  const rx = BRAISE_POT_WORLD.rx;
  const ry = BRAISE_POT_WORLD.ry;
  const sAng = stirAngle(tau);
  const energy = stirEnergy(tau);
  const boilVib = 0.6 + 0.55 * win(tau, 1.35, 1.85) + 0.45 * energy;

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx - 4, ry - 4, 0, 0, Math.PI * 2);
  ctx.clip();

  // 层 A：深红褐底层老卤
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  ctx.rotate(sAng * 0.45);
  const disc = brothUnderLayer();
  const dr = rx + 10;
  ctx.drawImage(disc, -dr, -dr, dr * 2, dr * 2);
  ctx.restore();

  // 层 B：中层鲜亮红油厚涂旋涡（衬托食材并清晰分隔深卤与亮红油）
  drawOilStrokeList(ctx, INGREDIENTS.oilStrokes, cx, cy, rx, ry, sAng, energy, boilVib, tau, false);

  // 层 C：层层分明的厚涂卤料（牛肉块、干辣椒、八角、葱段，按 y 深度排序浮于红油中）
  const items = [];
  for (const b of INGREDIENTS.beef) {
    const a = b.ang + sAng * (0.95 - b.rad * 0.35);
    const bob = Math.sin(tau * 6.2 + b.bobPh) * 2.5 * boilVib;
    items.push({
      y: cy + Math.sin(a) * ry * b.rad + bob,
      x: cx + Math.cos(a) * rx * b.rad,
      kind: 'beef', sz: b.sz, rot: b.rot + sAng * 0.5,
      simmer: Math.sin(tau * 8.4 + b.bobPh) * boilVib,
    });
  }
  for (const ch of INGREDIENTS.chilies) {
    const a = ch.ang + sAng * (1.12 - ch.rad * 0.42);
    const bob = Math.sin(tau * 7.1 + ch.ph) * 2.8 * boilVib;
    const flowAng = Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx);
    items.push({
      y: cy + Math.sin(a) * ry * ch.rad + bob,
      x: cx + Math.cos(a) * rx * ch.rad,
      kind: 'chili', len: ch.len, curve: ch.curve, rot: flowAng + ch.rot * 0.32,
      simmer: Math.sin(tau * 9.0 + ch.ph) * boilVib,
    });
  }
  for (const an of INGREDIENTS.anise) {
    const a = an.ang + sAng * (1.05 - an.rad * 0.38);
    const bob = Math.sin(tau * 6.5 + an.ph) * 2.2 * boilVib;
    items.push({
      y: cy + Math.sin(a) * ry * an.rad + bob,
      x: cx + Math.cos(a) * rx * an.rad,
      kind: 'anise', sz: an.sz, rot: an.rot + sAng * 0.9,
      simmer: Math.sin(tau * 7.8 + an.ph) * boilVib,
    });
  }
  for (const hb of INGREDIENTS.herbs) {
    const a = hb.ang + sAng * (1.18 - hb.rad * 0.45);
    const flowAng = Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx);
    items.push({
      y: cy + Math.sin(a) * ry * hb.rad + Math.sin(tau * 7.5 + hb.ph) * 2.0 * boilVib,
      x: cx + Math.cos(a) * rx * hb.rad,
      kind: 'herb', len: hb.len, rot: flowAng + hb.rot * 0.3,
    });
  }
  items.sort((u, v) => u.y - v.y);

  for (const it of items) {
    if (it.kind === 'beef') drawBeefChunk(ctx, it.x, it.y, it.sz, it.rot, it.simmer);
    else if (it.kind === 'chili') drawDriedChili(ctx, it.x, it.y, it.len, it.curve, it.rot, it.simmer);
    else if (it.kind === 'anise') drawStarAnise(ctx, it.x, it.y, it.sz, it.rot, it.simmer);
    else fastImpasto(ctx, it.x, it.y, it.len, 10.5, it.rot, PAL.olive, PAL.oliveLight, '#242b10', 0.98);
  }

  // 层 D：表层流光红油与铬黄油丝（轻盈掠过食材周围，保留食材层次又不失旋转流动感）
  drawOilStrokeList(ctx, INGREDIENTS.oilStrokes, cx, cy, rx, ry, sAng, energy, boilVib, tau, true);

  // 层 E：沸腾咕嘟红油泡（1.5–2.2s 确定性冒泡微颤）
  for (let i = 0; i < 14; i++) {
    const ph = (tau * (0.85 + (i % 4) * 0.18) + i * 0.37) % 1;
    const ba = i * 2.17 + sAng * 0.75;
    const br = 0.22 + ((i * 0.19) % 0.62);
    const bx = cx + Math.cos(ba) * rx * br;
    const by = cy + Math.sin(ba) * ry * br;
    const rad = (5.5 + (i % 3) * 4.5) * Math.sin(ph * Math.PI);
    if (rad < 1.5) continue;
    ctx.strokeStyle = rgba(RGB.chrome, (1 - ph) * 0.88);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(bx, by, rad * 1.25, rad * 0.78, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = rgba(RGB.cream, (1 - ph) * 0.82);
    ctx.beginPath();
    ctx.arc(bx - rad * 0.35, by - rad * 0.25, Math.max(1.5, rad * 0.24), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// ---------- 4. 木柄大铁勺（2–4s 入画搅动卤锅，2.0 与 3.0 两次加速） ----------
function drawStirringLadle(ctx, tau, shiftX) {
  const enter = smoother(inv(1.62, 2.02, tau));
  const exit = smoother(inv(3.98, 4.72, tau));
  const vis = enter * (1 - exit);
  if (vis <= 0.005) return;

  const potCx = BRAISE_POT_WORLD.cx + shiftX;
  const potCy = BRAISE_POT_WORLD.cy;

  const orbitAng = -0.65 + stirAngle(tau) * 1.18;
  const orbRx = 152, orbRy = 88;
  const targetX = potCx + Math.cos(orbitAng) * orbRx;
  const targetY = potCy + Math.sin(orbitAng) * orbRy;

  const liftY = (1 - enter) * -390 + exit * -420;
  const liftX = (1 - enter) * -210 + exit * 160;
  const sx = targetX + liftX;
  const sy = targetY + liftY;

  const handleEndX = sx - 255 + Math.cos(orbitAng) * 48;
  const handleEndY = sy - 430 + Math.sin(orbitAng) * 28;
  const hDx = handleEndX - sx, hDy = handleEndY - sy;
  const hLen = Math.hypot(hDx, hDy) || 1;
  const hAng = Math.atan2(hDy, hDx);

  ctx.save();
  ctx.globalAlpha = clamp(vis * 1.25, 0, 1);

  const dip = enter * (1 - exit);
  if (dip > 0.35) {
    const wakeA = (dip - 0.35) / 0.65;
    for (let k = 1; k <= 7; k++) {
      const wa = orbitAng - k * 0.22;
      const wx = potCx + Math.cos(wa) * (orbRx + (k % 2 ? 12 : -10));
      const wy = potCy + Math.sin(wa) * (orbRy + (k % 2 ? 8 : -7));
      const wAng = Math.atan2(Math.cos(wa) * orbRy, -Math.sin(wa) * orbRx);
      fastImpasto(ctx, wx, wy, 30 - k * 2, 9.5 - k * 0.6, wAng,
        k % 2 ? PAL.chrome : PAL.vermilion, '#fff2c2', '#7a1c0e', wakeA * (1 - k / 9));
    }
  }

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(hAng + Math.PI * 0.5);
  ctx.fillStyle = 'rgba(30, 8, 6, 0.58)';
  ctx.beginPath();
  ctx.ellipse(6, 12, 58, 38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a3048';
  ctx.beginPath();
  ctx.ellipse(0, 0, 54, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const isRimHi = Math.sin(a) < 0.2;
    fastImpasto(ctx, Math.cos(a) * 44, Math.sin(a) * 28, 23, 9.5, a + Math.PI * 0.5,
      isRimHi ? '#5c6b94' : PAL.ironDark, isRimHi ? '#f2c14e' : '#7b8eb8', '#151828', 0.96);
  }
  fastImpasto(ctx, -4, 4, 48, 22, 0.12, '#c83418', '#f2b84a', '#5c140b', 0.94);
  fastImpasto(ctx, 4, -2, 32, 13, -0.1, '#f2c14e', '#fff3c4', '#a83e16', 0.92);
  ctx.restore();

  const segs = 20;
  for (let i = 0; i < segs; i++) {
    const u = i / (segs - 1);
    const px = sx + hDx * u;
    const py = sy + hDy * u;
    const isWood = u > 0.46;
    const wid = isWood ? 22 + u * 6 : 13.5 + u * 4;
    if (!isWood) {
      fastImpasto(ctx, px, py, hLen / segs + 8, wid, hAng,
        i % 2 ? '#3e4868' : '#2d344f', '#92a5cf', '#141728', 0.98);
      if (u < 0.24) {
        fastImpasto(ctx, px + 2, py + 2, 22, 6, hAng, PAL.vermilion, PAL.chrome, null, 0.72);
      }
    } else {
      const body = i % 3 === 0 ? PAL.woodDark : (i % 2 ? PAL.woodMid : '#a35d2c');
      fastImpasto(ctx, px, py, hLen / segs + 10, wid, hAng + ((i % 2) - 0.5) * 0.04,
        body, PAL.woodLight, '#34190c', 0.98);
    }
  }
  const fx = sx + hDx * 0.46, fy = sy + hDy * 0.46;
  fastImpasto(ctx, fx, fy, 15, 25, hAng, PAL.ochre, PAL.cream, '#4c260d', 0.98);

  ctx.restore();
}

export default {
  id: 's12_postimp',

  camera(c) {
    const tau = c.local;
    if (tau <= 0.3 || tau >= 5.7) return { zoom: 1, cx: 500, cy: 500 };
    const env = smooth(inv(0.3, 1.0, tau)) * (1 - smooth(inv(4.9, 5.7, tau)));
    const stirZoom = 0.022 * pulse(tau, 2.0, 0.7) + 0.028 * pulse(tau, 3.0, 0.75);
    const zoom = 1 + (0.016 + stirZoom) * env;
    const cx = 500 + (16 * smooth(inv(1.4, 2.5, tau)) - 10 * smooth(inv(4.2, 5.4, tau))) * env;
    const cy = 500 + (18 * smooth(inv(1.4, 2.6, tau)) - 22 * smooth(inv(4.1, 5.4, tau))) * env;
    return { zoom, cx, cy };
  },

  draw(g, c) {
    const ctx = g.drawingContext;
    const tau = clamp(c.local, -0.3, 6.3);
    const shiftX = contentShiftX(tau);

    ctx.drawImage(bgHearthLayer(), SCENE_X0 + shiftX, SCENE_Y0, SCENE_W, SCENE_H);
    drawBoilPotSteam(ctx, tau, shiftX);
    drawBraisePotInterior(ctx, tau, shiftX);

    const potCx = BRAISE_POT_WORLD.cx + shiftX;
    const potCy = BRAISE_POT_WORLD.cy;
    ctx.drawImage(frontRimLayer(), potCx - 390, potCy - 250, 780, 500);
  },

  shapeRibbon(rib, c) {
    const tau = clamp(c.local, 0, 6);
    const swirlW = win(tau, 1.85, 2.55) * (1 - win(tau, 3.85, 4.65));
    if (swirlW < 0.005) return null;

    const shiftX = contentShiftX(tau);
    const potCx = BRAISE_POT_WORLD.cx + shiftX;
    const potCy = BRAISE_POT_WORLD.cy;
    const sAng = stirAngle(tau);
    const n = rib.pts.length;

    const spiralPts = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const turns = 1.35 * Math.PI * 2;
      const a = sAng * 1.15 - (1 - u) * turns + 0.35;
      const rr = lerp(0.24, 0.84, Math.pow(u, 0.88));
      const x = potCx + Math.cos(a) * (BRAISE_POT_WORLD.rx - 22) * rr;
      const y = potCy + Math.sin(a) * (BRAISE_POT_WORLD.ry - 16) * rr;
      spiralPts.push([x, y]);
    }

    const out = rib.pts.map((p, i) => [
      lerp(p[0], spiralPts[i][0], swirlW),
      lerp(p[1], spiralPts[i][1], swirlW),
    ]);
    return { pts: out, w: rib.w * (1 + 0.38 * swirlW) };
  },

  drawRibbon(g, rib, c) {
    if (!rib.visible || rib.pts.length < 2) return;
    const ctx = g.drawingContext;
    const tau = clamp(c.local, -0.3, 6.3);
    const w = rib.w;

    const N = 48;
    const pts = resample(rib.pts, N);
    const energy = stirEnergy(tau);
    const oilWarm = smooth(inv(0.1, 1.35, tau));

    ctx.save();

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    polyPath(ctx, pts);
    ctx.strokeStyle = rgba(mix(RGB.ochre, RGB.brothDeep, oilWarm * 0.72), 0.56);
    ctx.lineWidth = w * 1.22;
    ctx.stroke();

    const strokeColors = [
      { b: '#d83f1c', h: '#f5b84c', d: '#6a180d' },
      { b: '#e85d2a', h: '#f7d56e', d: '#781d0f' },
      { b: '#f0822d', h: '#fff0ba', d: '#8a2b12' },
      { b: '#f2c14e', h: '#fff7d6', d: '#9c4b14' },
    ];

    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(N - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const d = Math.hypot(dx, dy) || 1;
      const tx = dx / d, ty = dy / d;
      const nx = -ty, ny = tx;
      const baseAng = Math.atan2(ty, tx);

      const endTaper = Math.min(1, u * 7 + 0.25, (1 - u) * 7 + 0.35);
      const vib = Math.sin(tau * 7.5 + i * 1.37) * (0.06 + 0.06 * energy);
      const dabLen = (21 + 14 * endTaper) * (0.9 + 0.16 * (i % 3 === 0 ? 1 : 0));
      const dabWid = Math.max(6.8, w * 0.56 * endTaper);

      for (const side of [-1, 1]) {
        const lat = side * w * 0.26 * endTaper;
        const px = pts[i][0] + nx * lat + tx * (side * 3.5);
        const py = pts[i][1] + ny * lat + ty * (side * 3.5);
        const sc = strokeColors[(i + (side > 0 ? 1 : 0)) % strokeColors.length];
        const bCol = oilWarm < 0.99 ? rgba(mix(RGB.cream, hex(sc.b), oilWarm), 0.95) : sc.b;
        const hCol = oilWarm < 0.99 ? rgba(mix([255, 250, 232], hex(sc.h), oilWarm), 0.90) : sc.h;
        const dCol = oilWarm < 0.99 ? rgba(mix(RGB.slateBlue, hex(sc.d), oilWarm), 0.65) : sc.d;
        fastImpasto(ctx, px, py, dabLen, dabWid, baseAng + vib + side * 0.08, bCol, hCol, dCol, 0.96);
      }

      if (i % 2 === 1 && u > 0.08) {
        const hx = pts[i][0] - nx * w * 0.08;
        const hy = pts[i][1] - ny * w * 0.08;
        const hiB = oilWarm < 0.99 ? rgba(mix(RGB.cream, RGB.chrome, oilWarm), 0.94) : PAL.chrome;
        fastImpasto(ctx, hx, hy, dabLen * 0.72, Math.max(4.6, dabWid * 0.48), baseAng - vib * 0.6,
          hiB, '#fff8db', null, 0.94);
      }
    }

    const hp = pts[N - 1], hq = pts[N - 3];
    const hang = Math.atan2(hp[1] - hq[1], hp[0] - hq[0]);
    fastImpasto(ctx, hp[0], hp[1], w * 1.15, w * 0.72, hang, PAL.vermilion, '#fff2c2', PAL.brothDeep, 0.96);
    fastImpasto(ctx, hp[0] + Math.cos(hang) * 5, hp[1] + Math.sin(hang) * 5, w * 0.65, w * 0.36, hang + 0.14, PAL.chrome, '#fffbe6', null, 0.92);

    ctx.restore();
  },

  drawFront(g, c) {
    const ctx = g.drawingContext;
    const tau = clamp(c.local, -0.3, 6.3);
    const shiftX = contentShiftX(tau);

    drawStirringLadle(ctx, tau, shiftX);

    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.drawImage(canvasWeaveOverlay(), VIEW.x0, -40, VIEW.x1 - VIEW.x0, 1080);
    ctx.restore();
  },
};
