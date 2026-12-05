// s04 唐代白描：私有绘图与几何库（莼菜条提按线、落笔动画、唐风莲瓣碗、羊肉片、宽面、香菜辣椒、题款与印）。
// 全部确定性，无 Math.random；宣纸底与静态细节高效缓存。
import { VIEW, LS, BLEED_X, rng, hex, rgba, vnoise, cached, makeCanvas, ribbonPolygon, polyPath, FONTS } from '../../kit/kit.js';
import { drawPaper, dryStroke, wash, seal } from '../../kit/ink.js';
import { clamp, smooth, lerp } from '../../beat/beat.js';

export const PAL = {
  ink: '#1f1a17',
  pale: '#6e665f',
  paper: '#efe6d2',
  ochre: '#c9a27a',
  seal: '#b3261e',
};
const cINK = hex(PAL.ink), cPALE = hex(PAL.pale), cOCHRE = hex(PAL.ochre), cSEAL = hex(PAL.seal);

// ---------- 缓存宣纸底（含极微古卷接缝与清雅气息） ----------
export function xuanGround() {
  return cached('s04:xuan-bg-v2', () => {
    const Y0 = -60, YH = 1120;
    const W = 1920, H = Math.ceil(YH * LS);
    const cv = makeCanvas(W, H), ctx = cv.getContext('2d');
    ctx.setTransform(LS, 0, 0, LS, BLEED_X * LS, -Y0 * LS);
    ctx.fillStyle = PAL.paper;
    ctx.fillRect(VIEW.x0 - 10, Y0, VIEW.x1 - VIEW.x0 + 20, YH);
    drawPaper(ctx, 'xuan', 0, 4);
    // 宣纸温润呼吸（中心清朗留白，四周极淡暖赭晕）
    const grd = ctx.createRadialGradient(480, 490, 140, 500, 500, 960);
    grd.addColorStop(0, 'rgba(255,251,240,0.18)');
    grd.addColorStop(0.65, 'rgba(239,230,210,0.0)');
    grd.addColorStop(1, 'rgba(176,148,112,0.16)');
    ctx.fillStyle = grd;
    ctx.fillRect(VIEW.x0 - 10, Y0, VIEW.x1 - VIEW.x0 + 20, YH);
    // 手卷纸幅极淡竖向接缝
    ctx.strokeStyle = 'rgba(155,134,104,0.09)';
    ctx.lineWidth = 1.2;
    for (const sx of [-115, 1115]) {
      ctx.beginPath(); ctx.moveTo(sx, Y0); ctx.lineTo(sx, Y0 + YH); ctx.stroke();
    }
    // 极细宣纸桑皮纤维丝
    const r = rng(4041);
    ctx.strokeStyle = 'rgba(165,146,118,0.12)';
    ctx.lineWidth = 0.65;
    for (let i = 0; i < 75; i++) {
      const x = VIEW.x0 + r() * (VIEW.x1 - VIEW.x0);
      const y = r() * 1000;
      const len = 8 + r() * 26, a = r() * Math.PI;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + (r() - 0.5) * 4, y + Math.sin(a) * len * 0.5 + (r() - 0.5) * 4, x + Math.cos(a) * len, y + Math.sin(a) * len);
      ctx.stroke();
    }
    return cv;
  });
}
export const BG_Y0 = -60, BG_H = 1120;

// ---------- 曲线采样工具 ----------
export function cubicPts(p0, p1, p2, p3, n = 32) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, m = 1 - u;
    const x = m * m * m * p0[0] + 3 * m * m * u * p1[0] + 3 * m * u * u * p2[0] + u * u * u * p3[0];
    const y = m * m * m * p0[1] + 3 * m * m * u * p1[1] + 3 * m * u * u * p2[1] + u * u * u * p3[1];
    out.push([x, y]);
  }
  return out;
}
export function quadPts(p0, p1, p2, n = 22) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, m = 1 - u;
    out.push([m * m * p0[0] + 2 * m * u * p1[0] + u * u * p2[0], m * m * p0[1] + 2 * m * u * p1[1] + u * u * p2[1]]);
  }
  return out;
}
export function arcPts(cx, cy, rx, ry, a0, a1, n = 44) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * (i / n);
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
}

/** 按弧长精确截断折线（供 60fps 丝滑落笔动画使用） */
export function sliceByProgress(pts, progress) {
  const prog = clamp(progress, 0, 1);
  if (prog <= 0.001 || pts.length < 2) return [];
  if (prog >= 0.999) return pts;
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const target = cum[cum.length - 1] * prog;
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    if (cum[i] < target) {
      out.push(pts[i]);
    } else {
      const seg = cum[i] - cum[i - 1] || 1;
      const u = (target - cum[i - 1]) / seg;
      out.push([lerp(pts[i - 1][0], pts[i][0], u), lerp(pts[i - 1][1], pts[i][1], u)]);
      break;
    }
  }
  return out;
}

/**
 * 唐代白描「莼菜条」提按笔触：
 * 清丽工致、起收有锋、行笔有提按粗细变化，叠加细微狼毫飞白（dryStroke）。
 */
export function baimiaoStroke(ctx, pts, opts = {}) {
  const prog = clamp(opts.progress ?? 1, 0, 1);
  if (prog <= 0.002 || !pts || pts.length < 2) return;
  const sub = sliceByProgress(pts, prog);
  if (sub.length < 2) return;
  const w = opts.w ?? 3.8;
  const ink = opts.ink ?? PAL.ink;
  const alpha = opts.alpha ?? 0.92;
  const seed = opts.seed ?? 11;
  const pressure = opts.pressure ?? ((u) => {
    const entry = Math.min(1, 0.36 + u * 5.2);
    const exit = Math.min(1, 0.28 + (1 - u) * 4.6);
    const swell = 0.82 + 0.34 * Math.sin(u * Math.PI) + 0.11 * Math.sin(u * Math.PI * 2.5 + seed);
    return entry * exit * swell;
  });

  const poly = ribbonPolygon(sub, (u) => {
    const ug = u * prog;
    const jitter = 1 + 0.06 * (vnoise(ug * 8, seed * 0.7, seed) - 0.5);
    return Math.max(0.6, w * pressure(ug) * jitter);
  });
  ctx.save();
  polyPath(ctx, poly, true);
  ctx.fillStyle = rgba(hex(ink), alpha);
  ctx.fill();
  ctx.restore();

  if (opts.dry !== false) {
    dryStroke(ctx, pts, {
      w: w * 1.05,
      ink,
      dry: opts.dryLevel ?? 0.16,
      bristles: opts.bristles ?? 6,
      seed,
      alpha: alpha * 0.38,
      taper: true,
      pressure,
      progress: prog,
    });
  }

  if (prog > 0.03 && prog < 0.97 && opts.tipDot !== false) {
    const tip = sub[sub.length - 1];
    ctx.save();
    ctx.fillStyle = rgba(hex(ink), alpha * 0.52);
    ctx.beginPath();
    ctx.arc(tip[0], tip[1], Math.max(1.2, w * 0.44), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ---------- 预计算唐代白描太和羊肉板面几何（放大居中构图，更显馆藏器物气度） ----------
export const BOWL = { cx: 470, cy: 550, rx: 256, ry: 74 };

export const GEO = (() => {
  const { cx, cy, rx, ry } = BOWL;
  // 1) 碗（0.5s 拍组）：后沿、前沿、内唇细线、外腹深弧、圈足、重瓣莲纹、极简案面线
  const rimBack = arcPts(cx, cy, rx, ry, Math.PI * 1.01, Math.PI * 1.99, 48);
  const rimFront = arcPts(cx, cy, rx, ry, -0.01, Math.PI + 0.01, 52);
  const rimInner = arcPts(cx, cy + 2, rx - 10, ry - 5.5, 0.06, Math.PI - 0.06, 44);
  const bellyL = cubicPts([cx - rx + 2, cy + 4], [cx - rx + 20, cy + 140], [cx - 154, cy + 194], [cx - 98, cy + 204], 36);
  const bellyR = cubicPts([cx + rx - 2, cy + 4], [cx + rx - 20, cy + 140], [cx + 154, cy + 194], [cx + 98, cy + 204], 36);
  const bellyBottom = quadPts([cx - 98, cy + 204], [cx, cy + 221], [cx + 98, cy + 204], 24);
  const footL = cubicPts([cx - 102, cy + 202], [cx - 108, cy + 224], [cx - 106, cy + 236], [cx - 96, cy + 240], 14);
  const footR = cubicPts([cx + 102, cy + 202], [cx + 108, cy + 224], [cx + 106, cy + 236], [cx + 96, cy + 240], 14);
  const footBase = quadPts([cx - 98, cy + 239], [cx, cy + 258], [cx + 98, cy + 239], 24);
  const footBand = quadPts([cx - 103, cy + 224], [cx, cy + 240], [cx + 103, cy + 224], 22);
  // 唐代邢窑/越窑双线莲瓣阴刻纹（外瓣 + 内蕊）
  const petals = [];
  for (let k = -2; k <= 2; k++) {
    const px = cx + k * 74;
    const topY = cy + 98 + Math.abs(k) * 9;
    const botY = cy + 198 - Math.abs(k) * 7;
    const w = 35 - Math.abs(k) * 2.2;
    petals.push(cubicPts([px - w, botY], [px - w * 1.15, (topY + botY) * 0.52], [px - w * 0.45, topY + 7], [px, topY], 16));
    petals.push(cubicPts([px, topY], [px + w * 0.45, topY + 7], [px + w * 1.15, (topY + botY) * 0.52], [px + w, botY], 16));
    // 莲瓣内细脉
    petals.push(quadPts([px, topY + 14], [px + (k < 0 ? -3 : 3), (topY + botY) * 0.58], [px, botY - 8], 10));
  }
  // 极简案面暗示线
  const tableL = [[cx - 430, cy + 244], [cx - 255, cy + 241], [cx - 130, cy + 243]];
  const tableR = [[cx + 130, cy + 243], [cx + 280, cy + 241], [cx + 455, cy + 245]];

  // 2) 汤面线（1.0s 拍组）
  const brothLine = arcPts(cx, cy + 12, rx - 16, ry - 12, Math.PI * 1.05, Math.PI * 1.95, 40);
  const brothFront = arcPts(cx, cy + 12, rx - 16, ry - 12, 0.08, Math.PI - 0.08, 40);
  const ripples = [
    arcPts(cx - 64, cy + 20, 102, 24, Math.PI * 0.12, Math.PI * 0.85, 22),
    arcPts(cx + 76, cy + 15, 86, 21, Math.PI * 0.18, Math.PI * 0.88, 20),
    arcPts(cx + 8, cy + 40, 130, 24, Math.PI * 0.15, Math.PI * 0.82, 24),
  ];

  // 3) 羊肉片（1.5s 拍组）：4 片带卷边与肥瘦纹的太和薄切羊肉
  function makeMuttonSlice(x, y, sx, sy, rot) {
    const T = (lx, ly) => {
      const ca = Math.cos(rot), sa = Math.sin(rot);
      return [x + (lx * sx * ca - ly * sy * sa), y + (lx * sx * sa + ly * sy * ca)];
    };
    const outline = [
      ...cubicPts(T(-1, 0.12), T(-0.88, -0.78), T(-0.1, -0.96), T(0.48, -0.62), 14),
      ...cubicPts(T(0.48, -0.62), T(0.98, -0.35), T(1.08, 0.32), T(0.65, 0.72), 12).slice(1),
      ...cubicPts(T(0.65, 0.72), T(0.14, 0.98), T(-0.56, 0.84), T(-1, 0.12), 14).slice(1),
    ];
    const veins = [
      cubicPts(T(-0.74, 0.08), T(-0.32, -0.46), T(0.24, -0.44), T(0.70, -0.05), 12),
      cubicPts(T(-0.60, 0.35), T(-0.10, -0.08), T(0.36, -0.04), T(0.76, 0.28), 12),
      cubicPts(T(-0.40, 0.58), T(0.05, 0.34), T(0.38, 0.40), T(0.58, 0.56), 10),
    ];
    return { outline, veins, center: [x, y] };
  }
  const mutton = [
    makeMuttonSlice(cx - 108, cy - 2, 60, 27, -0.22),
    makeMuttonSlice(cx - 30, cy - 14, 65, 28, 0.12),
    makeMuttonSlice(cx - 142, cy + 22, 54, 24, 0.18),
    makeMuttonSlice(cx + 48, cy - 10, 58, 25, -0.14),
  ];

  // 4) 宽面（2.0s 拍组）：4 条宽薄折叠面带
  function makeWideFold(spine, halfW) {
    const L = [], R = [];
    for (let i = 0; i < spine.length; i++) {
      const a = spine[Math.max(0, i - 1)], b = spine[Math.min(spine.length - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1];
      const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const u = i / (spine.length - 1);
      const w = halfW * (0.80 + 0.24 * Math.sin(u * Math.PI));
      L.push([spine[i][0] - dy * w, spine[i][1] + dx * w]);
      R.push([spine[i][0] + dy * w, spine[i][1] - dx * w]);
    }
    return { spine, L, R, poly: [...L, ...R.slice().reverse()] };
  }
  const noodles = [
    makeWideFold(cubicPts([cx - 98, cy + 36], [cx - 32, cy + 8], [cx + 46, cy + 54], [cx + 138, cy + 24], 26), 13.0),
    makeWideFold(cubicPts([cx - 38, cy + 52], [cx + 36, cy + 24], [cx + 110, cy + 56], [cx + 182, cy + 16], 26), 12.2),
    makeWideFold(cubicPts([cx - 152, cy + 42], [cx - 84, cy + 60], [cx - 20, cy + 32], [cx + 52, cy + 52], 24), 11.2),
    makeWideFold(cubicPts([cx + 54, cy + 6], [cx + 122, cy - 8], [cx + 162, cy + 26], [cx + 116, cy + 46], 22), 10.5),
  ];

  // 5) 香菜、葱花、太和干辣椒
  const chilies = [
    {
      body: cubicPts([cx + 128, cy - 14], [cx + 162, cy - 22], [cx + 190, cy - 5], [cx + 202, cy + 14], 16),
      back: cubicPts([cx + 128, cy - 14], [cx + 156, cy - 4], [cx + 182, cy + 5], [cx + 202, cy + 14], 16),
      stem: [[cx + 128, cy - 14], [cx + 116, cy - 21], [cx + 109, cy - 18]],
    },
    {
      body: cubicPts([cx - 186, cy + 8], [cx - 164, cy - 16], [cx - 132, cy - 20], [cx - 116, cy - 11], 16),
      back: cubicPts([cx - 186, cy + 8], [cx - 154, cy - 2], [cx - 130, cy - 4], [cx - 116, cy - 11], 16),
      stem: [[cx - 186, cy + 8], [cx - 196, cy + 14], [cx - 202, cy + 11]],
    },
  ];
  const cilantro = [
    {
      stem: cubicPts([cx - 20, cy + 24], [cx - 6, cy + 13], [cx + 14, cy + 6], [cx + 32, cy - 3], 14),
      leaves: [
        [[cx + 4, cy + 9], [cx - 7, cy - 3], [cx + 7, cy - 8], [cx + 14, cy + 6]],
        [[cx + 22, cy + 2], [cx + 18, cy - 13], [cx + 34, cy - 12], [cx + 31, cy + 1]],
        [[cx + 29, cy - 1], [cx + 43, cy - 9], [cx + 50, cy + 3], [cx + 34, cy + 5]],
      ],
    },
    {
      stem: cubicPts([cx + 85, cy + 38], [cx + 104, cy + 29], [cx + 122, cy + 22], [cx + 138, cy + 17], 12),
      leaves: [
        [[cx + 106, cy + 28], [cx + 99, cy + 15], [cx + 114, cy + 15], [cx + 115, cy + 26]],
        [[cx + 129, cy + 20], [cx + 134, cy + 9], [cx + 148, cy + 13], [cx + 138, cy + 24]],
      ],
    },
  ];
  const scallions = [
    [cx - 62, cy + 18, 8.5, 4.6, 0.2],
    [cx + 18, cy + 28, 7.6, 4.2, -0.3],
    [cx + 70, cy + 13, 8.0, 4.4, 0.15],
    [cx - 92, cy + 40, 7.2, 4.0, -0.15],
    [cx + 142, cy + 34, 7.5, 4.2, 0.35],
  ];

  return {
    rimBack, rimFront, rimInner, bellyL, bellyR, bellyBottom, footL, footR, footBase, footBand,
    petals, tableL, tableR,
    brothLine, brothFront, ripples,
    mutton, noodles, chilies, cilantro, scallions,
  };
})();

// ---------- 碗底微赭阴影 + 碗身淡染 ----------
export function drawBowlBaseWash(ctx, alpha) {
  if (alpha <= 0.005) return;
  const { cx, cy } = BOWL;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const sg = ctx.createRadialGradient(cx, cy + 245, 18, cx, cy + 248, 175);
  sg.addColorStop(0, rgba(cPALE, 0.19));
  sg.addColorStop(0.55, rgba(cPALE, 0.08));
  sg.addColorStop(1, rgba(cPALE, 0));
  ctx.save();
  ctx.translate(cx, cy + 248);
  ctx.scale(1, 0.22);
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.arc(0, 0, 175, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  const bg = ctx.createRadialGradient(cx - 85, cy + 125, 22, cx - 22, cy + 130, 235);
  bg.addColorStop(0, rgba(cOCHRE, 0.10));
  bg.addColorStop(0.7, rgba(cOCHRE, 0.035));
  bg.addColorStop(1, rgba(cOCHRE, 0));
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 122, 235, 108, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawBrothWash(ctx, alpha) {
  if (alpha <= 0.005) return;
  const { cx, cy, rx, ry } = BOWL;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const g = ctx.createRadialGradient(cx - 20, cy + 6, 14, cx, cy + 12, rx - 16);
  g.addColorStop(0, rgba(cOCHRE, 0.18));
  g.addColorStop(0.65, rgba(cOCHRE, 0.12));
  g.addColorStop(1, rgba(cOCHRE, 0.03));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 12, rx - 16, ry - 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------- 右上原创题款与朱印（缓存纹理，落于右上留白清朗处） ----------
function colophonLayer() {
  return cached('s04:colophon-v2', () => {
    const W = 280, H = 260, S = 2;
    const cv = makeCanvas(W * S, H * S), ctx = cv.getContext('2d');
    ctx.scale(S, S);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // 主行（右列）：太和板面
    ctx.font = `600 36px ${FONTS.kai}`;
    ctx.fillStyle = rgba(cINK, 0.90);
    ['太', '和', '板', '面'].forEach((ch, i) => {
      ctx.fillText(ch, 234 + (i % 2 ? 0.6 : -0.5), 34 + i * 42);
    });
    // 次行（中列）：清汤羊肉 宽如衣带
    ctx.font = `22px ${FONTS.kai}`;
    ctx.fillStyle = rgba(cINK, 0.74);
    ['清', '汤', '羊', '肉', '宽', '如', '衣', '带'].forEach((ch, i) => {
      const y = 36 + i * 26 + (i >= 4 ? 10 : 0);
      ctx.fillText(ch, 180 + ((i * 7) % 3 - 1) * 0.5, y);
    });
    // 落款小行（左列）：白描稿
    ctx.font = `18px ${FONTS.kai}`;
    ctx.fillStyle = rgba(cPALE, 0.84);
    ['白', '描', '稿'].forEach((ch, i) => {
      ctx.fillText(ch, 138, 48 + i * 24);
    });
    return cv;
  });
}

function sealLayer() {
  return cached('s04:seal-v2', () => {
    const cv = makeCanvas(96, 96), ctx = cv.getContext('2d');
    ctx.scale(2, 2);
    seal(ctx, 7, 7, 34, '太和', { style: 'white', color: PAL.seal, seed: 404, alpha: 0.92, rot: -0.025 });
    return cv;
  });
}

export function drawColophon(ctx, textAlpha, sealAlpha, sealScale = 1) {
  // 置右上清朗留白处，彻底避让长筷与飘向 H4=(1150,300) 的宽面
  const ox = 852, oy = 36;
  if (textAlpha > 0.005) {
    ctx.save();
    ctx.globalAlpha *= textAlpha;
    ctx.drawImage(colophonLayer(), ox, oy, 280, 260);
    ctx.restore();
  }
  if (sealAlpha > 0.005) {
    const sx = ox + 138, sy = oy + 154;
    ctx.save();
    ctx.globalAlpha *= sealAlpha;
    ctx.translate(sx, sy);
    ctx.scale(sealScale, sealScale);
    ctx.drawImage(sealLayer(), -24, -24, 48, 48);
    ctx.restore();
  }
}

// ---------- 白描清雅水汽 ----------
export function drawBaimiaoSteam(ctx, t, alpha) {
  if (alpha <= 0.01) return;
  const emitters = [
    [BOWL.cx - 105, BOWL.cy - 20, 0.0, 165],
    [BOWL.cx - 12, BOWL.cy - 32, 0.37, 195],
    [BOWL.cx + 108, BOWL.cy - 18, 0.71, 155],
  ];
  ctx.save();
  ctx.lineCap = 'round';
  for (let ei = 0; ei < emitters.length; ei++) {
    const [ex, ey, off, H] = emitters[ei];
    const ph = (t * 0.24 + off) % 1;
    const a = Math.sin(Math.PI * ph) * alpha * 0.34;
    if (a <= 0.01) continue;
    const pts = [];
    for (let i = 0; i <= 22; i++) {
      const u = i / 22;
      const y = ey - (u * 0.65 + ph * 0.45) * H;
      const x = ex + Math.sin(u * 5.2 + t * 1.4 + ei * 2.1) * (10 + 18 * u) + Math.cos(u * 2.5 + ei) * 6;
      pts.push([x, y]);
    }
    const poly = ribbonPolygon(pts, (u) => 2.1 * Math.sin(Math.PI * u) + 0.3);
    polyPath(ctx, poly, true);
    ctx.fillStyle = rgba(cPALE, a);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- 一双修长挺秀的墨线长筷（精致工致，平滑无锯齿） ----------
export function chopstickGeom(L) {
  // 2.30s 入画 → 2.90s 落碗 → 3.00s 踩拍夹起 → 3.92s 挑高 → 4.20s 松开优雅退向右上
  const enter = smooth(clamp((L - 2.30) / 0.56));
  const lift = smooth(clamp((L - 3.00) / 0.88));
  const exit = smooth(clamp((L - 4.18) / 0.78));
  const alpha = smooth(clamp((L - 2.30) / 0.24)) * (1 - smooth(clamp((L - 4.58) / 0.42)));

  let tipX = lerp(750, 505, enter);
  let tipY = lerp(220, 550, enter);
  tipX = lerp(tipX, 555, lift);
  tipY = lerp(tipY, 342, lift);
  tipX = lerp(tipX, 685, exit);
  tipY = lerp(tipY, 195, exit);

  // 夹紧与轻张；筷身更倾昂（-1.02→-0.90 rad），优雅避开右上题款「太和板面」
  const pinch = smooth(clamp((L - 2.94) / 0.09)) * (1 - smooth(clamp((L - 4.12) / 0.22)));
  const tipGap = lerp(24, 9.5, pinch);
  const angle = lerp(-1.02, -0.92, enter) + lift * 0.08 - exit * 0.10;
  const len = 640;

  const cos = Math.cos(angle), sin = Math.sin(angle);
  const nx = -sin, ny = cos;
  // 筷子尾端微收拢（符合执筷人手透视）
  const backTip = [tipX + nx * (tipGap * 0.48), tipY + ny * (tipGap * 0.48)];
  const frontTip = [tipX - nx * (tipGap * 0.52), tipY - ny * (tipGap * 0.52)];
  const backEnd = [backTip[0] + cos * len + nx * 30, backTip[1] + sin * len + ny * 30];
  const frontEnd = [frontTip[0] + cos * len + nx * 2, frontTip[1] + sin * len + ny * 2];
  return { alpha, tip: [tipX, tipY], back: [backTip, backEnd], front: [frontTip, frontEnd], lift, pinch };
}

export function drawSingleChopstick(ctx, seg, alpha, isFront) {
  if (alpha <= 0.005) return;
  const [p0, p1] = seg;
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1], d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d, ny = dx / d;
  const r0 = 2.0, r1 = 5.4; // 筷尖细、筷尾挺秀方圆

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1) 筷身宣纸淡赭留白填充（干净顺滑四边形）
  ctx.beginPath();
  ctx.moveTo(p0[0] - nx * r0, p0[1] - ny * r0);
  ctx.lineTo(p1[0] - nx * r1, p1[1] - ny * r1);
  ctx.lineTo(p1[0] + nx * r1, p1[1] + ny * r1);
  ctx.lineTo(p0[0] + nx * r0, p0[1] + ny * r0);
  ctx.closePath();
  ctx.fillStyle = isFront ? '#f1e9d7' : '#e8dec7';
  ctx.fill();
  // 极淡微赭木纹气韵
  ctx.fillStyle = rgba(cOCHRE, isFront ? 0.14 : 0.10);
  ctx.fill();

  // 2) 双边挺拔工致白描墨线（清晰平滑，无锯齿）
  ctx.strokeStyle = rgba(cINK, isFront ? 0.94 : 0.80);
  ctx.lineWidth = isFront ? 2.1 : 1.7;
  ctx.beginPath();
  ctx.moveTo(p0[0] - nx * r0, p0[1] - ny * r0);
  ctx.lineTo(p1[0] - nx * r1, p1[1] - ny * r1);
  ctx.stroke();

  ctx.strokeStyle = rgba(cINK, isFront ? 0.86 : 0.72);
  ctx.lineWidth = isFront ? 1.7 : 1.4;
  ctx.beginPath();
  ctx.moveTo(p0[0] + nx * r0, p0[1] + ny * r0);
  ctx.lineTo(p1[0] + nx * r1, p1[1] + ny * r1);
  ctx.stroke();

  // 3) 筷身内棱细线（体现八角方筷精致工笔）
  ctx.strokeStyle = rgba(cPALE, 0.42);
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(lerp(p0[0], p1[0], 0.25), lerp(p0[1], p1[1], 0.25));
  ctx.lineTo(lerp(p0[0], p1[0], 0.95), lerp(p0[1], p1[1], 0.95));
  ctx.stroke();

  // 4) 筷尖圆收墨点
  ctx.fillStyle = rgba(cINK, isFront ? 0.92 : 0.78);
  ctx.beginPath();
  ctx.arc(p0[0], p0[1], r0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export { cINK, cPALE, cOCHRE, cSEAL, wash };
