// 片头 · 招牌上的两个字（00:00–00:05）
// 纸张底；角落街边小店素描 + 图注；2.0s 强拍揭开红底白字招牌，「安徽」先亮；3.0s 推近半步；
// 4–5s 两拍预备，下划线（面带）从画框右侧伸出，镜头右移带入第一格。
import { VIEW, ctext, FONTS, textureLayer, rng, polyPath } from '../kit/kit.js';
import { win, smooth, easeOut, easeInOut, backOut, clamp, inv } from '../beat/beat.js';

const SIGN = { cx: 500, cy: 470, w: 820, h: 196 };
const RED = '#b5231b';

function sketchLine(ctx, x0, y0, x1, y1, seed, jit = 1.6) {
  const r = rng(seed);
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const x = x0 + (x1 - x0) * u + (r() - 0.5) * jit * 2;
      const y = y0 + (y1 - y0) * u + (r() - 0.5) * jit * 2;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x + (r() - 0.5) * 6, y + (r() - 0.5) * 6);
    }
    ctx.stroke();
  }
}

/** 街边小店铅笔素描（图一） */
function shopSketch(g, x, y, s, seed) {
  const ctx = g.drawingContext;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = 'rgba(40,34,28,0.75)';
  ctx.lineWidth = 1.4;
  let k = seed;
  const L = (a, b, c, d) => sketchLine(ctx, a, b, c, d, k++);
  // 楼体
  L(0, 0, 300, 0); L(0, 0, 0, 230); L(300, 0, 300, 230); L(-10, 230, 320, 230);
  // 招牌
  L(20, 30, 280, 30); L(20, 30, 20, 78); L(280, 30, 280, 78); L(20, 78, 280, 78);
  // 招牌上的小字（示意，横线）
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 6; i++) L(42 + i * 40, 54, 66 + i * 40, 54);
  ctx.lineWidth = 1.2;
  // 门、窗
  L(30, 110, 30, 230); L(30, 110, 130, 110); L(130, 110, 130, 230); L(80, 110, 80, 230);
  L(160, 110, 280, 110); L(160, 110, 160, 190); L(280, 110, 280, 190); L(160, 190, 280, 190);
  // 雨棚斜线
  for (let i = 0; i < 12; i++) L(10 + i * 25, 88, 0 + i * 25, 100);
  L(0, 88, 300, 88); L(-6, 100, 306, 100);
  // 门口小桌凳
  L(190, 212, 250, 212); L(196, 212, 196, 230); L(244, 212, 244, 230);
  L(170, 220, 182, 220); L(258, 220, 270, 220);
  // 排线阴影
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 14; i++) L(162 + i * 8, 112, 162 + i * 8 - 6, 188);
  ctx.restore();
}

export default {
  id: 'intro',
  camera(c) {
    const t = c.t;
    // 3.0s 推近半步；4–5s 预备时回到 1.0（过框时镜头缩放必须为 1）
    const push = 0.12 * easeOut(inv(3.0, 3.45, t), 3) * (1 - easeInOut(inv(4.0, 5.0, t)));
    return { zoom: 1 + push, cx: 500, cy: 500 };
  },
  draw(g, c) {
    const ctx = g.drawingContext;
    const t = c.t;
    const px = c.pan[0]; // 镜头右移量（内容左移）
    // 纸底（世界固定，随平移滚动）
    const tex = textureLayer(c.p, 'intro-paper', 2600, 1100, { base: '#ece3cf', dark: '#b9a57f', grain: 0.12, blot: 0.22, fiber: true, seed: 7, scale: 0.003, vignette: 0.25 });
    ctx.drawImage(tex, VIEW.x0 - 40 - px * 0.98, -50, 2600, 1100);
    ctx.save();
    ctx.translate(-px, 0);

    // 角落素描 + 图注（左上，渐显）
    const a0 = win(t, 0.0, 0.8);
    ctx.globalAlpha = a0;
    shopSketch(g, -330, 70, 0.95, 11);
    ctext(g, '图一　石家庄街头的板面招牌', -330, 330, { size: 20, font: FONTS.song, color: 'rgba(40,34,28,0.8)' });
    ctx.strokeStyle = 'rgba(40,34,28,0.4)'; ctx.lineWidth = 1;
    ctx.strokeRect(-344, 52, 314, 252);
    ctx.globalAlpha = 1;

    // 招牌
    const { cx, cy, w, h } = SIGN;
    const reveal = easeOut(inv(2.0, 2.28, t), 3); // 强拍揭开
    // 招牌未揭开前：铅笔轮廓 + 遮纸
    ctx.save();
    ctx.strokeStyle = 'rgba(40,34,28,0.55)'; ctx.lineWidth = 1.5;
    if (reveal < 1) {
      ctx.globalAlpha = 1 - reveal;
      sketchLine(ctx, cx - w / 2, cy - h / 2, cx + w / 2, cy - h / 2, 300);
      sketchLine(ctx, cx - w / 2, cy + h / 2, cx + w / 2, cy + h / 2, 301);
      sketchLine(ctx, cx - w / 2, cy - h / 2, cx - w / 2, cy + h / 2, 302);
      sketchLine(ctx, cx + w / 2, cy - h / 2, cx + w / 2, cy + h / 2, 303);
      ctext(g, '？', cx, cy + 30, { size: 90, align: 'center', font: FONTS.song, color: 'rgba(40,34,28,0.25)' });
    }
    ctx.restore();
    if (reveal > 0) {
      // 红底从中线向上下展开
      const hh = h * reveal;
      ctx.save();
      ctx.fillStyle = RED;
      ctx.shadowColor = 'rgba(60,20,10,0.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
      ctx.fillRect(cx - w / 2, cy - hh / 2, w, hh);
      ctx.restore();
      ctx.save();
      ctx.beginPath(); ctx.rect(cx - w / 2, cy - hh / 2, w, hh); ctx.clip();
      // 白色内框
      ctx.strokeStyle = 'rgba(255,245,235,0.85)'; ctx.lineWidth = 4;
      ctx.strokeRect(cx - w / 2 + 14, cy - h / 2 + 14, w - 28, h - 28);
      // 字：安徽 先亮，其余后亮
      const chars = ['安', '徽', '牛', '肉', '板', '面'];
      const step = 122, x0 = cx - step * 2.5;
      chars.forEach((ch, i) => {
        const first = i < 2;
        const on = first ? easeOut(inv(2.05, 2.35, t), 2) : easeOut(inv(2.85, 3.1, t), 2);
        const dim = 0.16;
        const alpha = dim + (1 - dim) * on;
        const glow = first ? 26 * Math.exp(-Math.max(0, t - 2.1) * 2.2) * on : 10 * Math.exp(-Math.max(0, t - 2.9) * 3) * on;
        ctext(g, ch, x0 + i * step, cy + 40, { size: 112, align: 'center', font: FONTS.hei, weight: '600', color: `rgba(255,250,244,${alpha})`, shadow: glow > 0.5 ? 'rgba(255,240,200,0.9)' : null, shadowBlur: glow });
      });
      ctx.restore();
    }
    ctx.restore();
  },
  drawRibbon(g, rib, c) {
    if (!rib.visible) return;
    const ctx = g.drawingContext;
    // 招牌下划线：墨色粗笔，头部带一点飞白
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(30,24,20,0.92)';
    ctx.lineWidth = rib.w;
    polyPath(ctx, rib.pts); ctx.stroke();
    ctx.strokeStyle = 'rgba(236,227,207,0.5)';
    ctx.lineWidth = rib.w * 0.18;
    ctx.setLineDash([30, 18, 8, 22]);
    polyPath(ctx, rib.pts); ctx.stroke();
    ctx.restore();
  },
};
