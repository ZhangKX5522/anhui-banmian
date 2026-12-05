// 14（默片剪影）与 15（示波器）共享的碗与宽面几何。
// 基于 rig.js 的 bowl(t) 生成完全一致的点列：14 格画成黑色剪影，15 格画成绿色荧光矢量轮廓，
// 确保 88.983s → 89.000s 强拍硬切时勺、流线、碗、宽面全部像素级对齐！
import { lerp, smooth, clamp } from '../../beat/beat.js';

/**
 * 根据 bowl(t) 生成共享碗轮廓与碗内宽面折线。
 * b = { c: [500, 640], rx: 280, ry: 84, tilt: 0, fill: 0.8 }
 */
export function bowlGeometry(b, t = 89) {
  const [cx, cy] = b.c;
  const rx = b.rx;
  const ry = b.ry;

  // 1. 碗口外椭圆（后半弧与前半弧分开，便于遮挡层次与荧光绘制）
  const rimBack = [];
  const rimFront = [];
  const rimFull = [];
  const N_RIM = 48;
  for (let i = 0; i <= N_RIM; i++) {
    const th = Math.PI + (Math.PI * i) / N_RIM; // π (左) → 2π (右) 后沿
    rimBack.push([cx + Math.cos(th) * rx, cy + Math.sin(th) * ry]);
  }
  for (let i = 0; i <= N_RIM; i++) {
    const th = (Math.PI * i) / N_RIM; // 0 (右) → π (左) 前沿
    rimFront.push([cx + Math.cos(th) * rx, cy + Math.sin(th) * ry]);
  }
  for (let i = 0; i <= N_RIM * 2; i++) {
    const th = (Math.PI * 2 * i) / (N_RIM * 2);
    rimFull.push([cx + Math.cos(th) * rx, cy + Math.sin(th) * ry]);
  }

  // 2. 碗口内缘（壁厚约 10 逻辑单位）
  const rimInner = [];
  for (let i = 0; i <= N_RIM * 2; i++) {
    const th = (Math.PI * 2 * i) / (N_RIM * 2);
    rimInner.push([cx + Math.cos(th) * (rx - 10), cy + Math.sin(th) * (ry - 6)]);
  }

  // 3. 碗身侧面轮廓（传统粗瓷海碗：从左沿 (cx-rx, cy) 优雅收腰至碗底足环，再升至右沿）
  const bodyCurve = [];
  const N_BODY = 36;
  const bowlH = 198; // 碗腹深至 y ≈ 838（留足下方字幕安全区 y > 890）
  for (let i = 0; i <= N_BODY; i++) {
    const u = i / N_BODY; // 0 = 左沿, 0.5 = 碗底中心, 1 = 右沿
    const s = (u - 0.5) * 2; // -1 .. +1
    const absS = Math.abs(s);
    // 碗腹饱满曲线：顶部直展、中段圆弧内收至高足
    const x = cx + Math.sign(s) * rx * Math.pow(absS, 0.72);
    const y = cy + bowlH * Math.pow(1 - Math.pow(absS, 2.35), 0.72);
    bodyCurve.push([x, y]);
  }

  // 4. 碗足（圈足底座，清晰的中式面碗剪影特征）
  const footW = 112;
  const footTopY = cy + bowlH - 12;
  const footBotY = cy + bowlH + 22;
  const footPoly = [
    [cx - footW * 0.92, footTopY],
    [cx - footW, footBotY],
    [cx - footW * 0.88, footBotY + 6],
    [cx + footW * 0.88, footBotY + 6],
    [cx + footW, footBotY],
    [cx + footW * 0.92, footTopY],
  ];

  // 5. 完整闭合碗身外剪影（后沿 + 碗腹 + 圈足）
  const bowlOuterLeft = [];
  const bowlOuterRight = [];
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    const s = -1 + u * 0.62; // 左沿到左足
    const absS = Math.abs(s);
    bowlOuterLeft.push([
      cx - rx * Math.pow(absS, 0.72),
      cy + bowlH * Math.pow(1 - Math.pow(absS, 2.35), 0.72),
    ]);
  }
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    const s = 0.38 + u * 0.62; // 右足到右沿
    const absS = Math.abs(s);
    bowlOuterRight.push([
      cx + rx * Math.pow(absS, 0.72),
      cy + bowlH * Math.pow(1 - Math.pow(absS, 2.35), 0.72),
    ]);
  }
  const fullSilhouette = [
    ...rimBack.slice().reverse(), // 右沿 → 左沿（后弧）
    ...bowlOuterLeft,
    [cx - footW, footBotY],
    [cx - footW * 0.88, footBotY + 6],
    [cx + footW * 0.88, footBotY + 6],
    [cx + footW, footBotY],
    ...bowlOuterRight,
  ];

  // 6. 碗中堆叠的宽板面（5 条饱满起伏的宽面带，14 格为默片剪影层叠、15 格为绿色荧光宽带）
  // 随 90.0–92.5s 卤汁浇入微微浮动起伏
  const pourWave = smooth(clamp((t - 90.0) / 0.5)) * (1 - smooth(clamp((t - 92.6) / 0.6)));
  const noodleRibbons = [];
  const defs = [
    { x0: -205, x1: 185, yBase: -18, amp: 20, freq: 2.3, ph: 0.4, w: 22 },
    { x0: -175, x1: 205, yBase: -2,  amp: 24, freq: 2.8, ph: 1.7, w: 24 },
    { x0: -225, x1: 145, yBase: 14,  amp: 18, freq: 2.1, ph: 3.0, w: 25 },
    { x0: -135, x1: 215, yBase: 26,  amp: 16, freq: 2.6, ph: 4.1, w: 22 },
    { x0: -190, x1: 170, yBase: 38,  amp: 12, freq: 2.2, ph: 5.2, w: 20 },
  ];
  for (let d = 0; d < defs.length; d++) {
    const df = defs[d];
    const pts = [];
    const N = 24;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const lx = lerp(df.x0, df.x1, u);
      // 拱形贴合碗面，中央宽面高高隆起
      const arch = Math.sin(u * Math.PI);
      const ripple = pourWave * Math.sin(u * 10 - t * 9 + d * 1.3) * 3.5 * arch;
      const ly = df.yBase - arch * 18 + Math.sin(u * Math.PI * df.freq + df.ph) * df.amp * arch + ripple;
      // 约束在碗内椭圆范围
      const maxY = Math.sqrt(Math.max(0.05, 1 - (lx / (rx - 18)) ** 2)) * (ry - 14);
      const clampedY = clamp(ly, -maxY * 0.92, maxY * 0.88);
      pts.push([cx + lx, cy + clampedY]);
    }
    noodleRibbons.push({ pts, w: df.w });
  }

  // 7. 碗内液面椭圆（15 格卤汁覆盖时液面微微抬升）
  const fillRise = smooth(clamp((t - 90.0) / 2.6)) * 12;
  const brothRx = rx - 18 + fillRise * 0.6;
  const brothRy = (ry - 14) * 0.78 + fillRise * 0.18;
  const brothCy = cy + 16 - fillRise;

  return {
    c: [cx, cy],
    rx,
    ry,
    rimBack,
    rimFront,
    rimFull,
    rimInner,
    bodyCurve,
    footPoly,
    fullSilhouette,
    noodleRibbons,
    brothEllipse: { cx, cy: brothCy, rx: brothRx, ry: brothRy },
    tableY: footBotY + 6,
  };
}
