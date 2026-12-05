// s05_song：宋代山水长卷（绢本青绿）。面带化为一条朱赭小路：太和 → 北上 → 石家庄东门。
// 画面 = 远景(0.6×pan，含绢底) + 雾(0.8×) + 中景(1.0×) + 近景(1.25×)，四张缓存长条层逐帧平移合成；
// 路线、点景、行旅、题签逐帧矢量（量很小）。
import { headAt, panAt } from '../rig/rig.js';
import { clamp, smooth, inv } from '../beat/beat.js';
import { blit, mistSprite } from './lib/s05_paint.js';
import { farLayer, mistLayer, midLayer, nearLayer, vignette } from './lib/s05_scroll.js';
import { trunk, board, stove, traveler, slip } from './lib/s05_props.js';

const T0 = 29, RATE = 120, NS = 6 * RATE + 1;
const ROUTE_L = 1.0; // 路线从「太和」落笔（local 秒）

// ---------- 头部世界轨迹（一次性预计算） ----------
let HX = null, HY = null, HS = null;
function hist() {
  if (HX) return;
  HX = new Float64Array(NS); HY = new Float64Array(NS); HS = new Float64Array(NS);
  const p0 = panAt(T0)[0];
  let s = 0;
  for (let i = 0; i < NS; i++) {
    const t = T0 + i / RATE;
    const p = headAt(t).p;
    HX[i] = p[0] + panAt(t)[0] - p0; HY[i] = p[1];
    if (i) s += Math.hypot(HX[i] - HX[i - 1], HY[i] - HY[i - 1]);
    HS[i] = s;
  }
}
function worldHead(t) {
  const p = headAt(t).p;
  return [p[0] + panAt(t)[0] - panAt(T0)[0], p[1]];
}
function arcAt(L) {
  const f = clamp(L, 0, 6) * RATE, i = Math.min(NS - 2, Math.floor(f));
  return HS[i] + (HS[i + 1] - HS[i]) * (f - i);
}

// ---------- 路线笔触 ----------
const ROUTE_C = 'rgba(160,70,38,0.94)';
function strokeRoute(ctx, pts, widthAt, alpha = 1) {
  const n = pts.length;
  if (n < 2) return;
  const Lp = [], Rp = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = widthAt(i) / 2;
    Lp.push([pts[i][0] - dy * w, pts[i][1] + dx * w]);
    Rp.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // 赭色洇开
  ctx.strokeStyle = 'rgba(138,90,50,0.16)';
  ctx.lineWidth = widthAt(n - 1) + 7;
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
  // 朱赭路面
  ctx.beginPath();
  Lp.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(Rp[i][0], Rp[i][1]);
  ctx.closePath();
  ctx.fillStyle = ROUTE_C; ctx.fill();
  // 路心淡一线（像绢上小笔勾出的路）
  ctx.strokeStyle = 'rgba(214,150,96,0.45)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
  // 淡墨边
  ctx.strokeStyle = 'rgba(40,34,28,0.6)'; ctx.lineWidth = 0.9;
  for (const E of [Lp, Rp]) { ctx.beginPath(); E.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); }
  ctx.restore();
}

// ---------- 点景 ----------
const PROPS = [
  { at: 2.0, x: 1126, y: 580, s: 1.25, draw: (ctx, x, y, s) => trunk(ctx, x, y, s) },
  { at: 3.0, x: 1424, y: 546, s: 1.3, draw: (ctx, x, y, s) => board(ctx, x, y, s) },
  { at: 4.0, x: 1706, y: 414, s: 1.25, draw: (ctx, x, y, s, t) => stove(ctx, x, y, s, t) },
];

function geese(ctx, L, t, pan) {
  ctx.save();
  ctx.strokeStyle = 'rgba(40,36,30,0.7)'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
  const bx = 900 + 255 * L - pan * 0.92, by = 175 - 14 * L;
  for (let i = 0; i < 7; i++) {
    const row = Math.ceil(i / 2), sg = i % 2 ? -1 : 1;
    const x = bx - row * 16, y = by + sg * row * 9 + (i ? 0 : 0);
    const f = Math.sin(t * 7 + i * 1.3) * 2.2;
    ctx.beginPath(); ctx.moveTo(x - 5, y - 1 + f); ctx.quadraticCurveTo(x - 2, y - 1, x, y + 1); ctx.quadraticCurveTo(x + 2, y - 1, x + 5, y - 1 + f); ctx.stroke();
  }
  ctx.restore();
}

function cityMist(ctx, L, t) {
  const a = 0.95 * (1 - smooth(inv(3.7, 4.9, L)));
  if (a <= 0.01) return;
  const spr = mistSprite();
  ctx.save();
  for (let k = 0; k < 14; k++) {
    const x = 1800 + (k % 7) * 58 + Math.sin(k * 2.1) * 20 + t * 6 * (k % 2 ? 1 : -1);
    const y = 170 + Math.floor(k / 7) * 130 + Math.cos(k * 1.7) * 30;
    const sp = 1 + (1 - a) * 0.6; // 散开
    ctx.globalAlpha = a * 0.9;
    ctx.drawImage(spr, x - 110 * sp, y - 75 * sp, 220 * sp, 150 * sp);
  }
  ctx.restore();
}

export default {
  id: 's05_song',
  camera() { return { zoom: 1, cx: 500, cy: 500 }; },

  draw(g, c) {
    const ctx = g.drawingContext;
    const L = clamp(c.local, 0, 6), t = c.t, pan = c.pan[0];
    hist();
    ctx.save();
    blit(ctx, farLayer(), 0.6 * pan);
    geese(ctx, L, t, pan);
    blit(ctx, mistLayer(), 0.8 * pan - 10 * L);
    blit(ctx, midLayer(), pan);
    ctx.translate(-pan, 0);
    cityMist(ctx, L, t);
    // 点景：路线笔尖经过时"着墨"
    for (const P of PROPS) {
      const pr = smooth(inv(P.at - 0.35, P.at + 0.05, L));
      if (pr <= 0.01) continue;
      ctx.save();
      ctx.globalAlpha *= pr;
      P.draw(ctx, P.x, P.y + (1 - pr) * 5, P.s, t);
      ctx.restore();
    }
    // 题签
    const kT = 1 + 0.14 * (1 - smooth(inv(0.75, 1.0, L)));
    slip(ctx, 806, 468, '太和', smooth(inv(0.5, 0.85, L)), kT, { seal: '起', sealA: smooth(inv(1.0, 1.12, L)), seed: 41 });
    const kS = 1 + 0.14 * (1 - smooth(inv(4.75, 5.0, L)));
    slip(ctx, 1928, 30, '石家庄', smooth(inv(4.5, 4.85, L)), kS, { seal: '至', sealA: smooth(inv(5.0, 5.12, L)), seed: 42 });
    ctx.restore();
  },

  drawRibbon(g, rib, c) {
    if (!rib.visible) return;
    hist();
    const ctx = g.drawingContext;
    const L = clamp(c.local, 0, 6), pan = c.pan[0];
    const wR = Math.max(4, rib.w);
    // 1) 来路：上一格飘来的面弧（rig 面带，截到「太和」之前），落定后淡去
    const routeLen = L > ROUTE_L ? arcAt(L) - arcAt(ROUTE_L) : 0;
    const aIn = 1 - smooth(inv(1.0, 1.9, L));
    if (aIn > 0.01 && rib.pts.length > 1) {
      let pts = rib.pts;
      if (routeLen > 0) {
        let acc = 0, k = pts.length - 1;
        while (k > 0 && acc < routeLen) { acc += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); k--; }
        pts = pts.slice(0, k + 2);
      }
      if (pts.length > 1) strokeRoute(ctx, pts, (i) => wR * (0.45 + 0.55 * Math.min(1, (i / pts.length) * 5)), aIn);
    }
    // 2) 路线：从太和一路画到笔尖（世界坐标，随长卷横移）
    const head = worldHead(c.t);
    if (L > ROUTE_L) {
      const i0 = Math.round(ROUTE_L * RATE), i1 = Math.min(NS - 1, Math.floor(L * RATE));
      const pts = [], ss = [];
      for (let i = i0; i <= i1; i += 2) { pts.push([HX[i], HY[i]]); ss.push(HS[i]); }
      pts.push(head); ss.push(arcAt(L));
      const sH = ss[ss.length - 1];
      const wBase = 7.5;
      ctx.save();
      ctx.translate(-pan, 0);
      strokeRoute(ctx, pts, (i) => {
        const d = sH - ss[i];
        const w = wBase + (wR - wBase) * (1 - smooth(d / 140));
        const start = Math.min(1, (ss[i] - ss[0]) / 30); // 落笔处由细到粗
        return w * (0.85 + 0.15 * Math.sin(ss[i] * 0.05)) * (0.4 + 0.6 * start);
      });
      ctx.restore();
    }
    // 3) 笔尖 + 挑担行旅
    const hp = rib.head.p;
    ctx.save();
    ctx.fillStyle = 'rgba(120,40,22,0.9)';
    ctx.beginPath(); ctx.arc(hp[0], hp[1], wR * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    const fa = smooth(inv(1.0, 1.3, L)) * (1 - smooth(inv(5.45, 5.85, L)));
    if (fa > 0.01) {
      const f = clamp(L, 0, 6) * RATE, i = Math.max(2, Math.min(NS - 1, Math.round(f)));
      const vx = HX[i] - HX[i - 2];
      traveler(ctx, hp[0], hp[1] - 2, 1.3, arcAt(L) / 6.5, vx >= 0 ? 1 : -1, fa);
    }
  },

  drawFront(g, c) {
    const ctx = g.drawingContext;
    const pan = c.pan[0];
    blit(ctx, nearLayer(), 1.25 * pan);
    ctx.drawImage(vignette(), -392, 0, 1784, 1000);
  },
};
