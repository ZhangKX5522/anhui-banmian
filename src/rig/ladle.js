// 长柄勺共享几何：14 默片剪影与 15 示波器读取同一个 ladle(t)，过框强拍（89s）一帧接一帧对齐。
// 由 14/15 格作者维护。只算几何，不负责绘制。
import { smooth, smoother, easeOut, clamp, lerp } from '../beat/beat.js';

// 勺斗局部尺寸（体量郑重宏大，原点为勺口中心，tilt=0 时勺口水平，左侧为倒汤嘴，右侧接长柄）
export const CUP_RX = 118;
export const CUP_DEPTH = 122;
export const HANDLE_LEN = 380;
export const T_CUT = 89.0;
export const T_POUR_START = 88.58;
export const T_TAP = 93.0;

// 89.0s 时的精确倾角与勺口坐标：
// smooth((89.0 - 86.6) / 4.4) = 0.5678916... → tilt(89.0) = 0.5524603 rad (~31.65°)
// cos(tilt)=0.851232, sin(tilt)=0.524788
// 要令 lip(89.0) = [567.98, 394.30]（流线下降 35.70、左移 7.98 → 精确命中 H14=(560, 430)）：
// cupCenter = [567.98 + 118*0.851232, 394.30 - 118*0.524788] = [668.43, 332.38]
const BASE_CUP_CENTER = [668.43, 332.38];

/** 将勺体局部坐标 [lx, ly] 变换到世界逻辑坐标（x 右、y 下；tilt > 0 时左唇下倾） */
export function ladleToWorld(lx, ly, cupCenter, tilt, scale = 1) {
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const sx = lx * scale;
  const sy = ly * scale;
  return [
    cupCenter[0] + sx * ct + sy * st,
    cupCenter[1] - sx * st + sy * ct,
  ];
}

/** 93.0s 轻敲碗沿的脉冲（0..1，在 t=93.0 恰为 1） */
function tapImpulse(t) {
  if (t <= 92.72 || t >= 93.42) return 0;
  if (t <= T_TAP) {
    const u = (t - 92.72) / (T_TAP - 92.72);
    return u * u * u;
  }
  const u = (t - T_TAP) / (93.42 - T_TAP);
  return Math.pow(1 - u, 2.3) * Math.cos(u * Math.PI * 0.5);
}

/**
 * 计算时刻 t 的长柄勺完整几何状态（纯函数，完全确定性）。
 * 14 格（83–89s）与 15 格（89–95s）共享同一返回值，88.983→89.000 严格连续。
 */
export function ladle(t) {
  // 1. 缩放：83–85s 从右上入画并逐渐放大至 1.0（默片影子越来越大），85s 之后恒为 1.0
  const enterU = clamp((t - 83.0) / 2.0);
  const scale = lerp(0.68, 1.0, smooth(enterU));

  // 2. 勺斗倾角（C¹ 连续跨过 89.0！）
  let tilt = lerp(-0.10, 0.025, smooth(enterU));
  // 85.0 强拍停顿刹车的微小回弹
  if (t > 84.85 && t < 86.7) {
    const dtStop = Math.max(0, t - 85.0);
    tilt += Math.sin(dtStop * 6.5) * Math.exp(-dtStop * 3.0) * 0.022 * smooth((t - 84.85) / 0.25);
  }
  // 86.6 → 91.0 单条平滑曲线持续倾倒（89.0 在中段，导数完全连续）
  tilt += smooth((t - 86.6) / 4.4) * 0.925;
  // 91.5 → 92.7 收勺回平，准备轻敲碗沿
  tilt -= smooth((t - 91.5) / 1.2) * 0.72;
  // 93.0 轻敲碗沿
  const tap = tapImpulse(t);
  tilt += tap * 0.11;
  // 93.2 → 94.8 敲完略收
  tilt -= smooth((t - 93.2) / 1.5) * 0.14;

  // 3. 勺斗中心位置 cupCenter
  const posEnter = easeOut(enterU, 2.4);
  let cx = lerp(1120, BASE_CUP_CENTER[0] - 28, posEnter);
  let cy = lerp(140, BASE_CUP_CENTER[1] - 42, posEnter);
  // 85.8–87.8 沉稳移入精准倒汤位（88.0 起完全静止，89.0 绝对锁定）
  const poise = smoother(clamp((t - 85.8) / 2.0));
  cx = lerp(cx, BASE_CUP_CENTER[0], poise);
  cy = lerp(cy, BASE_CUP_CENTER[1], poise);

  // 91.5–92.75 向下靠近碗沿右上方（准备在 93.0 轻敲碗沿）
  const approachTap = smoother(clamp((t - 91.5) / 1.25));
  const leaveTap = smoother(clamp((t - 93.22) / 1.55));
  const tapHover = approachTap * (1 - leaveTap);
  cx += tapHover * -34 + leaveTap * 70;
  cy += tapHover * 80 - leaveTap * 110;
  // 93.0 轻敲瞬间下探，令勺底恰好轻触碗沿 (685, 577)
  cy += tap * 51;
  cx += tap * 8;

  const cupCenter = [cx, cy];

  // 4. 关键点：枢轴（柄握端）、勺颈、倒汤唇、勺底
  const pivot = ladleToWorld(HANDLE_LEN, -40, cupCenter, tilt, scale);
  const neck = ladleToWorld(CUP_RX, 0, cupCenter, tilt, scale);
  const lip = ladleToWorld(-CUP_RX, 0, cupCenter, tilt, scale);
  const cupBottom = ladleToWorld(0, CUP_DEPTH, cupCenter, tilt, scale);

  // 5. 勺内卤汁晃动（85.0 强拍大特写停顿时清晰轻晃）
  let slosh = 0;
  if (t > 84.3 && t < 88.6) {
    const dt = Math.max(0, t - 85.0);
    const env = smooth((t - 84.3) / 0.65) * Math.exp(-dt * 0.62) * (1 - smooth((t - 87.6) / 1.0));
    slosh = Math.sin(dt * 7.2) * 0.22 * env;
  }

  // 6. 卤汁流线（抛物线点列，89.000s 头部精确落于 H14 = (560, 430)）
  const bowlSurfaceY = 626;
  const maxFall = Math.max(20, bowlSurfaceY - lip[1]);
  const uPour = t - T_POUR_START;
  let stream = [];
  let streamTip = lip.slice();
  let streamTop = lip.slice();
  let rate = 0;
  let impact = null;

  if (uPour > 0 && t < 92.35) {
    const rawHead = 115.57 * Math.pow(uPour, 1.354);
    const fallHead = Math.min(maxFall, rawHead);

    const tailU = clamp((t - 91.65) / 0.62);
    const fallTail = maxFall * tailU * tailU;

    if (fallHead > fallTail + 1) {
      const riseRate = smooth(clamp(uPour / 0.55));
      const dropRate = 1 - smooth(clamp((t - 91.2) / 0.55));
      rate = clamp(riseRate * dropRate, 0.2, 1);

      const N = 28;
      for (let i = 0; i <= N; i++) {
        const s = lerp(fallTail, fallHead, i / N);
        const dx = -0.2235 * s;
        const wobEnv = smooth(clamp((s - 42) / 70)) * smooth(clamp((t - 89.15) / 0.4));
        const wob = Math.sin(s * 0.055 - t * 14.0) * 2.4 * wobEnv;
        stream.push([lip[0] + dx + wob, lip[1] + s]);
      }
      streamTop = stream[0];
      streamTip = stream[stream.length - 1];

      if (rawHead >= maxFall - 6) {
        const hitStrength = smooth(clamp((rawHead - (maxFall - 6)) / 24)) * (1 - tailU);
        impact = {
          p: streamTip.slice(),
          strength: hitStrength,
          tSinceHit: Math.max(0, t - 90.06),
        };
      }
    }
  }

  return {
    t,
    pivot,
    cupCenter,
    neck,
    lip,
    cupBottom,
    angle: tilt,
    tilt,
    scale,
    R: HANDLE_LEN + CUP_RX,
    bowlR: CUP_RX,
    slosh,
    rate,
    stream,
    streamTop,
    streamTip,
    impact,
    tap: tap > 0.05,
    tapAmount: tap,
    tapPoint: [684, 577],
  };
}

/**
 * 根据 ladle(t) 生成高精度共享矢量轮廓点列（14 格填黑剪影、15 格画荧光绿轮廓，几何 100% 一致）。
 */
export function ladleGeometry(L) {
  const W = (lx, ly) => ladleToWorld(lx, ly, L.cupCenter, L.tilt, L.scale);

  // 1. 勺斗底部外轮廓（宽厚沉稳的传统长柄大马勺）
  const cupOuter = [];
  const N_CUP = 30;
  for (let i = 0; i <= N_CUP; i++) {
    const u = i / N_CUP;
    const th = Math.PI * (1 - u); // π (左唇) → 0 (右颈)
    let lx = Math.cos(th) * CUP_RX;
    let ly = Math.pow(Math.sin(th), 0.85) * CUP_DEPTH;
    // 左侧微探出的倒汤嘴
    if (u < 0.14) {
      const k = 1 - u / 0.14;
      lx -= k * k * 12;
      ly -= k * k * 5;
    }
    cupOuter.push(W(lx, ly));
  }

  // 2. 勺口椭圆（前后沿）
  const rimRy = 22;
  const rimBack = [];
  const rimFront = [];
  const N_RIM = 22;
  for (let i = 0; i <= N_RIM; i++) {
    const u = i / N_RIM;
    const th = Math.PI * (1 - u);
    const lx = Math.cos(th) * CUP_RX - (u < 0.14 ? Math.pow(1 - u / 0.14, 2) * 12 : 0);
    rimBack.push(W(lx, -Math.sin(th) * rimRy));
    rimFront.push(W(lx, Math.sin(th) * rimRy * 0.78));
  }

  // 3. 粗壮修长的勺柄（含颈部弧度、微锥度柄身、末端挂钩）
  const handleTop = [];
  const handleBot = [];
  const handleCenter = [];
  const N_H = 26;
  for (let i = 0; i <= N_H; i++) {
    const u = i / N_H;
    const hx = CUP_RX - 5 + u * 385;
    let hy = -3 - Math.pow(u, 0.82) * 48 - Math.sin(u * Math.PI) * 12;
    if (u > 0.86) {
      const hu = (u - 0.86) / 0.14;
      hy -= hu * hu * 18;
    }
    const halfW = (u < 0.15 ? lerp(14.5, 10.2, u / 0.15)
      : u < 0.82 ? lerp(10.2, 14.8, (u - 0.15) / 0.67)
      : lerp(14.8, 7.2, (u - 0.82) / 0.18));
    handleCenter.push(W(hx, hy));
    handleTop.push(W(hx, hy - halfW));
    handleBot.push(W(hx, hy + halfW));
  }
  const handlePoly = handleTop.concat(handleBot.slice().reverse());
  const cupPoly = rimBack.concat(cupOuter.slice().reverse());

  // 4. 勺内晃动的卤汁液面（85–87s 清晰可见液面起伏）与牛肉块、干辣椒剪影
  const fillLevel = clamp(1 - smooth(clamp((L.t - 88.8) / 2.8)) * 0.78, 0.18, 1);
  const effLiquidAngle = -L.tilt * 0.76 + L.slosh;
  const liqSurfaceY = lerp(52, -4, fillLevel);
  const meniscus = [];
  const N_LIQ = 18;
  for (let i = 0; i <= N_LIQ; i++) {
    const u = i / N_LIQ;
    const lx = lerp(-CUP_RX * 0.92, CUP_RX * 0.86, u);
    const wave = Math.sin(u * Math.PI * 2.2 + L.t * 5.2) * (3.2 + Math.abs(L.slosh) * 26);
    let ly = liqSurfaceY + (lx / CUP_RX) * Math.sin(effLiquidAngle) * 56 + wave;
    const maxBottom = Math.sqrt(Math.max(0, 1 - (lx / CUP_RX) * (lx / CUP_RX))) * (CUP_DEPTH - 10);
    ly = clamp(ly, -18, maxBottom);
    meniscus.push(W(lx, ly));
  }

  // 牛肉块与干辣椒（随液面轻浮，85–89s 剪影醒目可读！）
  const chunks = [];
  if (fillLevel > 0.35) {
    const bob = Math.sin(L.t * 5.2) * 3.0 + L.slosh * 34;
    const drop = (1 - fillLevel) * 32;
    // 大块卤牛肉 1（偏左中，高高冒尖）
    const c1 = [
      [-56, -12 + bob * 0.6], [-28, -28 + bob * 0.5], [-4, -20 + bob * 0.4],
      [-2, 4], [-50, 6],
    ].map(([x, y]) => W(x, y + drop));
    // 大块卤牛肉 2（偏右）
    const c2 = [
      [8, -16 - bob * 0.5], [42, -26 - bob * 0.6], [64, -10 - bob * 0.3],
      [58, 6], [10, 8],
    ].map(([x, y]) => W(x, y + drop * 0.9));
    // 翘出勺口的整根弯月干辣椒（安徽牛肉板面标志！）
    const chili = [
      [44, -8 - bob * 0.3], [70, -34 - bob * 0.5], [96, -38 - bob * 0.6],
      [82, -18 - bob * 0.3], [60, -2],
    ].map(([x, y]) => W(x, y + drop * 0.8));
    chunks.push(c1, c2, chili);
  }

  // 5. 卤汁流带状多边形
  let streamPoly = null;
  if (L.stream.length >= 2) {
    const n = L.stream.length;
    const leftPts = [];
    const rightPts = [];
    const tipDrop = smooth(clamp((L.t - 88.65) / 0.25)) * (1 - smooth(clamp((L.t - 89.25) / 0.45)));
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const p = L.stream[i];
      const pPrev = L.stream[Math.max(0, i - 1)];
      const pNext = L.stream[Math.min(n - 1, i + 1)];
      let tx = pNext[0] - pPrev[0];
      let ty = pNext[1] - pPrev[1];
      const td = Math.hypot(tx, ty) || 1;
      tx /= td; ty /= td;
      const nx = -ty, ny = tx;
      let halfW = lerp(11.0, 5.4, Math.pow(u, 0.7)) * (0.68 + 0.42 * L.rate);
      if (u > 0.72) {
        const tu = (u - 0.72) / 0.28;
        const bulge = Math.sin(tu * Math.PI) * 4.8 * tipDrop;
        const tipTaper = 1 - Math.pow(tu, 2.4) * 0.65;
        halfW = halfW * tipTaper + bulge;
      }
      leftPts.push([p[0] + nx * halfW, p[1] + ny * halfW]);
      rightPts.push([p[0] - nx * halfW, p[1] - ny * halfW]);
    }
    streamPoly = leftPts.concat(rightPts.reverse());
  }

  return {
    cupOuter,
    rimBack,
    rimFront,
    cupPoly,
    handleCenter,
    handleTop,
    handleBot,
    handlePoly,
    meniscus,
    chunks,
    streamPoly,
  };
}
