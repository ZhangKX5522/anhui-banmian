// s12 后印象派油画：厚涂短笔触引擎、互补色灶台与双锅底图、静物、离屏确定性缓存。
// 每一笔均为方向性厚涂色块（带亮面高光脊与暗色底边）；钴蓝/群青与铬黄/朱红互补色对比；
// 原创中式板面双锅灶台（左煮面锅接 11 格蒸汽，右大卤锅为主角），绝不复制《星夜》构图。
import { rng, hash2, vnoise, hex, rgba, mix, cached, makeCanvas } from '../../kit/kit.js';

export const PAL = {
  cobalt: '#2b3f6b',
  cobaltDeep: '#1b2849',
  ultramarine: '#3e4f9a',
  violetDark: '#262348',
  slateBlue: '#4d6598',
  chrome: '#f2c14e',
  ochre: '#d99a32',
  cream: '#f7e5b4',
  vermilion: '#e85d2a',
  crimson: '#b52b18',
  brothDeep: '#6a1e14',
  brothDark: '#3f100b',
  beefMid: '#7c2e19',
  beefLight: '#c96828',
  olive: '#6f7a3a',
  oliveLight: '#9cb058',
  ironDark: '#222638',
  ironMid: '#3a425e',
  woodDark: '#5b3019',
  woodMid: '#8a4c25',
  woodLight: '#c8803c',
};

// 世界坐标布局：
// local=0 时左侧煮面锅位于画面偏中左 x=405（大口沸水与蒸腾厚涂蒸汽直接承接 11 格），右侧大卤锅在 x=1140 露出左半；
// 0–1.55s 内容平滑左移 PAN_DIST=600，使大卤锅稳稳移入画面中央 x=540，煮面锅退至左侧延展区 x=-195。
export const PAN_DIST = 600;
export const BOIL_POT_WORLD = { cx: 405, cy: 625, rx: 245, ry: 136 };
export const BRAISE_POT_WORLD = { cx: 1140, cy: 565, rx: 350, ry: 212 };

// 宽幅场景缓存范围（覆盖 shiftX ∈ [-600, 0] 时 VIEW [-389, 1389] 的全部可见区域）
export const SCENE_X0 = -480;
export const SCENE_X1 = 2120;
export const SCENE_Y0 = -60;
export const SCENE_Y1 = 1080;
export const SCENE_W = SCENE_X1 - SCENE_X0; // 2600
export const SCENE_H = SCENE_Y1 - SCENE_Y0; // 1140
const BG_SCALE = 0.85;

export const RGB = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, hex(v)]));

/**
 * 精致厚涂短笔触（用于静态离屏缓存）：微弧色块 + 底缘暗边 + 亮面颜料厚脊。
 */
export function impastoDab(ctx, x, y, len, wid, ang, bodyCol, hiCol, darkCol, alpha = 1, curve = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.globalAlpha *= alpha;
  const hl = len * 0.5;
  const hw = wid * 0.5;
  const r = Math.min(hw * 0.85, hl * 0.55);

  const trace = (ox, oy, sx = 1, sy = 1) => {
    const a = hl * sx, b = hw * sy, c = curve * sx;
    ctx.beginPath();
    ctx.moveTo(-a + r * 0.6 + ox, -b + oy);
    ctx.quadraticCurveTo(ox, -b + c + oy, a - r * 0.6 + ox, -b + oy);
    ctx.quadraticCurveTo(a + ox, -b * 0.5 + oy, a + ox, oy);
    ctx.quadraticCurveTo(a + ox, b * 0.5 + oy, a - r * 0.6 + ox, b + oy);
    ctx.quadraticCurveTo(ox, b + c + oy, -a + r * 0.6 + ox, b + oy);
    ctx.quadraticCurveTo(-a + ox, b * 0.5 + oy, -a + ox, oy);
    ctx.quadraticCurveTo(-a + ox, -b * 0.5 + oy, -a + r * 0.6 + ox, -b + oy);
    ctx.closePath();
  };

  if (darkCol) {
    trace(1.2, 2.0, 1.04, 1.08);
    ctx.fillStyle = darkCol;
    ctx.fill();
  }
  trace(0, 0, 1, 1);
  ctx.fillStyle = bodyCol;
  ctx.fill();

  if (hiCol) {
    ctx.beginPath();
    ctx.moveTo(-hl * 0.68, -hw * 0.34);
    ctx.quadraticCurveTo(0, -hw * 0.54 + curve * 0.8, hl * 0.64, -hw * 0.30);
    ctx.strokeStyle = hiCol;
    ctx.lineWidth = Math.max(1.5, wid * 0.28);
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.restore();
}

/** 逐帧高速厚涂短笔触（方向性圆角厚块 + 暗边 + 顶脊高光，兼顾油画厚度与 ≤30ms 性能） */
export function fastImpasto(ctx, x, y, len, wid, ang, body, hi, dark, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.globalAlpha *= alpha;
  const hl = len * 0.5;
  const hw = wid * 0.5;
  const rad = hw * 0.72;

  if (dark) {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.roundRect(-hl + 1.1, -hw + 2.0, len, wid, rad);
    ctx.fill();
  }
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.roundRect(-hl, -hw, len, wid, rad);
  ctx.fill();
  if (hi) {
    ctx.fillStyle = hi;
    ctx.beginPath();
    ctx.roundRect(-hl * 0.72, -hw * 0.72, len * 0.72, Math.max(1.8, wid * 0.32), hw * 0.32);
    ctx.fill();
  }
  ctx.restore();
}

export function paintTone(baseHex, shift = 0, warmHi = true) {
  const c = hex(baseHex);
  const b = c.map((v) => Math.max(0, Math.min(255, v + shift)));
  const hiTarget = warmHi ? RGB.cream : [210, 226, 255];
  const hi = mix(b, hiTarget, 0.38);
  const dk = mix(b, [14, 14, 28], 0.48);
  return { body: rgba(b, 0.96), hi: rgba(hi, 0.84), dark: rgba(dk, 0.80) };
}

// ---------- 1. 静态厚涂油画背景（钴蓝/群青厨房墙 + 暖铬黄厨灯光晕 + 透视瓷砖灶台 + 静物 + 双铁锅） ----------
export function bgHearthLayer() {
  return cached('s12:hearthBgV2', () => {
    const W = Math.round(SCENE_W * BG_SCALE);
    const H = Math.round(SCENE_H * BG_SCALE);
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');
    const r = rng(1205);

    ctx.fillStyle = PAL.cobaltDeep;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.scale(BG_SCALE, BG_SCALE);
    ctx.translate(-SCENE_X0, -SCENE_Y0);

    const counterY = 398;

    // --- A. 后景蓝紫厨房墙面（y: -60 → 398）：钴蓝/群青与顶灯暖铬黄互补色放射笔触 ---
    const wallG = ctx.createLinearGradient(0, -60, 0, counterY);
    wallG.addColorStop(0, '#1c2a54');
    wallG.addColorStop(0.55, '#2b3f6b');
    wallG.addColorStop(1, '#3b4d92');
    ctx.fillStyle = wallG;
    ctx.fillRect(SCENE_X0, SCENE_Y0, SCENE_W, counterY - SCENE_Y0);

    // 厨房灶台上方的暖光光晕（分别位于煮面锅上方与大卤锅上方，互补色暖黄照亮蓝墙）
    const addGlow = (gx, gy, rad, a) => {
      const g = ctx.createRadialGradient(gx, gy, 15, gx, gy, rad);
      g.addColorStop(0, `rgba(242, 193, 78, ${a})`);
      g.addColorStop(0.42, `rgba(232, 128, 48, ${a * 0.48})`);
      g.addColorStop(1, 'rgba(62, 79, 154, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
    };
    addGlow(405, 165, 380, 0.44);
    addGlow(1140, 145, 500, 0.50);

    // 墙面短厚笔触：竖斜交错的塞尚式块面 + 环绕暖光晕的微弧梵高笔触（绝非星夜涡卷）
    const wallBlues = [PAL.cobalt, PAL.ultramarine, PAL.slateBlue, PAL.violetDark, '#324a84', '#46589e'];
    const wallWarms = [PAL.chrome, PAL.ochre, '#e6983c', PAL.oliveLight];
    for (let gy = -40; gy < counterY - 4; gy += 23) {
      for (let gx = SCENE_X0; gx < SCENE_X1; gx += 30) {
        const jx = gx + (r() - 0.5) * 18;
        const jy = gy + (r() - 0.5) * 14;
        const d1 = Math.hypot(jx - 405, jy - 165);
        const d2 = Math.hypot(jx - 1140, jy - 145);
        const near1 = d1 < d2;
        const dMin = near1 ? d1 : d2;
        const warmAmt = Math.max(0, 1 - dMin / 380);

        // 墙面用斜竖建筑感笔触，接近暖灯晕处略顺光环微偏
        const baseTilt = 0.22 + (vnoise(jx * 0.003, jy * 0.004, 122) - 0.5) * 0.55;
        const haloBias = Math.atan2(jy - 155, jx - (near1 ? 405 : 1140)) + Math.PI * 0.5;
        const ang = warmAmt > 0.35 ? baseTilt * (1 - warmAmt * 0.45) + Math.sin(haloBias) * 0.45 * warmAmt : baseTilt;

        const isWarm = r() < warmAmt * 0.46;
        const col = isWarm ? r.pick(wallWarms) : r.pick(wallBlues);
        const tone = paintTone(col, (r() - 0.5) * 28, isWarm);
        impastoDab(ctx, jx, jy, 26 + r() * 24, 9.5 + r() * 6.5, ang, tone.body, tone.hi, tone.dark, 0.90, (r() - 0.5) * 3.5);
      }
    }

    // 墙面浅蓝瓷砖拼缝与踢脚台缘（清晰区隔"垂直后墙"与"水平灶台面"的立体空间！）
    for (let row = 0; row < 4; row++) {
      const y = 92 + row * 82;
      for (let x = SCENE_X0; x < SCENE_X1; x += 108) {
        impastoDab(ctx, x + 48, y + (r() - 0.5) * 3, 62, 4.0, 0, 'rgba(20, 26, 56, 0.58)', 'rgba(130, 155, 212, 0.22)', null, 0.85);
      }
    }

    // 上方悬吊铁皮灶檐与暖黄小厨灯（锚定中式面馆后厨，互补色黄灯 vs 群青墙）
    drawHoodAndLamps(ctx, r);

    // 墙面左侧粗陶调料架 + 右侧挂串红辣椒（塞尚静物感）
    drawWallShelfAndChilies(ctx, r);

    // --- B. 水平灶台台面（y = 398 → 1080）：深蓝紫/橄榄青石砖透视台面 + 暖红油火光反照 ---
    const cntG = ctx.createLinearGradient(0, counterY, 0, SCENE_Y1);
    cntG.addColorStop(0, '#3a4978');
    cntG.addColorStop(0.22, '#27345e');
    cntG.addColorStop(0.65, '#1d2444');
    cntG.addColorStop(1, '#141830');
    ctx.fillStyle = cntG;
    ctx.fillRect(SCENE_X0, counterY, SCENE_W, SCENE_Y1 - counterY);

    // 清晰的灶台后挡板/分界台棱（高亮铬黄与深钴蓝强对比，一眼分清墙与台面！）
    for (let gx = SCENE_X0; gx < SCENE_X1; gx += 32) {
      const tTop = paintTone(r() < 0.55 ? PAL.ochre : PAL.chrome, (r() - 0.5) * 20, true);
      impastoDab(ctx, gx + 12, counterY - 3, 36, 9, (r() - 0.5) * 0.04, tTop.body, tTop.hi, '#1a2040', 0.94);
      impastoDab(ctx, gx + 16, counterY + 9, 36, 7, 0, 'rgba(16, 20, 44, 0.82)', null, null, 0.92);
    }

    // 灶台面透视短厚笔触（水平透视走向 + 灶砖暗缝 + 锅周暖橙反光）
    const counterPalette = ['#293964', '#334678', '#222e54', '#3f507a', '#4a5640', '#2b355c'];
    for (let gy = counterY + 18; gy < SCENE_Y1; gy += 21) {
      const depth = (gy - counterY) / (SCENE_Y1 - counterY);
      for (let gx = SCENE_X0; gx < SCENE_X1; gx += 34) {
        const jx = gx + (r() - 0.5) * 16;
        const jy = gy + (r() - 0.5) * 10;
        const dPot = Math.hypot((jx - BRAISE_POT_WORLD.cx) / 1.48, jy - BRAISE_POT_WORLD.cy);
        const nearPot = Math.max(0, 1 - Math.abs(dPot - 355) / 145);
        // 最终 pan=-600 后右下风格卡区在 x>980, y>840 → world x>1580, y>840，保持沉静深钴蓝
        const safeCard = jx > 1520 && jy > 800;

        let col = r.pick(counterPalette);
        let warm = false;
        if (!safeCard && nearPot > 0.22 && r() < nearPot * 0.44) {
          col = r() < 0.55 ? PAL.ochre : PAL.vermilion;
          warm = true;
        }
        const tone = paintTone(col, (r() - 0.5) * 22 - (safeCard ? 22 : 0), warm);
        const perspAng = ((jx - 900) * 0.00022) * depth + (r() - 0.5) * 0.12;
        impastoDab(ctx, jx, jy, 32 + r() * 22 + depth * 12, 10.5 + r() * 5.5 + depth * 2.5, perspAng,
          tone.body, tone.hi, tone.dark, safeCard ? 0.82 : 0.94);
      }
    }

    // 灶台透视砖缝线（强化水平桌面的透视进深）
    ctx.save();
    ctx.strokeStyle = 'rgba(14, 18, 38, 0.55)';
    ctx.lineWidth = 4;
    for (let i = -3; i <= 7; i++) {
      const xTop = 260 + i * 240;
      const xBot = xTop + (xTop - 920) * 0.34;
      ctx.beginPath();
      ctx.moveTo(xTop, counterY + 12);
      ctx.lineTo(xBot, SCENE_Y1);
      ctx.stroke();
    }
    ctx.restore();

    // 台面静物：双锅之间的粗陶香料小碟 + 大蒜瓣与八角
    drawCounterStillLife(ctx, r);

    // --- C. 左侧煮面锅（接 11 格）与右侧大卤锅外铁身 ---
    drawStaticBoilPot(ctx, r);
    drawStaticBraisePotBody(ctx, r);

    ctx.restore();
    return cv;
  });
}

function drawHoodAndLamps(ctx, r) {
  // 顶沿暗铁青抽烟罩斜檐
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(SCENE_X0, -60);
  ctx.lineTo(SCENE_X1, -60);
  ctx.lineTo(SCENE_X1, 46);
  ctx.lineTo(1640, 82);
  ctx.lineTo(740, 76);
  ctx.lineTo(-40, 84);
  ctx.lineTo(SCENE_X0, 56);
  ctx.closePath();
  ctx.fillStyle = '#181f3d';
  ctx.fill();
  for (let x = SCENE_X0; x < SCENE_X1; x += 36) {
    const t = paintTone(PAL.cobaltDeep, (r() - 0.5) * 20, false);
    impastoDab(ctx, x + 12, 34 + (r() - 0.5) * 28, 42, 14, 0.03, t.body, t.hi, t.dark, 0.92);
    if (x > 160 && x < 1560) {
      const th = paintTone(r() < 0.6 ? PAL.ochre : PAL.chrome, (r() - 0.5) * 18, true);
      impastoDab(ctx, x + 12, 79, 36, 7, 0, th.body, th.hi, '#1a2040', 0.88);
    }
  }

  // 两盏温暖低垂的中式灶台白炽小吊灯（在两口锅上方，铬黄灯晕制造迷人互补色！）
  for (const lx of [405, 1140]) {
    // 灯罩（深橄榄铁青）
    impastoDab(ctx, lx, 108, 78, 22, 0, '#2a3454', '#7d92bf', '#12162b', 0.96, -8);
    // 发光铬黄灯泡与柔和笔触光环
    impastoDab(ctx, lx, 126, 30, 22, 0, PAL.chrome, '#fff9db', PAL.ochre, 0.98);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      impastoDab(ctx, lx + Math.cos(a) * 52, 134 + Math.sin(a) * 34, 24, 7.5, a + Math.PI * 0.5,
        rgba(RGB.chrome, 0.55), rgba(RGB.cream, 0.65), null, 0.85);
    }
  }
  ctx.restore();
}

function drawWallShelfAndChilies(ctx, r) {
  // 左侧木搁板 + 粗陶香料罐（world x = -120..220）
  const shelfY = 264;
  for (let x = -140; x < 200; x += 28) {
    const t = paintTone(PAL.woodMid, (r() - 0.5) * 22, true);
    impastoDab(ctx, x, shelfY, 34, 15, 0.01, t.body, t.hi, t.dark, 0.96);
  }
  const jars = [
    { x: -65, y: 215, w: 56, h: 80, col: PAL.ochre, hi: PAL.chrome },
    { x: 14,  y: 224, w: 48, h: 66, col: PAL.olive, hi: PAL.oliveLight },
    { x: 92,  y: 208, w: 54, h: 88, col: '#4f69a0', hi: '#8ea8d8' },
  ];
  for (const j of jars) {
    for (let py = j.y - j.h * 0.45; py < j.y + j.h * 0.45; py += 12) {
      for (let px = j.x - j.w * 0.42; px < j.x + j.w * 0.42; px += 12) {
        const u = (px - (j.x - j.w * 0.5)) / j.w;
        const t = paintTone(u < 0.42 ? j.hi : j.col, (0.4 - u) * 32, true);
        impastoDab(ctx, px, py, 16, 9, Math.PI * 0.48 + (r() - 0.5) * 0.14, t.body, t.hi, t.dark, 0.95);
      }
    }
    impastoDab(ctx, j.x, j.y - j.h * 0.50, j.w * 0.72, 10, 0, '#1e1a2c', '#7a685c', '#100e18', 0.95);
  }

  // 右侧墙上挂着的鲜亮干辣椒串（world x = 1655 → pan 后落在画面右上 x=1055，视觉平衡！）
  const hangX = 1655;
  for (let i = 0; i < 12; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const py = 148 + i * 17;
    const px = hangX + side * (11 + r() * 14);
    const ang = side * (0.45 + r() * 0.35);
    const t = paintTone(i % 3 === 0 ? PAL.crimson : PAL.vermilion, (r() - 0.5) * 20, true);
    impastoDab(ctx, px, py, 38 + r() * 10, 11, ang, t.body, t.hi, t.dark, 0.96, side * 4);
    impastoDab(ctx, px - Math.cos(ang) * 15, py - Math.sin(ang) * 15, 11, 5.5, ang, PAL.olive, PAL.oliveLight, '#2c3318', 0.94);
  }
}

function drawCounterStillLife(ctx, r) {
  // 双锅之间的陶瓷佐料碟（world x = 710, y = 472 → pan 后落在左前景 x=110，点缀构图）
  const px0 = 710, py0 = 474;
  ctx.save();
  ctx.fillStyle = 'rgba(14, 15, 34, 0.62)';
  ctx.beginPath();
  ctx.ellipse(px0 + 8, py0 + 16, 68, 26, 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  for (let a = 0; a < Math.PI * 2; a += 0.32) {
    const x = px0 + Math.cos(a) * 52;
    const y = py0 + Math.sin(a) * 20;
    const t = paintTone(Math.sin(a) < 0 ? PAL.cream : '#8ea0bf', (r() - 0.5) * 16, true);
    impastoDab(ctx, x, y, 22, 9.5, a + Math.PI * 0.5, t.body, t.hi, t.dark, 0.95);
  }
  for (let i = 0; i < 7; i++) {
    const ang = r() * Math.PI;
    const col = i < 4 ? PAL.vermilion : PAL.olive;
    const t = paintTone(col, (r() - 0.5) * 18, true);
    impastoDab(ctx, px0 + (r() - 0.5) * 48, py0 + (r() - 0.5) * 15, 22, 8, ang, t.body, t.hi, t.dark, 0.96);
  }
}

function drawStaticBoilPot(ctx, r) {
  const { cx, cy, rx, ry } = BOIL_POT_WORLD;

  ctx.save();
  ctx.fillStyle = 'rgba(12, 14, 30, 0.66)';
  ctx.beginPath();
  ctx.ellipse(cx + 12, cy + 122, rx * 1.05, ry * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy + 16, rx, ry * 1.38, 0, 0, Math.PI);
  ctx.lineTo(cx - rx, cy);
  ctx.closePath();
  ctx.fillStyle = '#1e243a';
  ctx.fill();
  ctx.clip();
  for (let gy = cy; gy < cy + ry * 1.45; gy += 18) {
    for (let gx = cx - rx; gx < cx + rx; gx += 26) {
      const u = (gx - cx) / rx;
      const col = u < -0.2 ? PAL.slateBlue : u > 0.35 ? PAL.cobaltDeep : PAL.ironMid;
      const t = paintTone(col, (r() - 0.5) * 20, u < 0);
      impastoDab(ctx, gx, gy, 30, 11, u * 0.35, t.body, t.hi, t.dark, 0.92);
    }
  }
  ctx.restore();

  // 沸腾白汤水面（普鲁士/群青与乳白泡沫的厚涂旋水，衔接 11 格煮面沸水！）
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx - 14, ry - 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#364d80';
  ctx.fill();
  ctx.clip();
  for (let ring = 0.2; ring <= 1.0; ring += 0.2) {
    const steps = Math.round(14 + ring * 26);
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2 + ring * 1.3;
      const x = cx + Math.cos(a) * (rx - 22) * ring;
      const y = cy + Math.sin(a) * (ry - 18) * ring;
      const c = r() < 0.48 ? PAL.cream : r() < 0.74 ? '#7ea0ce' : PAL.ultramarine;
      const t = paintTone(c, (r() - 0.5) * 20, true);
      impastoDab(ctx, x, y, 28 + r() * 14, 9.5 + r() * 4, a + Math.PI * 0.5 + (r() - 0.5) * 0.25, t.body, t.hi, t.dark, 0.92);
    }
  }
  ctx.restore();

  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * Math.PI * 2;
    const x = cx + Math.cos(a) * rx;
    const y = cy + Math.sin(a) * ry;
    const tx = -Math.sin(a) * rx, ty = Math.cos(a) * ry;
    const ang = Math.atan2(ty, tx);
    const isLit = Math.sin(a) < 0.1 && Math.cos(a) < 0.4;
    const t = paintTone(isLit ? '#6f7ea8' : PAL.ironDark, (r() - 0.5) * 18, isLit);
    impastoDab(ctx, x, y, 30, 13.5, ang, t.body, isLit ? 'rgba(247,229,180,0.78)' : t.hi, t.dark, 0.96);
  }
}

function drawStaticBraisePotBody(ctx, r) {
  const { cx, cy, rx, ry } = BRAISE_POT_WORLD;

  ctx.save();
  ctx.fillStyle = 'rgba(10, 10, 26, 0.76)';
  ctx.beginPath();
  ctx.ellipse(cx + 16, cy + 172, rx * 1.07, ry * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  for (const side of [-1, 1]) {
    const ex = cx + side * (rx + 18);
    const ey = cy + 6;
    ctx.save();
    ctx.strokeStyle = PAL.ironDark;
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 34, 24, side * 0.18, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const t = paintTone(k < 5 ? PAL.ironMid : PAL.ironDark, (r() - 0.5) * 18, k < 4);
      impastoDab(ctx, ex + Math.cos(a) * 32, ey + Math.sin(a) * 22, 18, 9, a + Math.PI * 0.5, t.body, t.hi, t.dark, 0.95);
    }
    ctx.restore();
  }

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy + 18, rx + 12, ry * 1.38, 0, 0, Math.PI);
  ctx.lineTo(cx - rx - 12, cy);
  ctx.closePath();
  ctx.fillStyle = '#1b1e33';
  ctx.fill();
  ctx.clip();
  for (let gy = cy; gy < cy + ry * 1.48; gy += 19) {
    for (let gx = cx - rx - 15; gx < cx + rx + 15; gx += 28) {
      const u = (gx - cx) / rx;
      const v = (gy - cy) / (ry * 1.4);
      let col = PAL.ironDark;
      let warm = false;
      if (u > -0.65 && u < -0.1 && v < 0.65) { col = '#4f5d8c'; }
      else if (u > 0.15 && u < 0.65 && v < 0.45 && r() < 0.42) { col = '#9a4822'; warm = true; }
      else if (r() < 0.35) { col = PAL.ironMid; }
      const t = paintTone(col, (r() - 0.5) * 22, warm);
      impastoDab(ctx, gx, gy, 34, 12.5, u * 0.32 + (r() - 0.5) * 0.12, t.body, t.hi, t.dark, 0.94);
    }
  }
  ctx.restore();

  for (let i = 0; i <= 44; i++) {
    const a = Math.PI + (i / 44) * Math.PI;
    const x = cx + Math.cos(a) * (rx + 6);
    const y = cy + Math.sin(a) * (ry + 6);
    const tx = -Math.sin(a) * (rx + 6), ty = Math.cos(a) * (ry + 6);
    const ang = Math.atan2(ty, tx);
    const warmRim = r() < 0.40;
    const t = paintTone(warmRim ? '#925c36' : PAL.ironMid, (r() - 0.5) * 24, warmRim);
    impastoDab(ctx, x, y, 32, 16.5, ang, t.body, warmRim ? rgba(RGB.chrome, 0.78) : t.hi, t.dark, 0.97);
  }
}

// ---------- 2. 卤锅深红褐底卤层缓存 ----------
export function brothUnderLayer() {
  return cached('s12:brothDiscV2', () => {
    const S = 740;
    const cv = makeCanvas(S, S);
    const ctx = cv.getContext('2d');
    const c = S * 0.5;
    const r = rng(1225);

    const g = ctx.createRadialGradient(c, c, 20, c, c, c);
    g.addColorStop(0, '#852212');
    g.addColorStop(0.45, PAL.brothDeep);
    g.addColorStop(0.82, '#44100a');
    g.addColorStop(1, '#240706');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c, c, c - 4, 0, Math.PI * 2);
    ctx.fill();

    const brothCols = [PAL.brothDeep, PAL.brothDark, '#7c2214', '#52130c', '#912915'];
    for (let rad = 32; rad < c - 14; rad += 20) {
      const n = Math.max(10, Math.round((rad * 2 * Math.PI) / 34));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rad * 0.025 + (r() - 0.5) * 0.14;
        const rr = rad + (r() - 0.5) * 10;
        const x = c + Math.cos(a) * rr;
        const y = c + Math.sin(a) * rr;
        const ang = a + Math.PI * 0.5 + 0.18;
        const tone = paintTone(r.pick(brothCols), (r() - 0.5) * 20, true);
        impastoDab(ctx, x, y, 30 + r() * 16, 11 + r() * 5, ang, tone.body, tone.hi, tone.dark, 0.90, 2.5);
      }
    }
    return cv;
  });
}

// ---------- 3. 前半圈铸铁锅沿缓存 ----------
export function frontRimLayer() {
  return cached('s12:frontRimV2', () => {
    const W = 780, H = 500;
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');
    const cx = W * 0.5, cy = H * 0.5;
    const rx = BRAISE_POT_WORLD.rx + 6, ry = BRAISE_POT_WORLD.ry + 6;
    const r = rng(1235);

    for (let i = 0; i <= 50; i++) {
      const a = -0.05 + (i / 50) * (Math.PI + 0.10);
      const x = cx + Math.cos(a) * rx;
      const y = cy + Math.sin(a) * ry;
      const tx = -Math.sin(a) * rx, ty = Math.cos(a) * ry;
      const ang = Math.atan2(ty, tx);
      const warmHit = Math.cos(a) > -0.3 && Math.cos(a) < 0.72 && r() < 0.60;
      const base = warmHit ? '#9c5c32' : (Math.cos(a) < -0.2 ? '#4d5d8c' : PAL.ironDark);
      const t = paintTone(base, (r() - 0.5) * 20, warmHit);
      impastoDab(ctx, x, y, 34, 17.5, ang, t.body, warmHit ? rgba(RGB.chrome, 0.88) : rgba([155, 178, 224], 0.75), t.dark, 0.98);
    }
    return cv;
  });
}

// ---------- 4. 亚麻油画布肌理叠层 ----------
export function canvasWeaveOverlay() {
  return cached('s12:weave', () => {
    const W = 640, H = 360;
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(W, H);
    const px = img.data;
    for (let y = 0; y < H; y++) {
      const wy = Math.sin(y * 1.9);
      for (let x = 0; x < W; x++) {
        const wx = Math.sin(x * 1.9);
        const weave = (wx * wy) * 0.5 + 0.5;
        const n = hash2(x, y, 1299);
        const lum = Math.round(128 + (weave - 0.5) * 60 + (n - 0.5) * 28);
        const i = 4 * (y * W + x);
        px[i] = lum;
        px[i + 1] = lum - 3;
        px[i + 2] = lum - 8;
        px[i + 3] = 32;
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  });
}

// ---------- 5. 卤锅食材确定性配置表（大块分明牛肉、饱满干辣椒、八角、橄榄绿香料、表层红油笔触） ----------
export const INGREDIENTS = (() => {
  const r = rng(1249);
  const beef = [
    { rad: 0.42, ang: 0.30, sz: 54, rot: 0.35, bobPh: 0.2 },
    { rad: 0.67, ang: 1.25, sz: 62, rot: 1.05, bobPh: 1.5 },
    { rad: 0.54, ang: 2.38, sz: 58, rot: -0.55, bobPh: 2.7 },
    { rad: 0.73, ang: 3.38, sz: 52, rot: 2.05, bobPh: 3.9 },
    { rad: 0.46, ang: 4.35, sz: 60, rot: 0.75, bobPh: 4.8 },
    { rad: 0.70, ang: 5.28, sz: 56, rot: -1.15, bobPh: 5.6 },
    { rad: 0.25, ang: 5.85, sz: 48, rot: 1.65, bobPh: 2.1 },
  ];
  const chilies = [
    { rad: 0.60, ang: 0.80, len: 68, curve: 16,  rot: 0.2,  ph: 0.6 },
    { rad: 0.77, ang: 1.88, len: 74, curve: -18, rot: 1.3,  ph: 1.9 },
    { rad: 0.48, ang: 3.02, len: 64, curve: 15,  rot: -0.7, ph: 3.1 },
    { rad: 0.75, ang: 4.02, len: 72, curve: -16, rot: 2.2,  ph: 4.3 },
    { rad: 0.62, ang: 4.88, len: 66, curve: 14,  rot: -1.4, ph: 5.2 },
    { rad: 0.36, ang: 1.95, len: 58, curve: -13, rot: 0.9,  ph: 2.5 },
  ];
  const anise = [
    { rad: 0.56, ang: 1.56, sz: 30, rot: 0.3, ph: 0.8 },
    { rad: 0.68, ang: 3.68, sz: 33, rot: 1.1, ph: 2.6 },
    { rad: 0.44, ang: 5.08, sz: 29, rot: 2.0, ph: 4.1 },
    { rad: 0.79, ang: 2.62, sz: 27, rot: 0.6, ph: 5.4 },
  ];
  const herbs = [
    { rad: 0.63, ang: 0.16, len: 32, rot: 0.5, ph: 1.2 },
    { rad: 0.46, ang: 2.74, len: 30, rot: -0.8, ph: 3.4 },
    { rad: 0.72, ang: 4.54, len: 34, rot: 1.4, ph: 4.9 },
    { rad: 0.32, ang: 3.88, len: 28, rot: -0.2, ph: 2.0 },
  ];
  // 145 笔红油旋涡厚涂短笔触（分下层托底旋涡 + 上层透亮高光油带，既饱满旋涌又绝不埋没牛肉与八角！）
  const oilStrokes = [];
  const oilCols = [
    { b: '#e85d2a', h: '#f7d872', d: '#7a1c0e' },
    { b: '#f27c2c', h: '#fae496', d: '#8c2610' },
    { b: '#d83f1c', h: '#f2b146', d: '#60140b' },
    { b: '#f2c14e', h: '#fff1bf', d: '#a64d14' },
    { b: '#c92e18', h: '#ee8638', d: '#52100a' },
  ];
  for (let i = 0; i < 145; i++) {
    const band = i % 5;
    const rad = 0.12 + (i / 145) * 0.80 + (r() - 0.5) * 0.05;
    const ang = (i * 2.39996) % (Math.PI * 2);
    const pal = oilCols[(band + Math.floor(r() * 2)) % oilCols.length];
    oilStrokes.push({
      rad: Math.max(0.10, Math.min(0.93, rad)),
      ang,
      len: 26 + r() * 26,
      wid: 8.0 + r() * 5.5,
      pal,
      topLayer: i % 3 === 0, // 三分之一为浮在食材边缘的表层流光红油，其余衬于食材下层！
      speedMul: 1.38 - rad * 0.55,
      phase: r() * Math.PI * 2,
      freq: 5.5 + r() * 4.5,
    });
  }
  return { beef, chilies, anise, herbs, oilStrokes };
})();
