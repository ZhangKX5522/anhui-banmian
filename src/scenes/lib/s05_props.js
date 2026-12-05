// s05 宋代山水：点景（衣箱、案板、灶台）、挑担行旅、题签。逐帧矢量绘制（量小）。
import { FONTS } from '../../kit/kit.js';
import { seal } from '../../kit/ink.js';
import { hex, rgba, PAL } from './s05_paint.js';

const INK = 'rgba(36,36,31,0.92)';

/** 衣箱：朱漆木箱，铜面叶，叠两只，旁边一根扁担 */
export function trunk(ctx, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 0.9;
  const box = (bx, by, w, h, d) => {
    // 顶面
    ctx.fillStyle = 'rgba(176,82,52,0.97)';
    ctx.beginPath(); ctx.moveTo(bx, by - h); ctx.lineTo(bx + w, by - h); ctx.lineTo(bx + w - d, by - h - d * 0.7); ctx.lineTo(bx - d, by - h - d * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
    // 侧面
    ctx.fillStyle = 'rgba(110,44,28,0.97)';
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - d, by - d * 0.7); ctx.lineTo(bx - d, by - h - d * 0.7); ctx.lineTo(bx, by - h); ctx.closePath(); ctx.fill(); ctx.stroke();
    // 正面
    ctx.fillStyle = 'rgba(150,58,36,0.97)';
    ctx.fillRect(bx, by - h, w, h); ctx.strokeRect(bx, by - h, w, h);
    // 箱盖缝
    ctx.beginPath(); ctx.moveTo(bx, by - h * 0.72); ctx.lineTo(bx + w, by - h * 0.72); ctx.stroke();
    // 铜包角 + 面叶
    ctx.fillStyle = 'rgba(200,160,80,0.95)';
    for (const cx of [bx, bx + w - 4]) { ctx.fillRect(cx, by - h, 4, 3); ctx.fillRect(cx, by - 3, 4, 3); }
    ctx.beginPath(); ctx.arc(bx + w / 2, by - h * 0.72, h * 0.16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillRect(bx + w / 2 - 1.2, by - h * 0.72, 2.4, h * 0.25);
  };
  box(-20, 0, 40, 18, 9);
  box(-15, -18, 31, 13, 7);
  // 扁担 + 绳
  ctx.strokeStyle = 'rgba(110,80,46,0.95)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(14, 2); ctx.lineTo(44, -40); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.moveTo(-14, -31); ctx.quadraticCurveTo(0, -42, 12, -31); ctx.stroke();
  ctx.restore();
}

/** 案板：长木板架在条凳上，面团 + 擀面杖 + 垂下的面条 */
export function board(ctx, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 0.9;
  // 凳腿
  ctx.strokeStyle = 'rgba(70,50,30,0.95)'; ctx.lineWidth = 1.8;
  for (const lx of [-26, 22]) { ctx.beginPath(); ctx.moveTo(lx, -14); ctx.lineTo(lx - 3, 0); ctx.moveTo(lx, -14); ctx.lineTo(lx + 3, 0); ctx.stroke(); }
  // 板面（斜投影）
  const d = 12;
  ctx.strokeStyle = INK; ctx.lineWidth = 0.9;
  ctx.fillStyle = 'rgba(206,170,112,0.98)';
  ctx.beginPath(); ctx.moveTo(-34, -16); ctx.lineTo(32, -16); ctx.lineTo(32 - d, -16 - d * 0.75); ctx.lineTo(-34 - d, -16 - d * 0.75); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(150,112,64,0.98)';
  ctx.fillRect(-34, -16, 66, 4); ctx.strokeRect(-34, -16, 66, 4);
  // 木纹
  ctx.strokeStyle = 'rgba(110,76,40,0.45)'; ctx.lineWidth = 0.5;
  for (let k = 1; k < 4; k++) { const u = k / 4; ctx.beginPath(); ctx.moveTo(-34 - d * u, -16 - d * 0.75 * u); ctx.lineTo(32 - d * u, -16 - d * 0.75 * u); ctx.stroke(); }
  // 面团
  ctx.fillStyle = 'rgba(244,236,214,1)'; ctx.strokeStyle = INK; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.ellipse(-16, -23, 9, 4.2, -0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // 擀面杖
  ctx.strokeStyle = 'rgba(90,60,34,1)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-2, -26); ctx.lineTo(22, -21); ctx.stroke();
  // 面条（宽面）挂下板沿
  ctx.strokeStyle = 'rgba(246,238,216,1)'; ctx.lineWidth = 2.2;
  for (let k = 0; k < 4; k++) {
    const bx = 2 + k * 5;
    ctx.beginPath(); ctx.moveTo(bx, -18); ctx.bezierCurveTo(bx + 1, -10, bx + 4, -8, bx + 3, -3 + k); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(36,36,31,0.45)'; ctx.lineWidth = 0.4;
  for (let k = 0; k < 4; k++) { const bx = 2 + k * 5; ctx.beginPath(); ctx.moveTo(bx + 1.1, -18); ctx.bezierCurveTo(bx + 2.1, -10, bx + 5.1, -8, bx + 4.1, -3 + k); ctx.stroke(); }
  ctx.restore();
}

/** 灶台：砖灶 + 铁锅 + 烟囱；火光与炊烟随时间 */
export function stove(ctx, x, y, s, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 0.9;
  const d = 12;
  // 顶面
  ctx.fillStyle = 'rgba(182,160,124,0.98)';
  ctx.beginPath(); ctx.moveTo(-26, -24); ctx.lineTo(24, -24); ctx.lineTo(24 - d, -24 - d * 0.75); ctx.lineTo(-26 - d, -24 - d * 0.75); ctx.closePath(); ctx.fill(); ctx.stroke();
  // 侧面
  ctx.fillStyle = 'rgba(120,96,68,0.98)';
  ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-26 - d, -d * 0.75); ctx.lineTo(-26 - d, -24 - d * 0.75); ctx.lineTo(-26, -24); ctx.closePath(); ctx.fill(); ctx.stroke();
  // 正面
  ctx.fillStyle = 'rgba(156,128,94,0.98)';
  ctx.fillRect(-26, -24, 50, 24); ctx.strokeRect(-26, -24, 50, 24);
  ctx.strokeStyle = 'rgba(60,44,30,0.4)'; ctx.lineWidth = 0.5;
  for (let r = 1; r < 4; r++) { ctx.beginPath(); ctx.moveTo(-26, -r * 6); ctx.lineTo(24, -r * 6); ctx.stroke(); for (let c = -26 + (r % 2) * 5; c < 24; c += 10) { ctx.beginPath(); ctx.moveTo(c, -r * 6); ctx.lineTo(c, -r * 6 + 6); ctx.stroke(); } }
  // 灶门 + 火
  ctx.fillStyle = 'rgba(30,24,20,0.95)';
  ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-8, -9); ctx.quadraticCurveTo(-1, -16, 6, -9); ctx.lineTo(6, 0); ctx.closePath(); ctx.fill();
  const fl = 0.65 + 0.35 * Math.sin(t * 13) * Math.sin(t * 7.3 + 1);
  ctx.fillStyle = `rgba(214,110,40,${0.8 * fl})`;
  ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(-4, -8 - 3 * fl, -1, -5); ctx.quadraticCurveTo(2, -10 - 2 * fl, 4, 0); ctx.closePath(); ctx.fill();
  // 铁锅
  ctx.fillStyle = 'rgba(40,40,36,0.97)';
  ctx.beginPath(); ctx.ellipse(-8, -30, 13, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(120,110,90,0.8)'; ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.ellipse(-8, -30.5, 10.5, 3.2, 0, 0, Math.PI * 2); ctx.stroke();
  // 烟囱
  ctx.fillStyle = 'rgba(130,104,74,0.98)'; ctx.strokeStyle = INK; ctx.lineWidth = 0.9;
  ctx.fillRect(14, -52, 7, 26); ctx.strokeRect(14, -52, 7, 26);
  // 炊烟 / 蒸汽（随时间上升）
  ctx.lineCap = 'round';
  for (const [ex, ey, n, a0] of [[17.5, -53, 3, 0.55], [-8, -34, 2, 0.45]]) {
    for (let k = 0; k < n; k++) {
      const ph = (t * 0.55 + k / n) % 1;
      ctx.strokeStyle = `rgba(90,86,74,${a0 * Math.sin(Math.PI * ph)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const u = i / 14;
        const yy = ey - (u * 0.6 + ph * 0.8) * 46;
        const xx = ex + Math.sin(u * 5 + t * 2 + k * 2) * 4 * (u + ph) + (u + ph) * 10;
        i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** 挑担行旅：斗笠、短褐、扁担两头箱笼；phase 控制步伐，dir=±1 朝向 */
export function traveler(ctx, x, y, s, phase, dir, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y); ctx.scale(s * dir, s);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const sw = Math.sin(phase), bob = Math.abs(Math.cos(phase)) * 0.8;
  ctx.translate(0, -bob);
  // 腿
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(sw * 4, 0); ctx.moveTo(0, -12); ctx.lineTo(-sw * 4, 0); ctx.stroke();
  // 身（短褐）
  ctx.fillStyle = 'rgba(232,222,196,1)'; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(-3.5, -24); ctx.lineTo(4, -24); ctx.lineTo(5, -11); ctx.lineTo(-4.5, -11); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(80,60,40,0.9)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-4, -15); ctx.lineTo(4.6, -15); ctx.stroke();
  // 头 + 斗笠
  ctx.fillStyle = 'rgba(200,170,130,1)'; ctx.strokeStyle = INK; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.arc(0.8, -27, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(150,120,72,1)';
  ctx.beginPath(); ctx.moveTo(-6.5, -28); ctx.lineTo(0.8, -33.5); ctx.lineTo(8, -28); ctx.closePath(); ctx.fill(); ctx.stroke();
  // 扁担（随步伐微颤）
  const fl = Math.cos(phase * 2) * 1.2;
  ctx.strokeStyle = 'rgba(110,80,46,1)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-17, -22 + fl); ctx.quadraticCurveTo(0, -25.5, 17, -22 + fl); ctx.stroke();
  // 手
  ctx.strokeStyle = INK; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(2, -22); ctx.lineTo(7, -23); ctx.stroke();
  // 两头：前箱（朱）后笼
  ctx.lineWidth = 0.6;
  for (const [ex, kind] of [[16, 'box'], [-16, 'bundle']]) {
    const ey = -22 + fl;
    ctx.strokeStyle = INK;
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex - 3, ey + 7); ctx.moveTo(ex, ey); ctx.lineTo(ex + 3, ey + 7); ctx.stroke();
    if (kind === 'box') { ctx.fillStyle = 'rgba(150,58,36,1)'; ctx.fillRect(ex - 4.5, ey + 7, 9, 7); ctx.strokeRect(ex - 4.5, ey + 7, 9, 7); }
    else { ctx.fillStyle = 'rgba(190,168,120,1)'; ctx.beginPath(); ctx.ellipse(ex, ey + 10.5, 5, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  }
  ctx.restore();
}

/** 题签：竖排地名（淡绢签 + 细框），带落拍时的轻微"按下"缩放 */
export function slip(ctx, x, y, text, a, k = 1, opts = {}) {
  if (a <= 0.01) return;
  const chars = [...text];
  const cs = opts.size ?? 26, pad = 9;
  const w = cs + 14, h = chars.length * (cs + 4) + pad * 2;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.translate(x + w / 2, y + h / 2); ctx.scale(k, k); ctx.translate(-w / 2, -h / 2);
  ctx.fillStyle = 'rgba(30,20,10,0.12)'; ctx.fillRect(2, 2.5, w, h);
  ctx.fillStyle = '#ebe1c4'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(70,56,36,0.85)'; ctx.lineWidth = 1; ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  ctx.strokeStyle = 'rgba(70,56,36,0.35)'; ctx.lineWidth = 0.6; ctx.strokeRect(3, 3, w - 6, h - 6);
  ctx.fillStyle = '#211c16';
  ctx.font = `${cs}px ${FONTS.kai}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  chars.forEach((ch, i) => ctx.fillText(ch, w / 2, pad + (cs + 4) * (i + 0.5) + 1));
  ctx.restore();
  if (opts.seal && opts.sealA > 0.01) seal(ctx, x + w + 3, y + h - 18, 16, opts.seal, { style: 'white', seed: opts.seed ?? 31, alpha: 0.85 * opts.sealA * a });
}
export { hex, rgba, PAL };
