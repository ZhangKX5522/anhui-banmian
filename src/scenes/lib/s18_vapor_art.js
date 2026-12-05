// s18_vapor_art.js：第 18 格「蒸汽波」静态底板与材质缓存（窗外粉紫夜街、复古夕阳网格、店内窗框、带磕痕白底蓝边搪瓷桌、VHS 扫描线层）。
// 全程确定性（禁 Math.random），重绘层均由 kit.cached 缓存为离屏 canvas。
import { cached, makeCanvas, rng, hash2, fbm, FONTS } from '../../kit/kit.js';

export const BG_X0 = -410;
export const BG_W = 1820;
export const BG_H = 1000;

/** 在 ctx 上画带双层霓虹光晕的文字（静态层与动态窗倒影共用） */
export function drawNeonText(ctx, text, x, y, opts = {}) {
  const {
    size = 48,
    color = '#ff71ce',
    core = '#ffe8f7',
    glow = 'rgba(255,113,206,0.75)',
    font = FONTS.hei,
    weight = 'bold',
    align = 'center',
    vertical = false,
    alpha = 1,
    ca = 0, // 红青色差偏移
    caColor = 'rgba(1,205,254,0.55)',
  } = opts;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';

  const drawChars = (ox, oy, fill, stroke, lw, blur, sColor) => {
    ctx.save();
    if (blur > 0) { ctx.shadowColor = sColor; ctx.shadowBlur = blur; }
    if (vertical) {
      const chars = [...text];
      const step = size * 1.12;
      const startY = y - ((chars.length - 1) * step) / 2;
      chars.forEach((ch, i) => {
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeText(ch, x + ox, startY + i * step + oy); }
        if (fill) { ctx.fillStyle = fill; ctx.fillText(ch, x + ox, startY + i * step + oy); }
      });
    } else {
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeText(text, x + ox, y + oy); }
      if (fill) { ctx.fillStyle = fill; ctx.fillText(text, x + ox, y + oy); }
    }
    ctx.restore();
  };

  if (ca !== 0) {
    drawChars(ca, 0, caColor, null, 0, 6, caColor);
  }
  // 外层扩散霓虹光晕
  drawChars(0, 0, null, color, Math.max(3, size * 0.12), 18, glow);
  // 霓虹管体
  drawChars(0, 0, color, color, Math.max(1.5, size * 0.04), 8, glow);
  // 亮白灯芯
  drawChars(0, 0, core, null, 0, 2, core);
  ctx.restore();
}

/** 绘制剪影棕榈树（装饰性 2010s 蒸汽波窗景） */
function drawPalm(ctx, bx, by, h, lean, seed) {
  const R = rng(seed);
  ctx.save();
  const tx = bx + lean * h * 0.35;
  const ty = by - h;
  const cx = bx + lean * h * 0.1;
  const cy = by - h * 0.55;
  // 树干
  ctx.strokeStyle = '#180a2e';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.quadraticCurveTo(cx, cy, tx, ty);
  ctx.stroke();
  // 树干边缘霓虹反光
  ctx.strokeStyle = 'rgba(255,113,206,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx + 4, by);
  ctx.quadraticCurveTo(cx + 4, cy, tx + 3, ty);
  ctx.stroke();
  // 叶片
  const fronds = 7;
  for (let i = 0; i < fronds; i++) {
    const ang = -Math.PI + (i / (fronds - 1)) * Math.PI * 1.15 - 0.1 + R.range(-0.08, 0.08);
    const len = h * R.range(0.32, 0.48);
    const ex = tx + Math.cos(ang) * len;
    const ey = ty + Math.sin(ang) * len + len * 0.32;
    const mx = tx + Math.cos(ang) * len * 0.55;
    const my = ty + Math.sin(ang) * len * 0.42 - 12;
    ctx.strokeStyle = '#16092b';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    for (let k = 1; k <= 5; k++) {
      const u = k / 6;
      const px = (1 - u) * (1 - u) * tx + 2 * (1 - u) * u * mx + u * u * ex;
      const py = (1 - u) * (1 - u) * ty + 2 * (1 - u) * u * my + u * u * ey;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(ang + 0.8) * 14, py + 16);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** 缓存：窗外粉紫夜街 + 夕阳网格 + 店内窗框与墙柜 + 白底蓝边带磕痕搪瓷桌面 */
export function vaporBackdropLayer() {
  return cached('s18_backdrop_v1', () => {
    const cv = makeCanvas(BG_W, BG_H);
    const ctx = cv.getContext('2d');
    const R = rng(1801);
    ctx.translate(-BG_X0, 0);

    // ================= 1. 窗外夜空与复古日落渐变 =================
    const horizonY = 442;
    const skyG = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyG.addColorStop(0.0, '#100724');
    skyG.addColorStop(0.28, '#241246');
    skyG.addColorStop(0.56, '#58206e');
    skyG.addColorStop(0.78, '#c9439e');
    skyG.addColorStop(0.92, '#ff71ce');
    skyG.addColorStop(1.0, '#ffb3c7');
    ctx.fillStyle = skyG;
    ctx.fillRect(BG_X0, 0, BG_W, horizonY + 8);

    // 星空微光
    for (let i = 0; i < 110; i++) {
      const sx = R.range(-260, 1280);
      const sy = R.range(24, 290);
      const sr = R.range(0.8, 2.2);
      const a = R.range(0.25, 0.85) * (1 - sy / 310);
      ctx.fillStyle = i % 5 === 0 ? `rgba(1,205,254,${a})` : i % 7 === 0 ? `rgba(255,179,199,${a})` : `rgba(255,255,255,${a})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 蒸汽波横向微云带
    for (let i = 0; i < 6; i++) {
      const cy = 180 + i * 38;
      const cx = 220 + (i % 3) * 280 + R.range(-80, 80);
      const rw = R.range(210, 380);
      const cg = ctx.createRadialGradient(cx, cy, 6, cx, cy, rw);
      cg.addColorStop(0, i % 2 ? 'rgba(255,113,206,0.22)' : 'rgba(1,205,254,0.14)');
      cg.addColorStop(1, 'rgba(45,27,78,0)');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, 0.16);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, rw, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 复古条纹夕阳（位于大玻璃窗中偏左，平衡右中方的面碗）
    const sunX = 430, sunY = 342, sunR = 148;
    const sunBloom = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 2.5);
    sunBloom.addColorStop(0, 'rgba(255,155,195,0.45)');
    sunBloom.addColorStop(0.5, 'rgba(255,113,206,0.16)');
    sunBloom.addColorStop(1, 'rgba(45,27,78,0)');
    ctx.fillStyle = sunBloom;
    ctx.fillRect(sunX - sunR * 2.6, sunY - sunR * 2.6, sunR * 5.2, sunR * 5.2);

    ctx.save();
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.clip();
    const sunG = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    sunG.addColorStop(0.0, '#fff2a6');
    sunG.addColorStop(0.32, '#ffad73');
    sunG.addColorStop(0.65, '#ff71ce');
    sunG.addColorStop(1.0, '#8d24b8');
    ctx.fillStyle = sunG;
    ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
    // 水平切割线（越往下缝越宽）
    ctx.globalCompositeOperation = 'destination-out';
    const slices = [
      [0.12, 4], [0.24, 5.5], [0.37, 7.5], [0.51, 10], [0.66, 13], [0.82, 16],
    ];
    slices.forEach(([f, h]) => {
      ctx.fillRect(sunX - sunR - 4, sunY + sunR * f, sunR * 2 + 8, h);
    });
    ctx.restore();
    // 补回日落缝隙透出的天空背景（用轻薄渐层覆写空洞）
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = skyG;
    ctx.fillRect(BG_X0, 0, BG_W, horizonY + 8);
    ctx.restore();

    // 远景紫色连山剪影（地平线上方）
    ctx.fillStyle = '#20103e';
    ctx.beginPath();
    ctx.moveTo(-250, horizonY);
    const mPts = [
      [-180, 405], [-70, 422], [35, 384], [140, 418], [260, 396],
      [360, 425], [510, 412], [630, 382], [755, 415], [875, 386],
      [1010, 416], [1160, 392], [1280, 420],
    ];
    mPts.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.lineTo(1320, horizonY);
    ctx.closePath();
    ctx.fill();
    // 山脊青色线框高光
    ctx.strokeStyle = 'rgba(1,205,254,0.38)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    mPts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();

    // 街对面低矮建筑剪影与微亮霓虹窗
    const bldgs = [
      [-90, 340, 95, 102], [18, 368, 72, 74], [100, 326, 86, 116],
      [196, 376, 68, 66], [625, 355, 84, 87], [718, 318, 96, 124],
      [822, 352, 82, 90], [918, 336, 98, 106], [1025, 362, 80, 80],
    ];
    bldgs.forEach(([bx, by, bw, bh], idx) => {
      ctx.fillStyle = idx % 2 === 0 ? '#190c33' : '#221144';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = idx % 2 === 0 ? 'rgba(255,113,206,0.32)' : 'rgba(1,205,254,0.32)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
      // 小窗灯
      for (let wy = by + 12; wy < by + bh - 12; wy += 14) {
        for (let wx = bx + 10; wx < bx + bw - 12; wx += 14) {
          const h = hash2(wx, wy, 42 + idx);
          if (h > 0.52) {
            ctx.fillStyle = h > 0.82 ? 'rgba(255,113,206,0.68)' : h > 0.66 ? 'rgba(1,205,254,0.58)' : 'rgba(255,215,155,0.48)';
            ctx.fillRect(wx, wy, 7, 8);
          }
        }
      }
    });

    // 街边棕榈剪影（位于窗两侧）
    drawPalm(ctx, 215, 444, 155, 0.3, 1811);
    drawPalm(ctx, 860, 444, 145, -0.28, 1812);

    // ================= 2. 透视霓虹网格夜街 =================
    const streetBottom = 605;
    const stG = ctx.createLinearGradient(0, horizonY, 0, streetBottom);
    stG.addColorStop(0.0, '#2a124d');
    stG.addColorStop(0.35, '#190b33');
    stG.addColorStop(1.0, '#120726');
    ctx.fillStyle = stG;
    ctx.fillRect(BG_X0, horizonY, BG_W, streetBottom - horizonY);

    // 湿漉漉街道上的夕阳粉紫反光带
    const roadGlow = ctx.createRadialGradient(sunX, horizonY + 14, 10, sunX, horizonY + 75, 240);
    roadGlow.addColorStop(0, 'rgba(255,113,206,0.42)');
    roadGlow.addColorStop(0.5, 'rgba(255,113,206,0.14)');
    roadGlow.addColorStop(1, 'rgba(25,11,51,0)');
    ctx.fillStyle = roadGlow;
    ctx.fillRect(sunX - 260, horizonY, 520, streetBottom - horizonY);

    // 经典透视网格线
    const vpX = sunX, vpY = horizonY;
    ctx.save();
    ctx.beginPath();
    ctx.rect(BG_X0, horizonY, BG_W, streetBottom - horizonY);
    ctx.clip();
    // 纵向放射线
    for (let i = -18; i <= 18; i++) {
      const bx = vpX + i * 95;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(1,205,254,0.52)' : 'rgba(255,113,206,0.28)';
      ctx.lineWidth = i % 3 === 0 ? 1.7 : 1.1;
      ctx.beginPath();
      ctx.moveTo(vpX, vpY);
      ctx.lineTo(bx, streetBottom + 40);
      ctx.stroke();
    }
    // 横向指数递增透视线
    for (let j = 1; j <= 13; j++) {
      const u = Math.pow(j / 13, 2.05);
      const y = horizonY + u * (streetBottom - horizonY);
      ctx.strokeStyle = j % 3 === 0 ? 'rgba(255,113,206,0.55)' : 'rgba(1,205,254,0.34)';
      ctx.lineWidth = 1.0 + u * 1.3;
      ctx.beginPath();
      ctx.moveTo(BG_X0, y);
      ctx.lineTo(BG_X0 + BG_W, y);
      ctx.stroke();
    }
    ctx.restore();

    // 地平线强发光线
    ctx.save();
    ctx.shadowColor = '#ff71ce';
    ctx.shadowBlur = 14;
    ctx.strokeStyle = '#ffb3c7';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(BG_X0, horizonY);
    ctx.lineTo(BG_X0 + BG_W, horizonY);
    ctx.stroke();
    ctx.restore();

    // 街对面远景招牌（静态底光，动态倒影在 draw 里叠加闪烁）
    // 左侧小灯箱：夜宵
    ctx.fillStyle = 'rgba(24,10,48,0.82)';
    ctx.strokeStyle = 'rgba(1,205,254,0.65)';
    ctx.lineWidth = 2;
    ctx.fillRect(28, 250, 56, 132);
    ctx.strokeRect(28, 250, 56, 132);
    drawNeonText(ctx, '夜宵', 56, 316, { size: 32, color: '#01cdfe', core: '#e6fcff', glow: 'rgba(1,205,254,0.8)', vertical: true });

    // 右侧灯箱：宽面
    ctx.fillStyle = 'rgba(24,10,48,0.82)';
    ctx.strokeStyle = 'rgba(255,113,206,0.7)';
    ctx.lineWidth = 2;
    ctx.fillRect(932, 232, 62, 148);
    ctx.strokeRect(932, 232, 62, 148);
    drawNeonText(ctx, '宽面', 963, 306, { size: 34, color: '#ff71ce', core: '#fff0fa', glow: 'rgba(255,113,206,0.85)', vertical: true });

    // ================= 3. 店内左右两侧墙面、菜单灯牌与柜台 =================
    // 左墙（延展区）
    ctx.fillStyle = '#1b0f32';
    ctx.fillRect(BG_X0, 0, -110 - BG_X0, 620);
    // 右墙与柜台背景（延展区）
    ctx.fillStyle = '#190d30';
    ctx.fillRect(1135, 0, BG_X0 + BG_W - 1135, 620);

    // 墙面复古方砖暗纹
    ctx.strokeStyle = 'rgba(255,113,206,0.11)';
    ctx.lineWidth = 1;
    for (let y = 40; y < 610; y += 36) {
      ctx.beginPath(); ctx.moveTo(BG_X0, y); ctx.lineTo(-112, y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(1137, y); ctx.lineTo(BG_X0 + BG_W, y); ctx.stroke();
    }
    for (let x = BG_X0 + 20; x < -112; x += 36) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 610); ctx.stroke();
    }
    for (let x = 1150; x < BG_X0 + BG_W; x += 36) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 610); ctx.stroke();
    }

    // 左墙霓虹价目灯牌（原创，不含年份/品牌）
    const mx0 = -362, my0 = 152, mw = 212, mh = 365;
    ctx.fillStyle = 'rgba(18,8,38,0.92)';
    ctx.strokeStyle = '#ff71ce';
    ctx.lineWidth = 2.5;
    ctx.fillRect(mx0, my0, mw, mh);
    ctx.strokeRect(mx0, my0, mw, mh);
    ctx.strokeStyle = 'rgba(1,205,254,0.6)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(mx0 + 8, my0 + 8, mw - 16, mh - 16);
    drawNeonText(ctx, '板 面', mx0 + mw / 2, my0 + 48, { size: 32, color: '#ff71ce', core: '#fff0f9' });
    const menuItems = ['宽　面', '细　面', '牛　肉', '卤　蛋', '兰花干'];
    menuItems.forEach((item, idx) => {
      const iy = my0 + 114 + idx * 48;
      ctx.strokeStyle = 'rgba(1,205,254,0.22)';
      ctx.beginPath(); ctx.moveTo(mx0 + 22, iy + 22); ctx.lineTo(mx0 + mw - 22, iy + 22); ctx.stroke();
      drawNeonText(ctx, item, mx0 + mw / 2, iy, {
        size: 22,
        color: idx % 2 === 0 ? '#01cdfe' : '#ffb3c7',
        core: '#f4f8ff',
        glow: idx % 2 === 0 ? 'rgba(1,205,254,0.6)' : 'rgba(255,113,206,0.6)',
        weight: '500',
      });
    });

    // 右侧店内出餐柜台边缘与调料瓶剪影（交代「碗从柜台端上桌」）
    ctx.fillStyle = '#251442';
    ctx.fillRect(920, 520, 490, 96);
    ctx.fillStyle = '#3b2266';
    ctx.fillRect(915, 514, 495, 14);
    // 柜台下方一条青色霓虹灯带
    ctx.save();
    ctx.shadowColor = '#01cdfe'; ctx.shadowBlur = 14;
    ctx.fillStyle = '#7bf0ff';
    ctx.fillRect(922, 528, 480, 3.5);
    ctx.restore();
    // 柜台上的辣椒油罐、醋瓶、筷筒
    // 醋瓶
    ctx.fillStyle = '#1b0d30';
    ctx.strokeStyle = 'rgba(255,113,206,0.55)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect(1020, 444, 34, 70, 8); ctx.fill(); ctx.stroke();
    ctx.fillRect(1029, 424, 16, 22);
    // 辣椒油缸
    ctx.fillStyle = '#3d102a';
    ctx.strokeStyle = 'rgba(1,205,254,0.55)';
    ctx.beginPath(); ctx.roundRect(1070, 464, 48, 50, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(230,60,80,0.65)';
    ctx.fillRect(1074, 484, 40, 26);
    // 筷筒
    ctx.fillStyle = '#241545';
    ctx.strokeStyle = 'rgba(255,179,199,0.55)';
    ctx.beginPath(); ctx.roundRect(1140, 452, 40, 62, 5); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ff9de2'; ctx.lineWidth = 2.2;
    for (let k = 0; k < 5; k++) {
      ctx.beginPath(); ctx.moveTo(1148 + k * 6, 452); ctx.lineTo(1143 + k * 7, 422); ctx.stroke();
    }

    // ================= 4. 大玻璃窗框与玻璃斜向反光 =================
    // 玻璃斜向轻薄质感高光
    ctx.save();
    ctx.beginPath();
    ctx.rect(-110, 118, 1245, 472);
    ctx.clip();
    const glG = ctx.createLinearGradient(180, 120, 720, 580);
    glG.addColorStop(0.0, 'rgba(255,179,199,0.02)');
    glG.addColorStop(0.32, 'rgba(255,220,245,0.09)');
    glG.addColorStop(0.42, 'rgba(1,205,254,0.06)');
    glG.addColorStop(0.55, 'rgba(255,113,206,0.02)');
    glG.addColorStop(0.75, 'rgba(255,220,245,0.07)');
    glG.addColorStop(1.0, 'rgba(1,205,254,0.02)');
    ctx.fillStyle = glG;
    ctx.fillRect(-110, 118, 1245, 472);
    ctx.restore();

    // 顶部横梁与店内霓虹管
    ctx.fillStyle = '#150a29';
    ctx.fillRect(BG_X0, 0, BG_W, 114);
    ctx.fillStyle = '#261447';
    ctx.fillRect(BG_X0, 108, BG_W, 12);
    // 顶部细长粉色霓虹灯管
    ctx.save();
    ctx.shadowColor = '#ff71ce'; ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffd9f2';
    ctx.fillRect(-90, 116, 1200, 4.5);
    ctx.restore();

    // 竖向窗棂
    const mullions = [-115, 165, 895, 1135];
    mullions.forEach((mx) => {
      ctx.fillStyle = '#160b2b';
      ctx.fillRect(mx - 11, 114, 22, 486);
      ctx.fillStyle = 'rgba(255,113,206,0.34)';
      ctx.fillRect(mx - 11, 114, 2.5, 486);
      ctx.fillStyle = 'rgba(1,205,254,0.30)';
      ctx.fillRect(mx + 8.5, 114, 2.5, 486);
    });

    // 窗台横档
    ctx.fillStyle = '#1c0f36';
    ctx.fillRect(BG_X0, 586, BG_W, 30);
    ctx.fillStyle = 'rgba(1,205,254,0.42)';
    ctx.fillRect(BG_X0, 586, BG_W, 2.5);

    // ================= 5. 白底蓝边搪瓷桌面（带微磕痕） =================
    const tableY = 614;
    // 搪瓷桌面底色：白底 #f2f2f0 叠加柔和粉紫/青色环境光
    const tabG = ctx.createLinearGradient(0, tableY, 0, 1000);
    tabG.addColorStop(0.0, '#f4eff5');
    tabG.addColorStop(0.28, '#eee9f2');
    tabG.addColorStop(0.68, '#dcd4e6');
    tabG.addColorStop(1.0, '#bfb4cf');
    ctx.fillStyle = tabG;
    ctx.fillRect(BG_X0, tableY, BG_W, 1000 - tableY);

    // 霓虹环境染色光晕（左侧微粉、右侧微青）
    const tPink = ctx.createRadialGradient(340, tableY + 40, 20, 340, tableY + 120, 560);
    tPink.addColorStop(0, 'rgba(255,113,206,0.22)');
    tPink.addColorStop(1, 'rgba(255,113,206,0)');
    ctx.fillStyle = tPink;
    ctx.fillRect(BG_X0, tableY, BG_W, 1000 - tableY);

    const tCyan = ctx.createRadialGradient(840, tableY + 50, 20, 840, tableY + 130, 520);
    tCyan.addColorStop(0, 'rgba(1,205,254,0.18)');
    tCyan.addColorStop(1, 'rgba(1,205,254,0)');
    ctx.fillStyle = tCyan;
    ctx.fillRect(BG_X0, tableY, BG_W, 1000 - tableY);

    // 细腻搪瓷釉面微噪点与细划痕
    ctx.save();
    for (let i = 0; i < 240; i++) {
      const gx = R.range(BG_X0, BG_X0 + BG_W);
      const gy = R.range(tableY + 26, 995);
      const n = fbm(gx * 0.015, gy * 0.015, 188, 3);
      ctx.fillStyle = n > 0.52 ? 'rgba(255,255,255,0.14)' : 'rgba(90,70,120,0.045)';
      ctx.beginPath();
      ctx.ellipse(gx, gy, R.range(10, 36), R.range(2, 6), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // 桌面微细使用划痕
    ctx.strokeStyle = 'rgba(120,108,140,0.11)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 28; i++) {
      const sx = R.range(-250, 1250);
      const sy = R.range(tableY + 45, 930);
      const len = R.range(18, 54);
      const ang = R.range(-0.28, 0.28);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      ctx.stroke();
    }
    ctx.restore();

    // 经典搪瓷蓝边（#2f5d8a，上沿卷边 + 内细蓝线 + 瓷釉高光）
    const rimG = ctx.createLinearGradient(0, tableY - 4, 0, tableY + 22);
    rimG.addColorStop(0.0, '#1e3f63');
    rimG.addColorStop(0.32, '#2f5d8a');
    rimG.addColorStop(0.68, '#467cb0');
    rimG.addColorStop(1.0, '#264c73');
    ctx.fillStyle = rimG;
    ctx.fillRect(BG_X0, tableY - 3, BG_W, 21);
    // 搪瓷卷边釉面高光
    ctx.fillStyle = 'rgba(225,245,255,0.48)';
    ctx.fillRect(BG_X0, tableY + 1, BG_W, 2.5);
    // 内侧细装饰蓝线
    ctx.fillStyle = 'rgba(47,93,138,0.58)';
    ctx.fillRect(BG_X0, tableY + 26, BG_W, 3.2);

    // 搪瓷微磕痕（露深色铸铁底 + 细白崩瓷边）
    const chips = [
      { x: 112, y: tableY + 11, rx: 13, ry: 5.5, rot: -0.08 },
      { x: 245, y: tableY + 14, rx: 8.5, ry: 4.0, rot: 0.12 },
      { x: 792, y: tableY + 9, rx: 14, ry: 6.0, rot: -0.05 },
      { x: 948, y: tableY + 15, rx: 7.5, ry: 3.5, rot: 0.15 },
      { x: 186, y: 785, rx: 9.5, ry: 4.2, rot: 0.22 },
      { x: 838, y: 742, rx: 7.5, ry: 3.2, rot: -0.18 },
    ];
    chips.forEach((ch) => {
      ctx.save();
      ctx.translate(ch.x, ch.y);
      ctx.rotate(ch.rot);
      // 崩釉浅白外圈
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.beginPath(); ctx.ellipse(0.8, 0.8, ch.rx + 1.8, ch.ry + 1.2, 0, 0, Math.PI * 2); ctx.fill();
      // 锈褐色过渡圈
      ctx.fillStyle = '#6b4032';
      ctx.beginPath(); ctx.ellipse(0, 0, ch.rx + 0.5, ch.ry + 0.4, 0, 0, Math.PI * 2); ctx.fill();
      // 暗铁底
      ctx.fillStyle = '#281f28';
      ctx.beginPath(); ctx.ellipse(-0.6, -0.3, ch.rx * 0.78, ch.ry * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    return cv;
  });
}

/** 缓存：VHS 细扫描线 + 柔暗角叠层（单帧一次 drawImage，零开销） */
export function vhsScanlineLayer() {
  return cached('s18_vhs_scan_v1', () => {
    const cv = makeCanvas(BG_W, BG_H);
    const ctx = cv.getContext('2d');
    // 水平扫描线（间距 4px）
    for (let y = 0; y < BG_H; y += 4) {
      ctx.fillStyle = 'rgba(12,4,24,0.14)';
      ctx.fillRect(0, y, BG_W, 1.5);
      ctx.fillStyle = 'rgba(255,215,245,0.03)';
      ctx.fillRect(0, y + 2, BG_W, 1);
    }
    // 复古磁带柔暗角
    const vg = ctx.createRadialGradient(BG_W / 2, BG_H * 0.48, BG_H * 0.34, BG_W / 2, BG_H * 0.5, BG_W * 0.58);
    vg.addColorStop(0, 'rgba(10,4,22,0)');
    vg.addColorStop(0.75, 'rgba(18,6,34,0.14)');
    vg.addColorStop(1, 'rgba(10,3,22,0.48)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, BG_W, BG_H);
    return cv;
  });
}
