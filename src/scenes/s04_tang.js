// s04 唐代白描（Tang Baimiao Line Drawing）· 太和传统羊肉板面
// 宣纸大面积留白 + 莼菜条清丽提按墨线 + 极淡赭石点染 + 右上原创题款朱印。
// 0.5/1.0/1.5/2.0 踩拍依次落笔画碗→汤→羊肉片→宽面与香菜辣椒；3.0 墨线长筷挑起宽薄面带，4–6s 如吴带当风飘向右上交给第 05 格。
import { VIEW, rgba, polyPath } from '../kit/kit.js';
import { dryStroke } from '../kit/ink.js';
import { clamp, smooth, inv, lerp, easeOut } from '../beat/beat.js';
import {
  PAL, BOWL, GEO, BG_Y0, BG_H, cINK, cPALE, cOCHRE, cSEAL,
  xuanGround, baimiaoStroke, drawBowlBaseWash, drawBrothWash,
  drawColophon, drawBaimiaoSteam, chopstickGeom, drawSingleChopstick,
} from './lib/s04_baimiao.js';

const drawProg = (L, t0, dur) => easeOut(clamp((L - t0) / dur), 2.1);

// ---------- 挑面滴落的清汤墨滴与碗中涟漪 ----------
const DROPS = [
  { t0: 3.10, x: 512, y0: 486, y1: 556, dur: 0.30 },
  { t0: 3.42, x: 546, y0: 432, y1: 560, dur: 0.35 },
  { t0: 3.74, x: 534, y0: 416, y1: 554, dur: 0.36 },
];
function drawDropsAndRipples(ctx, L) {
  ctx.save();
  for (const d of DROPS) {
    const dt = L - d.t0;
    if (dt < 0) continue;
    if (dt < d.dur) {
      const u = dt / d.dur;
      const y = lerp(d.y0, d.y1, u * u);
      ctx.fillStyle = rgba(cINK, 0.72 * (1 - 0.2 * u));
      ctx.beginPath();
      ctx.ellipse(d.x, y, 1.9, 4.0 + u * 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const rt = (dt - d.dur) / 0.55;
      if (rt < 1) {
        const rr = 7 + rt * 48;
        ctx.strokeStyle = rgba(cPALE, 0.55 * (1 - rt));
        ctx.lineWidth = 1.2 * (1 - rt * 0.5);
        ctx.beginPath();
        ctx.ellipse(d.x, d.y1, rr, rr * 0.28, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

// ---------- 3.0–4.0s 挑起成悬垂宽面；4.0–5.35s 顺势展开为吴带当风 ----------
function liftedNoodleCurve(L, n) {
  const ch = chopstickGeom(L);
  const [px, py] = ch.tip;
  const lift = ch.lift;
  const sway = Math.sin(L * 4.0) * 11 * lift;
  const anchor = [BOWL.cx - 28, BOWL.cy + 14];
  const tailDip = [px + 68 + sway * 0.7, lerp(BOWL.cy + 20, py + 112, lift)];
  const pts = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    let x, y;
    if (u < 0.54) {
      const s = u / 0.54;
      const c1x = lerp(anchor[0], px - 24, 0.35), c1y = lerp(anchor[1], py + 22, 0.45);
      const c2x = lerp(anchor[0], px - 14, 0.85), c2y = lerp(anchor[1], py - 14, 0.92);
      const m = 1 - s;
      x = m * m * m * anchor[0] + 3 * m * m * s * c1x + 3 * m * s * s * c2x + s * s * s * px;
      y = m * m * m * anchor[1] + 3 * m * m * s * c1y + 3 * m * s * s * c2y + s * s * s * (py - 2);
    } else {
      const s = (u - 0.54) / 0.46;
      const c1x = px + 34, c1y = py - 10;
      const c2x = tailDip[0] - 8 + sway * 0.4, c2y = lerp(py + 30, tailDip[1], 0.65);
      const endX = tailDip[0] + 46 * lift + sway, endY = tailDip[1] - 32 * lift;
      const m = 1 - s;
      x = m * m * m * px + 3 * m * m * s * c1x + 3 * m * s * s * c2x + s * s * s * endX;
      y = m * m * m * (py - 2) + 3 * m * m * s * c1y + 3 * m * s * s * c2y + s * s * s * endY;
    }
    pts.push([x, y]);
  }
  return pts;
}

export default {
  id: 's04_tang',

  camera(c) {
    const L = c.local;
    if (L <= 0.3 || L >= 5.7) return { zoom: 1, cx: 500, cy: 500 };
    const focus = smooth(inv(0.5, 2.2, L)) * (1 - smooth(inv(4.3, 5.65, L)));
    return {
      zoom: 1 + 0.032 * focus,
      cx: lerp(500, 490, focus),
      cy: lerp(500, 488, focus),
    };
  },

  draw(g, c) {
    const ctx = g.drawingContext;
    const L = clamp(c.local, -0.3, 6.3);
    // 1) 宣纸底（缓存）
    ctx.drawImage(xuanGround(), VIEW.x0, BG_Y0, VIEW.x1 - VIEW.x0, BG_H);

    // 2) 右上原创题款 + 2.5s 朱印落下
    const colA = smooth(inv(1.4, 2.25, L));
    const sealP = smooth(inv(2.48, 2.62, L));
    const sealScale = lerp(1.16, 1.0, easeOut(clamp((L - 2.48) / 0.18), 3));
    drawColophon(ctx, colA, sealP, sealScale);

    // 3) 0.5 s 拍组：碗（碗口、碗腹、圈足、莲瓣阴刻纹、案面暗示线）
    if (L >= 0.45) {
      drawBowlBaseWash(ctx, smooth(inv(0.65, 1.25, L)));
      const tp = drawProg(L, 0.80, 0.45);
      if (tp > 0) {
        baimiaoStroke(ctx, GEO.tableL, { w: 1.6, ink: PAL.pale, alpha: 0.36, progress: tp, dry: false, seed: 401 });
        baimiaoStroke(ctx, GEO.tableR, { w: 1.6, ink: PAL.pale, alpha: 0.36, progress: tp, dry: false, seed: 402 });
      }
      baimiaoStroke(ctx, GEO.rimBack, { w: 3.4, ink: PAL.ink, alpha: 0.88, progress: drawProg(L, 0.50, 0.36), seed: 410 });
      baimiaoStroke(ctx, GEO.rimFront, { w: 4.3, ink: PAL.ink, alpha: 0.94, progress: drawProg(L, 0.52, 0.42), seed: 411 });
      baimiaoStroke(ctx, GEO.rimInner, { w: 1.4, ink: PAL.pale, alpha: 0.55, progress: drawProg(L, 0.62, 0.35), dry: false, seed: 412 });
      baimiaoStroke(ctx, GEO.bellyL, { w: 4.4, ink: PAL.ink, alpha: 0.94, progress: drawProg(L, 0.60, 0.38), seed: 413 });
      baimiaoStroke(ctx, GEO.bellyR, { w: 4.0, ink: PAL.ink, alpha: 0.90, progress: drawProg(L, 0.62, 0.38), seed: 414 });
      baimiaoStroke(ctx, GEO.bellyBottom, { w: 2.9, ink: PAL.ink, alpha: 0.84, progress: drawProg(L, 0.74, 0.28), dry: false, seed: 415 });
      baimiaoStroke(ctx, GEO.footL, { w: 3.5, ink: PAL.ink, alpha: 0.90, progress: drawProg(L, 0.78, 0.22), dry: false, seed: 416 });
      baimiaoStroke(ctx, GEO.footR, { w: 3.3, ink: PAL.ink, alpha: 0.88, progress: drawProg(L, 0.79, 0.22), dry: false, seed: 417 });
      baimiaoStroke(ctx, GEO.footBase, { w: 3.8, ink: PAL.ink, alpha: 0.92, progress: drawProg(L, 0.82, 0.24), seed: 418 });
      baimiaoStroke(ctx, GEO.footBand, { w: 1.5, ink: PAL.pale, alpha: 0.52, progress: drawProg(L, 0.86, 0.22), dry: false, seed: 419 });
      if (L >= 0.84) {
        GEO.petals.forEach((pt, idx) => {
          const p = drawProg(L, 0.84 + idx * 0.018, 0.28);
          if (p > 0) baimiaoStroke(ctx, pt, { w: idx % 3 === 2 ? 1.05 : 1.5, ink: PAL.pale, alpha: idx % 3 === 2 ? 0.34 : 0.48, progress: p, dry: false, tipDot: false, seed: 420 + idx });
        });
      }
    }

    // 4) 1.0 s 拍组：汤面线 + 清汤淡赭染 + 水纹
    if (L >= 0.98) {
      drawBrothWash(ctx, smooth(inv(1.06, 1.55, L)));
      baimiaoStroke(ctx, GEO.brothLine, { w: 2.2, ink: PAL.pale, alpha: 0.62, progress: drawProg(L, 1.00, 0.36), dry: false, seed: 430 });
      baimiaoStroke(ctx, GEO.brothFront, { w: 1.8, ink: PAL.pale, alpha: 0.46, progress: drawProg(L, 1.04, 0.38), dry: false, seed: 431 });
      GEO.ripples.forEach((rp, i) => {
        const p = drawProg(L, 1.12 + i * 0.09, 0.32);
        if (p > 0) baimiaoStroke(ctx, rp, { w: 1.45, ink: PAL.pale, alpha: 0.48, progress: p, dry: false, tipDot: false, seed: 432 + i });
      });
    }

    // 5) 1.5 s 拍组：羊肉片（带肥瘦纹 + 极淡赭石点染）
    if (L >= 1.48) {
      GEO.mutton.forEach((m, i) => {
        const t0 = 1.50 + i * 0.10;
        const pOut = drawProg(L, t0, 0.34);
        if (pOut <= 0) return;
        const washA = smooth(inv(t0 + 0.14, t0 + 0.38, L));
        if (washA > 0.01) {
          ctx.save();
          polyPath(ctx, m.outline, true);
          ctx.fillStyle = rgba(cOCHRE, 0.16 * washA);
          ctx.fill();
          ctx.restore();
        }
        baimiaoStroke(ctx, m.outline, { w: 2.7, ink: PAL.ink, alpha: 0.88, progress: pOut, dry: true, dryLevel: 0.14, bristles: 5, seed: 440 + i * 5 });
        const pVein = drawProg(L, t0 + 0.14, 0.28);
        if (pVein > 0) {
          m.veins.forEach((v, vi) => {
            baimiaoStroke(ctx, v, { w: 1.3, ink: PAL.pale, alpha: 0.66, progress: pVein, dry: false, tipDot: false, seed: 441 + i * 5 + vi });
          });
        }
      });
    }

    // 6) 2.0 s 拍组：宽面（双平行线勾边 + 极淡赭石）
    if (L >= 1.98) {
      GEO.noodles.forEach((nd, i) => {
        const t0 = 2.00 + i * 0.09;
        const p = drawProg(L, t0, 0.36);
        if (p <= 0) return;
        const fillA = smooth(inv(t0 + 0.10, t0 + 0.34, L));
        if (fillA > 0.01) {
          ctx.save();
          polyPath(ctx, nd.poly, true);
          ctx.fillStyle = rgba(cOCHRE, 0.14 * fillA);
          ctx.fill();
          ctx.restore();
        }
        baimiaoStroke(ctx, nd.L, { w: 2.6, ink: PAL.ink, alpha: 0.90, progress: p, dry: false, seed: 460 + i * 3 });
        baimiaoStroke(ctx, nd.R, { w: 2.4, ink: PAL.ink, alpha: 0.86, progress: p, dry: false, seed: 461 + i * 3 });
        if (p > 0.25) {
          baimiaoStroke(ctx, nd.spine, { w: 0.95, ink: PAL.pale, alpha: 0.28, progress: p, dry: false, tipDot: false, seed: 462 + i * 3 });
        }
      });
    }

    // 7) 2.2 s：香菜、葱花、辣椒点线
    if (L >= 2.20) {
      GEO.chilies.forEach((ch, i) => {
        const p = drawProg(L, 2.22 + i * 0.10, 0.28);
        if (p <= 0) return;
        const fa = smooth(inv(2.30 + i * 0.10, 2.52 + i * 0.10, L));
        if (fa > 0.01) {
          ctx.save();
          polyPath(ctx, [...ch.body, ...ch.back.slice().reverse()], true);
          ctx.fillStyle = rgba(cSEAL, 0.24 * fa);
          ctx.fill();
          ctx.restore();
        }
        baimiaoStroke(ctx, ch.body, { w: 2.2, ink: PAL.ink, alpha: 0.88, progress: p, dry: false, tipDot: false, seed: 480 + i * 3 });
        baimiaoStroke(ctx, ch.back, { w: 2.0, ink: PAL.ink, alpha: 0.82, progress: p, dry: false, tipDot: false, seed: 481 + i * 3 });
        baimiaoStroke(ctx, ch.stem, { w: 1.6, ink: PAL.ink, alpha: 0.85, progress: p, dry: false, tipDot: false, seed: 482 + i * 3 });
      });
      GEO.cilantro.forEach((ci, i) => {
        const p = drawProg(L, 2.28 + i * 0.12, 0.30);
        if (p <= 0) return;
        baimiaoStroke(ctx, ci.stem, { w: 1.7, ink: PAL.ink, alpha: 0.84, progress: p, dry: false, tipDot: false, seed: 490 + i * 4 });
        const lp = drawProg(L, 2.38 + i * 0.12, 0.24);
        if (lp > 0) {
          ci.leaves.forEach((lf, li) => {
            baimiaoStroke(ctx, lf, { w: 1.6, ink: PAL.ink, alpha: 0.82, progress: lp, dry: false, tipDot: false, seed: 491 + i * 4 + li });
          });
        }
      });
      const sp = smooth(inv(2.32, 2.65, L));
      if (sp > 0.01) {
        ctx.save();
        ctx.strokeStyle = rgba(cINK, 0.74 * sp);
        ctx.lineWidth = 1.45;
        for (const [sx, sy, rx, ry, rot] of GEO.scallions) {
          ctx.beginPath(); ctx.ellipse(sx, sy, rx * sp, ry * sp, rot, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(sx, sy, rx * 0.45 * sp, ry * 0.45 * sp, rot, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 8) 白描热气与挑面涟漪
    drawBaimiaoSteam(ctx, c.t, smooth(inv(2.05, 2.75, L)));
    drawDropsAndRipples(ctx, L);

    // 9) 后筷
    const ch = chopstickGeom(L);
    drawSingleChopstick(ctx, ch.back, ch.alpha, false);
  },

  shapeRibbon(rib, c) {
    const L = clamp(c.local, 0, 6);
    const n = rib.pts.length;
    const base = rib.pts;

    const toLift = smooth(inv(2.68, 3.04, L));
    const toFloat = smooth(inv(4.02, 4.88, L));
    const liftWeight = toLift * (1 - toFloat);

    // 吴带当风：4.0–5.35s 轻盈飘动，5.35s 前自然衰减为 0 与 rig 无缝衔接
    const windEnv = smooth(inv(3.92, 4.35, L)) * (1 - smooth(inv(4.92, 5.40, L)));
    const lifted = liftWeight > 0.001 ? liftedNoodleCurve(L, n) : null;

    const pts = new Array(n);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      let x = base[i][0], y = base[i][1];
      if (windEnv > 0.001) {
        const wave = Math.sin(u * 7.8 - L * 5.0) * 19 + Math.cos(u * 3.8 - L * 2.6) * 9;
        const env = Math.sin(Math.PI * u);
        y += wave * env * windEnv;
        x += Math.cos(u * 5.5 - L * 4.2) * 5 * env * windEnv;
      }
      if (lifted) {
        x = lerp(x, lifted[i][0], liftWeight);
        y = lerp(y, lifted[i][1], liftWeight);
      }
      pts[i] = [x, y];
    }

    const widePhase = smooth(inv(2.52, 3.04, L)) * (1 - smooth(inv(5.25, 5.85, L)));
    const w = lerp(6.2, 30.0, widePhase);
    return { pts, w, widePhase, windEnv, liftWeight };
  },

  drawRibbon(g, rib, c) {
    if (!rib.visible || rib.pts.length < 2) return;
    const ctx = g.drawingContext;
    const L = clamp(c.local, 0, 6);
    const pts = rib.pts;
    const n = pts.length;
    const widePhase = rib.widePhase ?? smooth(inv(2.52, 3.04, L));
    const windEnv = rib.windEnv ?? 0;

    // A) 0–2.4s 莼菜条纯墨线阶段：0–0.8s 承接上格白线化为墨线，随后清雅收笔入碗（避免悬空死环）
    if (widePhase < 0.98) {
      const lineAlpha = 1 - smooth(inv(1.45, 2.35, L));
      if (lineAlpha > 0.01) {
        // 仅取靠近笔头的后半段优雅游丝，随落笔渐收
        const startIdx = Math.floor(lerp(0, n * 0.48, smooth(inv(0.55, 1.85, L))));
        const activePts = pts.slice(startIdx);
        if (activePts.length >= 2) {
          baimiaoStroke(ctx, activePts, {
            w: lerp(5.0, 6.2, smooth(inv(0, 0.8, L))),
            ink: PAL.ink,
            alpha: 0.92 * lineAlpha,
            dry: true,
            dryLevel: 0.14,
            bristles: 6,
            seed: 404,
            tipDot: false,
            pressure: (u) => (0.55 + 0.55 * Math.sin(u * Math.PI)) * (0.90 + 0.14 * Math.sin(u * 8)),
          });
        }
      }
    }

    // B) 2.5–6.0s 宽薄面带（双平行墨线勾边 + 极淡赭石点染 + 飘带翻折）
    if (widePhase > 0.01) {
      const wBase = Math.max(8, rib.w);
      const widthAt = (u) => {
        const taper = Math.min(1, u * 10 + 0.25, (1 - u) * 8 + 0.35);
        const twist = 1 - windEnv * 0.34 * Math.pow(Math.sin(u * 4.2 - L * 1.9), 2);
        return wBase * taper * twist;
      };
      const Lp = [], Rp = [];
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
        let dx = b[0] - a[0], dy = b[1] - a[1];
        const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
        const hw = widthAt(i / (n - 1)) * 0.5;
        Lp.push([pts[i][0] - dy * hw, pts[i][1] + dx * hw]);
        Rp.push([pts[i][0] + dy * hw, pts[i][1] - dx * hw]);
      }

      ctx.save();
      ctx.globalAlpha *= widePhase;

      const poly = [...Lp, ...Rp.slice().reverse()];
      polyPath(ctx, poly, true);
      ctx.fillStyle = 'rgba(243,234,215,0.86)';
      ctx.fill();
      ctx.fillStyle = rgba(cOCHRE, 0.19);
      ctx.fill();

      // 细折光中线
      ctx.strokeStyle = rgba(cPALE, 0.30);
      ctx.lineWidth = 0.9;
      polyPath(ctx, pts);
      ctx.stroke();

      // 双平行莼菜条墨线勾边
      const edgePress = (u) => 0.74 + 0.34 * Math.sin(u * Math.PI * 1.3 + 0.4);
      baimiaoStroke(ctx, Lp, { w: 2.6, ink: PAL.ink, alpha: 0.94, dry: true, dryLevel: 0.12, bristles: 4, seed: 471, tipDot: false, pressure: edgePress });
      baimiaoStroke(ctx, Rp, { w: 2.3, ink: PAL.ink, alpha: 0.88, dry: true, dryLevel: 0.14, bristles: 4, seed: 472, tipDot: false, pressure: edgePress });

      if (windEnv > 0.05) {
        dryStroke(ctx, pts.slice(Math.floor(n * 0.55)), {
          w: wBase * 0.72, ink: PAL.pale, dry: 0.78, bristles: 5, seed: 475, alpha: 0.17 * windEnv, taper: true,
        });
      }
      ctx.restore();
    }
  },

  drawFront(g, c) {
    const ctx = g.drawingContext;
    const L = clamp(c.local, -0.3, 6.3);
    const ch = chopstickGeom(L);
    drawSingleChopstick(ctx, ch.front, ch.alpha, true);
  },
};
