// 01 撒哈拉岩画：砂岩崖壁、古老的褪色牧牛岩画、前景岩块（全部缓存）。
import { makeCanvas, vnoise, fbm, hash2, rng, cached, hex } from '../../kit/kit.js';
import { layer, roughen, tracePts, pigmentize, ellipsePts } from './s01_util.js';

export const ROCK = { x0: -1130, y0: -20, w: 2560, h: 1060 };

/** 砂岩崖壁底图（逐像素：岩层、风化剥落、岩漆竖纹、斜阳） */
export function rockWall() {
  return cached('s01:rock', () => {
    const { x0: X0, y0: Y0, w: W, h: H } = ROCK;
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const sand = hex('#c98a5c'), pale = hex('#e2b884'), white = hex('#efe1c4'), brown = hex('#5e3a24'), red = hex('#a4502a');
    for (let y = 0; y < H; y++) {
      const Y = y + Y0;
      for (let x = 0; x < W; x++) {
        const X = x + X0;
        const warp = fbm(X * 0.0016, Y * 0.006, 23, 3);
        const sy = Y + warp * 150 - X * 0.045;
        const band = 0.5 + 0.5 * Math.sin(sy * 0.04 + 1.6 * Math.sin(sy * 0.0105));
        const lam = 0.5 + 0.5 * Math.sin(sy * 0.5 + vnoise(X * 0.02, Y * 0.05, 5) * 4);
        const blot = fbm(X * 0.0042, Y * 0.0042, 11, 4);
        const exfo = fbm(X * 0.0105 + 3, Y * 0.0135, 41, 3);
        const varn = vnoise(X * 0.03, Y * 0.0021, 31) * (0.55 + 0.45 * vnoise(X * 0.008, Y * 0.008, 32));
        const gr = hash2(x, y, 5), gr2 = hash2(x >> 1, y >> 1, 6);
        // 基色：沙黄 ↔ 浅黄 岩层
        let u = band * 0.5;
        let r = sand[0] + (pale[0] - sand[0]) * u, g = sand[1] + (pale[1] - sand[1]) * u, b = sand[2] + (pale[2] - sand[2]) * u;
        // 铁质红斑
        u = Math.max(0, blot - 0.46) * 1.1;
        r += (red[0] - r) * u; g += (red[1] - g) * u; b += (red[2] - b) * u;
        // 细层理 + 岩漆竖纹（越往上越重）
        const yy = Math.min(1, Math.max(0, Y / 1000));
        u = lam * 0.08 + Math.max(0, varn - 0.56) * 1.3 * (1.05 - yy * 0.75);
        r += (brown[0] - r) * u; g += (brown[1] - g) * u; b += (brown[2] - b) * u;
        // 剥落浅斑 + 暗边
        if (exfo > 0.655) { u = Math.min(0.6, (exfo - 0.655) * 7); r += (white[0] - r) * u; g += (white[1] - g) * u; b += (white[2] - b) * u; }
        else if (exfo > 0.625) { u = (1 - Math.abs(exfo - 0.64) / 0.016) * 0.3; if (u > 0) { r += (brown[0] - r) * u; g += (brown[1] - g) * u; b += (brown[2] - b) * u; } }
        // 斜阳：左上亮、右下暗；顶部岩檐投影
        let L = 1.1 - 0.26 * ((X + 500) / 2000) - 0.14 * yy;
        const shadeTop = 58 + 46 * fbm(X * 0.006, 3, 51, 3) + X * 0.012;
        if (Y < shadeTop) L *= 0.58;
        else if (Y < shadeTop + 10) L *= 0.58 + 0.42 * ((Y - shadeTop) / 10);
        L *= 0.9 + 0.13 * gr + 0.06 * gr2;
        const i = (y * W + x) * 4;
        d[i] = Math.min(255, r * L); d[i + 1] = Math.min(255, g * L); d[i + 2] = Math.min(255, b * L); d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    ctx.translate(-X0, -Y0);
    // 岩檐下沿高光
    const R = rng(101);
    ctx.lineCap = 'round';
    // 横向岩阶：上沿高光、下方投影
    for (const ly of [128, 708, 796]) {
      const pts = [];
      for (let x = X0; x <= X0 + W; x += 14) pts.push([x, ly + 18 * (fbm(x * 0.004, ly, 61, 3) - 0.5) * 2 + x * 0.02]);
      ctx.save();
      for (let k = 0; k < 9; k++) {
        ctx.strokeStyle = `rgba(60,34,20,${0.13 * (1 - k / 9)})`;
        ctx.lineWidth = 2;
        tracePts(ctx, pts.map((p) => [p[0], p[1] + 2 + k * 1.6]), false); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(70,40,22,0.55)'; ctx.lineWidth = 1.6;
      tracePts(ctx, pts, false); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,236,205,0.35)'; ctx.lineWidth = 1.2;
      tracePts(ctx, pts.map((p) => [p[0], p[1] - 2]), false); ctx.stroke();
      ctx.restore();
    }
    // 裂缝：主裂缝近竖直，带分叉；暗线 + 右侧受光唇
    const crack = (x, y, ang, len, w0, depth) => {
      const pts = [[x, y]];
      let a = ang, px = x, py = y;
      const steps = Math.ceil(len / 9);
      for (let i = 0; i < steps; i++) {
        a += (R() - 0.5) * 0.55 + (ang - a) * 0.15;
        px += Math.cos(a) * 9; py += Math.sin(a) * 9;
        pts.push([px, py]);
        if (depth < 2 && R() < 0.05) crack(px, py, a + (R() < 0.5 ? -1 : 1) * (0.6 + R() * 0.6), len * 0.35, w0 * 0.6, depth + 1);
      }
      for (let i = 1; i < pts.length; i++) {
        const u = i / pts.length, w = w0 * (1 - u * 0.8);
        ctx.strokeStyle = `rgba(46,26,14,${0.75 - depth * 0.15})`; ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(pts[i - 1][0], pts[i - 1][1]); ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,232,196,0.3)'; ctx.lineWidth = Math.max(0.6, w * 0.45);
        ctx.beginPath(); ctx.moveTo(pts[i - 1][0] + w * 0.9, pts[i - 1][1] + 0.6); ctx.lineTo(pts[i][0] + w * 0.9, pts[i][1] + 0.6); ctx.stroke();
      }
    };
    const cracks = [[-980, 140, 1.45, 520], [-640, 830, -1.5, 300], [-260, 140, 1.62, 160], [160, 820, -1.7, 260], [620, 135, 1.5, 150], [930, 140, 1.38, 560], [1180, 820, -1.55, 320], [1330, 150, 1.7, 400], [-420, 600, 0.2, 120], [760, 880, -0.3, 260], [-880, 900, -1.2, 200], [380, 980, -1.4, 180]];
    cracks.forEach(([x, y, a, l], i) => crack(x, y, a, l, 2.6 - (i % 3) * 0.4, 0));
    // 细碎裂纹
    for (let i = 0; i < 70; i++) crack(X0 + R() * W, R() * 1000, R() * Math.PI * 2, 20 + R() * 50, 0.9, 2);
    // 古老褪色岩画（牧牛期）：远比小店更淡，是更早的一层
    drawPalimpsest(ctx);
    return { cv, x0: X0, y0: Y0, w: W, h: H };
  });
}

/** 褪色的牛群与小人（白/赭，很淡），画在岩面上 */
function drawPalimpsest(ctx) {
  const L = layer(ROCK.x0, ROCK.y0, ROCK.w, ROCK.h, (c) => {
    const cow = (x, y, s, col, flip, seed) => {
      c.save(); c.translate(x, y); c.scale(flip ? -s : s, s);
      c.fillStyle = col; c.strokeStyle = col; c.lineCap = 'round';
      tracePts(c, roughen(ellipsePts(0, 0, 46, 19, 24), true, 6, 2.5, seed)); c.fill();
      c.lineWidth = 7;
      [[-30, 12, -34, 46], [-18, 14, -16, 46], [22, 12, 20, 46], [32, 10, 38, 44]].forEach(([a, b, e, f]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(e, f); c.stroke(); });
      c.lineWidth = 9; c.beginPath(); c.moveTo(38, -6); c.quadraticCurveTo(54, -16, 64, -8); c.stroke(); // 颈
      tracePts(c, roughen(ellipsePts(66, -6, 11, 8, 14), true, 5, 1.5, seed + 1)); c.fill();
      c.lineWidth = 3.5; c.beginPath(); c.moveTo(64, -12); c.bezierCurveTo(56, -36, 74, -40, 70, -52); c.moveTo(70, -12); c.bezierCurveTo(80, -34, 92, -30, 88, -46); c.stroke(); // 竖琴形角
      c.lineWidth = 3; c.beginPath(); c.moveTo(-45, -4); c.quadraticCurveTo(-58, 8, -54, 26); c.stroke(); // 尾
      c.restore();
    };
    const man = (x, y, s, col) => {
      c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = col; c.strokeStyle = col; c.lineCap = 'round';
      c.beginPath(); c.arc(0, -52, 6, 0, Math.PI * 2); c.fill();
      c.lineWidth = 5; c.beginPath(); c.moveTo(0, -46); c.lineTo(2, -22); c.lineTo(-8, 0); c.moveTo(2, -22); c.lineTo(10, 0); c.moveTo(0, -40); c.lineTo(-12, -28); c.moveTo(0, -40); c.lineTo(14, -48); c.stroke();
      c.lineWidth = 2; c.beginPath(); c.arc(16, -40, 12, -1.9, 1.1); c.stroke(); // 弓
      c.restore();
    };
    const W = 'rgba(239,225,196,1)', O = 'rgba(139,50,22,1)';
    cow(-860, 230, 0.9, O, false, 3); cow(-720, 250, 0.8, W, false, 5); cow(-600, 222, 0.75, O, true, 7);
    cow(1000, 236, 0.85, W, true, 9); cow(1150, 226, 0.8, O, true, 11); cow(1290, 250, 0.7, W, true, 13);
    cow(-150, 880, 0.9, O, false, 15); cow(20, 900, 0.75, W, false, 17); cow(820, 905, 0.8, O, true, 19);
    man(-480, 262, 1.0, O); man(-430, 270, 0.9, O); man(880, 268, 1, W); man(-300, 905, 0.9, W); man(1060, 940, 0.9, O);
  }, 1);
  pigmentize(L.cv, 77, { density: 0.75, speck: 0.22, scale: 0.02 });
  ctx.save();
  ctx.globalAlpha = 0.24;
  ctx.drawImage(L.cv, L.x0, L.y0, L.w, L.h);
  ctx.restore();
}

/** 前景岩块（比崖壁离镜头更近，平移时视差更大），带受光边 */
export const FG = { x0: -1500, y0: 640, w: 3300, h: 400 };
export function foreground() {
  return cached('s01:fg', () => {
    const { x0: X0, y0: Y0, w: W, h: H } = FG;
    const top = (X) => {
      // 轮廓：几块圆鼓的岩块叠在一起
      let y = 1010;
      const humps = [[-1100, 300, 200], [-720, 240, 150], [-330, 230, 118], [-70, 160, 42], [420, 200, 14], [880, 200, 28], [1230, 210, 84], [1500, 260, 160]];
      for (const [cx, rx, hgt] of humps) { const u = (X - cx) / rx; if (Math.abs(u) < 1) y = Math.min(y, 1000 - hgt * Math.sqrt(1 - u * u) - 6 * (fbm(X * 0.02, 1, 3, 3) - 0.5)); }
      return y;
    };
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const lit = hex('#d9a06a'), base = hex('#8a5232'), dark = hex('#4a2a18');
    for (let x = 0; x < W; x++) {
      const X = x + X0;
      const ty = top(X);
      for (let y = 0; y < H; y++) {
        const Y = y + Y0;
        if (Y < ty) continue;
        const depth = Y - ty;
        const n = fbm(X * 0.012, Y * 0.02, 71, 4), gr = hash2(x, y, 72);
        const rim = Math.max(0, 1 - depth / 9);
        let u = Math.min(1, depth / 90) * 0.7 + (n - 0.5) * 0.5;
        u = Math.max(0, Math.min(1, u));
        let r = base[0] + (dark[0] - base[0]) * u, g = base[1] + (dark[1] - base[1]) * u, b = base[2] + (dark[2] - base[2]) * u;
        r += (lit[0] - r) * rim * 0.85; g += (lit[1] - g) * rim * 0.85; b += (lit[2] - b) * rim * 0.85;
        const L = 0.88 + 0.2 * gr;
        const i = (y * W + x) * 4;
        d[i] = r * L; d[i + 1] = g * L; d[i + 2] = b * L; d[i + 3] = Y < ty + 1 ? 160 : 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    // 沙粒小石子
    const R = rng(303);
    ctx.translate(-X0, -Y0);
    for (let i = 0; i < 260; i++) {
      const X = X0 + R() * W, ty = top(X);
      if (ty > 995) continue;
      const Y = ty + 6 + R() * 60;
      ctx.fillStyle = R() < 0.5 ? 'rgba(220,170,120,0.5)' : 'rgba(50,28,16,0.5)';
      ctx.beginPath(); ctx.ellipse(X, Y, 1 + R() * 3, 0.8 + R() * 2, 0, 0, Math.PI * 2); ctx.fill();
    }
    return { cv, x0: X0, y0: Y0, w: W, h: H };
  });
}
