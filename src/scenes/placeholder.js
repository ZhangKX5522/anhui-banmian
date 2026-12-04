// 占位格：标名、配色、画面说明、小节阶段提示，以及关键共享几何（碗口、勺子）的代理图形。
// 精做阶段会被各格自己的场景文件替换；接口不变。
import { PANELS } from './meta.js';
import { VIEW, ctext, wrapText, FONTS, hex, rgba, polyPath, ribbonPolygon } from '../kit/kit.js';
import { bowl, ladle, steam } from '../rig/rig.js';

const BOWL_PANELS = new Set([3, 4, 6, 11, 13, 15, 16, 17, 18, 19, 20]);

export function drawRibbonDefault(g, rib, color, opts = {}) {
  if (!rib.visible || rib.pts.length < 2) return;
  const ctx = g.drawingContext;
  const w = rib.w;
  const poly = ribbonPolygon(rib.pts, (u) => w * (0.35 + 0.65 * Math.min(1, u * 6)) * (u > 0.985 ? 0.8 : 1));
  ctx.save();
  polyPath(ctx, poly, true);
  ctx.fillStyle = color;
  ctx.globalAlpha *= opts.alpha ?? 1;
  ctx.fill();
  if (opts.edge) { ctx.lineWidth = 1.5; ctx.strokeStyle = opts.edge; ctx.stroke(); }
  ctx.restore();
}

export function makePlaceholder(k) {
  const m = PANELS[k];
  const bg = hex(m.bg), ink = hex(m.ink);
  return {
    k, meta: m,
    draw(g, c) {
      const ctx = g.drawingContext;
      // 底色铺满含延展区
      ctx.fillStyle = m.bg;
      ctx.fillRect(VIEW.x0 - 50, -50, VIEW.x1 - VIEW.x0 + 100, 1100);
      // 网格（随镜头平移滚动，用来检查平移）
      const off = -(c.pan[0] % 100);
      ctx.strokeStyle = rgba(ink, 0.08);
      ctx.lineWidth = 1;
      for (let x = VIEW.x0 - 100 + off; x < VIEW.x1 + 100; x += 100) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 1000); ctx.stroke(); }
      for (let y = 0; y <= 1000; y += 100) { ctx.beginPath(); ctx.moveTo(VIEW.x0, y); ctx.lineTo(VIEW.x1, y); ctx.stroke(); }
      // 1000×1000 逻辑框
      ctx.strokeStyle = rgba(ink, 0.35);
      ctx.setLineDash([12, 10]);
      ctx.strokeRect(0, 0, 1000, 1000);
      ctx.setLineDash([]);
      // 标名
      ctext(g, String(k).padStart(2, '0'), 40, 150, { size: 130, font: FONTS.serifEn, color: rgba(ink, 0.9), weight: 'bold' });
      ctext(g, m.zh, 230, 105, { size: 54, font: FONTS.song, color: rgba(ink, 0.95), weight: 'bold' });
      ctext(g, m.en, 232, 148, { size: 26, font: FONTS.serifEn, color: rgba(ink, 0.7) });
      wrapText(g, m.desc, 44, 230, 560, 40, { size: 26, font: FONTS.hei, color: rgba(ink, 0.75) });
      // 小节阶段
      const labels = ['① 建立', '② 知识点 / 特写', '③ 交接'];
      const bar = Math.max(0, Math.min(2, Math.floor(c.local / 2)));
      labels.forEach((s, i) => {
        const x = 44 + i * 190, y = 900;
        ctx.fillStyle = i === bar ? rgba(ink, 0.85) : rgba(ink, 0.12);
        ctx.fillRect(x, y, 176, 46);
        ctext(g, s, x + 88, y + 31, { size: 22, align: 'center', font: FONTS.hei, color: i === bar ? m.bg : rgba(ink, 0.6) });
      });
      // 拍点闪烁
      const beatU = (c.local % 0.5) / 0.5;
      ctx.fillStyle = rgba(ink, 0.6 * (1 - beatU));
      ctx.beginPath(); ctx.arc(640, 923, 14, 0, Math.PI * 2); ctx.fill();

      // 共享几何代理
      if (BOWL_PANELS.has(k)) {
        const b = bowl(c.t);
        ctx.save();
        ctx.lineWidth = 4;
        ctx.strokeStyle = rgba(ink, 0.55);
        ctx.beginPath(); ctx.ellipse(b.c[0], b.c[1], b.rx, b.ry, b.tilt, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(b.c[0], b.c[1], b.rx, b.ry, 0, 0, Math.PI); ctx.lineTo(b.c[0] - b.rx * 0.55, b.c[1] + 190); ctx.lineTo(b.c[0] + b.rx * 0.55, b.c[1] + 190); ctx.closePath(); ctx.stroke();
        steam(c.t, [[b.c[0], b.c[1] - 30]], 3, 300).forEach((s) => { ctx.globalAlpha = 0.35 * s.alpha; polyPath(ctx, s.pts); ctx.stroke(); });
        ctx.restore();
      }
      if (k === 14 || k === 15) drawLadleProxy(g, c.t, k === 14 ? 'shadow' : 'scope');
    },
    drawRibbon(g, rib, c) {
      drawRibbonDefault(g, rib, m.rib, { edge: rgba(ink, 0.5) });
    },
  };
}

/** 14 / 15 格共用的勺子代理：同一几何，两种渲染 */
export function drawLadleProxy(g, t, mode) {
  const L = ladle(t);
  const ctx = g.drawingContext;
  ctx.save();
  const bowlC = L.lip;
  const handleEnd = L.pivot;
  if (mode === 'shadow') {
    ctx.fillStyle = '#0d0d0d'; ctx.strokeStyle = '#0d0d0d';
    ctx.lineWidth = 26; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(handleEnd[0], handleEnd[1]); ctx.lineTo(bowlC[0] + Math.cos(L.angle) * 70, bowlC[1] - Math.sin(L.angle) * 70); ctx.stroke();
    ctx.beginPath(); ctx.arc(bowlC[0] + Math.cos(L.angle) * 70, bowlC[1] - Math.sin(L.angle) * 70, 80, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 16;
    polyPath(ctx, L.stream); if (L.rate > 0) ctx.stroke();
  } else {
    ctx.strokeStyle = '#7dffb0'; ctx.shadowColor = '#3cff88'; ctx.shadowBlur = 18;
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(handleEnd[0], handleEnd[1]); ctx.lineTo(bowlC[0] + Math.cos(L.angle) * 70, bowlC[1] - Math.sin(L.angle) * 70); ctx.stroke();
    ctx.beginPath(); ctx.arc(bowlC[0] + Math.cos(L.angle) * 70, bowlC[1] - Math.sin(L.angle) * 70, 80, 0, Math.PI * 2); ctx.stroke();
    polyPath(ctx, L.stream); if (L.rate > 0) ctx.stroke();
  }
  ctx.restore();
}
