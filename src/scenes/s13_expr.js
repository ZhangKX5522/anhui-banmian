// s13 表现主义 · Expressionism（全片 77–83s，local 0–6s）。
// 德国表现主义电影与木刻版画气质：倾斜布景、尖锐光束、锯齿阴影、墙上歪斜钟影（悬疑倒计时感）。
// 0–1.5s 夸张斜线构图中漏勺从锅里捞起苍黄色木刻宽面，水流哗哗沥下；
// 1.5–3s 水流变成越来越稀的水滴；
// 3–4s 宽面落进下方碗中；
// 4.0–5.0s 最后一滴水挂在漏勺边缘慢慢拉长（极致悬疑特写），4.5s 落下，4.5–4.75s（整整半拍）画面所有动态完全静止定格；
// 5–6s 恢复，面已在碗中，缓慢交接给 14 格（H13=(640,690)）。
import { VIEW, hex, rgba, ribbonPolygon, polyPath, resample } from '../kit/kit.js';
import { clamp, smooth, smoother, easeIn, easeOut, lerp, inv, win } from '../beat/beat.js';
import {
  PAL, BG_Y0, BG_H, BOWL, POT_RIGHT, CLOCK_SHADOW,
  woodcutGouge, drawJaggedPoly, exprBgLayer, bowlFrontLayer, woodcutGrainLayer,
} from './lib/s13_woodcut.js';

// ---------- 关键时间映射：4.50–4.75s 整整半拍全画面绝对静止定格！ ----------
function effTau(tau) {
  if (tau < 4.50) return tau;
  if (tau <= 4.75) return 4.50;
  return 4.50 + (tau - 4.75) + 0.25 * smooth(inv(4.75, 5.45, tau));
}

function isFrozen(tau) {
  return tau >= 4.50 && tau <= 4.75;
}

// ---------- 漏勺几何运动学 ----------
function strainerPose(et) {
  const uLift = smoother(inv(0.05, 1.45, et));
  const uMove = smoother(inv(1.35, 2.85, et));
  const uPour = win(et, 2.95, 3.35) * (1 - win(et, 3.65, 4.02));
  const uExit = smoother(inv(4.90, 5.95, et));

  let x = lerp(1020, 745, uLift);
  let y = lerp(545, 290, uLift);

  x = lerp(x, 575, uMove);
  y = lerp(y, 326, uMove);

  // 4.0–4.38 极细微紧张颤动，4.50–4.75 定格彻底静止
  const suspenseTremor = win(et, 3.98, 4.15) * (1 - win(et, 4.38, 4.46)) * Math.sin(et * 28) * 1.4;
  x += uPour * -14 + suspenseTremor + uExit * 95;
  y += uPour * 18 - uExit * 340;

  let tilt = lerp(0.28, -0.10, uLift);
  tilt = lerp(tilt, -0.18, uMove);
  tilt += uPour * -0.68;
  tilt += smooth(inv(3.92, 4.18, et)) * -0.09;
  tilt += uExit * 0.25;

  const rimRx = 128, rimRy = 38;
  const bowlDepth = 72;
  const cosT = Math.cos(tilt), sinT = Math.sin(tilt);
  const dripX = x + (-14 * cosT - bowlDepth * sinT);
  const dripY = y + (-14 * sinT + bowlDepth * cosT);

  return { x, y, tilt, rimRx, rimRy, bowlDepth, dripX, dripY, uPour, uExit };
}

// ---------- 1. 墙上歪斜的钟影（每半拍跳针，4.50–4.75 完全定格！） ----------
function drawCrookedClockShadow(ctx, et) {
  const { cx, cy, rx, ry, tilt } = CLOCK_SHADOW;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);

  ctx.fillStyle = 'rgba(17, 16, 21, 0.58)';
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const jag = i % 2 === 0 ? 1.07 : 0.94;
    const px = Math.cos(a) * rx * jag;
    const py = Math.sin(a) * ry * jag;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(233, 213, 138, 0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.80, ry * 0.80, 0, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI * 0.5;
    const isMajor = i % 3 === 0;
    const r0 = isMajor ? 0.58 : 0.68;
    const r1 = 0.88;
    const x0 = Math.cos(a) * rx * r0, y0 = Math.sin(a) * ry * r0;
    const x1 = Math.cos(a) * rx * r1, y1 = Math.sin(a) * ry * r1;
    const nx = -Math.sin(a) * (isMajor ? 9 : 4.5);
    const ny = Math.cos(a) * (isMajor ? 9 : 4.5);
    drawJaggedPoly(ctx, [[x0, y0], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny]],
      isMajor ? PAL.black : 'rgba(17, 16, 21, 0.82)');
  }

  const beatIdx = Math.floor(et * 2);
  const beatFrac = (et * 2) - beatIdx;
  const tickSpring = beatIdx + Math.min(1, easeOut(beatFrac * 5.2, 3));
  const secAng = -Math.PI * 0.5 + (tickSpring - 9.0) * (Math.PI / 9);
  const hourAng = -Math.PI * 0.5 - 0.92 + et * 0.05;

  const drawHand = (ang, lenMul, wid, col) => {
    const hx = Math.cos(ang) * rx * lenMul;
    const hy = Math.sin(ang) * ry * lenMul;
    const nx = -Math.sin(ang) * wid, ny = Math.cos(ang) * wid;
    drawJaggedPoly(ctx, [
      [-hx * 0.18, -hy * 0.18],
      [hx * 0.35 + nx, hy * 0.35 + ny],
      [hx, hy],
      [hx * 0.35 - nx, hy * 0.35 - ny],
    ], col);
  };
  drawHand(hourAng, 0.52, 10, PAL.black);
  drawHand(secAng, 0.85, 6.0, et >= 4.0 && et <= 4.75 ? PAL.blood : PAL.black);

  ctx.fillStyle = PAL.black;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// ---------- 2. 表现主义锯齿蒸汽 ----------
function drawAngularSteam(ctx, et) {
  const { cx, cy } = POT_RIGHT;
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const ph = (et * 0.32 + i * 0.25) % 1;
    const a = Math.sin(ph * Math.PI) * 0.42;
    const baseX = cx - 75 + i * 54;
    const baseY = cy - 28 - ph * 190;
    const h = 155 + (i % 2) * 45;
    const sw = Math.sin(et * 2.4 + i * 1.9) * 18;
    const pts = [
      [baseX - 14, baseY],
      [baseX + 8 + sw * 0.4, baseY - h * 0.35],
      [baseX - 18 + sw * 0.7, baseY - h * 0.68],
      [baseX + 12 + sw, baseY - h],
      [baseX + 2 + sw * 0.6, baseY - h * 0.62],
      [baseX + 22 + sw * 0.2, baseY - h * 0.28],
    ];
    drawJaggedPoly(ctx, pts, rgba(hex(PAL.white), a), rgba(hex(PAL.black), a * 0.8), 2.2);
  }
  ctx.restore();
}

// ---------- 3. 夸张表现主义大漏勺 ----------
function drawStrainerBack(ctx, pose) {
  const { x, y, tilt, rimRx, rimRy, bowlDepth } = pose;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  drawJaggedPoly(ctx, [
    [rimRx - 10, -11], [rimRx + 560, -260], [rimRx + 568, -228], [rimRx - 6, 18],
  ], PAL.black);
  drawJaggedPoly(ctx, [
    [rimRx + 6, -9], [rimRx + 510, -236], [rimRx + 514, -225], [rimRx + 10, -1],
  ], PAL.white);

  ctx.fillStyle = PAL.purpleDeep;
  ctx.beginPath();
  ctx.ellipse(0, 0, rimRx, rimRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PAL.black;
  ctx.lineWidth = 8.5;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-rimRx, 0);
  ctx.quadraticCurveTo(-rimRx * 0.78, bowlDepth * 1.15, -12, bowlDepth);
  ctx.quadraticCurveTo(rimRx * 0.72, bowlDepth * 1.05, rimRx, 0);
  ctx.closePath();
  ctx.fillStyle = '#1f1724';
  ctx.fill();
  ctx.clip();

  ctx.strokeStyle = PAL.white;
  ctx.lineWidth = 2.8;
  for (let i = -6; i <= 6; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 22 - 18, -10);
    ctx.lineTo(i * 20 + 24, bowlDepth + 18);
    ctx.stroke();
  }
  ctx.strokeStyle = PAL.green;
  ctx.lineWidth = 2.4;
  for (let j = 1; j <= 4; j++) {
    ctx.beginPath();
    ctx.moveTo(-rimRx, j * 15);
    ctx.quadraticCurveTo(0, j * 17 + 18, rimRx, j * 15);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = PAL.black;
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(-rimRx, 0);
  ctx.quadraticCurveTo(-rimRx * 0.78, bowlDepth * 1.15, -12, bowlDepth);
  ctx.quadraticCurveTo(rimRx * 0.72, bowlDepth * 1.05, rimRx, 0);
  ctx.stroke();

  ctx.strokeStyle = PAL.white;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-rimRx * 0.84, 24);
  ctx.quadraticCurveTo(-rimRx * 0.45, bowlDepth * 0.96, -14, bowlDepth - 3);
  ctx.stroke();

  ctx.restore();
}

function drawStrainerFrontRim(ctx, pose) {
  const { x, y, tilt, rimRx, rimRy } = pose;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.strokeStyle = PAL.black;
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, rimRx, ryVal(rimRy), 0, 0.14, Math.PI * 0.86);
  ctx.stroke();
  ctx.strokeStyle = PAL.white;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, -1, rimRx - 3, ryVal(rimRy) - 3, 0, 0.20, Math.PI * 0.74);
  ctx.stroke();
  ctx.restore();
}
const ryVal = (v) => v;

// ---------- 4. 哗哗水流 → 越来越稀的水滴 → 4.0–4.5 最后一滴悬疑拉长 → 4.5–4.75 定格半拍！ ----------
function drawWaterAndDrops(ctx, et, rawTau, pose) {
  const { dripX, dripY } = pose;
  const bowlSurfY = BOWL.cy - 20;

  // --- A. 0–1.75s：水流哗哗沥下（参差断续的木刻斜水束 + 飞溅锐利水花，呼应表现主义斜线张力） ---
  const rushEnv = smooth(inv(0.08, 0.42, et)) * (1 - smooth(inv(1.25, 1.88, et)));
  if (rushEnv > 0.01) {
    ctx.save();
    for (let i = 0; i < 11; i++) {
      const uStream = (i - 5) / 5;
      const spread = uStream * 94 + Math.sin(i * 2.7) * 7;
      const sx = dripX + spread;
      const sy = dripY - 12 + Math.abs(spread) * 0.10;
      const reach = Math.max(50, bowlSurfY + 8 - sy);
      // 每条水线分两段参差急坠（避免死板平行竖管！）
      for (let seg = 0; seg < 2; seg++) {
        const speed = 2.4 + (i % 4) * 0.45 + seg * 0.35;
        const ph = (et * speed + i * 0.31 + seg * 0.52) % 1;
        const segLen = reach * (0.26 + 0.28 * ((i + seg) % 3) / 2) * (0.65 + 0.35 * rushEnv);
        const y0 = sy + ph * (reach - segLen * 0.45);
        const y1 = Math.min(bowlSurfY + 14, y0 + segLen);
        if (y1 - y0 < 14) continue;
        // 顺表现主义光线微向左下斜切
        const slant0 = -28 * ((y0 - sy) / 320) + uStream * 10 * ((y0 - sy) / 320);
        const slant1 = -28 * ((y1 - sy) / 320) + uStream * 10 * ((y1 - sy) / 320);
        const wB = (5.8 + (i % 3) * 1.8) * rushEnv * (1 - ph * 0.25);

        ctx.strokeStyle = PAL.black;
        ctx.lineWidth = wB;
        ctx.beginPath();
        ctx.moveTo(sx + slant0, y0);
        ctx.lineTo(sx + slant1, y1);
        ctx.stroke();

        ctx.strokeStyle = (i + seg) % 3 === 0 ? PAL.yellow : PAL.white;
        ctx.lineWidth = Math.max(1.6, wB * 0.44);
        ctx.beginPath();
        ctx.moveTo(sx + slant0 - 1.5, y0 + 2);
        ctx.lineTo(sx + slant1 - 1.5, y1 - 3);
        ctx.stroke();
      }
    }
    // 哗哗水柱下方击打激起的尖锐锯齿白水花
    const spX = dripX - 24;
    const spY = bowlSurfY + 2;
    const j1 = Math.sin(et * 22) * 10;
    const j2 = Math.cos(et * 19) * 8;
    const froth = [
      [spX - 78, spY], [spX - 58, spY - (26 + j1) * rushEnv], [spX - 28, spY - (14 + j2) * rushEnv],
      [spX - 4, spY - (38 - j1) * rushEnv], [spX + 26, spY - (16 + j1) * rushEnv],
      [spX + 54, spY - (30 + j2) * rushEnv], [spX + 76, spY],
    ];
    drawJaggedPoly(ctx, froth, rgba(hex(PAL.white), 0.9 * rushEnv), PAL.black, 3.2);
    ctx.restore();
  }

  // --- B. 1.5–3.2s：越来越稀的水滴 ---
  const drops = [
    { t0: 1.52, dur: 0.46, ox: -24, sz: 12 },
    { t0: 1.82, dur: 0.48, ox: 16,  sz: 13 },
    { t0: 2.18, dur: 0.50, ox: -8,  sz: 14 },
    { t0: 2.62, dur: 0.52, ox: 4,   sz: 15 },
  ];
  for (const d of drops) {
    if (et < d.t0 - 0.14 || et > d.t0 + d.dur + 0.30) continue;
    const dx = dripX + d.ox;
    if (et < d.t0) {
      const g = smooth(inv(d.t0 - 0.14, d.t0, et));
      drawWoodcutDrop(ctx, dx, dripY + g * 12, d.sz * (0.4 + 0.6 * g), 1.4 + g * 0.7, false);
    } else if (et <= d.t0 + d.dur) {
      const u = (et - d.t0) / d.dur;
      const dy = lerp(dripY + 12, bowlSurfY, u * u);
      drawWoodcutDrop(ctx, dx, dy, d.sz, 1.8 + u * 0.9, false);
    } else {
      const ru = (et - (d.t0 + d.dur)) / 0.30;
      drawSplashRing(ctx, dx, bowlSurfY, ru, 48, false);
    }
  }

  // --- C. 3.85–5.35s：最后一滴水悬在漏勺边缘慢慢拉长 → 4.50 落下 → 4.50–4.75 绝对定格半拍！ ---
  if (et >= 3.85 && et <= 5.38) {
    const dropX = dripX;
    if (et < 4.38) {
      const u = inv(3.85, 4.38, et);
      const neckLen = 14 + Math.pow(u, 1.65) * 76;
      const bulbR = 9 + smooth(inv(0, 0.65, u)) * 13.5;
      const wobble = Math.sin(et * 26) * 1.4 * u;

      ctx.save();
      const tipY = dripY + 2;
      const bulbY = tipY + neckLen;
      const neckW = lerp(10.0, 2.5, Math.pow(u, 1.3));

      // 垂直聚光细光刃（将视线钉死在这最后一滴悬滴与下方大碗之间！）
      if (u > 0.18) {
        const beamA = smooth(inv(0.18, 0.85, u)) * 0.18;
        drawJaggedPoly(ctx, [
          [dropX - 24, tipY], [dropX + 24, tipY], [dropX + 68, bowlSurfY + 18], [dropX - 68, bowlSurfY + 18],
        ], rgba(hex(PAL.white), beamA));
      }

      // 饱满拉长的表现主义泪滴
      ctx.beginPath();
      ctx.moveTo(dropX - 12, tipY);
      ctx.quadraticCurveTo(dropX - neckW + wobble * 0.5, tipY + neckLen * 0.52, dropX - bulbR + wobble, bulbY);
      ctx.bezierCurveTo(
        dropX - bulbR * 1.06 + wobble, bulbY + bulbR * 1.48,
        dropX + bulbR * 1.06 + wobble, bulbY + bulbR * 1.48,
        dropX + bulbR + wobble, bulbY,
      );
      ctx.quadraticCurveTo(dropX + neckW + wobble * 0.5, tipY + neckLen * 0.52, dropX + 12, tipY);
      ctx.closePath();
      ctx.fillStyle = PAL.white;
      ctx.fill();
      ctx.strokeStyle = PAL.black;
      ctx.lineWidth = 5.4;
      ctx.stroke();

      ctx.fillStyle = PAL.green;
      ctx.beginPath();
      ctx.ellipse(dropX + bulbR * 0.28 + wobble, bulbY + bulbR * 0.25, bulbR * 0.36, bulbR * 0.58, 0.15, 0, Math.PI * 2);
      ctx.fill();
      if (u > 0.25) {
        ctx.fillStyle = PAL.blood;
        ctx.beginPath();
        ctx.arc(dropX - bulbR * 0.26 + wobble, bulbY + bulbR * 0.18, 4.0 * u, 0, Math.PI * 2);
        ctx.fill();
      }

      // 悬疑放射刀刻张力线
      const focusA = smooth(inv(4.05, 4.38, et)) * 0.65;
      if (focusA > 0.02) {
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2 + 0.18;
          const rIn = 52 - 14 * u;
          const rOut = 108;
          woodcutGouge(ctx, dropX + Math.cos(a) * (rIn + rOut) * 0.5, bulbY + Math.sin(a) * (rIn + rOut) * 0.5,
            rOut - rIn, 3.2, a, rgba(hex(PAL.white), focusA));
        }
      }
      ctx.restore();
    } else if (et < 4.50) {
      const u = inv(4.38, 4.50, et);
      const yStart = dripY + 90;
      const yNow = lerp(yStart, bowlSurfY - 12, easeIn(u, 1.8));
      ctx.strokeStyle = PAL.black;
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(dropX, Math.max(dripY + 8, yNow - 110)); ctx.lineTo(dropX, yNow); ctx.stroke();
      ctx.strokeStyle = PAL.white;
      ctx.lineWidth = 3.0;
      ctx.beginPath(); ctx.moveTo(dropX - 1.5, Math.max(dripY + 12, yNow - 98)); ctx.lineTo(dropX - 1.5, yNow); ctx.stroke();

      drawWoodcutDrop(ctx, dropX, yNow, 18.5, 2.7, true);
    } else {
      const post = inv(4.50, 5.25, et);
      drawFinalImpactCrown(ctx, dropX, bowlSurfY - 10, post, isFrozen(rawTau));
    }
  }
}

function drawWoodcutDrop(ctx, x, y, r, stretch, hero) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, -r * stretch);
  ctx.bezierCurveTo(r * 0.72, -r * 0.2, r * 1.05, r * 0.65, 0, r);
  ctx.bezierCurveTo(-r * 1.05, r * 0.65, -r * 0.72, -r * 0.2, 0, -r * stretch);
  ctx.closePath();
  ctx.fillStyle = PAL.white;
  ctx.fill();
  ctx.strokeStyle = PAL.black;
  ctx.lineWidth = hero ? 5.0 : 3.8;
  ctx.stroke();
  if (hero) {
    ctx.fillStyle = PAL.blood;
    ctx.beginPath();
    ctx.arc(-r * 0.18, r * 0.15, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSplashRing(ctx, x, y, u, maxR, bold) {
  const a = 1 - smooth(u);
  if (a <= 0.02) return;
  const rx = lerp(12, maxR, easeOut(u, 2));
  const ry = rx * 0.32;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.strokeStyle = PAL.black;
  ctx.lineWidth = bold ? 7.5 : 5;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, BOWL.tilt, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = PAL.white;
  ctx.lineWidth = bold ? 3.4 : 2.2;
  ctx.beginPath();
  ctx.ellipse(x, y - 1, rx, ry, BOWL.tilt, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawFinalImpactCrown(ctx, x, y, post, frozenNow) {
  ctx.save();
  const crownA = 1 - smooth(inv(0.0, 0.45, post));
  if (crownA > 0.01) {
    ctx.globalAlpha = crownA;
    const sc = 1 + post * 0.55;
    const spikes = [
      [-66, -18], [-50, -72], [-25, -36], [-11, -96], [5, -40],
      [30, -82], [44, -32], [72, -52], [54, -6], [14, 8], [-24, 8],
    ].map(([dx, dy]) => [x + dx * sc, y + dy * sc]);
    drawJaggedPoly(ctx, spikes, PAL.white, PAL.black, 4.8);

    const pearls = [[-64, -90, 6.5], [-20, -122, 7.5], [32, -108, 7], [78, -72, 6], [4, -135, 5.5]];
    for (const [px, py, pr] of pearls) {
      drawWoodcutDrop(ctx, x + px * sc, y + py * sc, pr, 1.5, false);
    }

    drawJaggedPoly(ctx, [
      [x - 18, y - 2], [x - 6, y - 34], [x + 5, y - 12], [x + 22, y - 26], [x + 14, y + 2],
    ], PAL.blood, PAL.black, 2.8);
  }

  if (!frozenNow && post > 0.01) {
    drawSplashRing(ctx, x, y + 6, post, 132, true);
    if (post > 0.12) drawSplashRing(ctx, x, y + 6, (post - 0.12) / 0.88, 96, false);
  }
  ctx.restore();
}

// ---------- 5. 悬疑压迫斜角暗角 ----------
function drawSuspenseVignette(ctx, et) {
  const susp = win(et, 3.85, 4.46) * (1 - win(et, 4.78, 5.30));
  if (susp <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = susp * 0.44;
  drawJaggedPoly(ctx, [[VIEW.x0, -40], [VIEW.x0 + 480 * susp, -40], [VIEW.x0, 440 * susp]], PAL.black);
  drawJaggedPoly(ctx, [[VIEW.x1, -40], [VIEW.x1 - 480 * susp, -40], [VIEW.x1, 440 * susp]], PAL.black);
  drawJaggedPoly(ctx, [[VIEW.x0, 1040], [VIEW.x0 + 500 * susp, 1040], [VIEW.x0, 1040 - 400 * susp]], PAL.black);
  ctx.restore();
}

export default {
  id: 's13_expr',

  // 段首/段尾 ±0.3s 严守 {zoom:1, cx:500, cy:500}；4.50–4.75 完全定格静止！
  camera(c) {
    const tau = c.local;
    if (tau <= 0.3 || tau >= 5.7) return { zoom: 1, cx: 500, cy: 500 };
    const et = effTau(tau);
    const env = smooth(inv(0.3, 0.9, tau)) * (1 - smooth(inv(5.0, 5.7, tau)));
    const suspPush = smooth(inv(3.85, 4.48, et)) * (1 - smooth(inv(4.78, 5.55, et)));
    const scoopBias = smooth(inv(0.4, 1.5, et)) * (1 - smooth(inv(2.2, 3.3, et)));
    const zoom = 1 + (0.018 + 0.115 * suspPush) * env;
    const cx = 500 + (38 * scoopBias + 56 * suspPush) * env;
    const cy = 500 + (-18 * scoopBias + 34 * suspPush) * env;
    return { zoom, cx, cy };
  },

  draw(g, c) {
    const ctx = g.drawingContext;
    const rawTau = clamp(c.local, -0.3, 6.3);
    const et = effTau(rawTau);

    ctx.drawImage(exprBgLayer(), VIEW.x0, BG_Y0, VIEW.x1 - VIEW.x0, BG_H);
    drawCrookedClockShadow(ctx, et);
    drawAngularSteam(ctx, et);

    const pose = strainerPose(et);
    drawStrainerBack(ctx, pose);
  },

  shapeRibbon(rib, c) {
    const rawTau = clamp(c.local, 0, 6);
    const et = effTau(rawTau);
    const pose = strainerPose(et);
    const n = rib.pts.length;

    // 1. 搭在漏勺上的厚实苍黄宽面（两端长长垂挂、中段高高拱过漏勺口！）
    const drapedPts = [];
    const cosT = Math.cos(pose.tilt), sinT = Math.sin(pose.tilt);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      let lx, ly;
      if (u < 0.28) {
        const s = u / 0.28;
        lx = lerp(-pose.rimRx * 0.94, -pose.rimRx * 0.68, s) + Math.sin(et * 4.5 + s * 3) * 4.5 * (1 - s);
        ly = lerp(142, 0, smooth(s));
      } else if (u < 0.72) {
        const s = (u - 0.28) / 0.44;
        lx = lerp(-pose.rimRx * 0.68, pose.rimRx * 0.68, s);
        ly = -28 * Math.sin(s * Math.PI) + 14 * Math.sin(s * Math.PI * 2);
      } else {
        const s = (u - 0.72) / 0.28;
        lx = lerp(pose.rimRx * 0.68, pose.rimRx * 0.90, s) + Math.cos(et * 4.2 + s * 3) * 4.5 * s;
        ly = lerp(0, 152, smooth(s));
      }
      drapedPts.push([
        pose.x + lx * cosT - ly * sinT,
        pose.y + lx * sinT + ly * cosT,
      ]);
    }

    // 2. 落进下方大碗中的舒展 S 形宽面盘堆（层次分明不自叠拧麻花，5.4s 后平滑衔接到碗内 rig 轨迹！）
    const bowlPts = [];
    const cosB = Math.cos(BOWL.tilt), sinB = Math.sin(BOWL.tilt);
    const settleMove = smooth(inv(4.78, 5.65, et));
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      // 舒展柔和的椭圆旋卧曲线：外圈左下起 → 绕碗前弧右行 → 舒展回折上抬至右侧 H13 附近
      const ang = lerp(-2.75, 0.35, u);
      const rScale = lerp(0.95, 0.56, u);
      const lx = Math.cos(ang) * 142 * rScale + u * (24 + 14 * settleMove);
      const ly = Math.sin(ang) * 36 * rScale + 6 - u * (26 + 12 * settleMove);
      bowlPts.push([
        BOWL.cx + lx * cosB - ly * sinB,
        BOWL.cy + lx * sinB + ly * cosB,
      ]);
    }

    // 3. 3.00–3.88s 宽面从漏勺滑落进下方碗中
    const pts = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const lag = (1 - u) * 0.22;
      const dropU = easeIn(inv(3.00 + lag, 3.68 + lag, et), 1.9);
      const p0 = drapedPts[i], p1 = bowlPts[i];
      const arcX = Math.sin(dropU * Math.PI) * -32;
      pts.push([lerp(p0[0], p1[0], dropU) + arcX, lerp(p0[1], p1[1], dropU)]);
    }

    const wScale = 1 + 0.22 * win(et, 0.55, 1.25) * (1 - win(et, 5.0, 5.65));
    return { pts, w: rib.w * wScale };
  },

  drawRibbon(g, rib, c) {
    if (!rib.visible || rib.pts.length < 2) return;
    const ctx = g.drawingContext;
    const pts = resample(rib.pts, 68);
    const n = pts.length;
    const w = rib.w;

    const widthFn = (u) => {
      const endTaper = Math.min(1, u * 10 + 0.38, (1 - u) * 10 + 0.40);
      const jag = 1 + 0.09 * Math.sin(u * 42);
      return w * endTaper * jag;
    };
    const poly = ribbonPolygon(pts, widthFn);

    ctx.save();

    ctx.save();
    ctx.translate(4.5, 5.5);
    polyPath(ctx, poly, true);
    ctx.fillStyle = PAL.black;
    ctx.fill();
    ctx.restore();

    polyPath(ctx, poly, true);
    ctx.fillStyle = PAL.yellow;
    ctx.fill();

    ctx.save();
    polyPath(ctx, poly, true);
    ctx.clip();

    const shadePts = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const d = Math.hypot(dx, dy) || 1;
      const nx = -dy / d, ny = dx / d;
      return [p[0] + nx * w * 0.28, p[1] + ny * w * 0.28];
    });
    polyPath(ctx, shadePts);
    ctx.strokeStyle = PAL.green;
    ctx.lineWidth = w * 0.44;
    ctx.lineJoin = 'miter';
    ctx.stroke();

    // 锯齿状冷白木刻高光
    ctx.beginPath();
    for (let i = 1; i < n - 1; i++) {
      const a = pts[i - 1], b = pts[i + 1];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const d = Math.hypot(dx, dy) || 1;
      const nx = -dy / d, ny = dx / d;
      const saw = (i % 2 === 0 ? -0.35 : -0.10) * w;
      const hx = pts[i][0] + nx * saw;
      const hy = pts[i][1] + ny * saw;
      if (i === 1) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
    }
    ctx.strokeStyle = PAL.white;
    ctx.lineWidth = Math.max(3.8, w * 0.23);
    ctx.lineJoin = 'miter';
    ctx.stroke();

    // 木刻粗黑折皱刻痕
    ctx.strokeStyle = PAL.black;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 3; i < n - 3; i += 3) {
      const a = pts[i - 1], b = pts[i + 1];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const d = Math.hypot(dx, dy) || 1;
      const nx = -dy / d, ny = dx / d;
      const hw = widthFn(i / (n - 1)) * 0.48;
      ctx.moveTo(pts[i][0] + nx * hw * 0.14, pts[i][1] + ny * hw * 0.14);
      ctx.lineTo(pts[i][0] + nx * hw, pts[i][1] + ny * hw);
    }
    ctx.stroke();
    ctx.restore();

    polyPath(ctx, poly, true);
    ctx.strokeStyle = PAL.black;
    ctx.lineWidth = 5.6;
    ctx.lineJoin = 'miter';
    ctx.miterLimit = 3;
    ctx.stroke();

    ctx.restore();
  },

  drawFront(g, c) {
    const ctx = g.drawingContext;
    const rawTau = clamp(c.local, -0.3, 6.3);
    const et = effTau(rawTau);
    const pose = strainerPose(et);

    drawStrainerFrontRim(ctx, pose);
    ctx.drawImage(bowlFrontLayer(), BOWL.cx - 270, BOWL.cy - 95, 540, 320);
    drawWaterAndDrops(ctx, et, rawTau, pose);
    drawSuspenseVignette(ctx, et);

    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.drawImage(woodcutGrainLayer(), VIEW.x0, BG_Y0, VIEW.x1 - VIEW.x0, BG_H);
    ctx.restore();
  },
};
