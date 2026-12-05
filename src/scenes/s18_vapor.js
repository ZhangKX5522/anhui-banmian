// s18_vapor.js：第 18 格「蒸汽波 · Vaporwave」（107–113s，local 0–6s）
// 2010s Vaporwave 复古磁带夜街小店：
// - 0–1s 承接上一格升出的蒸汽飘入成为碗上热气；
// - 1–3s 双手把红汤宽面从柜台端上桌，2.0 强拍碗稳稳落桌，白底蓝边搪瓷桌面反光轻晃、扫描线微抖；
// - 3–4s 碗静置，玻璃窗霓虹倒影「板面」「牛肉」轻闪，红汤热气升腾；
// - 4–6s 一双筷子从右下入画探向碗中准备挑面，粉青色面带向 H18=(700,620) 交接给第 19 格。
import { VIEW, FONTS, polyPath, ribbonPolygon, resample, hash2, ctext } from '../kit/kit.js';
import { clamp, lerp, inv, smooth, smoother, easeInOut, easeOut, pulse, nudgeZoom } from '../beat/beat.js';
import { steam } from '../rig/rig.js';
import { vaporBackdropLayer, vhsScanlineLayer, drawNeonText, BG_X0, BG_W, BG_H } from './lib/s18_vapor_art.js';

// 碗落桌后的标准构图（避开下方字幕带 y>890 与右下风格卡 x>980, y>840）
const REST_X = 485;
const REST_Y = 660;
const REST_RX = 216;
const REST_RY = 65;

/** 碗的位置、缩放、落桌冲击感与双手离开进度 */
function bowlMotion(l) {
  // 0.65–2.00s：从右侧柜台端到桌中央
  const carryU = smoother(inv(0.62, 2.0, l));
  const arcLift = Math.sin(Math.PI * carryU) * 58;
  // 2.0 强拍落桌后的微小阻尼沉降
  const dt = Math.max(0, l - 2.0);
  const settleY = l >= 2.0 ? Math.sin(dt * 26) * Math.exp(-dt * 9) * 3.5 : 0;

  const cx = lerp(1035, REST_X, carryU);
  const cy = lerp(492, REST_Y, carryU) - arcLift + settleY;
  const sc = lerp(0.72, 1.0, carryU);

  // 碗在画面内的出现透明度（0.45–0.75s 从柜台顺滑带入）
  const vis = smooth(inv(0.45, 0.78, l));
  // 落桌冲击波（控制桌面反光轻晃、汤面涟漪、扫描线微抖）
  const landShake = l >= 2.0 ? Math.exp(-dt * 2.8) * Math.sin(dt * 24) : 0;
  const landPulse = pulse(l, 2.0, 0.55);

  // 双手：2.12s 松开碗沿，2.12–2.92s 向右上平滑退场
  const handsRetreat = smoother(inv(2.12, 2.95, l));
  return { cx, cy, sc, vis, carryU, landShake, landPulse, handsRetreat, dt };
}

/** 绘制窗玻璃上的动态粉紫/青色霓虹倒影（「板面」「牛肉」） */
function drawWindowReflections(ctx, l, landPulse) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(176, 120, 708, 464);
  ctx.clip();

  // 霓虹轻闪（3–4s 静置时格外迷人，全程确定性微频闪）
  const flickA = 0.86 + 0.14 * Math.sin(l * 5.2 + 0.4) * (hash2(Math.floor(l * 14), 11, 18) > 0.12 ? 1 : 0.62);
  const flickB = 0.85 + 0.15 * Math.cos(l * 4.4 + 1.2) * (hash2(Math.floor(l * 12), 29, 18) > 0.1 ? 1 : 0.58);
  const caShift = 2.6 + landPulse * 3.5;

  // 玻璃窗左上方：大号粉色霓虹倒影「板面」（清晰可读，避开复古夕阳圆盘）
  ctx.save();
  ctx.translate(292, 206);
  ctx.transform(1, -0.02, -0.06, 1, 0, 0);
  drawNeonText(ctx, '板面', 0, 0, {
    size: 72,
    color: '#ff71ce',
    core: '#fff2fa',
    glow: 'rgba(255,113,206,0.9)',
    alpha: 0.56 * flickA,
    ca: caShift,
    caColor: 'rgba(1,205,254,0.58)',
  });
  ctx.restore();

  // 玻璃窗右上方：青色霓虹倒影「牛肉」
  ctx.save();
  ctx.translate(742, 224);
  ctx.transform(1, 0.02, -0.06, 1, 0, 0);
  drawNeonText(ctx, '牛肉', 0, 0, {
    size: 66,
    color: '#01cdfe',
    core: '#ecfeff',
    glow: 'rgba(1,205,254,0.9)',
    alpha: 0.54 * flickB,
    ca: -caShift,
    caColor: 'rgba(255,113,206,0.58)',
  });
  ctx.restore();

  // 蒸汽波装饰副标（小号薄荷绿霓虹倒影，居窗顶中央）
  ctx.save();
  ctx.translate(528, 154);
  drawNeonText(ctx, '深夜板面  //  ＮＯＯＤＬＥ', 0, 0, {
    size: 19,
    color: '#05ffa1',
    core: '#eafff6',
    glow: 'rgba(5,255,161,0.75)',
    font: FONTS.mono,
    alpha: 0.42 * flickA,
    ca: caShift * 0.7,
    caColor: 'rgba(255,113,206,0.48)',
  });
  ctx.restore();

  // 远处夜街缓慢滑过的车灯光带
  const carX = lerp(-100, 1080, ((l * 0.16 + 0.25) % 1));
  const cg = ctx.createRadialGradient(carX, 468, 4, carX, 468, 95);
  cg.addColorStop(0, 'rgba(255,179,199,0.28)');
  cg.addColorStop(0.5, 'rgba(1,205,254,0.12)');
  cg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = cg;
  ctx.fillRect(carX - 100, 420, 200, 100);

  ctx.restore();
}

/** 绘制搪瓷桌面的动态霓虹反光与碗落桌时的晃动波纹 */
function drawTableReflections(ctx, l, bm) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(BG_X0, 634, BG_W, 366);
  ctx.clip();

  const wobble = bm.landShake;
  const bands = [
    { x: 320, w: 120, col: 'rgba(255,113,206,0.24)', ph: 0.0 },
    { x: 455, w: 155, col: 'rgba(255,179,199,0.22)', ph: 1.1 },
    { x: 715, w: 125, col: 'rgba(1,205,254,0.22)', ph: 2.2 },
    { x: 56, w: 72, col: 'rgba(1,205,254,0.16)', ph: 3.0 },
    { x: 960, w: 85, col: 'rgba(255,113,206,0.18)', ph: 0.7 },
  ];

  // 分条绘制搪瓷釉面反光，2.0s 碗落桌时整片反光随波纹轻晃
  const strips = 18;
  for (const b of bands) {
    for (let s = 0; s < strips; s++) {
      const u = s / strips;
      const y = 638 + u * 270;
      const sh = 14;
      const sway = Math.sin(l * 2.2 + u * 5 + b.ph) * 2.5 + wobble * 16 * Math.sin(u * 9 + bm.dt * 14);
      const a = (1 - u) * (0.85 + 0.15 * Math.sin(l * 3.5 + b.ph));
      ctx.fillStyle = b.col;
      ctx.globalAlpha = a;
      ctx.fillRect(b.x - b.w / 2 + sway, y, b.w * (1 + u * 0.25), sh);
    }
  }
  ctx.globalAlpha = 1;

  // 碗在搪瓷桌面上的投影与柔和釉面倒影
  if (bm.vis > 0.01) {
    const heightAbove = Math.max(0, REST_Y - bm.cy);
    const shadowAlpha = bm.vis * lerp(0.32, 0.09, clamp(heightAbove / 190));
    const sx = bm.cx;
    const sy = lerp(REST_Y + REST_RY * 2.1, REST_Y + REST_RY * 2.32, clamp(heightAbove / 190));
    const srx = REST_RX * bm.sc * lerp(0.82, 1.05, clamp(heightAbove / 190));
    const sry = REST_RY * bm.sc * 0.56;

    const shG = ctx.createRadialGradient(sx, sy, srx * 0.15, sx, sy, srx * 1.15);
    shG.addColorStop(0, `rgba(28,12,50,${shadowAlpha})`);
    shG.addColorStop(0.65, `rgba(45,20,76,${shadowAlpha * 0.45})`);
    shG.addColorStop(1, 'rgba(45,20,76,0)');
    ctx.fillStyle = shG;
    ctx.beginPath();
    ctx.ellipse(sx, sy, srx * 1.15, sry * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();

    // 落桌瞬间的桌面反光光圈涟漪
    if (l >= 2.0 && l < 3.1) {
      const ru = inv(2.0, 3.1, l);
      const rr = REST_RX * (0.7 + 0.65 * easeOut(ru, 2));
      ctx.strokeStyle = `rgba(255,113,206,${0.42 * (1 - ru)})`;
      ctx.lineWidth = 3 * (1 - ru) + 0.8;
      ctx.beginPath();
      ctx.ellipse(REST_X, REST_Y + 118, rr, rr * 0.24, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(1,205,254,${0.32 * (1 - ru)})`;
      ctx.lineWidth = 2 * (1 - ru) + 0.5;
      ctx.beginPath();
      ctx.ellipse(REST_X, REST_Y + 122, rr * 1.12, rr * 0.27, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/** 绘制端碗的双手（自然垂落的前臂与手掌托住碗沿，带粉青霓虹轮廓光） */
function drawHands(ctx, bm, frontLayer) {
  if (bm.vis <= 0.01 || bm.handsRetreat >= 0.995) return;
  const rx = REST_RX * bm.sc;
  const ry = REST_RY * bm.sc;
  const ret = bm.handsRetreat;
  const alpha = bm.vis * (1 - smooth(inv(0.55, 1.0, ret)));
  if (alpha <= 0.01) return;

  // 双手在放稳后自然向上后方收回
  const offY = -ret * 280;
  const offX = ret * 140;

  ctx.save();
  ctx.globalAlpha = alpha;

  [-1, 1].forEach((side) => {
    const gripX = bm.cx + side * (rx * 0.96 + ret * 26) + offX * (side > 0 ? 1.05 : 0.45);
    const gripY = bm.cy + ry * 0.06 + offY;
    // 自然的人体前臂角度（从上方略向外偏斜垂下，而非僵硬的细长 V 棍）
    const wristX = gripX + side * 42 * bm.sc;
    const wristY = gripY - 54 * bm.sc;
    const elbowX = gripX + side * 125 * bm.sc;
    const elbowY = gripY - 265 * bm.sc;
    const shldX = gripX + side * 155 * bm.sc;
    const shldY = -120;

    if (!frontLayer) {
      ctx.save();
      // 宽松深紫蓝衣袖（自然锥形，柔和过渡）
      ctx.fillStyle = '#22133b';
      ctx.beginPath();
      ctx.moveTo(shldX - 46 * bm.sc, shldY);
      ctx.quadraticCurveTo(elbowX - 38 * bm.sc, elbowY, wristX - 24 * bm.sc, wristY - 12 * bm.sc);
      ctx.lineTo(wristX + 26 * bm.sc, wristY - 2 * bm.sc);
      ctx.quadraticCurveTo(elbowX + 42 * bm.sc, elbowY - 10 * bm.sc, shldX + 48 * bm.sc, shldY);
      ctx.closePath();
      ctx.fill();

      // 衣袖粉/青霓虹边光
      ctx.strokeStyle = side < 0 ? 'rgba(255,113,206,0.52)' : 'rgba(1,205,254,0.52)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(shldX - side * 42 * bm.sc, shldY);
      ctx.quadraticCurveTo(elbowX - side * 36 * bm.sc, elbowY, wristX - side * 22 * bm.sc, wristY - 8 * bm.sc);
      ctx.stroke();

      // 袖口淡蓝折边
      ctx.strokeStyle = '#382261';
      ctx.lineWidth = 14 * bm.sc;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(wristX - 22 * bm.sc, wristY - 12 * bm.sc);
      ctx.lineTo(wristX + 24 * bm.sc, wristY - 2 * bm.sc);
      ctx.stroke();

      // 手腕与手掌外侧（暖肤色叠加夜店霓虹粉紫氛围，柔和包覆碗沿）
      const skinG = ctx.createLinearGradient(gripX - 24, gripY - 30, gripX + 28, gripY + 30);
      skinG.addColorStop(0.0, '#f7c5d0');
      skinG.addColorStop(0.5, '#d192ae');
      skinG.addColorStop(1.0, '#804f7a');
      ctx.fillStyle = skinG;
      ctx.beginPath();
      ctx.moveTo(wristX - 16 * bm.sc, wristY - 4 * bm.sc);
      ctx.quadraticCurveTo(gripX + side * 18 * bm.sc, gripY - 12 * bm.sc, gripX + side * 16 * bm.sc, gripY + 24 * bm.sc);
      ctx.quadraticCurveTo(gripX + side * 1 * bm.sc, gripY + 32 * bm.sc, gripX - side * 5 * bm.sc, gripY + 10 * bm.sc);
      ctx.quadraticCurveTo(wristX - side * 18 * bm.sc, wristY + 12 * bm.sc, wristX - 16 * bm.sc, wristY - 4 * bm.sc);
      ctx.closePath();
      ctx.fill();

      // 托住碗腹外侧的三根微弯手指轮廓
      for (let f = 0; f < 3; f++) {
        ctx.fillStyle = f === 0 ? '#e8afc0' : '#c98ca6';
        ctx.beginPath();
        ctx.ellipse(
          gripX + side * (10 + f * 3) * bm.sc,
          gripY + (14 + f * 9) * bm.sc,
          15 * bm.sc,
          6.2 * bm.sc,
          side * -0.25,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.restore();
    } else {
      // 前景：自然搭在碗沿的拇指与微亮指甲高光
      ctx.save();
      ctx.fillStyle = '#f8c8d4';
      ctx.strokeStyle = side < 0 ? 'rgba(255,113,206,0.75)' : 'rgba(1,205,254,0.75)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(gripX - side * 4 * bm.sc, gripY - 4 * bm.sc, 16 * bm.sc, 8.8 * bm.sc, side * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,244,250,0.55)';
      ctx.beginPath();
      ctx.ellipse(gripX - side * 12 * bm.sc, gripY - 5 * bm.sc, 5.2 * bm.sc, 3.6 * bm.sc, side * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });
  ctx.restore();
}

/** 绘制热气腾腾的红汤牛肉宽面碗（碗身 + 蓝边 + 红汤 + 牛肉 + 碗内衬面） */
function drawVaporBowl(ctx, l, bm) {
  if (bm.vis <= 0.01) return;
  const cx = bm.cx, cy = bm.cy;
  const rx = REST_RX * bm.sc;
  const ry = REST_RY * bm.sc;

  ctx.save();
  ctx.globalAlpha = bm.vis;

  // 1. 碗足底座
  ctx.fillStyle = '#d8d0e3';
  ctx.beginPath();
  ctx.ellipse(cx, cy + rx * 0.65, rx * 0.44, ry * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2f5d8a';
  ctx.lineWidth = 2.5 * bm.sc;
  ctx.stroke();

  // 2. 瓷白碗身（受窗外左侧粉光、右侧青光照亮）
  const bodyG = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy + rx * 0.65);
  bodyG.addColorStop(0.0, '#ffd4ec');
  bodyG.addColorStop(0.22, '#f5f1f6');
  bodyG.addColorStop(0.62, '#e4dfec');
  bodyG.addColorStop(0.86, '#b8d7f0');
  bodyG.addColorStop(1.0, '#7294b8');
  ctx.fillStyle = bodyG;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI);
  ctx.bezierCurveTo(cx - rx * 0.94, cy + rx * 0.45, cx - rx * 0.62, cy + rx * 0.66, cx - rx * 0.42, cy + rx * 0.66);
  ctx.lineTo(cx + rx * 0.42, cy + rx * 0.66);
  ctx.bezierCurveTo(cx + rx * 0.62, cy + rx * 0.66, cx + rx * 0.94, cy + rx * 0.45, cx + rx, cy);
  ctx.closePath();
  ctx.fill();

  // 碗身内阴影与左粉右青霓虹釉光
  ctx.save();
  ctx.clip();
  const sheenL = ctx.createRadialGradient(cx - rx * 0.62, cy + rx * 0.24, 4, cx - rx * 0.62, cy + rx * 0.24, rx * 0.52);
  sheenL.addColorStop(0, 'rgba(255,113,206,0.34)');
  sheenL.addColorStop(1, 'rgba(255,113,206,0)');
  ctx.fillStyle = sheenL;
  ctx.fillRect(cx - rx, cy, rx * 2, rx * 0.8);

  const sheenR = ctx.createRadialGradient(cx + rx * 0.68, cy + rx * 0.28, 4, cx + rx * 0.68, cy + rx * 0.28, rx * 0.48);
  sheenR.addColorStop(0, 'rgba(1,205,254,0.34)');
  sheenR.addColorStop(1, 'rgba(1,205,254,0)');
  ctx.fillStyle = sheenR;
  ctx.fillRect(cx - rx, cy, rx * 2, rx * 0.8);

  // 经典中式蓝边条纹（#2f5d8a，呼应搪瓷桌与全片瓷碗）
  ctx.strokeStyle = '#2f5d8a';
  ctx.lineWidth = rx * 0.04;
  ctx.beginPath();
  ctx.ellipse(cx, cy + rx * 0.18, rx * 0.91, ry * 0.92, 0, 0.08, Math.PI - 0.08);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(47,93,138,0.45)';
  ctx.lineWidth = rx * 0.015;
  ctx.beginPath();
  ctx.ellipse(cx, cy + rx * 0.26, rx * 0.85, ry * 0.86, 0, 0.12, Math.PI - 0.12);
  ctx.stroke();
  ctx.restore();

  // 3. 碗口内壁
  ctx.fillStyle = '#e5dde8';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // 4. 红汤汤面（剪裁在碗口椭圆内）
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy + ry * 0.06, rx * 0.92, ry * 0.84, 0, 0, Math.PI * 2);
  ctx.clip();

  const brothG = ctx.createRadialGradient(cx - rx * 0.18, cy - ry * 0.1, 8, cx, cy, rx * 0.95);
  brothG.addColorStop(0.0, '#d94032');
  brothG.addColorStop(0.45, '#a82228');
  brothG.addColorStop(0.82, '#6b1224');
  brothG.addColorStop(1.0, '#420a1a');
  ctx.fillStyle = brothG;
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2.2);

  // 碗内衬底宽面波纹（给红汤丰盛层次）
  ctx.strokeStyle = 'rgba(255,208,216,0.72)';
  ctx.lineWidth = 17 * bm.sc;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.56, cy + ry * 0.08);
  ctx.bezierCurveTo(cx - rx * 0.22, cy - ry * 0.34, cx + rx * 0.14, cy + ry * 0.42, cx + rx * 0.48, cy + ry * 0.02);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(1,205,254,0.34)';
  ctx.lineWidth = 4 * bm.sc;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,192,212,0.58)';
  ctx.lineWidth = 15 * bm.sc;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.34, cy + ry * 0.38);
  ctx.bezierCurveTo(cx - rx * 0.05, cy + ry * 0.02, cx + rx * 0.25, cy - ry * 0.26, cx + rx * 0.58, cy + ry * 0.26);
  ctx.stroke();

  // 卤牛肉块（带霓虹粉/青湿润高光）
  const beefs = [
    [-0.44, -0.14, 0.11, 0.22, -0.25],
    [-0.18, -0.24, 0.12, 0.21, 0.18],
    [0.08, -0.18, 0.11, 0.23, -0.12],
    [0.34, -0.12, 0.10, 0.20, 0.32],
    [-0.32, 0.16, 0.10, 0.19, 0.14],
    [0.18, 0.22, 0.11, 0.20, -0.22],
  ];
  beefs.forEach(([ox, oy, brx, bry, rot], i) => {
    const bx = cx + rx * ox, by = cy + ry * oy;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(rot);
    ctx.fillStyle = '#4e1c1a';
    ctx.beginPath(); ctx.ellipse(0, 0, rx * brx, ry * bry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a2d24';
    ctx.beginPath(); ctx.ellipse(-rx * brx * 0.15, -ry * bry * 0.15, rx * brx * 0.65, ry * bry * 0.6, 0, 0, Math.PI * 2); ctx.fill();
    // 霓虹油光亮点
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,179,199,0.72)' : 'rgba(1,205,254,0.58)';
    ctx.beginPath(); ctx.ellipse(-rx * brx * 0.3, -ry * bry * 0.3, rx * brx * 0.24, ry * bry * 0.22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  });

  // 浮油油花与干红辣椒段
  for (let i = 0; i < 12; i++) {
    const a = i * 2.15 + 0.4;
    const rad = (0.28 + (i % 4) * 0.16);
    const ox = cx + Math.cos(a) * rx * rad;
    const oy = cy + Math.sin(a) * ry * rad * 0.8 + Math.sin(l * 1.8 + i) * 1.5;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,140,195,0.65)' : 'rgba(255,160,72,0.65)';
    ctx.lineWidth = 1.6 * bm.sc;
    ctx.beginPath();
    ctx.ellipse(ox, oy, (7 + (i % 3) * 4) * bm.sc, (3 + (i % 2) * 1.8) * bm.sc, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // 青葱花点缀（薄荷青 #05ffa1）
  ctx.fillStyle = '#05ffa1';
  [[-0.08, 0.04], [0.24, -0.02], [-0.46, 0.06], [0.02, 0.32], [0.44, 0.1]].forEach(([ox, oy]) => {
    ctx.beginPath(); ctx.ellipse(cx + rx * ox, cy + ry * oy, 4.5 * bm.sc, 2.2 * bm.sc, 0.4, 0, Math.PI * 2); ctx.fill();
  });

  // 2.0s 碗落桌时的红汤同心晃动涟漪
  if (l >= 2.0 && l < 3.4) {
    const u = inv(2.0, 3.4, l);
    for (let r = 0; r < 2; r++) {
      const ru = clamp(u - r * 0.16);
      if (ru <= 0) continue;
      ctx.strokeStyle = r === 0 ? `rgba(255,190,220,${0.62 * (1 - ru)})` : `rgba(1,205,254,${0.48 * (1 - ru)})`;
      ctx.lineWidth = (2.4 - r * 0.6) * (1 - ru) + 0.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy + ry * 0.04, rx * (0.2 + 0.68 * easeOut(ru, 2)), ry * (0.2 + 0.62 * easeOut(ru, 2)), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 窗外粉青霓虹在红汤上的游动镜面光
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const glX = cx - rx * 0.25 + Math.sin(l * 2.1) * 12 + bm.landShake * 18;
  const g1 = ctx.createRadialGradient(glX, cy - ry * 0.18, 2, glX, cy - ry * 0.18, rx * 0.34);
  g1.addColorStop(0, 'rgba(255,113,206,0.42)');
  g1.addColorStop(1, 'rgba(255,113,206,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);

  const glX2 = cx + rx * 0.32 + Math.cos(l * 1.9) * 10 - bm.landShake * 14;
  const g2 = ctx.createRadialGradient(glX2, cy - ry * 0.1, 2, glX2, cy - ry * 0.1, rx * 0.28);
  g2.addColorStop(0, 'rgba(1,205,254,0.34)');
  g2.addColorStop(1, 'rgba(1,205,254,0)');
  ctx.fillStyle = g2;
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
  ctx.restore();

  ctx.restore(); // 结束汤面裁剪

  // 5. 瓷白碗沿（高光立体圈）
  ctx.strokeStyle = '#fbf7fc';
  ctx.lineWidth = rx * 0.044;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,113,206,0.55)';
  ctx.lineWidth = 2.2 * bm.sc;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 1, rx * 1.005, ry * 1.005, 0, Math.PI * 0.9, Math.PI * 1.65);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(1,205,254,0.52)';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 1, rx * 1.005, ry * 1.005, 0, Math.PI * 1.72, Math.PI * 2.28);
  ctx.stroke();

  ctx.restore();
}

/** 绘制从碗面升起的蒸汽波热气（粉白/青色柔和光带） */
function drawBowlSteam(ctx, t, l, bm) {
  if (bm.vis <= 0.05) return;
  const alpha = bm.vis * smooth(inv(0.55, 1.4, l));
  const rx = REST_RX * bm.sc;
  const ry = REST_RY * bm.sc;
  const lines = steam(t, [[bm.cx - rx * 0.22, bm.cy - ry * 0.45], [bm.cx + rx * 0.18, bm.cy - ry * 0.35]], 3, 290);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  lines.forEach((s, idx) => {
    const a = alpha * s.alpha * 0.42;
    if (a < 0.01) return;
    // 外层粉/青辉光
    ctx.strokeStyle = idx % 2 === 0 ? `rgba(255,179,199,${a * 0.55})` : `rgba(1,205,254,${a * 0.45})`;
    ctx.lineWidth = 18 * bm.sc;
    polyPath(ctx, s.pts);
    ctx.stroke();
    // 内层软白热气
    ctx.strokeStyle = `rgba(255,245,252,${a * 0.72})`;
    ctx.lineWidth = 6.5 * bm.sc;
    polyPath(ctx, s.pts);
    ctx.stroke();
  });
  ctx.restore();
}

/** 4–6s 从右下入画准备挑面的筷子（避开右下风格卡 x>980, y>840） */
function drawChopsticks(ctx, l, headP) {
  if (l < 3.92) return;
  const enter = easeOut(inv(3.98, 4.92, l), 3);
  const pinch = smooth(inv(4.95, 5.28, l));
  const lift = smooth(inv(5.22, 6.0, l));

  // 目标夹点：先探到碗右侧面条处 (646, 666)，再随面带头部向上偏左移至 H18=(700,620)
  const restTipX = lerp(646, headP[0] - 4, lift);
  const restTipY = lerp(666, headP[1] + 4, lift);
  // 起始点从右侧入画，手柄角度温和微扬，确保远离右下风格卡安全区 (x>980, y>840)
  const tipX = lerp(1120, restTipX, enter);
  const tipY = lerp(705, restTipY, enter);

  const open = (1 - pinch) * 14;
  const sticks = [
    { tip: [tipX - 6, tipY - 6 - open * 0.55], back: [tipX + 430, tipY + 54 - open * 0.15] },
    { tip: [tipX - 2, tipY + 8 + open * 0.55], back: [tipX + 422, tipY + 92 + open * 0.15] },
  ];

  ctx.save();
  ctx.globalAlpha = smooth(inv(3.95, 4.2, l));
  sticks.forEach((st, idx) => {
    const dx = st.back[0] - st.tip[0], dy = st.back[1] - st.tip[1];
    const d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d, ny = dx / d;
    const w0 = 5.5, w1 = 12.5;
    const quad = (ox, oy) => {
      ctx.beginPath();
      ctx.moveTo(st.tip[0] + nx * w0 / 2 + ox, st.tip[1] + ny * w0 / 2 + oy);
      ctx.lineTo(st.back[0] + nx * w1 / 2 + ox, st.back[1] + ny * w1 / 2 + oy);
      ctx.lineTo(st.back[0] - nx * w1 / 2 + ox, st.back[1] - ny * w1 / 2 + oy);
      ctx.lineTo(st.tip[0] - nx * w0 / 2 + ox, st.tip[1] - ny * w0 / 2 + oy);
      ctx.closePath();
    };
    // 软阴影
    quad(4, 10);
    ctx.fillStyle = 'rgba(22,8,40,0.32)';
    ctx.fill();
    // 漆筷主体（深紫棕带霓虹反光）
    quad(0, 0);
    const cg = ctx.createLinearGradient(
      st.tip[0] + nx * 10, st.tip[1] + ny * 10,
      st.tip[0] - nx * 10, st.tip[1] - ny * 10,
    );
    cg.addColorStop(0.0, idx === 0 ? '#ff9de2' : '#85ecff');
    cg.addColorStop(0.28, '#5e2e54');
    cg.addColorStop(0.72, '#2d1536');
    cg.addColorStop(1.0, '#180a22');
    ctx.fillStyle = cg;
    ctx.fill();
    // 顶部细亮边
    ctx.strokeStyle = idx === 0 ? 'rgba(255,179,199,0.75)' : 'rgba(1,205,254,0.7)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(st.tip[0] + nx * w0 * 0.35, st.tip[1] + ny * w0 * 0.35);
    ctx.lineTo(st.back[0] + nx * w1 * 0.35, st.back[1] + ny * w1 * 0.35);
    ctx.stroke();
  });
  ctx.restore();
}

/** VHS 扫描线、偶发上沿跟踪噪声带与左上角磁带 OSD */
function drawVHSOverlay(g, l, bm) {
  const ctx = g.drawingContext;
  const scan = vhsScanlineLayer();

  // 2.0 强拍落桌时扫描线轻微抖动
  const jitterY = Math.round(bm.landShake * 3.5);
  ctx.save();
  ctx.drawImage(scan, BG_X0, jitterY, BG_W, BG_H);

  // 偶发上沿一条磁带跟踪噪声带（三个确定性短窗口，包括 2.0 落桌时刻）
  const bursts = [
    [0.65, 1.02, 42],
    [1.98, 2.38, 34],
    [4.55, 4.92, 54],
  ];
  for (const [t0, t1, baseY] of bursts) {
    if (l < t0 || l > t1) continue;
    const u = inv(t0, t1, l);
    const env = Math.sin(Math.PI * u);
    const bandY = baseY + Math.sin(l * 34) * 5;
    const bandH = 18 + env * 14;
    const frameQ = Math.floor(l * 24);

    // 淡紫半透明跟踪底带
    ctx.fillStyle = `rgba(255,113,206,${0.12 * env})`;
    ctx.fillRect(BG_X0, bandY, BG_W, bandH);
    // 亮白水平噪点线段（确定性 hash2）
    for (let i = 0; i < 68; i++) {
      const h1 = hash2(i, frameQ, 181);
      const h2 = hash2(i, frameQ, 182);
      const h3 = hash2(i, frameQ, 183);
      const nx = BG_X0 + h1 * BG_W;
      const ny = bandY + h2 * bandH;
      const nw = 10 + h3 * 75;
      ctx.fillStyle = i % 5 === 0
        ? `rgba(1,205,254,${0.55 * env})`
        : i % 7 === 0
          ? `rgba(255,113,206,${0.52 * env})`
          : `rgba(255,255,255,${0.48 * env})`;
      ctx.fillRect(nx, ny, nw, 1.8);
    }
    // 细撕裂亮线
    ctx.fillStyle = `rgba(255,245,255,${0.32 * env})`;
    ctx.fillRect(BG_X0, bandY + bandH * 0.5, BG_W, 1.2);
  }

  // 2.0 强拍瞬间的画面左右细红青色差边条（克制而有磁带感）
  if (bm.landPulse > 0.02) {
    const ca = bm.landPulse * 0.22;
    ctx.fillStyle = `rgba(255,113,206,${ca})`;
    ctx.fillRect(VIEW.x0, 0, 10, 1000);
    ctx.fillStyle = `rgba(1,205,254,${ca})`;
    ctx.fillRect(VIEW.x1 - 10, 0, 10, 1000);
  }

  // 左上角复古磁带 PLAY ▶ 提示（放在中央 1000×1000 构图内侧安全位置，不含任何年份）
  const osdA = 0.72 * smooth(inv(0.1, 0.5, l)) * (1 - 0.15 * Math.sin(l * 6));
  ctext(g, 'PLAY ▶', 42, 58, {
    size: 24, font: FONTS.mono, weight: 'bold',
    color: '#05ffa1', alpha: osdA,
    shadow: 'rgba(1,205,254,0.8)', shadowBlur: 8,
  });
  ctext(g, 'SP  HI-FI', 42, 86, {
    size: 16, font: FONTS.mono,
    color: '#ffb3c7', alpha: osdA * 0.78,
    shadow: 'rgba(255,113,206,0.7)', shadowBlur: 6,
  });

  ctx.restore();
}

export default {
  id: 's18_vapor',

  camera(c) {
    const l = clamp(c.local, 0, 6);
    // 强拍轻推（首尾 ±0.3s 精确回到 1，过框不跳）
    const baseZ = nudgeZoom(l, 6, 0.02);
    // 2.0 强拍落桌极轻微镜头震颤（在 2.0–2.45s 内衰减归零）
    const dt = Math.max(0, l - 2.0);
    const j = l >= 2.0 && l < 2.6 ? Math.sin(dt * 34) * Math.exp(-dt * 10) * 2.5 : 0;
    return { zoom: baseZ, cx: 500, cy: 500 + j };
  },

  draw(g, c) {
    const ctx = g.drawingContext;
    const l = clamp(c.local, 0, 6);
    const bm = bowlMotion(l);

    // 1. 静态底板（窗外粉紫夜街 + 夕阳网格 + 店内窗框与墙柜 + 白底蓝边搪瓷桌面）
    ctx.drawImage(vaporBackdropLayer(), BG_X0, 0, BG_W, BG_H);
    // 2. 窗玻璃霓虹倒影（「板面」「牛肉」轻闪）
    drawWindowReflections(ctx, l, bm.landPulse);
    // 3. 搪瓷桌面动态霓虹反光 & 碗落桌波纹
    drawTableReflections(ctx, l, bm);
    // 4. 后景手掌与碗
    drawHands(ctx, bm, false);
    drawVaporBowl(ctx, l, bm);
    // 5. 碗上升腾的热气
    drawBowlSteam(ctx, c.t, l, bm);
  },

  shapeRibbon(rib, c) {
    const l = clamp(c.local, 0, 6);
    // 在 2.4–4.9s 让面带在红汤碗中舒展盘绕，再顺势准备被筷子挑起（首尾 0.6s 由 main 自动混回 rig）
    const inBowl = smooth(inv(2.1, 2.8, l)) * (1 - smooth(inv(4.6, 5.35, l)));
    if (inBowl <= 0.001) return null;
    const n = rib.pts.length;
    const target = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      // 碗内宽面 S 形优雅铺展，尾端没入红汤左侧，头部探向右侧筷子位
      const bx = REST_X - 125 + u * 275 + Math.sin(u * Math.PI * 2.1 + l * 1.1) * 22;
      const by = REST_Y + 14 + Math.sin(u * Math.PI * 2.4 - 0.6) * 26 - Math.pow(u, 3) * 18;
      target.push([
        lerp(rib.pts[i][0], bx, inBowl),
        lerp(rib.pts[i][1], by, inBowl),
      ]);
    }
    return { pts: resample(target, n), w: lerp(rib.w, 29, inBowl) };
  },

  drawRibbon(g, rib, c) {
    if (!rib.visible || rib.pts.length < 2) return;
    const ctx = g.drawingContext;
    const l = clamp(c.local, 0, 6);
    // 0–1.8s 由上一格升出的轻薄蒸汽渐变凝实为蒸汽波粉青质感宽面
    const solid = smoother(inv(0.95, 2.15, l));
    const bm = bowlMotion(l);

    const widthFn = (u) => {
      const taper = 0.35 + 0.65 * Math.min(1, u * 5.5);
      const steamW = rib.w * (1.15 - 0.3 * u) * taper;
      const noodleW = rib.w * taper;
      return lerp(steamW, noodleW, solid);
    };

    const poly = ribbonPolygon(rib.pts, widthFn);

    ctx.save();
    // 1. 蒸汽阶段柔和粉青霓虹外晕（0–1.8s 如轻雾飘落，凝实后变为微妙霓虹泛光）
    ctx.save();
    ctx.globalAlpha = lerp(0.36, 0.22, solid);
    ctx.strokeStyle = '#ff71ce';
    ctx.lineWidth = lerp(24, 9, solid);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    polyPath(ctx, rib.pts);
    ctx.stroke();
    ctx.restore();

    // 2. 青色色差阴影偏置层（蒸汽波经典青影 + 轻微 RGB 错位）
    const caOff = 3.0 + bm.landPulse * 3.5;
    ctx.save();
    ctx.translate(caOff, 3.0);
    polyPath(ctx, poly, true);
    ctx.fillStyle = `rgba(1,205,254,${lerp(0.20, 0.72, solid)})`;
    ctx.fill();
    ctx.restore();

    // 3. 面带主体（粉调高光 + 奶油粉面体 + 青色背光边）
    ctx.save();
    polyPath(ctx, poly, true);
    const p0 = rib.pts[0], p1 = rib.pts[rib.pts.length - 1];
    const ng = ctx.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
    if (solid < 0.99) {
      ng.addColorStop(0, `rgba(255,215,238,${lerp(0.28, 0.92, solid)})`);
      ng.addColorStop(0.5, `rgba(255,186,210,${lerp(0.42, 0.96, solid)})`);
      ng.addColorStop(1, `rgba(255,244,250,${lerp(0.55, 0.98, solid)})`);
    } else {
      ng.addColorStop(0, '#f29bc4');
      ng.addColorStop(0.45, '#ffc4dc');
      ng.addColorStop(1, '#fff0f7');
    }
    ctx.fillStyle = ng;
    ctx.fill();

    // 4. 面带内部 VHS 水平扫描线纹理（裁剪在面带多边形内）
    ctx.clip();
    let minY = 1000, maxY = 0, minX = 1400, maxX = -400;
    for (const p of poly) {
      if (p[0] < minX) minX = p[0];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
    ctx.fillStyle = `rgba(45,27,78,${0.18 * solid + 0.06})`;
    const yStart = Math.floor(minY / 5) * 5;
    for (let y = yStart; y <= maxY; y += 5) {
      ctx.fillRect(minX - 2, y, maxX - minX + 4, 1.6);
    }
    // 粉色高光边缘（沿面带上方偏移描线）
    ctx.strokeStyle = `rgba(255,245,252,${0.75 * solid + 0.2})`;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.save();
    ctx.translate(-2.2, -3.2);
    polyPath(ctx, rib.pts);
    ctx.stroke();
    ctx.restore();

    // 青色底部暗边
    ctx.strokeStyle = `rgba(1,205,254,${0.55 * solid + 0.15})`;
    ctx.lineWidth = 3.5;
    ctx.save();
    ctx.translate(2.5, 4.0);
    polyPath(ctx, rib.pts);
    ctx.stroke();
    ctx.restore();

    ctx.restore(); // 结束裁剪

    // 5. 外轮廓细粉色霓虹收边
    polyPath(ctx, poly, true);
    ctx.strokeStyle = `rgba(255,113,206,${0.48 * solid + 0.18})`;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.restore();
  },

  drawFront(g, c) {
    const ctx = g.drawingContext;
    const l = clamp(c.local, 0, 6);
    const bm = bowlMotion(l);
    const rib = c.ribShaped || c.rib;

    // 1. 搭在碗沿的前景拇指
    drawHands(ctx, bm, true);
    // 2. 4–6s 右下入画的筷子
    drawChopsticks(ctx, l, rib.head.p);
    // 3. 全屏 VHS 扫描线、跟踪噪声带与 OSD
    drawVHSOverlay(g, l, bm);
  },
};
