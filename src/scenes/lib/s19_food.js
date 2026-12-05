// s19 私有：静态食物层（背景桌面、碗、红汤、面堆、牛肉、葱花、卤蛋），内容坐标，一次性缓存。
import { cached, makeCanvas, rng, fbm, vnoise, hash2 } from '../../kit/kit.js';
import { drawNoodleStrip, catmull } from './s19_noodle.js';

export const SC = 1.6;                      // 内容单位 → 像素
export const X0 = -400, X1 = 1400;          // 内容覆盖范围
export const BOWL = { c: [500, 610], rx: 370, ry: 150 };
export const INNER = { c: [500, 612], rx: 350, ry: 139 };
export const SOUP = { c: [500, 628], rx: 334, ry: 126 };
export const EGG = { c: [728, 600], rx: 44, ry: 31, rot: -0.22 };
export const SOUP_RGB = [158, 42, 18];

const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const ell = (ctx, e, grow = 0) => { ctx.beginPath(); ctx.ellipse(e.c[0], e.c[1], e.rx + grow, e.ry + grow * (e.ry / e.rx), 0, 0, Math.PI * 2); };
/** 汤面 y（给定 x），远/近 */
export function soupY(x, near = 0.5) {
  const u = Math.max(-1, Math.min(1, (x - SOUP.c[0]) / SOUP.rx));
  const h = SOUP.ry * Math.sqrt(1 - u * u);
  return SOUP.c[1] - h + 2 * h * near;
}

function softDot(ctx, x, y, r, col, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, css(col, a)); g.addColorStop(0.55, css(col, a * 0.55)); g.addColorStop(1, css(col, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

// ---------------- 背景（虚化） ----------------
function drawBackground(ctx) {
  const R = rng(1901);
  // 墙与店内暗部
  let g = ctx.createLinearGradient(0, 0, 0, 1000);
  g.addColorStop(0, '#140b06'); g.addColorStop(0.38, '#26170d'); g.addColorStop(0.47, '#3a2414'); g.addColorStop(1, '#22140b');
  ctx.fillStyle = g; ctx.fillRect(X0, 0, X1 - X0, 1000);
  // 逆光主光源（左后上方）
  softDot(ctx, 260, 120, 640, [255, 170, 90], 0.55);
  softDot(ctx, 300, 160, 300, [255, 214, 150], 0.5);
  softDot(ctx, 980, 60, 420, [230, 110, 50], 0.28);
  // 店内虚影：菜单牌、窗、灯
  ctx.fillStyle = 'rgba(70,40,22,0.8)'; ctx.fillRect(-330, 70, 260, 220);
  ctx.fillStyle = 'rgba(190,60,30,0.55)'; ctx.fillRect(-310, 90, 220, 46);
  for (let i = 0; i < 5; i++) { ctx.fillStyle = 'rgba(240,200,140,0.35)'; ctx.fillRect(-300, 160 + i * 24, 120 + R() * 60, 9); }
  ctx.fillStyle = 'rgba(40,24,14,0.9)'; ctx.fillRect(1080, 40, 300, 330);
  ctx.fillStyle = 'rgba(120,150,170,0.18)'; ctx.fillRect(1100, 60, 260, 290);
  softDot(ctx, 1210, 150, 140, [255, 80, 40], 0.45); // 红灯笼光
  softDot(ctx, 1210, 150, 50, [255, 160, 90], 0.6);
  // 散景光斑
  for (let i = 0; i < 34; i++) {
    const x = R.range(-380, 1380), y = R.range(10, 400), r = R.range(14, 46);
    const col = R.pick([[255, 190, 110], [255, 150, 80], [255, 220, 160], [240, 110, 60]]);
    const a = R.range(0.12, 0.38);
    ctx.fillStyle = css(col, a); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = css(col, a * 0.8); ctx.lineWidth = 2; ctx.stroke();
  }
  // 桌面（木纹）
  g = ctx.createLinearGradient(0, 420, 0, 1000);
  g.addColorStop(0, '#4a2c16'); g.addColorStop(0.3, '#5a3519'); g.addColorStop(1, '#2e1a0c');
  ctx.fillStyle = g; ctx.fillRect(X0, 430, X1 - X0, 570);
  for (let i = 0; i < 70; i++) {
    const y = 430 + Math.pow(i / 70, 1.6) * 570;
    ctx.strokeStyle = `rgba(${R() < 0.5 ? '30,16,6' : '120,74,38'},${R.range(0.15, 0.4)})`;
    ctx.lineWidth = 1 + (y - 430) / 140;
    ctx.beginPath();
    for (let x = X0; x <= X1; x += 40) { const yy = y + Math.sin(x * 0.006 + i) * (3 + i * 0.15) + (vnoise(x * 0.01, i, 3) - 0.5) * 8; x === X0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); }
    ctx.stroke();
  }
  // 桌面上的暖光反射
  softDot(ctx, 300, 470, 520, [255, 170, 90], 0.22);
  // 桌上小物（虚化）：蒜瓣小碟、筷筒、醋壶
  ctx.fillStyle = 'rgba(230,222,206,0.85)'; ctx.beginPath(); ctx.ellipse(-150, 820, 150, 50, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(160,150,135,0.6)'; ctx.beginPath(); ctx.ellipse(-150, 818, 118, 36, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 6; i++) { ctx.fillStyle = 'rgba(244,236,214,0.95)'; ctx.beginPath(); ctx.ellipse(-210 + i * 24, 810 + (i % 2) * 10, 16, 11, 0.4 * i, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = 'rgba(150,104,56,0.9)'; ctx.fillRect(1040, 250, 70, 210);
  ctx.fillStyle = 'rgba(200,150,90,0.8)'; for (let i = 0; i < 7; i++) ctx.fillRect(1046 + i * 9, 200 + (i % 3) * 12, 5, 60);
  ctx.fillStyle = 'rgba(40,22,12,0.9)'; ctx.beginPath(); ctx.ellipse(1240, 560, 60, 110, 0, 0, Math.PI * 2); ctx.fill();
  softDot(ctx, 1220, 520, 40, [255, 210, 160], 0.4);
  // 碗在桌上的影子
  ctx.fillStyle = 'rgba(10,4,2,0.6)'; ctx.beginPath(); ctx.ellipse(540, 838, 400, 96, 0, 0, Math.PI * 2); ctx.fill();
}

// ---------------- 碗 ----------------
function drawBowlBody(ctx) {
  const { c, rx, ry } = BOWL;
  // 外壁
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(c[0] - rx, c[1]);
  ctx.bezierCurveTo(c[0] - rx + 10, c[1] + 150, c[0] - 220, c[1] + 222, c[0] - 160, c[1] + 232);
  ctx.lineTo(c[0] + 160, c[1] + 232);
  ctx.bezierCurveTo(c[0] + 220, c[1] + 222, c[0] + rx - 10, c[1] + 150, c[0] + rx, c[1]);
  ctx.ellipse(c[0], c[1], rx, ry, 0, 0, Math.PI, false);
  ctx.closePath();
  let g = ctx.createLinearGradient(c[0] - rx, 0, c[0] + rx, 0);
  g.addColorStop(0, '#fbf3e6'); g.addColorStop(0.12, '#e8dccb'); g.addColorStop(0.45, '#bfae99'); g.addColorStop(0.8, '#8a7764'); g.addColorStop(1, '#6e5d4d');
  ctx.fillStyle = g; ctx.fill();
  ctx.clip();
  // 底部暖色反光、上沿阴影
  g = ctx.createLinearGradient(0, c[1], 0, c[1] + 235);
  g.addColorStop(0, 'rgba(40,24,14,0.45)'); g.addColorStop(0.25, 'rgba(40,24,14,0)'); g.addColorStop(0.8, 'rgba(120,70,30,0)'); g.addColorStop(1, 'rgba(160,90,40,0.35)');
  ctx.fillStyle = g; ctx.fillRect(c[0] - rx, c[1], 2 * rx, 240);
  // 青花细线
  for (const [dy, lw, a] of [[30, 3.2, 0.75], [40, 1.4, 0.6], [196, 2.2, 0.5]]) {
    ctx.strokeStyle = `rgba(46,74,128,${a})`; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.ellipse(c[0], c[1] + dy, rx * (1 - dy / 600), ry * (1 - dy / 500), 0, 0.05, Math.PI - 0.05); ctx.stroke();
  }
  // 釉面高光（左侧竖条 + 右侧弱反光）
  const hl = ctx.createLinearGradient(c[0] - 300, 0, c[0] - 230, 0);
  hl.addColorStop(0, 'rgba(255,255,255,0)'); hl.addColorStop(0.5, 'rgba(255,252,244,0.75)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hl; ctx.fillRect(c[0] - 300, c[1] + 40, 70, 150);
  ctx.fillStyle = 'rgba(255,200,150,0.16)'; ctx.fillRect(c[0] + 230, c[1] + 50, 40, 120);
  ctx.restore();
  // 碗沿（厚度环）
  ctx.save();
  ell(ctx, BOWL);
  g = ctx.createLinearGradient(0, c[1] - ry, 0, c[1] + ry);
  g.addColorStop(0, '#fffaf0'); g.addColorStop(0.5, '#efe4d2'); g.addColorStop(1, '#d6c6b0');
  ctx.fillStyle = g; ctx.fill();
  // 内壁
  ell(ctx, INNER);
  g = ctx.createLinearGradient(0, INNER.c[1] - INNER.ry, 0, INNER.c[1] + INNER.ry);
  g.addColorStop(0, '#f2e2cf'); g.addColorStop(0.25, '#e2c7ad'); g.addColorStop(0.6, '#a07258'); g.addColorStop(1, '#6d4430');
  ctx.fillStyle = g; ctx.fill();
  // 内壁暖色逆光反射（左后）
  ctx.save(); ell(ctx, INNER); ctx.clip();
  softDot(ctx, 330, 500, 200, [255, 236, 210], 0.55);
  // 内壁上的红油渍带（汤线以上）
  ctx.strokeStyle = 'rgba(200,80,30,0.32)'; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.ellipse(SOUP.c[0], SOUP.c[1] - 6, SOUP.rx + 4, SOUP.ry + 2, 0, Math.PI, 2 * Math.PI); ctx.stroke();
  ctx.restore();
  // 碗沿高光
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(c[0], c[1], rx - 3, ry - 2, 0, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,220,0.5)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(c[0], c[1], rx - 3, ry - 2, 0, Math.PI * 1.6, Math.PI * 1.95); ctx.stroke();
  ctx.strokeStyle = 'rgba(90,60,40,0.45)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.ellipse(c[0], c[1], rx, ry, 0, 0, Math.PI); ctx.stroke();
  ctx.restore();
}

// ---------------- 汤面 ----------------
function drawSoup(ctx) {
  const { c, rx, ry } = SOUP;
  ctx.save();
  ell(ctx, SOUP); ctx.clip();
  // 底色
  let g = ctx.createRadialGradient(c[0] - 30, c[1] + 10, 20, c[0], c[1], rx * 1.05);
  g.addColorStop(0, '#c8401c'); g.addColorStop(0.6, '#a8301a'); g.addColorStop(1, '#6e1a0c');
  ctx.fillStyle = g; ctx.fillRect(c[0] - rx, c[1] - ry, 2 * rx, 2 * ry);
  // 像素肌理：油层厚薄斑驳
  const x0 = c[0] - rx, y0 = c[1] - ry, W = Math.ceil(2 * rx * SC), H = Math.ceil(2 * ry * SC);
  const tex = makeCanvas(W, H), tc = tex.getContext('2d'), img = tc.createImageData(W, H), px = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = x / SC, Y = y / SC * 2.4;
    const n = fbm(X * 0.018, Y * 0.018, 41, 4), m = fbm(X * 0.06, Y * 0.06, 77, 3);
    const v = Math.max(0, n - 0.48) * 3.2 + Math.max(0, m - 0.6) * 1.2;
    const i = 4 * (y * W + x);
    px[i] = 250; px[i + 1] = 128 + 60 * m; px[i + 2] = 40;
    px[i + 3] = Math.min(255, v * 150);
  }
  tc.putImageData(img, 0, 0);
  ctx.globalAlpha = 0.7;
  ctx.drawImage(tex, x0, y0, 2 * rx, 2 * ry);
  ctx.globalAlpha = 1;
  // 远侧逆光反射（光源倒影）
  ctx.save();
  ctx.translate(410, 545); ctx.scale(1, 0.32);
  softDot(ctx, 0, 0, 260, [255, 196, 120], 0.55);
  softDot(ctx, -40, -10, 110, [255, 240, 200], 0.55);
  ctx.restore();
  // 油花（大小油珠，透镜状：亮边暗心 + 高光点）
  const R = rng(1977);
  for (let i = 0; i < 520; i++) {
    const a = R() * Math.PI * 2, rr = Math.sqrt(R()) * 0.97;
    const x = c[0] + Math.cos(a) * rx * rr, y = c[1] + Math.sin(a) * ry * rr;
    const r = 1.5 + Math.pow(R(), 3) * 16;
    const refl = Math.exp(-(((x - 410) / 230) ** 2 + ((y - 545) / 70) ** 2));
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.46, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${236 + 19 * refl | 0},${110 + 90 * refl | 0},${36 + 60 * refl | 0},${0.35 + 0.3 * refl})`; ctx.fill();
    ctx.strokeStyle = `rgba(255,${170 + 70 * refl | 0},${100 + 80 * refl | 0},${0.45 + 0.4 * refl})`; ctx.lineWidth = Math.min(1.6, 0.5 + r * 0.08); ctx.stroke();
    if (r > 4 || refl > 0.3) { ctx.fillStyle = `rgba(255,250,235,${0.35 + 0.6 * refl})`; ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.2, r * 0.22, r * 0.1, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  // 辣椒碎、芝麻
  for (let i = 0; i < 320; i++) {
    const a = R() * Math.PI * 2, rr = Math.sqrt(R()) * 0.97;
    const x = c[0] + Math.cos(a) * rx * rr, y = c[1] + Math.sin(a) * ry * rr;
    const s = R.range(1.2, 3.6), rot = R() * 3;
    ctx.fillStyle = R() < 0.6 ? 'rgba(80,12,6,0.85)' : 'rgba(214,50,24,0.9)';
    ctx.beginPath(); ctx.ellipse(x, y, s, s * R.range(0.3, 0.7), rot, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 70; i++) {
    const a = R() * Math.PI * 2, rr = Math.sqrt(R()) * 0.95;
    const x = c[0] + Math.cos(a) * rx * rr, y = c[1] + Math.sin(a) * ry * rr;
    ctx.fillStyle = 'rgba(248,232,196,0.95)'; ctx.beginPath(); ctx.ellipse(x, y, 2.2, 1.1, R() * 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---------------- 面堆 ----------------
const PILE = [
  { P: [[180, 640], [250, 600], [330, 622], [400, 590], [470, 612]], d: [0.9, 0.1, 0.0, 0.2, 1] },
  { P: [[220, 690], [300, 668], [360, 700], [440, 680], [520, 712], [600, 700]], d: [1, 0.15, 0, 0.1, 0.3, 1] },
  { P: [[560, 560], [620, 590], [660, 640], [640, 690], [700, 712]], d: [1, 0.2, 0.05, 0.15, 1] },
  { P: [[300, 560], [380, 548], [450, 572], [520, 556], [590, 575]], d: [1, 0.3, 0.1, 0.25, 1] },
  { P: [[640, 540], [700, 560], [760, 600], [790, 650]], d: [1, 0.35, 0.3, 1] },
  { P: [[240, 590], [270, 640], [250, 700], [300, 735]], d: [1, 0.2, 0.15, 1] },
  { P: [[430, 720], [500, 690], [560, 660], [620, 650], [680, 666]], d: [1, 0.1, 0.0, 0.1, 1] },
  { P: [[360, 640], [420, 650], [470, 640], [530, 650]], d: [0.7, 0.05, 0.05, 0.8] },
];
function drawPile(ctx) {
  PILE.forEach((s, k) => {
    const pts = catmull(s.P, 14);
    const dd = s.d;
    const tint = (u) => { const f = u * (dd.length - 1), i = Math.min(dd.length - 2, Math.floor(f)), r = f - i; const v = dd[i] + (dd[i + 1] - dd[i]) * (r * r * (3 - 2 * r)); return Math.max(0, Math.min(1, v * 1.1)); };
    // 入汤处柔和的汤色阴影
    drawNoodleStrip(ctx, pts, { w: 44, th: 8, seed: 30 + k, twist: (u) => 0.25 * Math.sin(u * 6 + k) + (k % 2 ? 0.3 : -0.2), tint, soup: SOUP_RGB, oil: 0.9, gloss: 0.9, edgeGlow: 0.5, dim: 0.1 });
  });
}

// ---------------- 牛肉 ----------------
const BEEF = [
  [430, 598, 34, 0.3], [480, 575, 30, -0.4], [380, 628, 29, 0.9], [505, 625, 27, 0.1],
  [445, 650, 26, 1.4], [340, 590, 25, -0.8], [555, 600, 24, 0.6], [400, 568, 22, 2.0], [600, 640, 22, -1.1], [300, 650, 20, 0.4],
];
function drawBeef(ctx) {
  // 先画落在汤里的影子
  BEEF.forEach(([x, y, s]) => {
    ctx.fillStyle = 'rgba(40,6,2,0.35)';
    ctx.beginPath(); ctx.ellipse(x + 6, y + s * 0.45, s * 1.1, s * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  });
  BEEF.forEach(([x, y, s, rot], k) => {
    const R = rng(500 + k);
    // 不规则块形
    const N = 8, P = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const r = s * (0.75 + 0.35 * R());
      P.push([x + Math.cos(a) * r, y + Math.sin(a) * r * 0.72]);
    }
    const path = () => {
      ctx.beginPath();
      for (let i = 0; i < N; i++) {
        const p0 = P[i], p1 = P[(i + 1) % N];
        const m = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
        if (i === 0) { const pm = P[N - 1]; ctx.moveTo((pm[0] + p0[0]) / 2, (pm[1] + p0[1]) / 2); }
        ctx.quadraticCurveTo(p0[0], p0[1], m[0], m[1]);
      }
      ctx.closePath();
    };
    ctx.save();
    path();
    let g = ctx.createLinearGradient(x - s, y - s, x + s, y + s);
    g.addColorStop(0, '#94461f'); g.addColorStop(0.45, '#5e2712'); g.addColorStop(1, '#2c0f05');
    ctx.fillStyle = g; ctx.fill();
    ctx.clip();
    // 纤维：沿一个方向的细密条纹，束间暗缝
    ctx.translate(x, y); ctx.rotate(rot);
    for (let j = -s * 1.4; j < s * 1.4; j += 1.7) {
      const nz = vnoise(j * 0.25, k, 9);
      ctx.strokeStyle = nz > 0.55 ? `rgba(160,80,40,${0.22 + 0.2 * nz})` : `rgba(30,8,2,${0.25 + 0.3 * (1 - nz)})`;
      ctx.lineWidth = nz > 0.8 ? 0.6 : 1.0;
      ctx.beginPath();
      for (let q = -s * 1.4; q <= s * 1.4; q += 4) { const yy = j + Math.sin(q * 0.08 + k) * 1.5 + (vnoise(q * 0.1, j * 0.3, k) - 0.5) * 1.6; q === -s * 1.4 ? ctx.moveTo(q, yy) : ctx.lineTo(q, yy); }
      ctx.stroke();
    }
    for (let q = 0; q < 3; q++) {
      const j = (R() - 0.5) * s * 1.4;
      ctx.strokeStyle = 'rgba(20,4,0,0.55)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-s * 1.4, j); ctx.bezierCurveTo(-s * 0.4, j + 3, s * 0.4, j - 3, s * 1.4, j + 1); ctx.stroke();
    }
    // 筋膜（半透明琥珀）
    if (R() < 0.7) {
      const jx = (R() - 0.5) * s, jy = (R() - 0.5) * s * 0.6;
      g = ctx.createRadialGradient(jx, jy, 0, jx, jy, s * 0.5);
      g.addColorStop(0, 'rgba(214,160,96,0.6)'); g.addColorStop(1, 'rgba(214,160,96,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(jx, jy, s * 0.55, s * 0.25, R(), 0, Math.PI * 2); ctx.fill();
    }
    ctx.setTransform(ctx.getTransform()); // no-op keep
    ctx.restore();
    ctx.save();
    path(); ctx.clip();
    // 红油卤汁挂在下半部
    g = ctx.createLinearGradient(0, y - s * 0.2, 0, y + s);
    g.addColorStop(0, 'rgba(180,40,14,0)'); g.addColorStop(1, 'rgba(180,40,14,0.55)');
    ctx.fillStyle = g; ctx.fillRect(x - s * 1.5, y - s, s * 3, s * 2);
    // 逆光边（左上）
    ctx.strokeStyle = 'rgba(255,214,160,0.65)'; ctx.lineWidth = 2.2;
    ctx.translate(-1.5, -1.5); path(); ctx.stroke();
    ctx.restore();
    // 高光油点
    for (let q = 0; q < 4; q++) {
      const hx = x + (R() - 0.7) * s * 0.9, hy = y + (R() - 0.75) * s * 0.6;
      ctx.fillStyle = `rgba(255,248,232,${0.5 + 0.4 * R()})`;
      ctx.beginPath(); ctx.ellipse(hx, hy, 1.2 + R() * 2.8, 0.8 + R() * 1.2, R(), 0, Math.PI * 2); ctx.fill();
    }
    ctx.save(); path(); ctx.strokeStyle = 'rgba(24,6,2,0.6)'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
  });
}

// ---------------- 葱花、香菜 ----------------
function drawGreens(ctx) {
  const R = rng(1919);
  for (let i = 0; i < 95; i++) {
    const a = R() * Math.PI * 2, rr = Math.pow(R(), 0.7) * 0.85;
    const x = 450 + Math.cos(a) * 250 * rr, y = 620 + Math.sin(a) * 95 * rr;
    const r = R.range(3.5, 7.5), sq = R.range(0.45, 0.95), rot = R() * Math.PI;
    const pale = R() < 0.22;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, sq);
    ctx.fillStyle = 'rgba(30,8,2,0.25)'; ctx.beginPath(); ctx.arc(1.5, 2, r + 1, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = r * 0.42;
    ctx.strokeStyle = pale ? '#d8e6b0' : R() < 0.5 ? '#4f9230' : '#64a83c';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = pale ? 'rgba(255,255,240,0.8)' : 'rgba(190,240,140,0.75)'; ctx.lineWidth = r * 0.16;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.02, Math.PI * 1.1, Math.PI * 1.7); ctx.stroke();
    ctx.restore();
  }
  // 香菜叶
  for (let i = 0; i < 14; i++) {
    const x = R.range(300, 640), y = R.range(570, 690), s = R.range(9, 15), rot = R() * Math.PI * 2;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, 0.6);
    for (let l = 0; l < 3; l++) {
      ctx.rotate(Math.PI * 2 / 3);
      ctx.fillStyle = l === 1 ? '#3f7d2a' : '#356f22';
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(s * 0.4, -s * 0.5, s * 1.1, -s * 0.4, s, 0);
      ctx.bezierCurveTo(s * 1.1, s * 0.4, s * 0.4, s * 0.5, 0, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(170,220,120,0.6)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * 0.9, 0); ctx.stroke();
    }
    ctx.strokeStyle = '#5f9a3a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-s * 1.2, s * 0.3); ctx.stroke();
    ctx.restore();
  }
}

// ---------------- 卤蛋 ----------------
function drawEgg(ctx) {
  const { c, rx, ry, rot } = EGG;
  ctx.save();
  ctx.fillStyle = 'rgba(40,6,2,0.4)'; ctx.beginPath(); ctx.ellipse(c[0] + 6, c[1] + ry * 0.7, rx * 1.05, ry * 0.5, rot, 0, Math.PI * 2); ctx.fill();
  ctx.translate(c[0], c[1]); ctx.rotate(rot);
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  let g = ctx.createRadialGradient(-rx * 0.35, -ry * 0.45, 2, 0, 0, rx * 1.1);
  g.addColorStop(0, '#c88a4a'); g.addColorStop(0.35, '#9a5a26'); g.addColorStop(0.8, '#5e3012'); g.addColorStop(1, '#3a1a08');
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  // 卤汁裂纹花纹
  const R = rng(2207);
  for (let i = 0; i < 26; i++) {
    let x = R.range(-rx, rx), y = R.range(-ry, ry);
    ctx.strokeStyle = `rgba(52,22,6,${R.range(0.25, 0.5)})`; ctx.lineWidth = R.range(0.6, 1.5);
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += R.range(-9, 9); y += R.range(-6, 6); ctx.lineTo(x, y); }
    ctx.stroke();
  }
  // 浸在汤里的下缘
  g = ctx.createLinearGradient(0, ry * 0.2, 0, ry);
  g.addColorStop(0, 'rgba(160,40,16,0)'); g.addColorStop(1, 'rgba(160,40,16,0.85)');
  ctx.fillStyle = g; ctx.fillRect(-rx, 0, 2 * rx, ry);
  ctx.restore();
  // 高光
  ctx.fillStyle = 'rgba(255,240,215,0.55)'; ctx.beginPath(); ctx.ellipse(-rx * 0.35, -ry * 0.48, rx * 0.32, ry * 0.16, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,250,0.9)'; ctx.beginPath(); ctx.ellipse(-rx * 0.42, -ry * 0.52, rx * 0.1, ry * 0.06, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,150,0.6)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(0, 0, rx - 1, ry - 1, 0, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();
  // 油圈（水线）
  ctx.strokeStyle = 'rgba(250,140,50,0.75)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, ry * 0.42, rx * 0.93, ry * 0.36, 0, 0.1, Math.PI - 0.1); ctx.stroke();
  ctx.restore();
}

/** 合成整张静态内容层（像素：(X1-X0)*SC × 1000*SC） */
export function staticLayer() {
  return cached('s19:static:v1', () => {
    const W = Math.round((X1 - X0) * SC), H = Math.round(1000 * SC);
    // 背景单独一张并虚化
    const bg = makeCanvas(W, H), bctx = bg.getContext('2d');
    bctx.setTransform(SC, 0, 0, SC, -X0 * SC, 0);
    drawBackground(bctx);
    const cv = makeCanvas(W, H), ctx = cv.getContext('2d');
    ctx.filter = `blur(${Math.round(7 * SC)}px)`;
    ctx.drawImage(bg, 0, 0);
    ctx.filter = 'none';
    ctx.setTransform(SC, 0, 0, SC, -X0 * SC, 0);
    drawBowlBody(ctx);
    drawSoup(ctx);
    ctx.save();
    ell(ctx, INNER); ctx.clip();
    drawPile(ctx);
    drawBeef(ctx);
    drawGreens(ctx);
    drawEgg(ctx);
    ctx.restore();
    // 汤线红油圈
    ctx.strokeStyle = 'rgba(240,110,36,0.85)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(SOUP.c[0], SOUP.c[1], SOUP.rx, SOUP.ry, 0, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,200,130,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(SOUP.c[0], SOUP.c[1] - 3, SOUP.rx + 1, SOUP.ry + 1, 0, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
    // 近处虚化：碗前缘下方与桌前景略暗
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const g = ctx.createLinearGradient(0, H * 0.82, 0, H);
    g.addColorStop(0, 'rgba(20,10,4,0)'); g.addColorStop(1, 'rgba(20,10,4,0.45)');
    ctx.fillStyle = g; ctx.fillRect(0, H * 0.82, W, H * 0.18);
    return cv;
  });
}
/** 低分辨率副本（两侧虚化底用） */
export function staticSmall() {
  return cached('s19:static:small', () => {
    const s = staticLayer();
    const cv = makeCanvas(Math.round(s.width / 8), Math.round(s.height / 8));
    const c = cv.getContext('2d');
    c.imageSmoothingQuality = 'high';
    c.drawImage(s, 0, 0, cv.width, cv.height);
    return cv;
  });
}

/** 蒸汽精灵（暖白，柔边，纵向拉长的 fbm 团） */
export function steamSprite(k) {
  return cached('s19:steam:' + k, () => {
    const W = 96, H = 256;
    const cv = makeCanvas(W, H), c = cv.getContext('2d');
    const img = c.createImageData(W, H), px = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = x / W - 0.5, v = y / H;
      const env = Math.exp(-(u * u) / 0.045) * Math.sin(Math.PI * v) ** 1.2;
      const n = fbm(x * 0.05 + Math.sin(v * 6 + k) * 0.8, y * 0.018, 300 + k * 13, 4);
      const a = Math.max(0, n - 0.38) * 2.2 * env;
      const i = 4 * (y * W + x);
      px[i] = 255; px[i + 1] = 240; px[i + 2] = 220; px[i + 3] = Math.min(255, a * 255);
    }
    c.putImageData(img, 0, 0);
    return cv;
  });
}
export { hash2 };
