// s10 爪哇皮影：静态灯幕、Gunungan 生命之树屏风、镂空雕花水牛皮偶、案板、拜面小猫（全部确定性缓存）。
import { VIEW, LS, BLEED_X, rng, hash2, vnoise, fbm, hex, rgba, mix, cached, makeCanvas } from '../../kit/kit.js';

export const PAL = {
  screen: '#f0b25a',
  core: '#ffe2a0',
  hot: '#fff0c4',
  shadow: '#2a1408',
  hide: '#7a3a14',
  hideWarm: '#9e4e1c',
  vignette: '#6a3a10',
  deep: '#241006',
};
export const LAMP = { x: 525, y: 365 }; // 油灯 blencong 光心（逻辑坐标）

const cHot = hex(PAL.hot);
const cCore = hex(PAL.core);
const cScreen = hex(PAL.screen);
const cVig = hex(PAL.vignette);
const cDeep = hex(PAL.deep);

/** 根据到油灯核心的距离，返回该处的棉布灯幕暖光色（用于镂空小孔透光，极快） */
export function lampGlowColor(x, y, flicker = 0) {
  const dx = (x - LAMP.x) / 680;
  const dy = (y - LAMP.y) / 540;
  const d = Math.hypot(dx, dy);
  const f = Math.max(0, Math.min(1, d - flicker * 0.04));
  let c;
  if (f < 0.25) c = mix(cHot, cCore, f / 0.25);
  else if (f < 0.65) c = mix(cCore, cScreen, (f - 0.25) / 0.4);
  else if (f < 1.05) c = mix(cScreen, cVig, (f - 0.65) / 0.4);
  else c = mix(cVig, cDeep, Math.min(1, (f - 1.05) / 0.55));
  return c;
}

// ---------- 1. 棉布灯幕底图（全画幅含延展区，一次缓存） ----------
export const SCREEN_Y0 = -60, SCREEN_H = 1120;

export function screenLayer() {
  return cached('s10:screen', () => {
    const W = 1920, H = Math.ceil(SCREEN_H * LS);
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(W, H);
    const px = img.data;

    // 逐像素生成：油灯径向暖光 + 织布经纬纹 + 轻微棉絮斑驳 + 四角暗角
    for (let py = 0; py < H; py++) {
      const ly = py / LS + SCREEN_Y0;
      const weftWave = Math.sin(py * 1.15) * 0.5 + 0.5;
      const weftSlub = vnoise(py * 0.14, 7.3, 101);
      for (let px0 = 0; px0 < W; px0++) {
        const lx = px0 / LS - BLEED_X;
        const dx = (lx - LAMP.x) / 640;
        const dy = (ly - LAMP.y) / 500;
        const dist = Math.hypot(dx, dy);

        // 径向主光衰落
        let col;
        if (dist < 0.22) col = mix(cHot, cCore, dist / 0.22);
        else if (dist < 0.62) col = mix(cCore, cScreen, (dist - 0.22) / 0.40);
        else if (dist < 1.08) col = mix(cScreen, cVig, (dist - 0.62) / 0.46);
        else col = mix(cVig, cDeep, Math.min(1, (dist - 1.08) / 0.58));

        // 棉布经纬线（细密柔织纹，避免摩尔纹）+ 有机棉布染色不均
        const warpWave = Math.sin(px0 * 0.88 + vnoise(lx * 0.018, ly * 0.018, 102) * 2.4) * 0.5 + 0.5;
        const weftSoft = Math.sin(py * 0.86 + vnoise(lx * 0.016, ly * 0.022, 106) * 2.2) * 0.5 + 0.5;
        const weave = (warpWave * 0.52 + weftSoft * 0.48 - 0.5) * 0.036;
        const slub = (weftSlub - 0.5) * 0.032 + (vnoise(px0 * 0.13, 3.1, 103) - 0.5) * 0.026;
        const blot = (fbm(lx * 0.0055, ly * 0.0055, 104, 3) - 0.5) * 0.11;
        const grain = (hash2(px0, py, 105) - 0.5) * 0.034;

        // 边缘额外暖棕暗角
        const ex = Math.max(0, (Math.abs(lx - 500) - 520) / 420);
        const ey = Math.max(0, (Math.abs(ly - 480) - 360) / 260);
        const edgeDark = Math.min(0.62, (ex * ex * 0.42 + ey * ey * 0.35));

        const mod = (1 + weave + slub + blot + grain) * (1 - edgeDark);
        const i = 4 * (py * W + px0);
        px[i]     = Math.max(0, Math.min(255, col[0] * mod));
        px[i + 1] = Math.max(0, Math.min(255, col[1] * mod * (1 - edgeDark * 0.12)));
        px[i + 2] = Math.max(0, Math.min(255, col[2] * mod * (1 - edgeDark * 0.25)));
        px[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // 切回逻辑坐标画灯幕布缝、上方木框/布边、油灯柔影、下方芭蕉干台座（gedebog）
    ctx.save();
    ctx.setTransform(LS, 0, 0, LS, BLEED_X * LS, -SCREEN_Y0 * LS);

    // 棉布缝合线（上下各一道极淡的织布缝迹）
    ctx.strokeStyle = 'rgba(106,58,16,0.22)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(VIEW.x0, 74); ctx.lineTo(VIEW.x1, 74);
    ctx.moveTo(VIEW.x0, 864); ctx.lineTo(VIEW.x1, 864);
    ctx.stroke();
    ctx.setLineDash([]);

    // 顶部暗红褐布边（kelir 上沿装饰边与竹框）
    const topGrd = ctx.createLinearGradient(0, -60, 0, 48);
    topGrd.addColorStop(0, '#1d0b04');
    topGrd.addColorStop(0.68, '#381508');
    topGrd.addColorStop(0.86, '#5a220c');
    topGrd.addColorStop(1, 'rgba(90,34,12,0)');
    ctx.fillStyle = topGrd;
    ctx.fillRect(VIEW.x0 - 20, -60, VIEW.x1 - VIEW.x0 + 40, 108);

    // 顶部细金线滚边
    ctx.strokeStyle = 'rgba(210,136,52,0.34)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(VIEW.x0, 22); ctx.lineTo(VIEW.x1, 22); ctx.stroke();

    // 悬垂油灯 blencong 在顶部中央投出的微虚轮廓（紧贴灯源故边缘极柔）
    ctx.save();
    const lg = ctx.createRadialGradient(LAMP.x, 42, 8, LAMP.x, 42, 92);
    lg.addColorStop(0, 'rgba(42,20,8,0.42)');
    lg.addColorStop(0.55, 'rgba(72,34,12,0.16)');
    lg.addColorStop(1, 'rgba(72,34,12,0)');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.ellipse(LAMP.x, 42, 86, 36, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 底部芭蕉干台座（gedebog，皮影操纵杆插在其上）
    const botGrd = ctx.createLinearGradient(0, 865, 0, 1040);
    botGrd.addColorStop(0, 'rgba(42,20,8,0)');
    botGrd.addColorStop(0.16, 'rgba(42,20,8,0.88)');
    botGrd.addColorStop(0.35, '#251006');
    botGrd.addColorStop(1, '#140803');
    ctx.fillStyle = botGrd;
    ctx.fillRect(VIEW.x0 - 20, 865, VIEW.x1 - VIEW.x0 + 40, 195);

    // 芭蕉干上沿微弱暖光反光边
    ctx.strokeStyle = 'rgba(196,118,38,0.32)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let x = VIEW.x0; x <= VIEW.x1; x += 24) {
      const y = 882 + Math.sin(x * 0.015) * 1.8;
      if (x === VIEW.x0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.restore();
    return cv;
  });
}

// ---------- 镂空雕花绘制辅助（tatah 凿孔工具） ----------
function punchDot(ctx, x, y, r) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
function punchDiamond(ctx, x, y, rx, ry, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(0, -ry); ctx.lineTo(rx, 0); ctx.lineTo(0, ry); ctx.lineTo(-rx, 0);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
function punchDrop(ctx, x, y, len, w, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(0, -len * 0.55);
  ctx.quadraticCurveTo(w, 0, 0, len * 0.45);
  ctx.quadraticCurveTo(-w, 0, 0, -len * 0.55);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
function punchCrescent(ctx, x, y, r, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI * 0.65, Math.PI * 0.65);
  ctx.quadraticCurveTo(r * 0.15, 0, Math.cos(-Math.PI * 0.65) * r, Math.sin(-Math.PI * 0.65) * r);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
function punchRow(ctx, x0, y0, x1, y1, count, r) {
  for (let i = 0; i < count; i++) {
    const u = count === 1 ? 0.5 : i / (count - 1);
    punchDot(ctx, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, r);
  }
}

/** 绘制皮偶本体：外缘暖橙皮透光晕 + 深褐皮主体 + 内部薄皮琥珀透色 */
function fillLeatherSilhouette(ctx, drawPath, opts = {}) {
  const glowW = opts.glowW ?? 7;
  const hideAlpha = opts.hideAlpha ?? 0.55;

  // 1. 灯光绕射暖晕（贴近灯幕的半透明琥珀边缘）
  ctx.save();
  drawPath(ctx);
  ctx.strokeStyle = 'rgba(158, 78, 28, 0.42)';
  ctx.lineWidth = glowW;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();

  // 2. 深褐色水牛皮主体
  ctx.save();
  drawPath(ctx);
  ctx.fillStyle = PAL.shadow;
  ctx.fill();
  // 内缘薄皮琥珀透光
  ctx.clip();
  drawPath(ctx);
  ctx.strokeStyle = rgba(hex(PAL.hide), hideAlpha);
  ctx.lineWidth = glowW * 1.1;
  ctx.stroke();
  ctx.restore();
}

// ---------- 2. 原创 Gunungan（生命之树）镂空屏风剪影 ----------
export function gununganSprite(seed = 1) {
  return cached('s10:gunungan:' + seed, () => {
    const S = 2;
    const W = 420, H = 760;
    const cv = makeCanvas(W * S, H * S);
    const ctx = cv.getContext('2d');
    ctx.scale(S, S);
    const cx = W / 2, baseY = H - 30;

    // 外轮廓：经典火焰山尖叶形（左右对称，带精致火焰波浪边）
    const outlinePath = (c) => {
      c.beginPath();
      c.moveTo(cx - 148, baseY);
      c.lineTo(cx - 154, baseY - 46);
      // 左侧逐层火焰卷舌向上收尖
      const ptsL = [
        [cx - 166, baseY - 125], [cx - 148, baseY - 165],
        [cx - 174, baseY - 225], [cx - 148, baseY - 275],
        [cx - 160, baseY - 340], [cx - 128, baseY - 390],
        [cx - 134, baseY - 455], [cx - 98, baseY - 505],
        [cx - 94, baseY - 565], [cx - 56, baseY - 610],
        [cx - 46, baseY - 655], [cx - 16, baseY - 690],
      ];
      let px = cx - 154, py = baseY - 46;
      for (const [nx, ny] of ptsL) {
        c.quadraticCurveTo(px - 8, (py + ny) * 0.5, nx, ny);
        px = nx; py = ny;
      }
      // 顶端火焰尖
      c.quadraticCurveTo(cx - 4, baseY - 718, cx, baseY - 728);
      c.quadraticCurveTo(cx + 4, baseY - 718, cx + 16, baseY - 690);
      // 右侧对称向下
      const ptsR = ptsL.slice().reverse().map(([x, y]) => [2 * cx - x, y]);
      px = cx + 16; py = baseY - 690;
      for (const [nx, ny] of ptsR) {
        c.quadraticCurveTo(nx + 8, (py + ny) * 0.5, nx, ny);
        px = nx; py = ny;
      }
      c.lineTo(cx + 154, baseY - 46);
      c.lineTo(cx + 148, baseY);
      c.closePath();
    };

    fillLeatherSilhouette(ctx, outlinePath, { glowW: 9, hideAlpha: 0.48 });

    // 内部透光薄皮暖斑（模拟油灯穿透削薄的皮料与传统 sunggingan 彩绘暖琥珀透色）
    ctx.save();
    outlinePath(ctx);
    ctx.clip();
    const innerG = ctx.createRadialGradient(cx, baseY - 340, 20, cx, baseY - 340, 260);
    innerG.addColorStop(0, 'rgba(176, 86, 28, 0.44)');
    innerG.addColorStop(0.55, 'rgba(122, 56, 18, 0.28)');
    innerG.addColorStop(1, 'rgba(42, 20, 8, 0)');
    ctx.fillStyle = innerG;
    ctx.fillRect(0, 0, W, H);
    // 生命之树中轴一道淡琥珀薄皮脉络
    ctx.strokeStyle = 'rgba(182, 94, 30, 0.34)';
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(cx, baseY - 140); ctx.lineTo(cx, baseY - 660); ctx.stroke();
    ctx.restore();

    // 精细 tatah 镂空雕花（用 destination-out 凿穿，让实时橙色灯幕透出！）
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';

    // 1. 底部神殿台阶与双开门（gapura）透空
    for (let s = -1; s <= 1; s += 2) {
      // 台阶横缝
      ctx.fillRect(cx + s * 22 - (s > 0 ? 0 : 96), baseY - 26, 96, 6);
      ctx.fillRect(cx + s * 18 - (s > 0 ? 0 : 76), baseY - 44, 76, 5);
      // 双门长窗
      ctx.fillRect(cx + s * 16 - (s > 0 ? 0 : 28), baseY - 122, 28, 62);
      // 门顶圆点花冠
      punchRow(ctx, cx + s * 16, baseY - 134, cx + s * 86, baseY - 134, 5, 3.6);
      // 门侧护法卷草窗
      punchDrop(ctx, cx + s * 78, baseY - 88, 38, 13, s * 0.22);
      punchDrop(ctx, cx + s * 108, baseY - 80, 28, 10, s * 0.38);
      punchCrescent(ctx, cx + s * 124, baseY - 118, 12, s > 0 ? 0.3 : Math.PI - 0.3);
    }
    // 门楣莲花心
    punchDiamond(ctx, cx, baseY - 154, 16, 11);
    punchDot(ctx, cx, baseY - 182, 7.5);

    // 2. 生命之树主干与对称分枝镂空（六层向上收束）
    const tiers = [
      { y: baseY - 215, span: 120, n: 5, sz: 14 },
      { y: baseY - 295, span: 112, n: 5, sz: 13 },
      { y: baseY - 375, span: 96,  n: 4, sz: 12 },
      { y: baseY - 455, span: 78,  n: 4, sz: 10.5 },
      { y: baseY - 535, span: 56,  n: 3, sz: 9 },
      { y: baseY - 610, span: 32,  n: 2, sz: 7.5 },
    ];
    for (let ti = 0; ti < tiers.length; ti++) {
      const tr = tiers[ti];
      // 中轴菱花与水滴
      punchDiamond(ctx, cx, tr.y, tr.sz * 0.72, tr.sz * 1.15);
      punchDot(ctx, cx, tr.y - 26, tr.sz * 0.34);
      punchDot(ctx, cx, tr.y + 26, tr.sz * 0.34);
      // 左右对称枝叶雕花
      for (let s = -1; s <= 1; s += 2) {
        for (let k = 1; k <= tr.n; k++) {
          const u = k / tr.n;
          const bx = cx + s * (20 + u * (tr.span - 18));
          const by = tr.y - Math.sin(u * Math.PI) * 20 + u * 10;
          punchDrop(ctx, bx, by, tr.sz * 2.1, tr.sz * 0.62, s * (0.45 + u * 0.55));
          punchDot(ctx, bx - s * 5, by - tr.sz * 1.25, tr.sz * 0.28);
          if (k < tr.n) {
            punchCrescent(ctx, bx + s * 10, by + 18, tr.sz * 0.68, s > 0 ? -0.4 : Math.PI + 0.4);
          }
        }
        // 外缘火焰孔
        const fx = cx + s * (tr.span + 14);
        punchDot(ctx, fx, tr.y - 6, 3.6);
        punchDot(ctx, fx - s * 8, tr.y + 16, 3.0);
      }
    }
    // 顶部莲花宝珠尖
    punchDrop(ctx, cx, baseY - 664, 28, 8.5, 0);
    punchDot(ctx, cx, baseY - 696, 4.2);

    ctx.restore();

    // 居中插杆（gapit）
    ctx.strokeStyle = '#1f0d05';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(cx, baseY - 12); ctx.lineTo(cx, H); ctx.stroke();
    return cv;
  });
}

// ---------- 3. 爪哇雕花木案板（带镂空围板与面团小碗） ----------
export function tableSprite() {
  return cached('s10:table', () => {
    const S = 2;
    const W = 520, H = 220;
    const cv = makeCanvas(W * S, H * S);
    const ctx = cv.getContext('2d');
    ctx.scale(S, S);
    // 案板顶面 y = 55（画布内坐标），脚落地 y = 215
    const drawTable = (c) => {
      c.beginPath();
      // 桌面厚板（两端微翘如爪哇案几）
      c.moveTo(16, 54);
      c.quadraticCurveTo(22, 46, 36, 48);
      c.lineTo(484, 48);
      c.quadraticCurveTo(498, 46, 504, 54);
      c.lineTo(498, 76);
      c.lineTo(466, 76);
      // 右侧雕花腿（略外撇）
      c.lineTo(480, 214);
      c.lineTo(454, 214);
      c.lineTo(442, 118);
      // 围板下沿花边波浪
      c.quadraticCurveTo(380, 128, 320, 112);
      c.quadraticCurveTo(260, 130, 200, 112);
      c.quadraticCurveTo(140, 128, 78, 118);
      // 左侧雕花腿
      c.lineTo(66, 214);
      c.lineTo(40, 214);
      c.lineTo(54, 76);
      c.lineTo(22, 76);
      c.closePath();
    };
    fillLeatherSilhouette(ctx, drawTable, { glowW: 6, hideAlpha: 0.45 });

    // 横档撑木
    ctx.fillStyle = PAL.shadow;
    ctx.fillRect(62, 168, 396, 12);

    // 案板左端：一小团醒好的面团 + 爪哇陶碗剪影
    const drawProps = (c) => {
      // 面团
      c.beginPath();
      c.moveTo(46, 49);
      c.bezierCurveTo(44, 18, 96, 16, 102, 49);
      c.closePath();
      // 小碗
      c.moveTo(116, 49);
      c.lineTo(110, 24);
      c.lineTo(160, 24);
      c.lineTo(154, 49);
      c.closePath();
    };
    fillLeatherSilhouette(ctx, drawProps, { glowW: 4, hideAlpha: 0.4 });

    // 围板上的爪哇 ukiran 镂空卷草雕花
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    for (let i = 0; i < 9; i++) {
      const x = 96 + i * 41;
      punchDiamond(ctx, x, 94, 11, 7.5);
      punchDot(ctx, x - 18, 94, 3.2);
      punchDot(ctx, x, 80, 2.4);
      punchDot(ctx, x, 108, 2.4);
    }
    // 桌面下的细孔装饰
    punchRow(ctx, 76, 62, 444, 62, 19, 2.2);
    // 陶碗腰纹
    punchRow(ctx, 121, 35, 149, 35, 4, 2.2);
    // 桌腿镂空
    punchDrop(ctx, 56, 142, 24, 5, 0.08);
    punchDrop(ctx, 464, 142, 24, 5, -0.08);
    ctx.restore();
    return cv;
  });
}

// ---------- 4. 主角皮影：原创爪哇甩面皮影师（躯干头饰 + 四段细长关节手臂） ----------
export function masterPuppetParts() {
  return cached('s10:master', () => {
    const S = 2;

    // --- 4a. 躯干 + 侧脸头饰（朝右，原点 = 肩心 (180, 210)）---
    const BW = 360, BH = 600;
    const body = makeCanvas(BW * S, BH * S);
    const bctx = body.getContext('2d');
    bctx.scale(S, S);
    const sx = 175, sy = 205; // 躯干局部锚点（肩部中心）

    const drawBody = (c) => {
      c.beginPath();
      // === 头饰：高雅爪哇弯髻 gelung supit urang（向后上方卷起）===
      c.moveTo(sx + 10, sy - 115); // 额顶
      c.bezierCurveTo(sx - 18, sy - 160, sx - 78, sy - 172, sx - 96, sy - 125);
      c.bezierCurveTo(sx - 110, sy - 86, sx - 76, sy - 58, sx - 52, sy - 76);
      c.bezierCurveTo(sx - 40, sy - 86, sx - 48, sy - 112, sx - 64, sy - 106);
      // 回到发髻后缘与耳饰 sumping（尖叶翅形）
      c.bezierCurveTo(sx - 56, sy - 134, sx - 24, sy - 128, sx - 16, sy - 92);
      c.lineTo(sx - 38, sy - 82);
      c.quadraticCurveTo(sx - 24, sy - 64, sx - 12, sy - 68); // 耳饰下尖
      // 细颈与后肩
      c.lineTo(sx - 18, sy - 38);
      c.lineTo(sx - 46, sy - 22); // 经典爪哇宽削后肩
      // 宽肩收极细腰（pinggang ramping）
      c.bezierCurveTo(sx - 42, sy + 24, sx - 26, sy + 72, sx - 18, sy + 102);
      // 后腰飘带 sampur + 别在腰后的"擀面杖"（冷幽默致敬 keris 短剑！）
      c.lineTo(sx - 86, sy + 132); // 擀面杖柄端向左后伸出
      c.lineTo(sx - 92, sy + 120);
      c.lineTo(sx - 24, sy + 92);
      c.lineTo(sx - 22, sy + 114);
      // 飘逸后摆与 batik 长裙（dodot / kain）
      c.bezierCurveTo(sx - 58, sy + 150, sx - 78, sy + 215, sx - 86, sy + 295);
      c.quadraticCurveTo(sx - 74, sy + 320, sx - 52, sy + 305);
      c.lineTo(sx - 38, sy + 350); // 后脚踝/裙角
      c.lineTo(sx - 44, sy + 372);
      c.lineTo(sx + 8, sy + 372);
      // 跨步裙摆下沿
      c.quadraticCurveTo(sx + 32, sy + 345, sx + 56, sy + 372);
      c.lineTo(sx + 102, sy + 370); // 前脚尖（向右迈步稳立）
      c.quadraticCurveTo(sx + 92, sy + 350, sx + 74, sy + 345);
      c.bezierCurveTo(sx + 66, sy + 275, sx + 58, sy + 195, sx + 48, sy + 135);
      // 华丽前襟折角（wiron 褶裙）
      c.lineTo(sx + 68, sy + 122);
      c.lineTo(sx + 30, sy + 96);
      // 前胸收腰到宽前肩
      c.bezierCurveTo(sx + 36, sy + 58, sx + 50, sy + 18, sx + 52, sy - 20);
      c.lineTo(sx + 20, sy - 38);
      // 下颌与经典爪哇细长锐利侧脸（长鼻微昂、优雅小口、纤细下巴）
      c.lineTo(sx + 22, sy - 54);
      c.lineTo(sx + 38, sy - 58); // 下巴尖
      c.lineTo(sx + 34, sy - 66); // 小嘴凹
      c.lineTo(sx + 40, sy - 70); // 上唇
      c.lineTo(sx + 36, sy - 75); // 鼻下
      c.lineTo(sx + 60, sy - 86); // 标志性爪哇细长尖鼻！
      c.lineTo(sx + 34, sy - 98); // 鼻梁
      c.lineTo(sx + 32, sy - 110); // 前额
      c.quadraticCurveTo(sx + 24, sy - 122, sx + 10, sy - 115);
      c.closePath();
    };

    fillLeatherSilhouette(bctx, drawBody, { glowW: 7, hideAlpha: 0.52 });

    // 薄皮内部透光（胸甲、头饰与长裙处微透暖琥珀与暗朱棕 sunggingan 彩透）
    bctx.save();
    drawBody(bctx);
    bctx.clip();
    const bg = bctx.createLinearGradient(sx - 60, sy - 140, sx + 60, sy + 350);
    bg.addColorStop(0, 'rgba(178, 86, 26, 0.42)');
    bg.addColorStop(0.28, 'rgba(132, 54, 16, 0.32)');
    bg.addColorStop(0.55, 'rgba(164, 78, 22, 0.40)');
    bg.addColorStop(1, 'rgba(96, 42, 14, 0.24)');
    bctx.fillStyle = bg;
    bctx.fillRect(0, 0, BW, BH);
    // 传统皮影腰带与项圈处一丝暖金透皮
    bctx.fillStyle = 'rgba(205, 118, 38, 0.28)';
    bctx.fillRect(sx - 35, sy + 88, 76, 24);
    bctx.fillRect(sx - 44, sy - 30, 92, 22);
    bctx.restore();

    // 精致 tatah 镂空雕花
    bctx.save();
    bctx.globalCompositeOperation = 'destination-out';
    bctx.fillStyle = '#000';

    // 1. 杏仁长目（优雅细缝，微微下视面团）
    bctx.beginPath();
    bctx.moveTo(sx + 16, sy - 93);
    bctx.quadraticCurveTo(sx + 26, sy - 99, sx + 35, sy - 91);
    bctx.quadraticCurveTo(sx + 25, sy - 88, sx + 16, sy - 93);
    bctx.closePath(); bctx.fill();

    // 2. 头饰 gelung 镂空花环与卷云
    for (let i = 0; i < 8; i++) {
      const a = -0.3 - i * 0.42;
      const gx = sx - 44 + Math.cos(a) * 38;
      const gy = sy - 114 + Math.sin(a) * 32;
      punchDot(bctx, gx, gy, 3.0);
    }
    punchCrescent(bctx, sx - 68, sy - 120, 10, -0.6);
    punchDrop(bctx, sx - 32, sy - 134, 18, 5, -0.4);
    punchDrop(bctx, sx - 5, sy - 122, 16, 4.5, 0.25);
    // 额带珠串
    punchRow(bctx, sx + 8, sy - 110, sx + 28, sy - 104, 4, 2.0);
    // 耳饰 sumping 孔
    punchDrop(bctx, sx - 20, sy - 80, 14, 4, 0.7);

    // 3. 颈饰项圈 kalung 与肩甲雕花
    for (let i = 0; i < 7; i++) {
      const u = i / 6;
      const kx = sx - 26 + u * 58;
      const ky = sy - 26 + Math.sin(u * Math.PI) * 18;
      punchDrop(bctx, kx, ky, 13, 3.8, (u - 0.5) * 0.8);
    }
    punchRow(bctx, sx - 34, sy - 14, sx + 38, sy - 14, 9, 2.2);

    // 4. 束腰与腰带 pending 菱花
    punchDiamond(bctx, sx + 6, sy + 100, 11, 7);
    punchDot(bctx, sx - 10, sy + 100, 2.8);
    punchDot(bctx, sx + 22, sy + 100, 2.8);

    // 5. Batik 蜡染长裙（kawung 四瓣花 + parang 斜纹镂空）
    for (let row = 0; row < 6; row++) {
      const y = sy + 142 + row * 34;
      const xStart = sx - 32 - row * 4;
      const xEnd = sx + 44 + row * 5;
      for (let x = xStart; x <= xEnd; x += 24) {
        if ((row + Math.round(x / 24)) % 2 === 0) {
          punchDiamond(bctx, x, y, 6.2, 4.8, 0.35);
        } else {
          punchDot(bctx, x, y, 2.6);
          punchDot(bctx, x + 7, y + 6, 1.8);
        }
      }
    }
    // 后飘带 sampur 镂空滴珠
    for (let i = 0; i < 5; i++) {
      punchDrop(bctx, sx - 54 - i * 5, sy + 178 + i * 24, 15, 4.2, 0.25);
    }
    // 裙底花边排孔
    punchRow(bctx, sx - 30, sy + 356, sx + 82, sy + 356, 11, 2.4);

    // 肩关节铆钉孔
    punchDot(bctx, sx + 24, sy - 8, 3.6);
    punchDot(bctx, sx - 20, sy - 8, 3.2);
    bctx.restore();

    // --- 4b. 细长关节上臂（原点 = 肩关节 (20, 24)，沿 +x 伸长 118）---
    const makeUpperArm = (len, w) => {
      const AW = len + 48, AH = 56;
      const cv = makeCanvas(AW * S, AH * S);
      const c = cv.getContext('2d');
      c.scale(S, S);
      const ox = 20, oy = 28;
      const path = (g) => {
        g.beginPath();
        g.moveTo(ox, oy - w * 0.62);
        // 上臂臂环 kelat bahu 尖刺雕饰
        g.lineTo(ox + 22, oy - w * 0.95);
        g.lineTo(ox + 34, oy - w * 0.45);
        g.quadraticCurveTo(ox + len * 0.55, oy - w * 0.32, ox + len, oy - w * 0.36);
        g.arc(ox + len, oy, w * 0.36, -Math.PI / 2, Math.PI / 2);
        g.quadraticCurveTo(ox + len * 0.55, oy + w * 0.34, ox + 26, oy + w * 0.52);
        g.arc(ox, oy, w * 0.58, Math.PI / 2, -Math.PI / 2);
        g.closePath();
      };
      fillLeatherSilhouette(c, path, { glowW: 4.5, hideAlpha: 0.55 });
      c.save();
      c.globalCompositeOperation = 'destination-out';
      c.fillStyle = '#000';
      punchDot(c, ox, oy, 2.6);
      punchDot(c, ox + len, oy, 2.4);
      punchDiamond(c, ox + 22, oy - 2, 5, 3);
      punchRow(c, ox + 42, oy, ox + len - 18, oy, 4, 1.8);
      c.restore();
      return { cv, ox, oy, len, W: AW, H: AH };
    };

    // --- 4c. 细长小臂 + 优雅兰花指皮影手（原点 = 肘关节 (20, 32)，手腕在 len，手尖在 len+48）---
    const makeForearm = (len, w) => {
      const FW = len + 76, FH = 68;
      const cv = makeCanvas(FW * S, FH * S);
      const c = cv.getContext('2d');
      c.scale(S, S);
      const ox = 20, oy = 34;
      const path = (g) => {
        g.beginPath();
        g.arc(ox, oy, w * 0.38, Math.PI / 2, -Math.PI / 2);
        g.quadraticCurveTo(ox + len * 0.5, oy - w * 0.28, ox + len - 10, oy - w * 0.46);
        // 腕镯 gelang 凸起
        g.lineTo(ox + len, oy - w * 0.62);
        g.lineTo(ox + len + 6, oy - w * 0.30);
        // 经典爪哇皮影长手指（上扬优雅拇指 + 纤细并拢长指尖）
        g.quadraticCurveTo(ox + len + 20, oy - 18, ox + len + 34, oy - 16); // 拇指尖
        g.quadraticCurveTo(ox + len + 22, oy - 8, ox + len + 18, oy - 5);
        g.quadraticCurveTo(ox + len + 38, oy - 6, ox + len + 52, oy - 1);   // 食指长尖
        g.quadraticCurveTo(ox + len + 36, oy + 5, ox + len + 46, oy + 7);   // 中指
        g.quadraticCurveTo(ox + len + 26, oy + 11, ox + len + 6, oy + w * 0.34);
        g.lineTo(ox + len, oy + w * 0.56);
        g.lineTo(ox + len - 10, oy + w * 0.40);
        g.quadraticCurveTo(ox + len * 0.5, oy + w * 0.28, ox, oy + w * 0.38);
        g.closePath();
      };
      fillLeatherSilhouette(c, path, { glowW: 4.2, hideAlpha: 0.58 });
      c.save();
      c.globalCompositeOperation = 'destination-out';
      c.fillStyle = '#000';
      punchDot(c, ox, oy, 2.3);
      punchDot(c, ox + len + 2, oy, 2.0); // 操纵杆绑孔！
      punchRow(c, ox + 22, oy, ox + len - 22, oy, 4, 1.6);
      c.restore();
      return { cv, ox, oy, len, W: FW, H: FH };
    };

    return {
      body: { cv: body, ox: sx, oy: sy, W: BW, H: BH },
      upperF: makeUpperArm(122, 22),
      foreF: makeForearm(126, 17),
      upperB: makeUpperArm(114, 20),
      foreB: makeForearm(118, 16),
    };
  });
}

// ---------- 5. 冷笑点配角：对着面"拜一拜"的原创爪哇小猫皮影（朝左） ----------
export function catPuppetParts() {
  return cached('s10:cat', () => {
    const S = 2;
    // 身体（原点 = 臀底坐姿中心 (110, 150)）
    const CW = 210, CH = 180;
    const body = makeCanvas(CW * S, CH * S);
    const c = body.getContext('2d');
    c.scale(S, S);
    const ox = 105, oy = 152;

    const drawCat = (g) => {
      g.beginPath();
      // 坐姿猫底（朝左）
      g.moveTo(ox - 24, oy);
      g.lineTo(ox + 38, oy);
      // 上翘卷曲的爪哇莲花尾（向右上方优雅打卷）
      g.bezierCurveTo(ox + 68, oy - 4, ox + 86, oy - 38, ox + 78, oy - 78);
      g.bezierCurveTo(ox + 72, oy - 102, ox + 46, oy - 104, ox + 48, oy - 82);
      g.bezierCurveTo(ox + 50, oy - 70, ox + 64, oy - 72, ox + 62, oy - 82);
      g.bezierCurveTo(ox + 68, oy - 62, ox + 58, oy - 24, ox + 36, oy - 20);
      // 背部曲线到后脑
      g.bezierCurveTo(ox + 34, oy - 56, ox + 22, oy - 88, ox + 8, oy - 102);
      // 右耳（尖而机灵，带爪哇雕饰尖）
      g.lineTo(ox + 16, oy - 134);
      g.lineTo(ox - 2, oy - 116);
      // 左耳
      g.lineTo(ox - 10, oy - 136);
      g.lineTo(ox - 20, oy - 112);
      // 侧脸小吻部（朝左抬头看着空中的面！）
      g.quadraticCurveTo(ox - 36, oy - 106, ox - 44, oy - 96); // 尖小鼻
      g.lineTo(ox - 34, oy - 88); // 小嘴
      g.quadraticCurveTo(ox - 28, oy - 78, ox - 18, oy - 74); // 颈部
      // 胸腹坐姿曲线
      g.bezierCurveTo(ox - 30, oy - 52, ox - 32, oy - 22, ox - 24, oy);
      g.closePath();
    };
    fillLeatherSilhouette(c, drawCat, { glowW: 5, hideAlpha: 0.55 });

    // 小猫精致镂空雕花
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#000';
    // 虔诚微眯的大杏眼（望向左上方空中的面）
    c.beginPath();
    c.moveTo(ox - 28, oy - 101);
    c.quadraticCurveTo(ox - 19, oy - 108, ox - 11, oy - 100);
    c.quadraticCurveTo(ox - 20, oy - 96, ox - 28, oy - 101);
    c.closePath(); c.fill();
    // 耳内小孔
    punchDrop(c, ox + 6, oy - 120, 10, 2.5, 0.25);
    punchDrop(c, ox - 12, oy - 121, 9, 2.3, -0.15);
    // 爪哇铃铛项圈
    punchRow(c, ox - 17, oy - 72, ox + 8, oy - 78, 4, 2.2);
    punchDot(c, ox - 20, oy - 65, 3.2);
    // 猫身四瓣花镂空（kawung 纹）
    punchDiamond(c, ox + 4, oy - 42, 9, 6, 0.2);
    punchDot(c, ox - 8, oy - 36, 2.8);
    punchDot(c, ox + 16, oy - 48, 2.6);
    punchDot(c, ox + 6, oy - 24, 2.6);
    punchDot(c, ox + 66, oy - 56, 2.2);
    c.restore();

    // 拜一拜的前爪（关节在胸前 (ox - 18, oy - 62)，向左上合十拜拜！）
    const PW = 86, PH = 54;
    const paws = makeCanvas(PW * S, PH * S);
    const p = paws.getContext('2d');
    p.scale(S, S);
    const pox = 64, poy = 28; // 关节中心（在右侧，手臂向左伸）
    const drawPaws = (g) => {
      g.beginPath();
      g.arc(pox, poy, 6.5, -Math.PI / 2, Math.PI / 2);
      g.quadraticCurveTo(pox - 24, poy + 8, pox - 42, poy + 4);
      // 合十小猫爪（微微翘起像作揖！）
      g.quadraticCurveTo(pox - 54, poy + 2, pox - 56, poy - 6);
      g.quadraticCurveTo(pox - 50, poy - 15, pox - 38, poy - 10);
      g.quadraticCurveTo(pox - 20, poy - 6, pox, poy - 6.5);
      g.closePath();
    };
    fillLeatherSilhouette(p, drawPaws, { glowW: 3.5, hideAlpha: 0.55 });
    p.save();
    p.globalCompositeOperation = 'destination-out';
    p.fillStyle = '#000';
    punchDot(p, pox, poy, 2.0);
    punchDot(p, pox - 36, poy - 2, 1.8);
    p.restore();

    return {
      body: { cv: body, ox, oy, W: CW, H: CH },
      paws: { cv: paws, ox: pox, oy: poy, W: PW, H: PH, tipDx: -46, tipDy: -4 },
    };
  });
}
