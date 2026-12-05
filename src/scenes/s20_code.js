// s20_code.js：第 20 格「代码美学 · Code Art」（119–125s，local 0–6s）
// 深色代码编辑器（#1e1f24），原创标签页「bowl.js」，左侧语法高亮代码同步高亮，右侧网格画布逐拍以贝塞尔矢量路径绘出：
// - 0–1s 接第 19 格挑起的面带成为带控制点与手柄的贝塞尔路径；
// - 1.0 碗口（严格使用 bowl(t): c=(500,640), rx=280, ry=84，与片尾无缝承接）
// - 1.5 碗身（带蓝边）
// - 2.0 宽面带落入碗中
// - 2.5 牛肉块
// - 3.0 红油圆环与葱花辣椒
// - 3.5 蒸汽曲线
// - 4–5s 左侧代码面板滑出、网格与控制点淡出，暖色材质填充与后厨般暖光晕淡入；
// - 5–6s 完整面碗安静留在暖光里，面带头部停在 H20=(480,570)，与 125.000s 片尾硬切及 7×3 画墙第 20 格无缝衔接！
import { FONTS, polyPath, ribbonPolygon, resample, ctext } from '../kit/kit.js';
import { clamp, lerp, inv, smooth, smoother, easeInOut, easeOut, pulse, nudgeZoom } from '../beat/beat.js';
import { bowl, steam } from '../rig/rig.js';
import {
  editorGridLayer,
  codePanelLayer,
  warmBackdropLayer,
  drawAnchor,
  drawHandlePair,
  strokePartial,
  sampleEllipse,
  sampleCubic,
  FULL_X0,
  FULL_W,
  FULL_H,
  PANEL_X0,
  PANEL_W,
  CODE_TOP,
  LINE_H,
} from './lib/s20_code_art.js';

// 7 块卤牛肉配置（相对碗口 rx, ry 的归一化偏移，避免遮挡 H20=(480,570) 处的面带头部）
const BEEF_SPECS = [
  { ox: -0.48, oy: -0.14, rx: 0.115, ry: 0.21, rot: -0.22 },
  { ox: -0.24, oy: -0.26, rx: 0.125, ry: 0.22, rot: 0.16 },
  { ox: 0.16, oy: -0.28, rx: 0.12, ry: 0.21, rot: -0.14 },
  { ox: 0.42, oy: -0.12, rx: 0.11, ry: 0.20, rot: 0.26 },
  { ox: -0.36, oy: 0.24, rx: 0.115, ry: 0.20, rot: 0.12 },
  { ox: 0.08, oy: 0.30, rx: 0.12, ry: 0.21, rot: -0.20 },
  { ox: 0.36, oy: 0.20, rx: 0.105, ry: 0.19, rot: 0.18 },
];

// 14 个红油圆环与浮油点配置
const OIL_SPECS = [
  [-0.64, 0.02, 16], [-0.46, 0.42, 13], [-0.28, -0.52, 14], [-0.14, 0.08, 18],
  [0.02, -0.44, 12], [0.22, 0.06, 17], [0.54, 0.04, 15], [0.62, -0.18, 11],
  [-0.56, -0.34, 11], [-0.04, 0.48, 15], [0.28, 0.44, 12], [0.48, 0.32, 13],
  [-0.38, -0.02, 10], [0.14, -0.10, 11],
];

// 碗内衬底宽面贝塞尔控制点（在暖色 reveal 后和 7×3 画墙静态缩略图里保证面碗始终饱满诱人）
function companionNoodlePaths(cx, cy, rx, ry) {
  return [
    sampleCubic(
      [cx - rx * 0.66, cy + ry * 0.08],
      [cx - rx * 0.34, cy - ry * 0.42],
      [cx + rx * 0.06, cy + ry * 0.48],
      [cx + rx * 0.56, cy - ry * 0.04],
      36,
    ),
    sampleCubic(
      [cx - rx * 0.52, cy + ry * 0.38],
      [cx - rx * 0.14, cy + ry * 0.62],
      [cx + rx * 0.24, cy - ry * 0.36],
      [cx + rx * 0.62, cy + ry * 0.26],
      36,
    ),
    sampleCubic(
      [cx - rx * 0.40, cy - ry * 0.32],
      [cx - rx * 0.02, cy - ry * 0.56],
      [cx + rx * 0.30, cy + ry * 0.22],
      [cx + rx * 0.44, cy + ry * 0.46],
      32,
    ),
  ];
}

/** 左侧代码面板 + 同步高亮行（4.0–4.95s 向左滑出画外） */
function drawCodePanel(ctx, l) {
  const slideOut = easeInOut(inv(4.0, 4.95, l));
  if (slideOut >= 0.999) return;
  const x = PANEL_X0 - slideOut * (PANEL_W + 60);
  const alpha = 1 - smooth(inv(4.55, 4.95, l));

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, 0);

  // 确定当前拍对应的代码高亮区间（行号 0-based）
  let row0 = 3, row1 = 3, beatAt = 0;
  if (l < 1.0) { row0 = 3; row1 = 3; beatAt = 0.0; }
  else if (l < 1.5) { row0 = 4; row1 = 6; beatAt = 1.0; }
  else if (l < 2.0) { row0 = 8; row1 = 10; beatAt = 1.5; }
  else if (l < 2.5) { row0 = 12; row1 = 14; beatAt = 2.0; }
  else if (l < 3.0) { row0 = 16; row1 = 17; beatAt = 2.5; }
  else if (l < 3.5) { row0 = 19; row1 = 20; beatAt = 3.0; }
  else if (l < 4.0) { row0 = 22; row1 = 23; beatAt = 3.5; }
  else { row0 = 25; row1 = 25; beatAt = 4.0; }

  const pGlow = pulse(l, beatAt, 0.38);

  // 缓存的代码静态层
  ctx.drawImage(codePanelLayer(), 0, 0);

  // 当前高亮行背景带与左侧金色指示条
  const hy = CODE_TOP + row0 * LINE_H - LINE_H * 0.5;
  const hh = (row1 - row0 + 1) * LINE_H;
  ctx.fillStyle = `rgba(255,207,112,${0.10 + pGlow * 0.11})`;
  ctx.fillRect(68, hy, PANEL_W - 69, hh);
  ctx.fillStyle = '#ffcf70';
  ctx.fillRect(66, hy, 3.5, hh);
  // 行号高亮小圆点
  ctx.fillStyle = '#ffcf70';
  ctx.beginPath();
  ctx.arc(16, CODE_TOP + row1 * LINE_H, 3.5 + pGlow * 1.4, 0, Math.PI * 2);
  ctx.fill();

  // 当前活动行尾闪烁光标
  const blink = Math.floor(l * 4) % 2 === 0 ? 0.9 : 0.25;
  ctx.fillStyle = `rgba(255,207,112,${blink})`;
  ctx.fillRect(PANEL_W - 36, CODE_TOP + row1 * LINE_H - 9, 2.5, 18);

  // 右下代码面板顶部的小执行进度条（0–4s 走满）
  const prog = clamp(l / 4.0);
  ctx.fillStyle = 'rgba(255,207,112,0.18)';
  ctx.fillRect(0, 52, PANEL_W, 2.5);
  ctx.fillStyle = '#ffcf70';
  ctx.fillRect(0, 52, PANEL_W * prog, 2.5);

  ctx.restore();
}

/** 碗身与蓝边绘制（1.5s 矢量描边 → 4–5s 暖白瓷釉填充） */
function drawBowlBody(ctx, cx, cy, rx, ry, l, warm, guideA) {
  const prog = smoother(inv(1.5, 1.96, l));
  if (prog <= 0.001) return;

  const footW = rx * 0.54;
  const footY = cy + rx * 0.68;

  // 碗身左右两条对称三次贝塞尔曲线（与 outro.js 轮廓一致且更具瓷碗弧度）
  const leftCurve = sampleCubic(
    [cx - rx, cy],
    [cx - rx * 0.95, cy + rx * 0.42],
    [cx - rx * 0.68, cy + rx * 0.66],
    [cx - footW, footY],
    28,
  );
  const rightCurve = sampleCubic(
    [cx + rx, cy],
    [cx + rx * 0.95, cy + rx * 0.42],
    [cx + rx * 0.68, cy + rx * 0.66],
    [cx + footW, footY],
    28,
  );
  const footArc = sampleEllipse(cx, footY, footW, ry * 0.34, 0, Math.PI, 28);
  const blueBand = sampleEllipse(cx, cy + rx * 0.20, rx * 0.87, ry * 0.87, 0.09, Math.PI - 0.09, 44);
  const blueSub = sampleEllipse(cx, cy + rx * 0.275, rx * 0.81, ry * 0.81, 0.13, Math.PI - 0.13, 36);

  // 1. 暖色材质阶段（4–5s 淡入）：柔和桌面投影 + 温润瓷白碗身 + 蓝边
  if (warm > 0.005) {
    ctx.save();
    ctx.globalAlpha = warm;

    // 碗底落在暖木桌上的柔和投影
    const shG = ctx.createRadialGradient(cx, footY + 18, footW * 0.25, cx, footY + 22, rx * 0.98);
    shG.addColorStop(0.0, 'rgba(14,6,2,0.68)');
    shG.addColorStop(0.55, 'rgba(18,8,3,0.34)');
    shG.addColorStop(1.0, 'rgba(18,8,3,0)');
    ctx.fillStyle = shG;
    ctx.beginPath();
    ctx.ellipse(cx, footY + 20, rx * 0.96, ry * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();

    // 碗足圈
    ctx.fillStyle = '#ddd2c1';
    ctx.beginPath();
    ctx.ellipse(cx, footY, footW, ry * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b9ab97';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 瓷白碗身主体路径
    const bodyPath = () => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI);
      ctx.bezierCurveTo(cx - rx * 0.95, cy + rx * 0.42, cx - rx * 0.68, cy + rx * 0.66, cx - footW, footY);
      ctx.ellipse(cx, footY, footW, ry * 0.34, 0, Math.PI, 0, true);
      ctx.bezierCurveTo(cx + rx * 0.68, cy + rx * 0.66, cx + rx * 0.95, cy + rx * 0.42, cx + rx, cy);
      ctx.closePath();
    };
    bodyPath();
    const bodyG = ctx.createLinearGradient(cx - rx, cy, cx + rx, footY);
    bodyG.addColorStop(0.0, '#fbf6ee');
    bodyG.addColorStop(0.28, '#f4ede1');
    bodyG.addColorStop(0.68, '#dfd4c2');
    bodyG.addColorStop(1.0, '#b5a48e');
    ctx.fillStyle = bodyG;
    ctx.fill();

    // 碗身受光体积感与蓝边装饰带
    ctx.save();
    bodyPath();
    ctx.clip();
    // 顶部暖灯落在碗左侧的釉面高光
    const gl = ctx.createRadialGradient(cx - rx * 0.42, cy + rx * 0.22, 8, cx - rx * 0.42, cy + rx * 0.26, rx * 0.56);
    gl.addColorStop(0.0, 'rgba(255,244,224,0.62)');
    gl.addColorStop(0.55, 'rgba(255,216,162,0.18)');
    gl.addColorStop(1.0, 'rgba(255,216,162,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(cx - rx, cy, rx * 2, rx * 0.8);

    // 底部柔和环境遮蔽阴影
    const ao = ctx.createLinearGradient(0, footY - 50, 0, footY + 35);
    ao.addColorStop(0, 'rgba(42,24,12,0)');
    ao.addColorStop(1, 'rgba(42,24,12,0.34)');
    ctx.fillStyle = ao;
    ctx.fillRect(cx - rx, footY - 50, rx * 2, 95);

    // 蓝边瓷纹（#2f5d8a，呼应 outro.js 的 drawBowl）
    ctx.strokeStyle = '#2f5d8a';
    ctx.lineWidth = rx * 0.034;
    ctx.lineCap = 'round';
    polyPath(ctx, blueBand);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(47,93,138,0.48)';
    ctx.lineWidth = rx * 0.012;
    polyPath(ctx, blueSub);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  // 2. 矢量线框阶段（1.5–4.8s，随暖光淡出）
  if (guideA > 0.01) {
    ctx.save();
    ctx.globalAlpha = guideA;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 左右碗身轮廓描边
    ctx.strokeStyle = '#c8d3f5';
    ctx.lineWidth = 2.2;
    strokePartial(ctx, leftCurve, prog);
    strokePartial(ctx, rightCurve, prog);

    // 碗足线框
    const footU = inv(0.55, 1.0, prog);
    if (footU > 0) {
      ctx.strokeStyle = 'rgba(200,211,245,0.65)';
      ctx.lineWidth = 1.6;
      strokePartial(ctx, footArc, footU);
    }

    // 蓝边矢量描边（在 1.68–2.0s 绘出）
    const bandU = smoother(inv(1.68, 2.02, l));
    if (bandU > 0) {
      ctx.strokeStyle = '#61afef';
      ctx.lineWidth = 3.2;
      strokePartial(ctx, blueBand, bandU);
      ctx.strokeStyle = 'rgba(97,175,239,0.45)';
      ctx.lineWidth = 1.2;
      strokePartial(ctx, blueSub, bandU);
    }

    // 碗身贝塞尔控制点与手柄
    const hA = smoother(inv(1.52, 1.82, l));
    drawHandlePair(ctx, cx - rx, cy, cx - rx, cy - 42, cx - rx * 0.95, cy + rx * 0.36, hA * 0.85, '#61afef');
    drawHandlePair(ctx, cx + rx, cy, cx + rx, cy - 42, cx + rx * 0.95, cy + rx * 0.36, hA * 0.85, '#61afef');
    drawAnchor(ctx, cx - footW, footY, footU, '#c8d3f5', 6.5);
    drawAnchor(ctx, cx + footW, footY, footU, '#c8d3f5', 6.5);
    ctx.restore();
  }
}

/** 碗内红汤、伴随宽面、卤牛肉、红油圆环与葱花辣椒 */
function drawBowlContents(ctx, cx, cy, rx, ry, l, warm, guideA) {
  const rimProg = smoother(inv(1.0, 1.48, l));
  const noodleProg = smoother(inv(2.0, 2.5, l));
  const beefProg = smoother(inv(2.5, 2.98, l));
  const oilProg = smoother(inv(3.0, 3.48, l));

  // ---------- A. 碗口内壁与红汤底（暖色填充阶段） ----------
  if (warm > 0.005) {
    ctx.save();
    ctx.globalAlpha = warm;

    // 瓷白内壁底
    ctx.fillStyle = '#efe7da';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // 汤面裁剪区
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy + ry * 0.05, rx * 0.94, ry * 0.87, 0, 0, Math.PI * 2);
    ctx.clip();

    // 浓郁红汤底色（深红褐边缘 + 温暖琥珀中心）
    const brothG = ctx.createRadialGradient(cx - rx * 0.14, cy - ry * 0.08, 12, cx, cy, rx * 0.96);
    brothG.addColorStop(0.0, '#d4481e');
    brothG.addColorStop(0.42, '#ac2d14');
    brothG.addColorStop(0.78, '#781b0c');
    brothG.addColorStop(1.0, '#4f1006');
    ctx.fillStyle = brothG;
    ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2.2);

    // 伴随宽面（浸润在红汤里，给画面及 7×3 画墙丰盛的宽面层次）
    const compPaths = companionNoodlePaths(cx, cy, rx, ry);
    compPaths.forEach((pts, idx) => {
      const poly = ribbonPolygon(pts, (u) => (idx === 0 ? 28 : 23) * (0.45 + 0.55 * Math.sin(u * Math.PI)));
      ctx.save();
      polyPath(ctx, poly, true);
      ctx.fillStyle = idx === 0 ? '#f3d185' : idx === 1 ? '#e8be6c' : '#dfb15c';
      ctx.fill();
      ctx.strokeStyle = 'rgba(176,56,22,0.52)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // 柔和面条顶面高光
      ctx.strokeStyle = 'rgba(255,244,210,0.45)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      polyPath(ctx, pts);
      ctx.stroke();
      ctx.restore();
    });

    // 7 块卤牛肉（厚实酱色、带焦糖边缘与暖光油亮高光）
    BEEF_SPECS.forEach((bf) => {
      const bx = cx + rx * bf.ox, by = cy + ry * bf.oy;
      const brx = rx * bf.rx, bry = ry * bf.ry;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(bf.rot);
      // 汤面浸影
      ctx.fillStyle = 'rgba(38,10,4,0.48)';
      ctx.beginPath(); ctx.ellipse(2, 4, brx * 1.05, bry * 1.05, 0, 0, Math.PI * 2); ctx.fill();
      // 牛肉主体
      const bg = ctx.createRadialGradient(-brx * 0.25, -bry * 0.25, 2, 0, 0, brx * 1.1);
      bg.addColorStop(0.0, '#8d4122');
      bg.addColorStop(0.55, '#5f2713');
      bg.addColorStop(1.0, '#3a1409');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.ellipse(0, 0, brx, bry, 0, 0, Math.PI * 2); ctx.fill();
      // 纤维纹理线
      ctx.strokeStyle = 'rgba(42,14,6,0.42)';
      ctx.lineWidth = 1.4;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(-brx * 0.55, k * bry * 0.34);
        ctx.quadraticCurveTo(0, k * bry * 0.34 - 2.5, brx * 0.52, k * bry * 0.34 + 1.5);
        ctx.stroke();
      }
      // 暖光油润高光
      ctx.fillStyle = 'rgba(255,214,158,0.52)';
      ctx.beginPath(); ctx.ellipse(-brx * 0.28, -bry * 0.32, brx * 0.26, bry * 0.20, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    // 红油圆环、油珠、干辣椒段与绿葱花
    OIL_SPECS.forEach(([ox, oy, rad], i) => {
      const px = cx + rx * ox;
      const py = cy + ry * oy + Math.sin(l * 1.5 + i * 1.3) * 1.2;
      ctx.fillStyle = 'rgba(240,108,34,0.42)';
      ctx.beginPath(); ctx.ellipse(px, py, rad, rad * 0.44, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,172,82,0.72)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,235,195,0.68)';
      ctx.beginPath(); ctx.arc(px - rad * 0.32, py - rad * 0.14, 1.8, 0, Math.PI * 2); ctx.fill();
    });

    // 两枚干红辣椒（板面标志元素）
    [[-0.58, 0.16, 0.35], [0.48, -0.26, -0.45]].forEach(([ox, oy, rot]) => {
      ctx.save();
      ctx.translate(cx + rx * ox, cy + ry * oy);
      ctx.rotate(rot);
      ctx.fillStyle = '#9c160c';
      ctx.beginPath();
      ctx.moveTo(-20, 0); ctx.quadraticCurveTo(0, -11, 22, -2); ctx.quadraticCurveTo(2, 9, -20, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,150,100,0.45)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-12, -2); ctx.quadraticCurveTo(2, -6, 14, -2); ctx.stroke();
      ctx.restore();
    });

    // 新鲜葱花香菜点缀
    [[-0.18, 0.26], [0.26, -0.08], [-0.42, -0.02], [0.02, 0.14], [0.46, 0.08], [-0.08, -0.34]].forEach(([ox, oy], i) => {
      ctx.save();
      ctx.translate(cx + rx * ox, cy + ry * oy);
      ctx.rotate(i * 0.7);
      ctx.fillStyle = i % 2 === 0 ? '#5fa84e' : '#7ac265';
      ctx.beginPath(); ctx.ellipse(0, 0, 6.2, 3.0, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    // 汤面呼吸般流动的暖光高光
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const sx = cx - rx * 0.22 + Math.sin(l * 1.1) * 14;
    const sg = ctx.createRadialGradient(sx, cy - ry * 0.16, 4, sx, cy - ry * 0.16, rx * 0.42);
    sg.addColorStop(0, 'rgba(255,220,162,0.34)');
    sg.addColorStop(1, 'rgba(255,220,162,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
    ctx.restore();

    ctx.restore(); // 结束汤面裁剪

    // 瓷白碗沿（高光立体圈，与 outro.js 保持一致的 rx*0.045 碗沿）
    ctx.strokeStyle = '#fbf7f0';
    ctx.lineWidth = rx * 0.044;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    // 碗沿受顶光照亮的暖金高光弧
    ctx.strokeStyle = 'rgba(255,232,192,0.72)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 2, rx * 0.995, ry * 0.995, 0, Math.PI * 1.05, Math.PI * 1.85);
    ctx.stroke();

    ctx.restore();
  }

  // ---------- B. 矢量路径逐拍描边与控制点阶段（1.0–4.8s） ----------
  if (guideA > 0.01) {
    ctx.save();
    ctx.globalAlpha = guideA;

    // 1.0s 碗口椭圆与边界框 + 十字尺寸标注
    if (rimProg > 0.001) {
      const boxA = smoother(inv(1.0, 1.22, l));
      // 虚线外接框与中心十字轴
      ctx.save();
      ctx.strokeStyle = `rgba(97,175,239,${0.32 * boxA})`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(cx - rx, cy - ry, rx * 2, ry * 2);
      ctx.beginPath();
      ctx.moveTo(cx - rx - 24, cy); ctx.lineTo(cx + rx + 24, cy);
      ctx.moveTo(cx, cy - ry - 20); ctx.lineTo(cx, cy + ry + 20);
      ctx.stroke();
      ctx.setLineDash([]);
      // 尺寸文字标注
      ctx.font = `13px ${FONTS.mono}`;
      ctx.fillStyle = `rgba(255,207,112,${0.82 * boxA})`;
      ctx.textAlign = 'left';
      ctx.fillText('c(500, 640)', cx + 8, cy - 10);
      ctx.fillStyle = `rgba(97,175,239,${0.82 * boxA})`;
      ctx.fillText('rx: 280', cx + rx * 0.48, cy - ry - 10);
      ctx.fillText('ry: 84', cx + rx + 10, cy - ry * 0.42);
      ctx.restore();

      // 碗口椭圆逐段描边
      const rimPts = sampleEllipse(cx, cy, rx, ry, -Math.PI, Math.PI, 84);
      ctx.strokeStyle = '#ffcf70';
      ctx.lineWidth = 3.0;
      const tip = strokePartial(ctx, rimPts, rimProg);
      // 正在绘制时的笔尖亮圈
      if (rimProg < 0.99 && tip) {
        ctx.fillStyle = '#fff4d4';
        ctx.beginPath(); ctx.arc(tip[0], tip[1], 5, 0, Math.PI * 2); ctx.fill();
      }

      // 四个主方位贝塞尔控制点与手柄（kappa ≈ 0.5523）
      const kx = rx * 0.5523, ky = ry * 0.5523;
      const hA = smoother(inv(1.12, 1.48, l));
      drawHandlePair(ctx, cx, cy - ry, cx - kx, cy - ry, cx + kx, cy - ry, hA * 0.72, '#c678dd');
      drawHandlePair(ctx, cx, cy + ry, cx - kx, cy + ry, cx + kx, cy + ry, hA * 0.72, '#c678dd');
      drawAnchor(ctx, cx - rx, cy, boxA, '#ffcf70', 7.5);
      drawAnchor(ctx, cx + rx, cy, boxA, '#ffcf70', 7.5);
      drawAnchor(ctx, cx, cy - ry, hA, '#ffcf70', 7.5);
      drawAnchor(ctx, cx, cy + ry, hA, '#ffcf70', 7.5);
    }

    // 2.0s 碗内伴随宽面矢量预览线
    if (noodleProg > 0.001) {
      const compPaths = companionNoodlePaths(cx, cy, rx, ry);
      ctx.lineCap = 'round';
      compPaths.forEach((pts, idx) => {
        const u = clamp((noodleProg - idx * 0.14) / 0.72);
        if (u <= 0) return;
        ctx.strokeStyle = 'rgba(255,207,112,0.55)';
        ctx.lineWidth = 2.0;
        strokePartial(ctx, pts, u);
        drawAnchor(ctx, pts[0][0], pts[0][1], u * 0.75, '#ffcf70', 5);
        drawAnchor(ctx, pts[pts.length - 1][0], pts[pts.length - 1][1], u * 0.75, '#ffcf70', 5);
      });
    }

    // 2.5s 卤牛肉块矢量轮廓 + 顶点标记
    if (beefProg > 0.001) {
      BEEF_SPECS.forEach((bf, i) => {
        const u = easeOut(inv(i * 0.09, i * 0.09 + 0.45, beefProg), 2);
        if (u <= 0) return;
        const bx = cx + rx * bf.ox, by = cy + ry * bf.oy;
        const brx = rx * bf.rx, bry = ry * bf.ry;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(bf.rot);
        const pts = sampleEllipse(0, 0, brx, bry, 0, Math.PI * 2, 28);
        ctx.fillStyle = `rgba(209,154,102,${0.12 * u})`;
        polyPath(ctx, pts, true);
        ctx.fill();
        ctx.strokeStyle = '#d19a66';
        ctx.lineWidth = 1.9;
        strokePartial(ctx, pts, u);
        drawAnchor(ctx, -brx, 0, u, '#d19a66', 4.5);
        drawAnchor(ctx, brx, 0, u, '#d19a66', 4.5);
        ctx.restore();
      });
    }

    // 3.0s 红油圆环与半径辅助线
    if (oilProg > 0.001) {
      OIL_SPECS.forEach(([ox, oy, rad], i) => {
        const u = easeOut(inv(i * 0.04, i * 0.04 + 0.45, oilProg), 2);
        if (u <= 0) return;
        const px = cx + rx * ox;
        const py = cy + ry * oy;
        ctx.strokeStyle = '#e06c75';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(px, py, rad * u, rad * 0.44 * u, 0, 0, Math.PI * 2);
        ctx.stroke();
        // 半径矢量细线
        if (i < 6) {
          ctx.strokeStyle = 'rgba(224,108,117,0.55)';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + rad * u, py); ctx.stroke();
          ctx.fillStyle = '#e06c75';
          ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI * 2); ctx.fill();
        }
      });
    }

    ctx.restore();
  }
}

/** 3.5s 蒸汽曲线（先是带控制点的矢量样条，4–5s 转为暖光中升腾的柔白热气） */
function drawSteamLayer(ctx, cx, cy, ry, t, l, warm, guideA) {
  const prog = smoother(inv(3.5, 4.02, l));
  if (prog <= 0.001) return;

  // 与 outro.js 使用完全相同的 steam(t, [[cx, cy - ry]], 3, 280) 构图呼应
  const lines = steam(t, [[cx, cy - ry]], 3, 280);

  // 1. 矢量曲线 + 控制点（3.5–4.7s）
  if (guideA > 0.01) {
    ctx.save();
    ctx.globalAlpha = guideA;
    ctx.lineCap = 'round';
    lines.forEach((s, idx) => {
      const u = clamp((prog - idx * 0.1) / 0.8);
      if (u <= 0 || s.alpha <= 0.02) return;
      ctx.strokeStyle = `rgba(152,195,121,${0.85 * s.alpha})`;
      ctx.lineWidth = 2.0;
      strokePartial(ctx, s.pts, u);

      // 中段锚点与切线手柄
      const mid = Math.floor(s.pts.length * 0.45);
      const a = s.pts[mid], b = s.pts[Math.min(s.pts.length - 1, mid + 2)];
      const dx = (b[0] - a[0]) * 1.4, dy = (b[1] - a[1]) * 1.4;
      if (u > 0.5) {
        drawHandlePair(ctx, a[0], a[1], a[0] - dx, a[1] - dy, a[0] + dx, a[1] + dy, s.alpha * 0.72, '#98c379');
        drawAnchor(ctx, a[0], a[1], s.alpha * 0.9, '#98c379', 5.5);
      }
    });
    ctx.restore();
  }

  // 2. 暖光中的柔和热气（4.0–6.0s 淡入，与 outro.js 柔和蒸汽一脉相承）
  if (warm > 0.01) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    lines.forEach((s) => {
      const a = warm * s.alpha;
      if (a <= 0.01) return;
      // 柔和琥珀外晕
      ctx.strokeStyle = `rgba(255,214,158,${0.18 * a})`;
      ctx.lineWidth = 22;
      polyPath(ctx, s.pts);
      ctx.stroke();
      // 柔白主气缕
      ctx.strokeStyle = `rgba(255,248,236,${0.42 * a})`;
      ctx.lineWidth = 8.5;
      polyPath(ctx, s.pts);
      ctx.stroke();
    });
    ctx.restore();
  }
}

export default {
  id: 's20_code',

  camera(c) {
    const l = clamp(c.local, 0, 6);
    // 强拍轻推，段首 0–0.3s 与段尾 5.0–6.0s 精确为 1，确保 125.000s 硬切到片尾零跳变
    if (l >= 4.8) return { zoom: 1, cx: 500, cy: 500 };
    return { zoom: nudgeZoom(l, 4.8, 0.018), cx: 500, cy: 500 };
  },

  draw(g, c) {
    const ctx = g.drawingContext;
    const l = clamp(c.local, 0, 6);
    const b = bowl(c.t); // 严格使用 rig.bowl(t): c=(500,640), rx=280, ry=84
    const [cx, cy] = b.c;
    const { rx, ry } = b;

    // 4.0–5.15s：代码/网格淡出，暖色填充与后厨暖光晕淡入
    const warm = smoother(inv(4.0, 5.15, l));
    const guideA = 1 - smoother(inv(3.95, 4.82, l));

    // 1. 深色网格画布底板
    if (warm < 0.999) {
      ctx.drawImage(editorGridLayer(), FULL_X0, 0, FULL_W, FULL_H);
    }

    // 2. 暖光厨房静物底板（4–5.15s 淡入，5–6s 充满温暖静谧氛围）
    if (warm > 0.002) {
      ctx.save();
      ctx.globalAlpha = warm;
      ctx.drawImage(warmBackdropLayer(), FULL_X0, 0, FULL_W, FULL_H);
      ctx.restore();
    }

    // 3. 碗身（1.5s 描边 + 4–5s 瓷白蓝边填充）
    drawBowlBody(ctx, cx, cy, rx, ry, l, warm, guideA);

    // 4. 碗口 + 红汤 + 衬底宽面 + 牛肉 + 红油（1.0 / 2.0 / 2.5 / 3.0s 逐拍绘出）
    drawBowlContents(ctx, cx, cy, rx, ry, l, warm, guideA);

    // 5. 蒸汽曲线（3.5s 矢量描边 → 4–6s 暖光柔气）
    drawSteamLayer(ctx, cx, cy, ry, c.t, l, warm, guideA);
  },

  shapeRibbon(rib, c) {
    const l = clamp(c.local, 0, 6);
    // 1.3–4.6s：让空中悬垂的贝塞尔路径在 2.0 强拍平滑落入碗中并优雅盘绕，避免长拖尾僵硬留在空中；
    // 4.4–5.2s 平滑过渡回已在碗内盘好的 rig 曲线，确保 5.4–6.0s 与片尾 125.000s 精确零缝一致。
    const drop = smoother(inv(1.45, 2.25, l));
    const release = smoother(inv(4.35, 5.15, l));
    const blend = drop * (1 - release);
    if (blend <= 0.001) return null;

    const b = bowl(c.t);
    const [cx, cy] = b.c;
    const { rx, ry } = b;
    const n = rib.pts.length;
    const coiled = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      // 碗内优雅 S 形贝塞尔折叠宽面（随 l 轻微舒展，2.0s 强拍起顺滑铺开）
      const spread = 0.72 + 0.28 * smoother(inv(2.0, 3.2, l));
      const tx = cx + Math.sin(u * Math.PI * 2.55 - 1.15) * rx * 0.56 * spread;
      const ty = cy + 6 + Math.cos(u * Math.PI * 1.85 - 0.35) * ry * 0.44 * spread - Math.pow(u, 4) * 32;
      coiled.push([
        lerp(rib.pts[i][0], tx, blend),
        lerp(rib.pts[i][1], ty, blend),
      ]);
    }
    return { pts: resample(coiled, n), w: rib.w };
  },

  drawRibbon(g, rib, c) {
    if (!rib.visible || rib.pts.length < 2) return;
    const ctx = g.drawingContext;
    const l = clamp(c.local, 0, 6);

    const warm = smoother(inv(4.0, 5.05, l));
    const guideA = 1 - smoother(inv(3.95, 4.78, l));
    // 5.25–5.92s 平滑收敛到 outro.js 第 193–194 行完全一致的纯 #ffcf70 面带外观，确保 125.000s 硬切零跳变
    const outroMatch = smoother(inv(5.25, 5.92, l));

    // 与 outro.js 使用完全相同的宽面轮廓函数
    const poly = ribbonPolygon(rib.pts, (u) => rib.w * (0.35 + 0.65 * Math.min(1, u * 6)));

    ctx.save();

    // 1. 面带主体填充：代码阶段半透明矢量带宽预览 → 暖光阶段饱满暖黄宽面 → 段尾精确对齐 #ffcf70
    polyPath(ctx, poly, true);
    ctx.fillStyle = `rgba(255,207,112,${lerp(0.24, 1.0, warm)})`;
    ctx.fill();

    // 暖光阶段轻微边缘光泽（5.25–5.92s 柔和归零以零缝承接 outro.js）
    const sheenA = warm * (1 - outroMatch);
    if (sheenA > 0.01) {
      polyPath(ctx, poly, true);
      ctx.strokeStyle = `rgba(182,66,24,${0.42 * sheenA})`;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      ctx.strokeStyle = `rgba(255,248,220,${0.48 * sheenA})`;
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      polyPath(ctx, rib.pts);
      ctx.stroke();
    }

    // 2. 代码矢量阶段（0–4.78s）：贝塞尔中心路径、虚线边界、控制点、切线手柄与实时坐标标签
    if (guideA > 0.01) {
      ctx.save();
      ctx.globalAlpha = guideA;

      // 外围虚线带宽包络
      polyPath(ctx, poly, true);
      ctx.strokeStyle = 'rgba(255,207,112,0.72)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // 发光黄金贝塞尔中心样条
      ctx.strokeStyle = '#ffcf70';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      polyPath(ctx, rib.pts);
      ctx.stroke();

      // 沿面带采样 5 个贝塞尔锚点与切线手柄
      const n = rib.pts.length;
      const indices = [0, Math.floor(n * 0.25), Math.floor(n * 0.5), Math.floor(n * 0.75), n - 1];
      indices.forEach((idx, k) => {
        const pt = rib.pts[idx];
        const prev = rib.pts[Math.max(0, idx - 3)];
        const next = rib.pts[Math.min(n - 1, idx + 3)];
        let dx = next[0] - prev[0], dy = next[1] - prev[1];
        const d = Math.hypot(dx, dy) || 1;
        dx = (dx / d) * 44;
        dy = (dy / d) * 44;
        if (k === 1 || k === 2 || k === 3) {
          drawHandlePair(ctx, pt[0], pt[1], pt[0] - dx, pt[1] - dy, pt[0] + dx, pt[1] + dy, 0.85, k === 2 ? '#c678dd' : '#61afef');
        }
        drawAnchor(ctx, pt[0], pt[1], 1.0, k === 4 ? '#fff4d4' : '#ffcf70', k === 4 ? 8.5 : 6.5);
      });

      // 头部实时坐标微标签（远离右下角）
      const hp = rib.head.p;
      const label = `(${Math.round(hp[0])}, ${Math.round(hp[1])})`;
      const lx = hp[0] + 16, ly = hp[1] - 18;
      ctx.fillStyle = 'rgba(24,25,31,0.82)';
      ctx.strokeStyle = 'rgba(255,207,112,0.55)';
      ctx.lineWidth = 1;
      ctx.fillRect(lx - 4, ly - 11, 96, 20);
      ctx.strokeRect(lx - 4, ly - 11, 96, 20);
      ctext(g, label, lx + 2, ly + 4, { size: 13, font: FONTS.mono, color: '#ffcf70' });

      ctx.restore();
    }

    ctx.restore();
  },

  drawFront(g, c) {
    const ctx = g.drawingContext;
    const l = clamp(c.local, 0, 6);

    // 1. 左侧代码编辑器面板（在前景层确保滑出时不与面带打架）
    drawCodePanel(ctx, l);

    // 2. 4.0–6.0s 顶部柔暖光晕轻拂前景（增加真实后厨暖光空气感）
    const warm = smoother(inv(4.05, 5.2, l));
    if (warm > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = warm * 0.22;
      const lg = ctx.createRadialGradient(500, 140, 20, 500, 420, 640);
      lg.addColorStop(0.0, '#ffd89c');
      lg.addColorStop(0.55, '#ffb46a');
      lg.addColorStop(1.0, 'rgba(255,180,106,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(FULL_X0, 0, FULL_W, FULL_H);
      ctx.restore();
    }
  },
};
