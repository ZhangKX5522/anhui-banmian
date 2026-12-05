// s06 市井界画（Song Urban Ruled-Line Painting）· 石家庄板面街市与穿门碗口匹配转场
// 0–1.5s：宋代界画石家庄街市，面带化为木构檐口界尺直线；
// 1.5–2.5s：镜头推进穿过「板面」店门进入店内；
// 2.5–4.0s：前景清汤羊肉板面碗向左滑出，碗口椭圆与后景灶台碗精确重合（match cut），3.0 强拍一勺浓香牛肉浇头落碗；
// 4.0–6.0s：面带化为碗中宽面向右抽出，交接至第 07 格 H6=(1250,600)。
import { VIEW, rgba, ribbonPolygon, polyPath } from '../kit/kit.js';
import { clamp, smooth, inv, lerp, easeInOut } from '../beat/beat.js';
import {
  PAL, BG_Y0, BG_H, RIM, DOOR, cINK, cINKD, cZHU,
  streetLayer, interiorLayer, drawShopBanner, drawStreetFigures,
  drawBeefBowlBack, drawBeefBowlFrontRim, drawMuttonBowlForeground,
  drawBeefLadleAndPour, drawJiehuaSteam,
} from './lib/s06_jiehua_arch.js';

function doorProgress(L) {
  return easeInOut(clamp((L - 1.45) / 0.96));
}

function bowlState(L) {
  const dp = doorProgress(L);
  // 2.46–3.16s 前景羊肉碗平滑向左完全滑出 1920 视窗外（清除左延展区 -389），露出锁定在同一碗口 RIM 的后景牛肉碗！
  const slideU = easeInOut(clamp((L - 2.46) / 0.70));
  const slideX = -1260 * slideU;
  // 3.00s 强拍牛肉浇头精准落碗（2.86s 起浸润，3.00s 整已红油浓郁、牛肉浮现，3.24s 满碗丰盈）
  const pourAmt = smooth(clamp((L - 2.84) / 0.34));
  const matchHint = smooth(inv(2.46, 2.60, L)) * (1 - smooth(inv(2.86, 3.02, L)));
  return { dp, slideU, slideX, pourAmt, matchHint };
}

// 0.4–1.55s：沿主铺一楼平座大梁（y=372）铺成笔直界尺直线
function ruledEavePts(rib, n) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    pts.push([lerp(785, 218, u), 372]);
  }
  return pts;
}

// 2.2–4.0s：蜷卧于后景碗 RIM 中的宽面
function bowlNoodlePts(n, L) {
  const shake = L >= 2.98 && L < 3.42 ? Math.sin((L - 2.98) * 32) * 3.8 * (1 - (L - 2.98) / 0.44) : 0;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const x = RIM.cx - 115 + u * 238;
    const y = RIM.cy + 10 + Math.sin(u * Math.PI * 2.2 - 0.4) * 16 + shake * Math.sin(u * Math.PI);
    pts.push([x, y]);
  }
  return pts;
}

// 4.0–5.35s：从碗中平滑向右抽出（尾端稳在碗内，头端直追 rig.head.p，彻底消除任何竖向翘尾）
function pullRightPts(rib, n, L) {
  const head = rib.head.p;
  const p0 = [RIM.cx - 56, RIM.cy + 12];
  const p1 = [lerp(RIM.cx + 45, RIM.cx + 125, clamp((L - 4.0) / 1.2)), RIM.cy - 4];
  const p2 = [lerp(RIM.cx + 150, head[0] - 120, 0.55), lerp(RIM.cy + 34, head[1] + 22, 0.6)];
  const pts = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), m = 1 - u;
    const x = m * m * m * p0[0] + 3 * m * m * u * p1[0] + 3 * m * u * u * p2[0] + u * u * u * head[0];
    const y = m * m * m * p0[1] + 3 * m * m * u * p1[1] + 3 * m * u * u * p2[1] + u * u * u * head[1];
    pts.push([x, y]);
  }
  return pts;
}

export default {
  id: 's06_jiehua',

  camera(c) {
    const L = c.local;
    if (L <= 0.3 || L >= 5.7) return { zoom: 1, cx: 500, cy: 500 };
    const pushIn = smooth(inv(0.35, 2.38, L));
    const relax = smooth(inv(2.55, 5.65, L));
    const kick = L >= 2.98 && L < 3.48 ? 0.020 * Math.exp(-(L - 2.98) / 0.14) : 0;
    const zoom = 1 + 0.22 * pushIn * (1 - relax) + kick;
    const cy = lerp(500, 524, pushIn * (1 - relax));
    return { zoom, cx: 500, cy };
  },

  draw(g, c) {
    const ctx = g.drawingContext;
    const L = clamp(c.local, -0.3, 6.3);
    const { dp, pourAmt, matchHint } = bowlState(L);

    // 1) 室内层（穿门推进时透过门洞渐大直至全屏）
    if (dp > 0.01) {
      const intScale = lerp(0.56, 1.0, smooth(clamp((dp - 0.05) / 0.90)));
      ctx.save();
      ctx.translate(DOOR.cx, DOOR.cy);
      ctx.scale(intScale, intScale);
      ctx.translate(-DOOR.cx, -DOOR.cy);

      ctx.drawImage(interiorLayer(), VIEW.x0, BG_Y0, VIEW.x1 - VIEW.x0, BG_H);
      drawJiehuaSteam(ctx, c.t, [[893, 534, 185], [RIM.cx - 10, RIM.cy - 12, 150]], 0.95);
      drawBeefBowlBack(ctx, pourAmt, c.t);

      if (matchHint > 0.01) {
        ctx.save();
        ctx.strokeStyle = rgba(cINKD, 0.34 * matchHint);
        ctx.lineWidth = 1.4;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.ellipse(RIM.cx, RIM.cy, RIM.rx + 4, RIM.ry + 3, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // 2) 室外宋代界画街市（穿门时以大门洞口为中心向外透视放大）
    if (dp < 0.995) {
      const extScale = lerp(1.0, 4.4, Math.pow(dp, 1.45));
      const extAlpha = 1 - smooth(clamp((dp - 0.72) / 0.28));
      if (extAlpha > 0.005) {
        ctx.save();
        ctx.globalAlpha *= extAlpha;
        ctx.translate(DOOR.cx, DOOR.cy);
        ctx.scale(extScale, extScale);
        ctx.translate(-DOOR.cx, -DOOR.cy);

        if (dp < 0.35) {
          ctx.fillStyle = '#473321';
          ctx.fillRect(DOOR.x - 2, DOOR.y - 2, DOOR.w + 4, DOOR.h + 4);
          const warm = ctx.createRadialGradient(DOOR.cx, DOOR.cy + 10, 12, DOOR.cx, DOOR.cy, 150);
          warm.addColorStop(0, 'rgba(226,188,126,0.45)');
          warm.addColorStop(1, 'rgba(58,38,22,0.85)');
          ctx.fillStyle = warm;
          ctx.fillRect(DOOR.x, DOOR.y, DOOR.w, DOOR.h);
        }

        ctx.drawImage(streetLayer(), VIEW.x0, BG_Y0, VIEW.x1 - VIEW.x0, BG_H);
        drawShopBanner(ctx, c.t);
        drawStreetFigures(ctx, L, c.t);
        ctx.restore();
      }
    }
  },

  shapeRibbon(rib, c) {
    const L = clamp(c.local, 0, 6);
    const n = rib.pts.length;
    const base = rib.pts;

    // 1) 0.4–1.65s：界尺直线贴合屋檐大梁
    const wRuled = smooth(inv(0.20, 0.72, L)) * (1 - smooth(inv(1.48, 1.95, L)));
    // 2) 1.95–4.02s：蜷卧于后景碗中（穿门 1.85–2.45s 期间由前景羊肉碗遮挡，无杂乱悬空环）
    const wBowl = smooth(inv(1.75, 2.25, L)) * (1 - smooth(inv(3.98, 4.48, L)));
    // 3) 4.02–5.35s：从碗中平滑向右抽出（5.35s 前自然回落至已水平的 rig 轨迹，0.6s edgeOut 零跳变）
    const wPull = smooth(inv(3.98, 4.48, L)) * (1 - smooth(inv(5.00, 5.45, L)));

    const ruledPts = wRuled > 0.001 ? ruledEavePts(rib, n) : null;
    const bowlPts = wBowl > 0.001 ? bowlNoodlePts(n, L) : null;
    const pullPts = wPull > 0.001 ? pullRightPts(rib, n, L) : null;

    const pts = new Array(n);
    for (let i = 0; i < n; i++) {
      let x = base[i][0], y = base[i][1];
      if (ruledPts) { x = lerp(x, ruledPts[i][0], wRuled); y = lerp(y, ruledPts[i][1], wRuled); }
      if (bowlPts) { x = lerp(x, bowlPts[i][0], wBowl); y = lerp(y, bowlPts[i][1], wBowl); }
      if (pullPts) { x = lerp(x, pullPts[i][0], wPull); y = lerp(y, pullPts[i][1], wPull); }
      pts[i] = [x, y];
    }

    const noodlePhase = smooth(inv(1.90, 2.38, L));
    const w = lerp(10.5, 25.5, noodlePhase);
    return { pts, w, wRuled, noodlePhase };
  },

  drawRibbon(g, rib, c) {
    if (!rib.visible || rib.pts.length < 2) return;
    const ctx = g.drawingContext;
    const L = clamp(c.local, 0, 6);
    const pts = rib.pts;
    const n = pts.length;
    const noodlePhase = rib.noodlePhase ?? smooth(inv(1.90, 2.38, L));
    const pourAmt = smooth(clamp((L - 2.84) / 0.34));

    // A) 0–1.95s 宋代界画「界尺直线」（醒目暖金赭界尺直线 + 双细墨边，贴合木构大梁，穿门时随室外立面隐退）
    const eaveFade = 1 - smooth(inv(1.48, 1.92, L));
    if (eaveFade > 0.01) {
      const w = Math.max(7.5, rib.w);
      const poly = ribbonPolygon(pts, (u) => w * (0.72 + 0.28 * Math.min(1, u * 6, (1 - u) * 6 + 0.3)));
      ctx.save();
      ctx.globalAlpha *= eaveFade;
      polyPath(ctx, poly, true);
      ctx.fillStyle = '#e5c470';
      ctx.fill();
      ctx.strokeStyle = PAL.inkD;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,246,214,0.65)';
      ctx.lineWidth = 1.4;
      polyPath(ctx, pts);
      ctx.stroke();
      ctx.restore();
    }

    // B) 2.25–6.0s 碗中与向右抽出的宽板面（淡黄白 #efe2b8，细墨勾边，3.0s 后染温润红油光）
    const noodleVis = smooth(inv(2.22, 2.52, L));
    if (noodleVis > 0.01) {
      const wBase = Math.max(12, rib.w);
      const Lp = [], Rp = [];
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
        let dx = b[0] - a[0], dy = b[1] - a[1];
        const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
        const u = i / (n - 1);
        const taper = Math.min(1, u * 10 + 0.25, (1 - u) * 10 + 0.4);
        const pullTwist = 1 - smooth(inv(4.0, 4.6, L)) * 0.18 * Math.pow(Math.sin(u * 5.0 - L * 2.2), 2);
        const hw = wBase * taper * pullTwist * 0.5;
        Lp.push([pts[i][0] - dy * hw, pts[i][1] + dx * hw]);
        Rp.push([pts[i][0] + dy * hw, pts[i][1] - dx * hw]);
      }
      ctx.save();
      ctx.globalAlpha *= noodleVis;
      const poly = [...Lp, ...Rp.slice().reverse()];
      polyPath(ctx, poly, true);
      ctx.fillStyle = PAL.noodle;
      ctx.fill();
      if (pourAmt > 0.01) {
        ctx.fillStyle = rgba(cZHU, 0.24 * pourAmt);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,250,235,0.52)';
      ctx.lineWidth = 2.0;
      polyPath(ctx, pts);
      ctx.stroke();
      ctx.strokeStyle = PAL.inkD;
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      polyPath(ctx, Lp); ctx.stroke();
      polyPath(ctx, Rp); ctx.stroke();
      ctx.restore();
    }
  },

  drawFront(g, c) {
    const ctx = g.drawingContext;
    const L = clamp(c.local, -0.3, 6.3);
    const { dp, slideX } = bowlState(L);

    if (dp > 0.01) {
      const intScale = lerp(0.56, 1.0, smooth(clamp((dp - 0.05) / 0.90)));
      const frontAlpha = smooth(clamp((dp - 0.12) / 0.45));
      ctx.save();
      ctx.translate(DOOR.cx, DOOR.cy);
      ctx.scale(intScale, intScale);
      ctx.translate(-DOOR.cx, -DOOR.cy);

      const rightLift = smooth(inv(3.95, 4.45, L));
      drawBeefBowlFrontRim(ctx, rightLift);
      drawBeefLadleAndPour(ctx, L);
      drawMuttonBowlForeground(ctx, slideX, frontAlpha);
      ctx.restore();
    }
  },
};
