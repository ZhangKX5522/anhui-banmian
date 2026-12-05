// 片尾 · 老板，再来一碗（02:05–02:17）
// 125–129 从第 20 格拉远到 7×3 画墙（第 21 格是真实出餐窗口）；
// 129–133 推向窗口；133–137 面碗推到窗口（沿用第 20 格碗口构图），最后一拍筷子挑面，定格片名。
import { VIEW, ctext, FONTS, polyPath, ribbonPolygon, OUT_W, OUT_H, LS, rgba } from '../kit/kit.js';
import { inv, easeInOut, easeOut, smooth, lerp, clamp, MAIN_END } from '../beat/beat.js';
import { bowl, ribbon, headAt, steam } from '../rig/rig.js';

const TILE = 1000, GAP = 70, COLS = 7, ROWS = 3;
const tilePos = (i) => [(i % COLS) * (TILE + GAP), Math.floor(i / COLS) * (TILE + GAP)];
const WALL_W = COLS * TILE + (COLS - 1) * GAP, WALL_H = ROWS * TILE + (ROWS - 1) * GAP;
const T20 = tilePos(19), TWIN = tilePos(20);

function camAt(t) {
  const lt = t - MAIN_END;
  // 拉远：tile19 充满 → 全墙（含店面）
  const zFar = 0.205;
  const wallC = [WALL_W / 2, WALL_H / 2 - 380];
  const c20 = [T20[0] + 500, T20[1] + 500];
  const cWin = [TWIN[0] + 500, TWIN[1] + 500];
  if (lt < 4) {
    const u = easeInOut(inv(0, 3.6, lt));
    const z = Math.exp(lerp(Math.log(1), Math.log(zFar), u));
    // 中心插值按缩放加权，保证 tile19 平滑离开
    const w = (1 / z - 1) / (1 / zFar - 1);
    return { zoom: z, cx: lerp(c20[0], wallC[0], w), cy: lerp(c20[1], wallC[1], w) };
  }
  if (lt < 8) {
    const u = easeInOut(inv(4.2, 7.8, lt));
    const z = Math.exp(lerp(Math.log(zFar), Math.log(1), u));
    const w = (1 / z - 1) / (1 / zFar - 1);
    return { zoom: z, cx: lerp(cWin[0], wallC[0], w), cy: lerp(cWin[1], wallC[1], w) };
  }
  return { zoom: 1, cx: cWin[0], cy: cWin[1] };
}

/** 出餐窗口（第 21 格）：真实空间，暖光。lt≥8 时为近景。 */
function drawWindow(g, t, ox, oy) {
  const ctx = g.drawingContext;
  const lt = t - MAIN_END;
  ctx.save();
  ctx.translate(ox, oy);
  // 窗口内：后厨暖光
  const grd = ctx.createLinearGradient(0, 0, 0, 1000);
  grd.addColorStop(0, '#3a2414'); grd.addColorStop(0.55, '#8a5a2c'); grd.addColorStop(1, '#2a1a10');
  ctx.fillStyle = grd; ctx.fillRect(0, 0, 1000, 1000);
  // 后厨灯
  const lg = ctx.createRadialGradient(500, 120, 10, 500, 120, 520);
  lg.addColorStop(0, 'rgba(255,214,150,0.85)'); lg.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = lg; ctx.fillRect(0, 0, 1000, 1000);
  // 锅与蒸汽（远处）
  ctx.fillStyle = '#1d140e';
  ctx.beginPath(); ctx.ellipse(140, 560, 95, 26, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(45, 560, 190, 60);
  ctx.beginPath(); ctx.ellipse(870, 565, 85, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(785, 565, 170, 55);
  ctx.strokeStyle = 'rgba(255,240,220,0.25)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  steam(t, [[140, 530], [870, 540]], 2, 320).forEach((s) => { ctx.globalAlpha = 0.5 * s.alpha; polyPath(ctx, s.pts); ctx.stroke(); });
  ctx.globalAlpha = 1;
  // 老板剪影（示意）
  const bossX = 520 + Math.sin(t * 1.3) * 6;
  ctx.fillStyle = '#20150e';
  ctx.beginPath(); ctx.arc(bossX, 300, 62, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(bossX - 150, 600); ctx.quadraticCurveTo(bossX - 140, 380, bossX, 375); ctx.quadraticCurveTo(bossX + 140, 380, bossX + 150, 600); ctx.fill();
  // 白围裙
  ctx.fillStyle = 'rgba(240,232,220,0.9)';
  ctx.beginPath(); ctx.moveTo(bossX - 80, 430); ctx.lineTo(bossX + 80, 430); ctx.lineTo(bossX + 120, 620); ctx.lineTo(bossX - 120, 620); ctx.closePath(); ctx.fill();
  // 柜台
  ctx.fillStyle = '#c9c2b4'; ctx.fillRect(-40, 760, 1080, 40);
  ctx.fillStyle = '#9b9386'; ctx.fillRect(-40, 800, 1080, 200);
  // 面碗推到窗口
  const push = easeOut(inv(8.6, 9.6, lt), 3);
  if (lt > 8.4) {
    const b = bowl(t);
    const bx = b.c[0], by = lerp(560, b.c[1], push), sc = lerp(0.55, 1, push);
    // 推碗的双手（碗推到窗口后收回）
    const handsOut = 1 - smooth(inv(9.8, 10.4, lt));
    if (handsOut > 0.01) {
      ctx.save(); ctx.globalAlpha = handsOut;
      ctx.strokeStyle = '#20150e'; ctx.lineWidth = 46; ctx.lineCap = 'round';
      [-1, 1].forEach((sd) => {
        ctx.beginPath(); ctx.moveTo(bossX + sd * 130, 470);
        ctx.quadraticCurveTo(bx + sd * b.rx * sc * 1.2, by - 120, bx + sd * b.rx * sc * 0.98, by + 6); ctx.stroke();
      });
      ctx.restore();
    }
    drawBowl(g, bx, by, b.rx * sc, b.ry * sc, t);
  }
  // 窗框
  ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 36;
  ctx.strokeRect(0, 0, 1000, 1000);
  ctx.fillStyle = '#b5231b'; ctx.fillRect(-18, -18, 1036, 70);
  ctext(g, '出　餐', 500, 34, { size: 40, align: 'center', font: FONTS.hei, weight: '600', color: '#fff6ea' });
  ctx.restore();
}

function drawBowl(g, cx, cy, rx, ry, t) {
  const ctx = g.drawingContext;
  ctx.save();
  // 碗身
  ctx.fillStyle = '#f4efe6';
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI); ctx.lineTo(cx - rx * 0.55, cy + rx * 0.68); ctx.lineTo(cx + rx * 0.55, cy + rx * 0.68); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2f5d8a'; ctx.lineWidth = rx * 0.03;
  ctx.beginPath(); ctx.ellipse(cx, cy + rx * 0.2, rx * 0.86, ry * 0.86, 0, 0.1, Math.PI - 0.1); ctx.stroke();
  // 汤面
  ctx.fillStyle = '#a8321c';
  ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.94, ry * 0.88, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(240,110,40,0.55)';
  for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse(cx - rx * 0.6 + i * rx * 0.15, cy + Math.sin(i * 2.1) * ry * 0.35, rx * 0.05, ry * 0.08, 0, 0, Math.PI * 2); ctx.fill(); }
  // 牛肉块
  ctx.fillStyle = '#5a2614';
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(cx - rx * 0.3 + i * rx * 0.13, cy - ry * 0.25 + (i % 2) * ry * 0.3, rx * 0.07, ry * 0.12, 0.3, 0, Math.PI * 2); ctx.fill(); }
  // 碗沿
  ctx.strokeStyle = '#fbf8f2'; ctx.lineWidth = rx * 0.045;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  // 蒸汽
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  steam(t, [[cx, cy - ry]], 3, 280).forEach((s) => { ctx.globalAlpha = 0.6 * s.alpha; polyPath(ctx, s.pts); ctx.stroke(); });
  ctx.restore();
}

export default {
  id: 'outro',
  ownsRibbon: true,
  camera() { return { zoom: 1, cx: 500, cy: 500 }; },
  /** env: { tile(k) → 缓存的格画面（canvas），frame20 → 第 20 格最后一帧整幅（canvas） } */
  draw(g, c) {
    const ctx = g.drawingContext;
    const t = c.t, lt = t - MAIN_END;
    const cam = camAt(t);
    const env = c.env;
    // 逻辑坐标已由 main 建立（zoom=1, 中心 500,500）；这里再叠一层墙面镜头
    ctx.save();
    ctx.translate(500, 500);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.cx, -cam.cy);

    // 店面墙
    ctx.fillStyle = '#e8e0cf';
    ctx.fillRect(-3000, -3000, WALL_W + 6000, WALL_H + 6000);
    // 墙砖纹
    ctx.strokeStyle = 'rgba(120,100,80,0.12)'; ctx.lineWidth = 6;
    for (let y = -1400; y < WALL_H + 1400; y += 160) { ctx.beginPath(); ctx.moveTo(-3000, y); ctx.lineTo(WALL_W + 3000, y); ctx.stroke(); }
    // 门头红招牌
    ctx.fillStyle = '#b5231b'; ctx.fillRect(-300, -1150, WALL_W + 600, 700);
    ctext(g, '安徽牛肉板面', WALL_W / 2, -620, { size: 480, align: 'center', font: FONTS.hei, weight: '600', color: '#fff6ea' });
    // 吊灯与暖光
    for (let i = 0; i < 4; i++) {
      const lx = WALL_W * (0.125 + i * 0.25), ly = -380;
      const lg = ctx.createRadialGradient(lx, ly + 300, 50, lx, ly + 300, 2000);
      lg.addColorStop(0, 'rgba(255,214,150,0.28)'); lg.addColorStop(1, 'rgba(255,214,150,0)');
      ctx.fillStyle = lg; ctx.fillRect(lx - 2000, ly - 1700, 4000, 4000);
      ctx.strokeStyle = '#2b2018'; ctx.lineWidth = 14;
      ctx.beginPath(); ctx.moveTo(lx, -450); ctx.lineTo(lx, -300); ctx.stroke();
      ctx.fillStyle = '#2b2018';
      ctx.beginPath(); ctx.moveTo(lx - 120, -170); ctx.lineTo(lx + 120, -170); ctx.lineTo(lx + 50, -300); ctx.lineTo(lx - 50, -300); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,226,170,0.95)';
      ctx.beginPath(); ctx.ellipse(lx, -165, 110, 26, 0, 0, Math.PI * 2); ctx.fill();
    }
    // 墙下踢脚、桌凳剪影
    ctx.fillStyle = '#6d5a48'; ctx.fillRect(-3000, WALL_H + 260, WALL_W + 6000, 1600);
    ctx.fillStyle = 'rgba(40,28,20,0.85)';
    for (let i = 0; i < 5; i++) {
      const tx = 300 + i * 1500;
      ctx.fillRect(tx, WALL_H + 420, 900, 60);
      ctx.fillRect(tx + 60, WALL_H + 480, 40, 500); ctx.fillRect(tx + 800, WALL_H + 480, 40, 500);
      ctx.fillRect(tx - 200, WALL_H + 640, 220, 40); ctx.fillRect(tx + 880, WALL_H + 640, 220, 40);
    }

    const fadeFull = 1 - smooth(inv(0, 0.6, lt));
    // 画框阴影与画
    for (let i = 0; i < 21; i++) {
      const [x, y] = tilePos(i);
      ctx.fillStyle = 'rgba(40,30,20,0.35)';
      ctx.fillRect(x + 24, y + 30, TILE, TILE);
      if (i < 20) {
        const img = i === 19 ? env.frame20Square : env.tile(i + 1);
        if (img) ctx.drawImage(img, x, y, TILE, TILE);
        ctx.strokeStyle = '#3b2c20'; ctx.lineWidth = 22; ctx.strokeRect(x - 11, y - 11, TILE + 22, TILE + 22);
      } else {
        drawWindow(g, t, x, y);
      }
    }
    // 第 20 格整幅画面（含延展区）盖在最上层，拉远开始时淡出 → 125s 那一帧与第 20 格完全一致
    if (fadeFull > 0 && env.frame20) {
      ctx.globalAlpha = fadeFull;
      ctx.drawImage(env.frame20, T20[0] + VIEW.x0, T20[1], VIEW.x1 - VIEW.x0, 1000);
      ctx.globalAlpha = 1;
    }
    // 面带：拉远阶段在第 20 格坐标内跟着画面走
    if (lt < 3.2) {
      const rib = ribbon(t);
      if (rib.visible) {
        ctx.save(); ctx.translate(T20[0], T20[1]);
        ctx.globalAlpha = 1 - smooth(inv(2.0, 3.2, lt));
        const poly = ribbonPolygon(rib.pts, (u) => rib.w * (0.35 + 0.65 * Math.min(1, u * 6)));
        polyPath(ctx, poly, true); ctx.fillStyle = '#ffcf70'; ctx.fill();
        ctx.restore();
      }
    }
    // 最后一拍：筷子挑面（窗口坐标）
    if (lt > 10.8) {
      ctx.save(); ctx.translate(TWIN[0], TWIN[1]);
      const b = bowl(t);
      const h = headAt(t).p;
      const lift = smooth(inv(11.0, 11.6, lt));
      const base = [b.c[0] - 30, b.c[1] - 6];
      const pts = [];
      for (let i = 0; i <= 30; i++) {
        const u = i / 30;
        const x = lerp(base[0], h[0], u) + Math.sin(u * Math.PI) * 40 * lift;
        const y = lerp(base[1], h[1], Math.pow(u, 0.8)) + Math.sin(u * Math.PI) * 30 * (1 - lift);
        pts.push([x, y]);
      }
      const poly = ribbonPolygon(pts, () => 30);
      polyPath(ctx, poly, true); ctx.fillStyle = '#f3dcae'; ctx.fill();
      ctx.strokeStyle = 'rgba(160,60,20,0.6)'; ctx.lineWidth = 2; ctx.stroke();
      // 筷子
      ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 12; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(h[0] - 14, h[1] + 10); ctx.lineTo(h[0] + 260, h[1] - 330); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(h[0] + 12, h[1] + 14); ctx.lineTo(h[0] + 300, h[1] - 300); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // 定格片名
    const ta = easeOut(inv(11.0, 11.4, lt), 2);
    if (ta > 0) {
      ctx.save();
      ctx.globalAlpha = ta;
      ctx.fillStyle = 'rgba(20,12,8,0.55)';
      ctx.fillRect(VIEW.x0, 820, VIEW.x1 - VIEW.x0, 150);
      ctext(g, '石家庄这一碗 · 安徽牛肉板面', 500, 915, { size: 66, align: 'center', font: FONTS.song, weight: 'bold', color: '#fff3df', tracking: 6 });
      ctx.restore();
    }
  },
};
export { camAt as outroCam };
