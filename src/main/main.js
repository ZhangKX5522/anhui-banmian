// 场景调度、镜头、过框遮罩、风格卡、字幕。renderAt(t) 是唯一入口：同一 t 永远得到同一帧。
import { locate, panelStart, BOUNDARIES, TOTAL, INTRO, MAIN_END, PANEL, nudgeZoom, smooth, inv, easeInOut, clamp } from '../beat/beat.js';
import { ribbon, panAt, handoff, BOUNDARY_TYPE } from '../rig/rig.js';
import { applyLogical, OUT_W, OUT_H, LS, ctext, FONTS, polyPath, makeCanvas, resample, setCacheScope, evictScope } from '../kit/kit.js';
import { PANELS } from '../scenes/meta.js';
import { SCENES } from '../scenes/index.js';
import { CAPTIONS } from './captions.js';
import { setP, initBrush } from '../kit/brush.js';

const WIPE_HALF = 0.25; // 过框擦除窗口 ±0.25s（一拍）
const HERO_LOCAL = 3.0; // 片尾画墙用的代表帧（第 2 小节）

let P = null;           // p5 实例
let bufA, bufB, bufM, bufT;

export const segStart = (seg) => (seg === 0 ? 0 : seg === 21 ? MAIN_END : panelStart(seg));

function cameraFor(scene, c) {
  if (scene.camera) return scene.camera(c);
  return { zoom: nudgeZoom(c.local, PANEL), cx: 500, cy: 500 };
}

function makeCtx(seg, t) {
  const s0 = segStart(seg);
  const pan = panAt(t), pan0 = panAt(s0);
  const c = { t, seg, k: seg, local: t - s0, dur: seg === 0 ? INTRO : seg === 21 ? 137 - MAIN_END : PANEL, pan: [pan[0] - pan0[0], pan[1] - pan0[1]], rib: ribbon(t), p: P, env: ENV };
  c.ribShaped = shapeRibbon(SCENES[seg], c);
  return c;
}

const SHAPE_EDGE = 0.6; // 段首/段尾 0.6 s 内，自定义面带形状逐渐回到 rig 轨迹（过框那一帧完全一致）
/** 场景可提供 shapeRibbon(rib, c) → {pts, w?, ...}：段中自由变形，段首尾自动混回 rig 轨迹 */
function shapeRibbon(scene, c) {
  const rib = c.rib;
  if (!scene.shapeRibbon || !rib.visible) return rib;
  const custom = scene.shapeRibbon(rib, c);
  if (!custom || !custom.pts || custom.pts.length < 2) return rib;
  const n = rib.pts.length;
  const cp = custom.pts.length === n ? custom.pts : resample(custom.pts, n);
  const edgeIn = seg0(c) ? 1 : smooth(c.local / SHAPE_EDGE);
  const edgeOut = c.seg === 21 ? 1 : smooth((c.dur - c.local) / SHAPE_EDGE);
  const k = Math.min(edgeIn, edgeOut);
  if (k <= 0) return rib;
  const pts = rib.pts.map((p, i) => [p[0] + (cp[i][0] - p[0]) * k, p[1] + (cp[i][1] - p[1]) * k]);
  const w = custom.w == null ? rib.w : rib.w + (custom.w - rib.w) * k;
  const hp = pts[n - 1], hq = pts[n - 2];
  return { ...rib, ...custom, pts, w, blend: k, head: { ...rib.head, p: hp, theta: k > 0.5 ? Math.atan2(hp[1] - hq[1], hp[0] - hq[0]) : rib.head.theta } };
}
const seg0 = (c) => c.seg === 0;

/** 把第 seg 段在时刻 t 画到 g 上（g 为 p5 实例或 p5.Graphics） */
function drawSeg(g, seg, t, withRibbon = true) {
  const scene = SCENES[seg];
  setCacheScope(seg);
  const c = makeCtx(seg, t);
  const cam = cameraFor(scene, c);
  const ctx = g.drawingContext;
  ctx.save();
  applyLogical(ctx, cam);
  scene.draw(g, c);
  if (withRibbon && !scene.ownsRibbon) drawRibbonOf(g, scene, c, cam, false);
  if (scene.drawFront) scene.drawFront(g, c);
  ctx.restore();
  return { c, cam };
}

function drawRibbonOf(g, scene, c, cam, setTransform = true) {
  const ctx = g.drawingContext;
  ctx.save();
  if (setTransform) applyLogical(ctx, cam);
  if (scene.drawRibbon) scene.drawRibbon(g, c.ribShaped || c.rib, c);
  ctx.restore();
}

// ---------- 片尾所需的缓存画面 ----------
const tileCache = new Map();
function canvasOf(g) { return g.elt || g.canvas; }
function cropSquare(src, size = 500) {
  const cv = makeCanvas(size, size);
  const x0 = (OUT_W - OUT_H) / 2;
  cv.getContext('2d').drawImage(src, x0, 0, OUT_H, OUT_H, 0, 0, size, size);
  return cv;
}
const ENV = {
  tile(k) {
    if (!tileCache.has(k)) {
      bufT.drawingContext.setTransform(1, 0, 0, 1, 0, 0);
      bufT.drawingContext.clearRect(0, 0, OUT_W, OUT_H);
      drawSeg(bufT, k, panelStart(k) + HERO_LOCAL, true);
      tileCache.set(k, cropSquare(canvasOf(bufT)));
      if (k !== 20) evictScope(k); // 片尾只需要小图，回收该格的大纹理缓存
    }
    return tileCache.get(k);
  },
  get frame20() {
    if (!tileCache.has('f20')) {
      bufT.drawingContext.setTransform(1, 0, 0, 1, 0, 0);
      bufT.drawingContext.clearRect(0, 0, OUT_W, OUT_H);
      drawSeg(bufT, 20, MAIN_END, false);
      const cv = makeCanvas(OUT_W, OUT_H);
      cv.getContext('2d').drawImage(canvasOf(bufT), 0, 0);
      tileCache.set('f20', cv);
      tileCache.set('f20sq', cropSquare(cv, 1000));
    }
    return tileCache.get('f20');
  },
  get frame20Square() { ENV.frame20; return tileCache.get('f20sq'); },
};

// ---------- 叠加层：风格卡、字幕 ----------
function drawStyleCard(g, t) {
  let L = locate(t);
  let a;
  if (L.seg === 21 && L.local < 0.5) { a = 1 - smooth(inv(0, 0.5, L.local)); L = { seg: 20, local: 6 }; } // 片尾开始时第 20 格风格卡淡出
  else a = smooth(inv(0.05, 0.4, L.local));
  if (L.seg < 1 || L.seg > 20) return;
  const m = PANELS[L.seg];
  if (a <= 0) return;
  const ctx = g.drawingContext;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const W = 390, H = 128, x = OUT_W - W - 40, y = OUT_H - H - 40 + (1 - a) * 12;
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(250,247,240,0.93)';
  ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  ctx.fillRect(x, y, W, H);
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(40,34,28,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(x + 6, y + 6, W - 12, H - 12);
  ctext(g, String(L.seg).padStart(2, '0') + ' / 20', x + W - 22, y + 34, { size: 16, align: 'right', font: FONTS.serifEn, color: 'rgba(40,34,28,0.55)', alpha: 1 });
  ctext(g, m.zh, x + 22, y + 44, { size: 30, font: FONTS.song, weight: 'bold', color: '#221c17' });
  ctext(g, m.en, x + 22, y + 76, { size: 19, font: FONTS.serifEn, color: '#4a4038', weight: 'italic' });
  ctext(g, m.era, x + 22, y + 106, { size: 17, font: FONTS.hei, color: '#6d6158' });
  ctx.restore();
}

function drawCaptions(g, t) {
  const ctx = g.drawingContext;
  for (const cap of CAPTIONS) {
    if (t < cap.t0 || t > cap.t1) continue;
    const a = smooth(inv(cap.t0, cap.t0 + 0.2, t)) * (1 - smooth(inv(cap.t1 - 0.2, cap.t1, t)));
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = a;
    const y = OUT_H - 72;
    if (cap.kind === 'doc') {
      ctext(g, cap.text, OUT_W / 2, y, { size: 44, align: 'center', font: FONTS.song, color: '#2a221c', tracking: 2 });
    } else if (cap.kind === 'fact') {
      ctext(g, cap.text, OUT_W / 2, y, { size: 44, align: 'center', font: FONTS.song, weight: '600', color: '#fffaf0', stroke: 'rgba(0,0,0,0.55)', strokeW: 6, tracking: 2 });
    } else {
      const s = `「${cap.text}」`;
      ctext(g, s, OUT_W / 2, y, { size: 42, align: 'center', font: FONTS.hei, weight: '500', color: '#ffe9a8', stroke: 'rgba(0,0,0,0.6)', strokeW: 6 });
      ctext(g, cap.who, OUT_W / 2, y - 56, { size: 22, align: 'center', font: FONTS.hei, color: 'rgba(255,233,168,0.85)', stroke: 'rgba(0,0,0,0.5)', strokeW: 4 });
    }
    ctx.restore();
  }
}

// ---------- 主入口 ----------
export function renderAt(tIn) {
  const t = clamp(tIn, 0, TOTAL - 1e-6);
  const main = P;
  const mctx = main.drawingContext;
  mctx.save();
  mctx.setTransform(1, 0, 0, 1, 0, 0);
  mctx.globalAlpha = 1;
  mctx.globalCompositeOperation = 'source-over';
  mctx.fillStyle = '#000';
  mctx.fillRect(0, 0, OUT_W, OUT_H);
  mctx.restore();

  // 是否处于某个擦除过框窗口
  let wipe = -1;
  for (let b = 0; b < BOUNDARIES.length; b++) {
    if (BOUNDARY_TYPE[b] === 'wipe' && Math.abs(t - BOUNDARIES[b]) < WIPE_HALF) { wipe = b; break; }
  }
  const seg = locate(t).seg;

  if (wipe < 0) {
    drawSeg(main, seg, t, true);
  } else {
    const T = BOUNDARIES[wipe];
    const outSeg = wipe, inSeg = wipe + 1;
    for (const bf of [bufA, bufB]) { bf.drawingContext.setTransform(1, 0, 0, 1, 0, 0); bf.drawingContext.clearRect(0, 0, OUT_W, OUT_H); }
    drawSeg(bufA, outSeg, t, false);
    drawSeg(bufB, inSeg, t, false);
    const active = t < T ? outSeg : inSeg;
    const ac = makeCtx(active, t);
    const acam = cameraFor(SCENES[active], ac);
    // 遮罩：以面带为界向两侧扩张的带
    const u = easeInOut((t - (T - WIPE_HALF)) / (2 * WIPE_HALF));
    const r = u * 2600;
    const m = bufM.drawingContext;
    m.save();
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.globalCompositeOperation = 'source-over';
    m.clearRect(0, 0, OUT_W, OUT_H);
    if (r > 0.5 && ac.ribShaped.visible) {
      applyLogical(m, acam);
      const pts = ac.ribShaped.pts;
      const h = pts[pts.length - 1], th = ac.ribShaped.head.theta;
      const t0 = pts[0], t1 = pts[1];
      const tb = Math.atan2(t0[1] - t1[1], t0[0] - t1[0]);
      const ext = [[t0[0] + Math.cos(tb) * 3000, t0[1] + Math.sin(tb) * 3000], ...pts, [h[0] + Math.cos(th) * 3000, h[1] + Math.sin(th) * 3000]];
      m.lineCap = 'round'; m.lineJoin = 'round';
      m.strokeStyle = '#fff';
      m.lineWidth = 2 * r;
      polyPath(m, ext); m.stroke();
      m.setTransform(1, 0, 0, 1, 0, 0);
      m.globalCompositeOperation = 'source-in';
      m.drawImage(canvasOf(bufB), 0, 0);
    }
    m.restore();
    mctx.save();
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.drawImage(canvasOf(bufA), 0, 0);
    mctx.drawImage(canvasOf(bufM), 0, 0);
    mctx.restore();
    // 面带：几何连续，笔触在强拍那一帧切换
    if (!SCENES[active].ownsRibbon) drawRibbonOf(main, SCENES[active], ac, acam, true);
  }

  drawStyleCard(main, t);
  drawCaptions(main, t);
  return true;
}

export function boot(container) {
  return new Promise((resolve) => {
    new window.p5((p) => {
      p.setup = async () => {
        p.pixelDensity(1);
        p.createCanvas(OUT_W, OUT_H);
        p.noLoop();
        P = p;
        setP(p);
        bufA = p.createGraphics(OUT_W, OUT_H); bufA.pixelDensity(1);
        bufB = p.createGraphics(OUT_W, OUT_H); bufB.pixelDensity(1);
        bufM = p.createGraphics(OUT_W, OUT_H); bufM.pixelDensity(1);
        bufT = p.createGraphics(OUT_W, OUT_H); bufT.pixelDensity(1);
        await initBrush(document.body);
        resolve({ renderAt, canvas: canvasOf(p._renderer) || document.querySelector('canvas'), TOTAL, BOUNDARIES, handoff });
      };
      p.draw = () => {};
    }, container);
  });
}

export { TOTAL, BOUNDARIES, handoff, ribbon, locate };
