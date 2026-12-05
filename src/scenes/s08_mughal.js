// 08 · 莫卧儿细密画 · Mughal Miniature（全片 47–53 s，local 0–6）
// 0–2 s：金箔质感面带沿内框线描边，花卉边框一节节亮起；
// 2–3 s：案板上整齐排成一列的 9 个刷油面剂踩八分音符逐个泛起金色高光；
// 3.0 强拍：细密画式双手（金镯、宝石花纹袖口）从下侧左右优雅入画，4.0 拿起最后一个面剂；
// 4–6 s：双手把面剂向两侧拉开成面带，左手对齐 H8 (500, 600)、右手对齐 (755, 705)，与 09 格双手抻面丝滑衔接！
import { VIEW, ribbonPolygon, polyPath, hex, rgba } from '../kit/kit.js';
import { clamp, lerp, smooth, inv, easeOut, easeInOut, pulse, nudgeZoom, PANEL } from '../beat/beat.js';
import { PAL, FRAME, DOUGH_Y, DOUGH_XS, folioLayer, borderLitLayer, doughSprites } from './lib/s08_mughal_art.js';

// ---------- 沿内框周长的精准路径（从右上角逆时针一圈：上→左→下→右） ----------
const PERIM_W = FRAME.ix1 - FRAME.ix0; // 788
const PERIM_H = FRAME.iy1 - FRAME.iy0; // 718
const PERIM_L = 2 * (PERIM_W + PERIM_H); // 3012

function framePointAt(s) {
  s = clamp(s, 0, PERIM_L);
  const { ix0, ix1, iy0, iy1 } = FRAME;
  if (s <= PERIM_W) return [ix1 - s, iy0];
  s -= PERIM_W;
  if (s <= PERIM_H) return [ix0, iy0 + s];
  s -= PERIM_H;
  if (s <= PERIM_W) return [ix0 + s, iy1];
  s -= PERIM_W;
  return [ix1, iy1 - s];
}

// 0–2 s 内框描边进度（0 → 1），配合 rig 头部 0.42–2.25 s 绕边框一周后自右边中段引向面剂列
function frameProgress(tau) {
  return easeInOut(inv(0.38, 2.22, tau));
}

// 绘制一节节亮起的花卉边框（暗古铜青底 → 鎏金珠宝亮态，16 节随金线逐节绽放）
function drawLitFloralSegments(ctx, prog) {
  if (prog <= 0.001) return;
  const lit = borderLitLayer();
  const { bx0, bx1, by0, by1, ix0, ix1, iy0, iy1 } = FRAME;
  const bw = ix0 - bx0 + 2;

  ctx.save();
  ctx.beginPath();
  let rem = prog * PERIM_L;
  const sTop = Math.min(rem, PERIM_W);
  if (sTop > 0) {
    const wTop = (sTop / PERIM_W) * (bx1 - bx0);
    ctx.rect(bx1 - wTop, by0 - 4, wTop + 4, bw + 6);
  }
  rem -= PERIM_W;
  if (rem > 0) {
    const sLeft = Math.min(rem, PERIM_H);
    const hLeft = (sLeft / PERIM_H) * (by1 - by0);
    ctx.rect(bx0 - 4, by0 - 4, bw + 6, hLeft + 4);
  }
  rem -= PERIM_H;
  if (rem > 0) {
    const sBot = Math.min(rem, PERIM_W);
    const wBot = (sBot / PERIM_W) * (bx1 - bx0);
    ctx.rect(bx0 - 4, iy1 - 2, wBot + 4, bw + 8);
  }
  rem -= PERIM_W;
  if (rem > 0) {
    const sRight = Math.min(rem, PERIM_H);
    const hRight = (sRight / PERIM_H) * (by1 - by0);
    ctx.rect(ix1 - 2, by1 - hRight, bw + 8, hRight + 6);
  }
  ctx.clip();
  ctx.drawImage(lit.cv, lit.x0, lit.y0, lit.w, lit.h);
  ctx.restore();

  // 已描过的内框金线持久泛光
  const nSeg = Math.max(2, Math.round(prog * 96));
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= nSeg; i++) {
    const p = framePointAt((i / 96) * PERIM_L);
    if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
  }
  ctx.strokeStyle = 'rgba(255,232,130,0.48)'; ctx.lineWidth = 10; ctx.stroke();
  ctx.strokeStyle = PAL.goldBright; ctx.lineWidth = 3.4; ctx.stroke();

  if (prog > 0.02 && prog < 0.99) {
    const lead = framePointAt(prog * PERIM_L);
    const g = ctx.createRadialGradient(lead[0], lead[1], 2, lead[0], lead[1], 62);
    g.addColorStop(0, 'rgba(255,252,216,0.95)');
    g.addColorStop(0.42, 'rgba(235,190,76,0.48)');
    g.addColorStop(1, 'rgba(216,177,74,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(lead[0], lead[1], 62, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---------- 金星高光闪烁（踩八分音符点亮面剂） ----------
function drawGoldStar(ctx, x, y, r, alpha) {
  if (alpha <= 0.01 || r <= 0.5) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = '#fffce0';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? r : r * 0.24;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ---------- 双手位置轨迹（3.0 下方左右入画不挡面剂列 → 4.0 拿起第 9 个面剂 → 4–6 s 拉开衔接 09） ----------
function handsPose(tau, rib) {
  const lastX = DOUGH_XS[DOUGH_XS.length - 1]; // 796
  const lastY = DOUGH_Y;                       // 406
  if (tau < 2.95) return null;

  // 3.0–3.92 s：双手从下方左右斜角优雅滑入，绕开上方第 1–8 个面剂，精准捏向第 9 个面剂 (796, 406)
  const enterU = easeOut(inv(3.00, 3.92, tau), 2.2);
  // 4.0–5.35 s：拿起第 9 个面剂，向下方宽阔案板展开拉成面带
  const pullU = easeInOut(inv(4.00, 5.38, tau));

  // 5.2–6.0 s：左手精准追随 rig 头部抵达 H8 (500, 600)（对应 09 格左手 handA）
  // 右手稳落 (755, 705)（对应 09 格右手 handB (760, 735)）
  const headP = rib && rib.visible ? rib.head.p : [500, 600];
  const trackHead = smooth(inv(5.12, 5.65, tau));

  let leftX, leftY, rightX, rightY, leftAng, rightAng;
  if (tau < 4.0) {
    // 左手从左下 (180, 960) 沿下案板曲线斜上伸向第 9 个面剂左下侧 (772, 434) —— 完全不遮挡面剂列！
    leftX = lerp(210, lastX - 24, enterU);
    leftY = lerp(940, lastY + 26, enterU) + Math.sin(enterU * Math.PI) * 58;
    // 右手从右下 (1060, 740) 斜上伸向第 9 个面剂右侧 (816, 420)
    rightX = lerp(1070, lastX + 22, enterU);
    rightY = lerp(740, lastY + 14, enterU) + Math.sin(enterU * Math.PI) * 28;
    leftAng = lerp(-0.68, -0.52, enterU);
    rightAng = lerp(0.44, 0.34, enterU);
  } else {
    // 4.0–6.0 s：左手把面头向左下拉开至 (425, 675) 再向上右提至 H8 (500, 600)；
    // 右手把面尾向下右稳拉至 (755, 705)，与 09 格两手位置浑然一体！
    const lift = -Math.sin(clamp((tau - 4.0) / 0.45) * Math.PI) * 24;
    const baseLX = lerp(lastX - 24, 425, pullU);
    const baseLY = lerp(lastY + 26, 675, pullU) + lift;
    leftX = lerp(baseLX, headP[0], trackHead);
    leftY = lerp(baseLY, headP[1], trackHead);

    rightX = lerp(lastX + 22, 755, pullU);
    rightY = lerp(lastY + 14, 705, pullU) + lift * 0.6;
    leftAng = lerp(-0.52, -0.22, pullU);
    rightAng = lerp(0.34, 0.16, pullU);
  }

  const pinch = smooth(inv(3.86, 4.02, tau));
  const alpha = smooth(inv(2.96, 3.16, tau));
  return {
    left: [leftX, leftY],
    right: [rightX, rightY],
    leftAng,
    rightAng,
    pinch,
    alpha,
    pullU,
  };
}

// ---------- 莫卧儿细密画式双手（金镯 + 宝石花纹袖口 + 精致指甲与海娜淡红指尖） ----------
function drawMughalHand(ctx, pos, side, ang, pinch, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(pos[0], pos[1]);
  ctx.scale(side < 0 ? 1 : -1, 1);
  ctx.rotate(side < 0 ? ang : -ang);
  ctx.globalAlpha *= alpha;

  // 柔和落影
  ctx.save();
  ctx.translate(6, 12);
  ctx.fillStyle = 'rgba(26,12,6,0.22)';
  ctx.beginPath(); ctx.ellipse(-115, 8, 125, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // 1. 莫卧儿华丽织锦袖口（宝石红 + 青金石边 + 金线宝相花纹，充分延伸至画外）
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-158, -36);
  ctx.lineTo(-1080, -86);
  ctx.lineTo(-1080, 92);
  ctx.lineTo(-158, 40);
  ctx.closePath();
  const cuffGrad = ctx.createLinearGradient(-158, -44, -158, 46);
  cuffGrad.addColorStop(0, PAL.rubyBright);
  cuffGrad.addColorStop(0.55, PAL.ruby);
  cuffGrad.addColorStop(1, PAL.rubyDark);
  ctx.fillStyle = cuffGrad;
  ctx.fill();
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.0; ctx.stroke();

  // 青金石镶金织带
  ctx.fillStyle = PAL.lapis;
  ctx.fillRect(-190, -38, 32, 78);
  ctx.strokeStyle = PAL.goldBright; ctx.lineWidth = 2.2;
  ctx.strokeRect(-190, -38, 32, 78);
  for (let fy = -24; fy <= 24; fy += 16) {
    ctx.fillStyle = PAL.goldBright;
    ctx.beginPath(); ctx.arc(-174, fy, 4.0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PAL.rubyBright;
    ctx.beginPath(); ctx.arc(-174, fy, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  // 袖身金色宝相花暗纹
  ctx.fillStyle = rgba(hex(PAL.goldBright), 0.72);
  for (let fx = -220; fx >= -1020; fx -= 42) {
    for (const fy of [-22, 0, 22]) {
      if (fy === 0 && (Math.abs(fx) / 42) % 2 < 1) continue;
      ctx.beginPath(); ctx.arc(fx, fy, 3.0, 0, Math.PI * 2); ctx.fill();
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + 0.4;
        ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 6.2, fy + Math.sin(a) * 6.2, 1.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  ctx.restore();

  // 2. 手腕与手背（细密画象牙暖肌理 + 工笔晕染）
  const skinGrad = ctx.createLinearGradient(-156, -26, -18, 30);
  skinGrad.addColorStop(0, PAL.skinShade);
  skinGrad.addColorStop(0.45, PAL.skin);
  skinGrad.addColorStop(1, '#f2d3ac');

  ctx.fillStyle = skinGrad;
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-158, -22);
  ctx.quadraticCurveTo(-108, -26, -66, -22);
  ctx.quadraticCurveTo(-38, -16, -18, -8);
  ctx.quadraticCurveTo(-10, 6, -22, 22);
  ctx.quadraticCurveTo(-54, 30, -94, 26);
  ctx.quadraticCurveTo(-130, 24, -158, 22);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // 3. 叠戴三圈莫卧儿镶宝石金镯
  const bangleXs = [-150, -138, -126];
  bangleXs.forEach((bx, bi) => {
    ctx.save();
    ctx.strokeStyle = PAL.goldDark; ctx.lineWidth = 8.2;
    ctx.beginPath(); ctx.ellipse(bx, 0, 5.2, 27, 0, -Math.PI * 0.48, Math.PI * 0.48); ctx.stroke();
    ctx.strokeStyle = PAL.goldBright; ctx.lineWidth = 4.8;
    ctx.beginPath(); ctx.ellipse(bx, 0, 5.2, 27, 0, -Math.PI * 0.48, Math.PI * 0.48); ctx.stroke();
    for (const gy of [-15, 0, 15]) {
      ctx.fillStyle = (bi + Math.abs(gy)) % 2 === 0 ? PAL.rubyBright : '#2d9964';
      ctx.strokeStyle = PAL.goldInk; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.arc(bx + 5, gy, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  });

  // 4. 修长柔美的莫卧儿细密画五指
  const spread = 1 - pinch * 0.72;
  const backFingers = [
    { y0: 4, len: 50, ang: 0.24 + spread * 0.16, w: 9.2 },
    { y0: 12, len: 44, ang: 0.42 + spread * 0.18, w: 8.5 },
    { y0: 20, len: 35, ang: 0.60 + spread * 0.18, w: 7.5 },
  ];
  for (const f of backFingers) {
    ctx.save();
    ctx.translate(-32, f.y0);
    ctx.rotate(f.ang);
    ctx.fillStyle = PAL.skinShade;
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(0, -f.w / 2, f.len, f.w, f.w / 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = rgba(hex(PAL.henna), 0.35);
    ctx.beginPath(); ctx.arc(f.len - 5, 0, f.w * 0.44, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 食指
  ctx.save();
  ctx.translate(-44, -14);
  ctx.rotate(0.06 - spread * 0.18);
  ctx.fillStyle = skinGrad;
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -6.2);
  ctx.quadraticCurveTo(26, -7.8, 54, -4.2);
  ctx.quadraticCurveTo(62, 0, 54, 5.2);
  ctx.quadraticCurveTo(26, 6.8, 0, 6.2);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = rgba(hex(PAL.henna), 0.34);
  ctx.beginPath(); ctx.ellipse(50, 0, 7.5, 4.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PAL.ivoryLight; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.0;
  ctx.beginPath(); ctx.ellipse(52, -1, 5.2, 2.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();

  // 拇指 + 红宝石金戒
  ctx.save();
  ctx.translate(-50, 11);
  ctx.rotate(-0.24 + spread * 0.24);
  ctx.fillStyle = PAL.skin;
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -5.8);
  ctx.quadraticCurveTo(22, -6.8, 44, -3.8);
  ctx.quadraticCurveTo(52, 1, 44, 6.8);
  ctx.quadraticCurveTo(22, 8.6, 0, 6.8);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.strokeStyle = PAL.goldBright; ctx.lineWidth = 2.8;
  ctx.beginPath(); ctx.moveTo(19, -5.5); ctx.lineTo(19, 6.5); ctx.stroke();
  ctx.fillStyle = PAL.rubyBright;
  ctx.beginPath(); ctx.arc(19, 0, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PAL.ivoryLight; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.0;
  ctx.beginPath(); ctx.ellipse(42, 0, 5.0, 2.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();

  ctx.restore();
}

// ---------- 金箔面带与被拉开面带的统一莫卧儿画法 ----------
function drawMughalRibbon(ctx, pts, w, tau, doughBlend) {
  if (!pts || pts.length < 2) return;
  const n = pts.length;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 金箔描边阶段略微加厚视觉存在感，使其在青金金线边框上清晰耀眼
  const visW = doughBlend < 0.1 ? Math.max(w, 10.5) : w;
  const poly = ribbonPolygon(pts, (u) => {
    const endTaper = Math.min(1, u * 18 + 0.35, (1 - u) * 18 + 0.35);
    return visW * endTaper;
  });

  // 深褐暗金外托影（让金箔细线在任何底色上都锐利醒目）
  ctx.strokeStyle = rgba(hex(PAL.ink), 0.32 * (1 - doughBlend * 0.4));
  ctx.lineWidth = visW + 5;
  polyPath(ctx, pts, false);
  ctx.stroke();

  // 柔和金箔辉光
  ctx.strokeStyle = rgba(hex(PAL.goldBright), 0.38 * (1 - doughBlend * 0.45));
  ctx.lineWidth = visW * 2.1;
  polyPath(ctx, pts, false);
  ctx.stroke();

  // 主体填充：亮金箔 → 象牙白油润面带
  polyPath(ctx, poly, true);
  if (doughBlend < 0.05) {
    ctx.fillStyle = '#ffe582';
    ctx.fill();
    ctx.strokeStyle = PAL.goldInk;
    ctx.lineWidth = 2.0;
    ctx.stroke();
  } else {
    const p0 = pts[0], p1 = pts[n - 1];
    const g = ctx.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
    g.addColorStop(0, PAL.ivory);
    g.addColorStop(0.5, PAL.ivoryLight);
    g.addColorStop(1, '#fff8e2');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = PAL.goldDark;
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  // 中心亮黄/纯白高光丝线
  ctx.strokeStyle = doughBlend > 0.3 ? 'rgba(255,254,244,0.88)' : 'rgba(255,253,222,0.96)';
  ctx.lineWidth = Math.max(2.2, visW * 0.28);
  polyPath(ctx, pts.slice(2, n - 2), false);
  ctx.stroke();

  // 细微金箔闪烁星点 + 领头金芒（0–3.5 s 描边时极其夺目）
  const step = Math.max(4, Math.floor(n / 12));
  for (let i = 4; i < n - 3; i += step) {
    const tw = Math.pow(Math.max(0, Math.sin(tau * 7.5 + i * 1.9)), 6);
    if (tw > 0.22) {
      drawGoldStar(ctx, pts[i][0], pts[i][1], 5 + tw * 6.5, tw * (1 - doughBlend * 0.55));
    }
  }
  if (doughBlend < 0.25) {
    const h = pts[n - 1];
    drawGoldStar(ctx, h[0], h[1], 14, (1 - doughBlend * 4) * 0.92);
  }
  ctx.restore();
}

// ---------- 场景导出 ----------
export default {
  id: 's08_mughal',

  camera(c) {
    const L = clamp(c.local, 0, PANEL);
    const base = nudgeZoom(L, PANEL, 0.020);
    const focus = 0.030 * easeOut(inv(3.00, 3.85, L), 2.2) * (1 - easeInOut(inv(4.75, 5.65, L)));
    if (c.local < 0.3 || c.local > 5.7) return { zoom: 1, cx: 500, cy: 500 };
    return { zoom: base + focus, cx: 500, cy: 500 + 18 * (focus / 0.030) };
  },

  draw(g, c) {
    const ctx = g.drawingContext;
    const tau = clamp(c.local, -0.3, 6.3);

    // 1. 静态莫卧儿细密画册底图（深绿外框 + 泥金花草 + 暗古铜花卉边框 + 多层金线 + 木纹案板）
    ctx.drawImage(folioLayer(), VIEW.x0, VIEW.y0, VIEW.x1 - VIEW.x0, VIEW.y1 - VIEW.y0);

    // 2. 0–2 s 花卉边框随金箔面带一节节亮起
    const prog = frameProgress(tau);
    drawLitFloralSegments(ctx, prog);

    // 3. 案板上整齐排成一列的 9 个刷油面剂（2–3 s 踩八分音符逐个泛起金色高光）
    const sp = doughSprites();
    const pickedUp = tau >= 4.0;
    for (let i = 0; i < DOUGH_XS.length; i++) {
      const x = DOUGH_XS[i];
      const y = DOUGH_Y;
      // 第 9 个面剂（i=8）在 4.0 s 被双手拿起：原位留下淡淡金油印
      if (i === DOUGH_XS.length - 1 && pickedUp) {
        const leaveU = smooth(inv(4.0, 4.28, tau));
        ctx.save();
        ctx.fillStyle = `rgba(246,220,132,${(0.22 * leaveU).toFixed(3)})`;
        ctx.beginPath(); ctx.ellipse(x, y, 22, 54, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        if (leaveU >= 0.99) continue;
        ctx.save();
        ctx.globalAlpha = 1 - leaveU;
        ctx.drawImage(sp.lit, x - sp.w / 2, y - sp.h / 2, sp.w, sp.h);
        ctx.restore();
        continue;
      }

      const tOn = 2.0 + i * 0.115;
      const litU = smooth(inv(tOn - 0.04, tOn + 0.10, tau));
      const beatPop = pulse(tau, tOn, 0.24);
      const sc = 1 + 0.05 * beatPop;

      // 点亮瞬间底木上泛起一道金色微光晕
      if (litU > 0.05) {
        ctx.save();
        const hg = ctx.createRadialGradient(x, y, 6, x, y, 54);
        hg.addColorStop(0, `rgba(255,232,140,${(0.24 * litU + 0.18 * beatPop).toFixed(3)})`);
        hg.addColorStop(1, 'rgba(255,232,140,0)');
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.ellipse(x, y, 42, 68, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sc, sc);
      ctx.drawImage(sp.dim, -sp.w / 2, -sp.h / 2, sp.w, sp.h);
      if (litU > 0.01) {
        ctx.globalAlpha = litU;
        ctx.drawImage(sp.lit, -sp.w / 2, -sp.h / 2, sp.w, sp.h);
      }
      ctx.restore();

      // 踩八分音符高光星芒
      if (beatPop > 0.05) {
        const starR = (i % 2 === 0 ? 25 : 17) * beatPop;
        drawGoldStar(ctx, x - 7, y - 22, starR, beatPop * 0.96);
      } else if (litU > 0.85) {
        const idleTw = 0.26 + 0.20 * Math.sin(tau * 4.2 + i * 0.9);
        drawGoldStar(ctx, x - 7, y - 22, 7.5, idleTw);
      }
    }

    // 4. 4.0–4.35 s 刚拿起第 9 个面剂时的过渡面团块
    if (tau >= 3.96 && tau < 4.45) {
      const hp = handsPose(tau, c.rib);
      if (hp) {
        const fade = 1 - smooth(inv(4.15, 4.42, tau));
        const mx = (hp.left[0] + hp.right[0]) / 2;
        const my = (hp.left[1] + hp.right[1]) / 2;
        const dx = hp.right[0] - hp.left[0], dy = hp.right[1] - hp.left[1];
        const dist = Math.max(54, Math.hypot(dx, dy));
        const ang = Math.atan2(dy, dx);
        const thick = lerp(21, 14, clamp((dist - 54) / 140));
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(mx, my);
        ctx.rotate(ang);
        ctx.fillStyle = PAL.ivoryLight;
        ctx.strokeStyle = PAL.goldDark;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-dist / 2, -thick, dist, thick * 2, thick);
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }
  },

  shapeRibbon(rib, c) {
    const tau = clamp(c.local, 0, 6);
    const n = rib.pts.length;

    // 阶段 A（0.42–2.25 s）：把面带精确贴合到莫卧儿细密画金色内框矩形上描边（2.15 s 抵达右边中段 y≈425，无缝衔接 rig 驶向面剂列）
    if (tau < 2.40) {
      const snap = smooth(inv(0.42, 0.65, tau)) * (1 - smooth(inv(2.12, 2.38, tau)));
      if (snap <= 0.001) return null;
      const prog = frameProgress(tau);
      // 头部走过 顶→左→底→右下半段（抵达 y≈425），与 rig 49.35s 位置精确重合！
      const endS = PERIM_W + PERIM_H + PERIM_W + (FRAME.iy1 - 425);
      const sHead = prog * endS;
      const sTail = Math.max(0, sHead - 1100);
      const pts = [];
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        const fp = framePointAt(lerp(sTail, sHead, u));
        pts.push([lerp(rib.pts[i][0], fp[0], snap), lerp(rib.pts[i][1], fp[1], snap)]);
      }
      return { pts, w: 10 };
    }

    // 阶段 B（4.0–5.4 s）：双手把第 9 个面剂拉成一条柔韧悬垂的拉面带
    // 注意方向与 09 格完全一致：index 0 = 右手 (755, 705)，index n-1 = 左手 (425→500, 675→600)！
    if (tau >= 3.85) {
      const pullBlend = smooth(inv(3.96, 4.30, tau));
      const hp = handsPose(tau, rib);
      if (!hp || pullBlend <= 0.001) return null;
      const R = hp.right; // 尾端在右手
      const L = hp.left;  // 头端在左手（直接衔接 H8 (500,600)！）
      const sag = 34 * (0.4 + 0.6 * hp.pullU);
      const pts = [];
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        const x = lerp(R[0], L[0], u);
        const y = lerp(R[1], L[1], u) + sag * 4 * u * (1 - u);
        pts.push([lerp(rib.pts[i][0], x, pullBlend), lerp(rib.pts[i][1], y, pullBlend)]);
      }
      const w = lerp(rib.w, lerp(30, 22, hp.pullU), pullBlend);
      return { pts, w };
    }

    return null;
  },

  drawRibbon(g, rib, c) {
    if (!rib.visible || rib.pts.length < 2) return;
    const ctx = g.drawingContext;
    const tau = clamp(c.local, 0, 6);
    const doughBlend = smooth(inv(4.02, 4.50, tau));
    drawMughalRibbon(ctx, rib.pts, rib.w, tau, doughBlend);
  },

  drawFront(g, c) {
    const ctx = g.drawingContext;
    const tau = clamp(c.local, -0.3, 6.3);
    const hp = handsPose(tau, c.ribShaped || c.rib);
    if (hp) {
      drawMughalHand(ctx, hp.left, -1, hp.leftAng, hp.pinch, hp.alpha);
      drawMughalHand(ctx, hp.right, 1, hp.rightAng, hp.pinch, hp.alpha);
    }
  },
};
