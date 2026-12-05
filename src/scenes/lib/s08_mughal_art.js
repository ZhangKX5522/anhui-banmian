// s08 莫卧儿细密画：离屏缓存静态华丽边框（深绿外框 + 多层金线 + 极致花卉藤蔓纹）与俯视细密画木纹案板
import { VIEW, LS, BLEED_X, rng, hash2, vnoise, fbm, hex, rgba, cached, makeCanvas } from '../../kit/kit.js';

export const PAL = {
  green: '#264d3b',
  greenDark: '#163225',
  greenLight: '#33664e',
  gold: '#d8b14a',
  goldBright: '#f6dc84',
  goldDark: '#9a7a2a',
  goldInk: '#644914',
  ruby: '#a3243a',
  rubyBright: '#cf344f',
  rubyDark: '#6b1222',
  lapis: '#2c4f8f',
  lapisBright: '#3f6fc4',
  lapisDark: '#1a3260',
  ivory: '#f3e7c4',
  ivoryLight: '#fbf4de',
  ivoryShade: '#d9c698',
  wood: '#b98a5a',
  woodDark: '#7c512b',
  woodLight: '#d4a976',
  woodDeep: '#563418',
  ink: '#2d1c10',
  skin: '#e5be94',
  skinShade: '#c6996d',
  henna: '#b95950',
};

// 画心与边框几何（逻辑坐标）
export const FRAME = {
  // 内框金线（面带 0–2 s 沿此矩形描边）
  ix0: 106, ix1: 894, iy0: 126, iy1: 844,
  // 花卉藤蔓纹带外沿
  bx0: 34, bx1: 966, by0: 54, by1: 916,
  // 外层金红边线
  ox0: 22, ox1: 978, oy0: 42, oy1: 928,
  // 案板木面
  wx0: 142, wx1: 858, wy0: 170, wy1: 800,
};

// 9 个整齐排列的油润面剂坐标（略上移，为下方双手拉面留出开阔舞台）
export const DOUGH_Y = 406;
export const DOUGH_XS = Array.from({ length: 9 }, (_, i) => 204 + i * 74); // 204..796

// ---------- 精致莫卧儿花卉原语（莲花、郁金香、卷叶、金丝藤蔓） ----------
function drawMughalFlower(ctx, x, y, r, kind, lit) {
  ctx.save();
  ctx.translate(x, y);
  const cRuby = lit ? PAL.rubyBright : '#842b38';
  const cLapis = lit ? PAL.lapisBright : '#2f4975';
  const cGold = lit ? PAL.goldBright : '#b99746';
  const cGoldRim = lit ? PAL.gold : PAL.goldDark;
  const cLeaf = lit ? '#3d7d5c' : '#2b5440';

  if (kind === 'lotus') {
    // 8 瓣莫卧儿宝相莲花
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.25);
      ctx.bezierCurveTo(r * 0.36, -r * 0.55, r * 0.32, -r * 0.95, 0, -r * 1.12);
      ctx.bezierCurveTo(-r * 0.32, -r * 0.95, -r * 0.36, -r * 0.55, 0, -r * 0.25);
      ctx.fillStyle = i % 2 === 0 ? cRuby : cGold;
      ctx.fill();
      ctx.strokeStyle = cGoldRim; ctx.lineWidth = 0.9; ctx.stroke();
      ctx.restore();
    }
    // 蓝宝石内芯与金蕊
    ctx.fillStyle = cLapis;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = cGold; ctx.lineWidth = 1.1; ctx.stroke();
    ctx.fillStyle = lit ? '#fff5c8' : cGold;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'tulip') {
    // 莫卧儿侧影郁金香/鸢尾花
    ctx.fillStyle = cLeaf;
    ctx.beginPath();
    ctx.ellipse(-r * 0.55, r * 0.35, r * 0.42, r * 0.14, -0.5, 0, Math.PI * 2);
    ctx.ellipse(r * 0.55, r * 0.35, r * 0.42, r * 0.14, 0.5, 0, Math.PI * 2);
    ctx.fill();
    // 两侧花瓣
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.4);
      ctx.bezierCurveTo(dir * r * 0.9, r * 0.1, dir * r * 0.85, -r * 0.7, dir * r * 0.25, -r * 0.95);
      ctx.bezierCurveTo(dir * r * 0.15, -r * 0.4, 0, -r * 0.1, 0, r * 0.4);
      ctx.fillStyle = cLapis; ctx.fill();
      ctx.strokeStyle = cGold; ctx.lineWidth = 0.9; ctx.stroke();
    }
    // 中心红宝石瓣
    ctx.beginPath();
    ctx.moveTo(0, r * 0.42);
    ctx.bezierCurveTo(r * 0.42, -r * 0.15, r * 0.32, -r * 0.85, 0, -r * 1.12);
    ctx.bezierCurveTo(-r * 0.32, -r * 0.85, -r * 0.42, -r * 0.15, 0, r * 0.42);
    ctx.fillStyle = cRuby; ctx.fill();
    ctx.strokeStyle = cGold; ctx.lineWidth = 1.0; ctx.stroke();
    // 金色花托
    ctx.fillStyle = cGold;
    ctx.beginPath(); ctx.arc(0, r * 0.4, r * 0.22, 0, Math.PI * 2); ctx.fill();
  } else {
    // 12 瓣星形金箔菊花（Shamsa rosette）
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.save(); ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.2);
      ctx.quadraticCurveTo(r * 0.22, -r * 0.65, 0, -r * 1.05);
      ctx.quadraticCurveTo(-r * 0.22, -r * 0.65, 0, -r * 0.2);
      ctx.fillStyle = i % 2 === 0 ? cGold : (lit ? '#e2c060' : '#a08239');
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = cRuby;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = cGold; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = lit ? '#fff8d4' : cGold;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawGoldLeafSprig(ctx, x, y, ang, len, col, fillCol) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.35, -len * 0.38, len * 0.72, -len * 0.25, len, 0);
  ctx.bezierCurveTo(len * 0.72, len * 0.25, len * 0.35, len * 0.38, 0, 0);
  if (fillCol) { ctx.fillStyle = fillCol; ctx.fill(); }
  ctx.strokeStyle = col; ctx.lineWidth = 1.0; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(len * 0.1, 0); ctx.lineTo(len * 0.82, 0); ctx.stroke();
  ctx.restore();
}

// ---------- 花卉藤蔓纹边框带（可切换未点亮/金箔点亮两态） ----------
function paintFloralBorderBand(ctx, lit) {
  const { bx0, bx1, by0, by1, ix0, ix1, iy0, iy1 } = FRAME;
  const bandW = ix0 - bx0 - 10; // ~62
  const midTop = (by0 + iy0 - 10) / 2;
  const midBot = (by1 + iy1 + 10) / 2;
  const midL = (bx0 + ix0 - 10) / 2;
  const midR = (bx1 + ix1 + 10) / 2;

  ctx.save();
  // 镂空出中间画心，只在边框带内作画
  ctx.beginPath();
  ctx.rect(bx0, by0, bx1 - bx0, by1 - by0);
  ctx.rect(ix0 - 10, iy0 - 10, (ix1 - ix0) + 20, (iy1 - iy0) + 20);
  ctx.clip('evenodd');

  // 底色：未点亮态为古朴暗金青灰羊皮纸，点亮态骤然焕发鎏金暖象牙光彩（一节节亮起对比强烈）
  if (lit) {
    const gr = ctx.createRadialGradient(500, 485, 240, 500, 485, 620);
    gr.addColorStop(0, '#fff7d8');
    gr.addColorStop(0.62, '#fae9b6');
    gr.addColorStop(1, '#efd389');
    ctx.fillStyle = gr;
  } else {
    ctx.fillStyle = '#556150';
  }
  ctx.fillRect(bx0, by0, bx1 - bx0, by1 - by0);

  // 细密菱格金丝底纹（极淡，增添贵族画册肌理）
  ctx.strokeStyle = lit ? 'rgba(216,177,74,0.34)' : 'rgba(154,122,42,0.16)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let s = -950; s < 1950; s += 20) {
    ctx.moveTo(s, by0); ctx.lineTo(s + 900, by1);
    ctx.moveTo(s, by1); ctx.lineTo(s + 900, by0);
  }
  ctx.stroke();

  // 连续波浪藤蔓主枝 + 叶片 + 花朵（四边对称）
  const vineCol = lit ? PAL.goldDark : '#7c6531';
  const vineHi = lit ? PAL.goldBright : '#b89b52';
  const leafFill = lit ? '#2d684a' : '#2b4d3c';
  const kinds = ['lotus', 'rosette', 'tulip', 'rosette'];

  const drawSide = (pts, perpX, perpY, nFlowers) => {
    const [x0, y0] = pts[0], [x1, y1] = pts[1];
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
    const ux = dx / L, uy = dy / L;
    // 缠枝双藤波浪线
    for (const [phase, col, lw] of [[0, vineCol, 2.2], [Math.PI, vineHi, 1.5]]) {
      ctx.beginPath();
      const steps = Math.round(L / 4);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const wave = Math.sin(u * nFlowers * Math.PI * 2 + phase) * 16;
        const px = x0 + dx * u + perpX * wave;
        const py = y0 + dy * u + perpY * wave;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke();
    }
    // 沿藤蔓点缀锯齿金叶与花蕾
    for (let i = 0; i < nFlowers * 2; i++) {
      const u = (i + 0.5) / (nFlowers * 2);
      const side = i % 2 === 0 ? 1 : -1;
      const px = x0 + dx * u + perpX * side * 12;
      const py = y0 + dy * u + perpY * side * 12;
      const baseAng = Math.atan2(uy, ux) + side * 0.55;
      drawGoldLeafSprig(ctx, px, py, baseAng, 18, vineHi, leafFill);
      drawGoldLeafSprig(ctx, px - ux * 10, py - uy * 10, baseAng - side * 1.1, 14, vineHi, leafFill);
      // 细小红/蓝宝石小花苞
      ctx.fillStyle = lit ? (i % 2 ? PAL.rubyBright : PAL.lapisBright) : (i % 2 ? '#802d38' : '#314c74');
      ctx.beginPath();
      ctx.arc(px + perpX * side * 9, py + perpY * side * 9, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    // 主花朵
    for (let i = 0; i < nFlowers; i++) {
      const u = (i + 0.5) / nFlowers;
      const px = x0 + dx * u;
      const py = y0 + dy * u;
      drawMughalFlower(ctx, px, py, 16.5, kinds[i % kinds.length], lit);
    }
  };

  drawSide([[bx0 + bandW, midTop], [bx1 - bandW, midTop]], 0, 1, 11);
  drawSide([[bx0 + bandW, midBot], [bx1 - bandW, midBot]], 0, -1, 11);
  drawSide([[midL, by0 + bandW], [midL, by1 - bandW]], 1, 0, 10);
  drawSide([[midR, by0 + bandW], [midR, by1 - bandW]], -1, 0, 10);

  // 四角青金石与金箔莲瓣角花（Corner Medallions）
  const corners = [
    [bx0 + bandW / 2, by0 + bandW / 2],
    [bx1 - bandW / 2, by0 + bandW / 2],
    [bx0 + bandW / 2, by1 - bandW / 2],
    [bx1 - bandW / 2, by1 - bandW / 2],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = lit ? PAL.lapis : '#223a63';
    ctx.strokeStyle = lit ? PAL.goldBright : PAL.goldDark;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(cx - 25, cy - 25, 50, 50, 8);
    ctx.fill(); ctx.stroke();
    drawMughalFlower(ctx, cx, cy, 19, 'rosette', lit);
  }

  // 点亮态增加一圈极柔的暖金光晕；未点亮态叠一层幽暗薄纱，突出点亮刹那的珠宝感
  if (lit) {
    ctx.strokeStyle = 'rgba(255,238,154,0.85)';
    ctx.lineWidth = 4.2;
    ctx.strokeRect(bx0 + 2, by0 + 2, bx1 - bx0 - 4, by1 - by0 - 4);
    ctx.strokeRect(ix0 - 12, iy0 - 12, ix1 - ix0 + 24, iy1 - iy0 + 24);
  } else {
    ctx.fillStyle = 'rgba(18,32,24,0.42)';
    ctx.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
  }
  ctx.restore();
}

// ---------- 外框深绿底（含左右延展区）的金色花草泥金画（Hashiya） ----------
function paintEmeraldHashiya(ctx, W, H) {
  // 1. 深绿矿物颜料底 + 细微旧纸颗粒（像素级确定性肌理）
  const img = ctx.createImageData(W, H);
  const px = img.data;
  const c0 = hex(PAL.green), c1 = hex(PAL.greenDark), c2 = hex(PAL.greenLight);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const n = fbm(x * 0.005, y * 0.005, 801, 4);
      const gr = hash2(x, y, 802);
      const speck = hash2(x >> 1, y >> 1, 803) > 0.9965 ? 1 : 0; // 撒金（zar-afshan）
      const u = Math.max(0, Math.min(1, n * 1.15 - 0.1 + gr * 0.06));
      let r = u < 0.5 ? c1[0] + (c0[0] - c1[0]) * (u * 2) : c0[0] + (c2[0] - c0[0]) * ((u - 0.5) * 2);
      let g = u < 0.5 ? c1[1] + (c0[1] - c1[1]) * (u * 2) : c0[1] + (c2[1] - c0[1]) * ((u - 0.5) * 2);
      let b = u < 0.5 ? c1[2] + (c0[2] - c1[2]) * (u * 2) : c0[2] + (c2[2] - c0[2]) * ((u - 0.5) * 2);
      if (speck) { r = r * 0.35 + 216 * 0.65; g = g * 0.35 + 177 * 0.65; b = b * 0.35 + 74 * 0.65; }
      const i = 4 * (y * W + x);
      px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

function paintHashiyaGoldBotanicals(ctx) {
  // 在逻辑坐标下画左右延展区的精致泥金花草与卷蔓纹（右下风格卡区保持极安静）
  const drawCartouche = (cx, cy, rx, ry, alpha = 0.72) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = alpha;
    // 尖拱形莫卧儿徽章轮廓（Shamsa / Cartouche）
    const traceLobed = (s) => {
      ctx.beginPath();
      ctx.moveTo(0, -ry * s);
      ctx.bezierCurveTo(rx * 0.55 * s, -ry * 0.85 * s, rx * s, -ry * 0.45 * s, rx * s, 0);
      ctx.bezierCurveTo(rx * s, ry * 0.45 * s, rx * 0.55 * s, ry * 0.85 * s, 0, ry * s);
      ctx.bezierCurveTo(-rx * 0.55 * s, ry * 0.85 * s, -rx * s, ry * 0.45 * s, -rx * s, 0);
      ctx.bezierCurveTo(-rx * s, -ry * 0.45 * s, -rx * 0.55 * s, -ry * 0.85 * s, 0, -ry * s);
      ctx.closePath();
    };
    traceLobed(1);
    ctx.fillStyle = 'rgba(20,46,34,0.65)';
    ctx.fill();
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = 2.0; ctx.stroke();
    traceLobed(0.88);
    ctx.strokeStyle = rgba(hex(PAL.goldBright), 0.7); ctx.lineWidth = 1.0; ctx.stroke();
    // 徽章内部对称泥金花枝
    drawMughalFlower(ctx, 0, 0, 24, 'lotus', false);
    drawMughalFlower(ctx, 0, -ry * 0.52, 13, 'tulip', false);
    ctx.save(); ctx.scale(1, -1);
    drawMughalFlower(ctx, 0, -ry * 0.52, 13, 'tulip', false);
    ctx.restore();
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        ctx.strokeStyle = PAL.gold; ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, sy * 22);
        ctx.bezierCurveTo(sx * rx * 0.55, sy * ry * 0.18, sx * rx * 0.62, sy * ry * 0.58, sx * rx * 0.2, sy * ry * 0.74);
        ctx.stroke();
        drawGoldLeafSprig(ctx, sx * rx * 0.36, sy * ry * 0.34, Math.atan2(sy, sx), 22, PAL.gold, 'rgba(216,177,74,0.22)');
      }
    }
    ctx.restore();
  };

  // 左右对称大徽章（右徽章略偏上以避开右下风格卡 x>980, y>840）
  drawCartouche(-190, 485, 118, 220, 0.78);
  drawCartouche(1190, 440, 118, 210, 0.78);

  // 外缘大卷草花蔓（左右延展区 + 顶部底部外沿）
  const drawSpray = (x, y, sx, sy, sc = 1, alpha = 0.6) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx * sc, sy * sc);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = PAL.gold;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(42, -26, 78, 18, 128, -14);
    ctx.moveTo(26, -8);
    ctx.bezierCurveTo(54, -56, 98, -64, 118, -94);
    ctx.moveTo(64, 2);
    ctx.bezierCurveTo(88, 38, 122, 46, 152, 26);
    ctx.stroke();
    drawGoldLeafSprig(ctx, 22, -10, -0.7, 24, PAL.gold, 'rgba(216,177,74,0.2)');
    drawGoldLeafSprig(ctx, 56, -34, -0.2, 26, PAL.gold, 'rgba(216,177,74,0.2)');
    drawGoldLeafSprig(ctx, 84, 18, 0.5, 24, PAL.gold, 'rgba(216,177,74,0.2)');
    drawGoldLeafSprig(ctx, 108, -12, -0.4, 22, PAL.gold, 'rgba(216,177,74,0.2)');
    // 金色花朵点缀
    drawMughalFlower(ctx, 122, -96, 13, 'rosette', false);
    drawMughalFlower(ctx, 134, -16, 11, 'tulip', false);
    drawMughalFlower(ctx, 156, 24, 10, 'rosette', false);
    ctx.restore();
  };

  drawSpray(-355, 135, 1, 1, 1.05, 0.62);
  drawSpray(-355, 845, 1, -1, 1.05, 0.62);
  drawSpray(1355, 135, -1, 1, 1.05, 0.62);
  // 右下风格卡区附近大幅降低亮度，保持画面安静
  drawSpray(1355, 775, -1, -1, 0.72, 0.22);

  // 整个外画框最外圈的一条细金线边框
  ctx.save();
  ctx.strokeStyle = rgba(hex(PAL.gold), 0.45);
  ctx.lineWidth = 2.0;
  ctx.strokeRect(VIEW.x0 + 18, 18, VIEW.x1 - VIEW.x0 - 36, 964);
  ctx.strokeStyle = rgba(hex(PAL.gold), 0.22);
  ctx.lineWidth = 1.0;
  ctx.strokeRect(VIEW.x0 + 25, 25, VIEW.x1 - VIEW.x0 - 50, 950);
  ctx.restore();
}

// ---------- 多层金线（Jadwal）与青金红宝石细带 ----------
function paintJadwalRules(ctx) {
  const { ix0, ix1, iy0, iy1, bx0, bx1, by0, by1, ox0, ox1, oy0, oy1 } = FRAME;
  ctx.save();
  // 外层金红线（围在花卉带外侧）
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.6;
  ctx.strokeRect(ox0 - 2, oy0 - 2, ox1 - ox0 + 4, oy1 - oy0 + 4);
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = 4.5;
  ctx.strokeRect(ox0 + 2, oy0 + 2, ox1 - ox0 - 4, oy1 - oy0 - 4);
  ctx.strokeStyle = PAL.ruby; ctx.lineWidth = 3.2;
  ctx.strokeRect(ox0 + 7, oy0 + 7, ox1 - ox0 - 14, oy1 - oy0 - 14);
  ctx.strokeStyle = PAL.goldBright; ctx.lineWidth = 1.8;
  ctx.strokeRect(bx0, by0, bx1 - bx0, by1 - by0);

  // 内层青金石镶珠细带（介于花卉带与内金框之间）
  ctx.strokeStyle = PAL.lapis; ctx.lineWidth = 8.5;
  ctx.strokeRect(ix0 - 6, iy0 - 6, ix1 - ix0 + 12, iy1 - iy0 + 12);
  ctx.strokeStyle = PAL.goldDark; ctx.lineWidth = 1.6;
  ctx.strokeRect(ix0 - 10, iy0 - 10, ix1 - ix0 + 20, iy1 - iy0 + 20);
  // 细带上的象牙金珠
  ctx.fillStyle = PAL.ivoryLight;
  for (let x = ix0 + 6; x <= ix1 - 6; x += 18) {
    ctx.beginPath(); ctx.arc(x, iy0 - 6, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x, iy1 + 6, 1.7, 0, Math.PI * 2); ctx.fill();
  }
  for (let y = iy0 + 6; y <= iy1 - 6; y += 18) {
    ctx.beginPath(); ctx.arc(ix0 - 6, y, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(ix1 + 6, y, 1.7, 0, Math.PI * 2); ctx.fill();
  }

  // 最内圈金框底槽（未描亮前呈暗金线，0-2s 被金箔面带逐段描亮）
  ctx.strokeStyle = PAL.goldDark; ctx.lineWidth = 3.2;
  ctx.strokeRect(ix0, iy0, ix1 - ix0, iy1 - iy0);
  ctx.restore();
}

// ---------- 画心：俯视细密画木纹案板 + 莫卧儿拱顶花饰 + 铜油碗 ----------
function paintMiniatureBoard(ctx) {
  const { ix0, ix1, iy0, iy1, wx0, wx1, wy0, wy1 } = FRAME;
  const iw = ix1 - ix0, ih = iy1 - iy0;
  const ww = wx1 - wx0, wh = wy1 - wy0;

  ctx.save();
  ctx.beginPath();
  ctx.rect(ix0 + 1, iy0 + 1, iw - 2, ih - 2);
  ctx.clip();

  // 1. 案板外围：莫卧儿宫廷地毯/暗红嵌金石台边（俯视层次感）
  ctx.fillStyle = '#4a1b24';
  ctx.fillRect(ix0, iy0, iw, ih);
  // 极细地毯菱格纹
  ctx.strokeStyle = 'rgba(216,177,74,0.28)';
  ctx.lineWidth = 1.0;
  for (let s = -400; s < 1400; s += 24) {
    ctx.beginPath(); ctx.moveTo(s, iy0); ctx.lineTo(s + ih, iy1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s, iy1); ctx.lineTo(s + ih, iy0); ctx.stroke();
  }

  // 2. 案板厚重投影（体现俯视木案板的实体厚度）
  ctx.fillStyle = 'rgba(18,7,5,0.52)';
  ctx.beginPath();
  ctx.roundRect(wx0 + 10, wy0 + 14, ww, wh, 12);
  ctx.fill();

  // 3. 木案板外侧斜面厚边（深胡桃木 + 金角包边）
  ctx.fillStyle = PAL.woodDeep;
  ctx.beginPath();
  ctx.roundRect(wx0 - 6, wy0 - 6, ww + 12, wh + 14, 14);
  ctx.fill();
  ctx.strokeStyle = PAL.goldDark; ctx.lineWidth = 2.0; ctx.stroke();

  // 4. 木案板顶面（暖木色 #b98a5a + 细密画式精致木纹）
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(wx0, wy0, ww, wh, 9);
  ctx.clip();

  const wg = ctx.createLinearGradient(wx0, wy0, wx1, wy1);
  wg.addColorStop(0, '#c89a67');
  wg.addColorStop(0.45, PAL.wood);
  wg.addColorStop(1, '#a07244');
  ctx.fillStyle = wg;
  ctx.fillRect(wx0, wy0, ww, wh);

  // 三条自然拼木板接缝（极细）
  for (const py of [wy0 + wh * 0.33, wy0 + wh * 0.67]) {
    ctx.strokeStyle = 'rgba(86,52,24,0.42)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(wx0, py); ctx.lineTo(wx1, py); ctx.stroke();
    ctx.strokeStyle = 'rgba(243,231,196,0.22)'; ctx.lineWidth = 1.0;
    ctx.beginPath(); ctx.moveTo(wx0, py + 1.8); ctx.lineTo(wx1, py + 1.8); ctx.stroke();
  }

  // 细密画工笔木纹：百余条流畅平行微曲木纤维线
  const rr = rng(820);
  for (let i = 0; i < 115; i++) {
    const yBase = wy0 + (i / 115) * wh + (rr() - 0.5) * 4;
    const isLight = i % 3 === 0;
    ctx.strokeStyle = isLight
      ? `rgba(235,204,158,${(0.14 + rr() * 0.14).toFixed(3)})`
      : `rgba(104,64,30,${(0.16 + rr() * 0.22).toFixed(3)})`;
    ctx.lineWidth = 0.8 + rr() * 1.8;
    ctx.beginPath();
    const knotX = wx0 + 160 + (i % 5) * 115;
    const knotY = wy0 + 120 + (i % 3) * 190;
    for (let x = wx0; x <= wx1; x += 18) {
      const dx = x - knotX, dy = yBase - knotY;
      const d = Math.hypot(dx * 0.45, dy);
      const bump = d < 75 ? Math.sign(dy || 1) * (1 - d / 75) * (1 - d / 75) * 11 : 0;
      const wav = (vnoise(x * 0.008, yBase * 0.03, 825) - 0.5) * 9 + bump;
      if (x === wx0) ctx.moveTo(x, yBase + wav); else ctx.lineTo(x, yBase + wav);
    }
    ctx.stroke();
  }

  // 案板中央一层极润的芝麻油光晕（烘托面剂列与拉面区）
  const oilGlow = ctx.createRadialGradient(500, 480, 60, 500, 480, 340);
  oilGlow.addColorStop(0, 'rgba(255,236,184,0.22)');
  oilGlow.addColorStop(0.6, 'rgba(230,192,126,0.08)');
  oilGlow.addColorStop(1, 'rgba(86,52,24,0.16)');
  ctx.fillStyle = oilGlow;
  ctx.fillRect(wx0, wy0, ww, wh);

  // 案板上极淡的散面粉与细微使用划痕
  for (let k = 0; k < 24; k++) {
    const fx = wx0 + 40 + rr() * (ww - 80);
    const fy = wy0 + 40 + rr() * (wh - 80);
    const fr = 12 + rr() * 28;
    const fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr);
    fg.addColorStop(0, 'rgba(250,242,222,0.10)');
    fg.addColorStop(1, 'rgba(250,242,222,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.fill();
  }

  // 案板内嵌的一圈细金丝装饰线 + 四角莫卧儿花瓣包角
  ctx.strokeStyle = rgba(hex(PAL.goldBright), 0.48);
  ctx.lineWidth = 1.6;
  ctx.strokeRect(wx0 + 12, wy0 + 12, ww - 24, wh - 24);
  for (const [cx, cy, sx, sy] of [
    [wx0 + 12, wy0 + 12, 1, 1], [wx1 - 12, wy0 + 12, -1, 1],
    [wx0 + 12, wy1 - 12, 1, -1], [wx1 - 12, wy1 - 12, -1, -1],
  ]) {
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(sx, sy);
    ctx.fillStyle = PAL.gold;
    ctx.strokeStyle = PAL.woodDeep; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(36, 0); ctx.quadraticCurveTo(22, 14, 14, 22); ctx.quadraticCurveTo(8, 28, 0, 36); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = PAL.ruby;
    ctx.beginPath(); ctx.arc(10, 10, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 案板中上部为 9 个面剂预留的一道极雅致的淡金油膜托痕
  ctx.strokeStyle = 'rgba(246,220,132,0.22)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(166, DOUGH_Y - 72, 668, 144, 18);
  ctx.stroke();

  // 案板顶部中央：莫卧儿多瓣拱顶金漆纹徽（Mihrab 细密画抬头饰）
  ctx.save();
  ctx.translate(500, wy0 + 48);
  ctx.fillStyle = PAL.lapis;
  ctx.strokeStyle = PAL.goldBright; ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-110, -24);
  ctx.bezierCurveTo(-74, -22, -48, 28, 0, 34);
  ctx.bezierCurveTo(48, 28, 74, -22, 110, -24);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  drawMughalFlower(ctx, 0, -2, 16, 'lotus', true);
  drawMughalFlower(ctx, -46, -12, 10, 'rosette', true);
  drawMughalFlower(ctx, 46, -12, 10, 'rosette', true);
  ctx.restore();

  // 案板左上角小细节：莫卧儿鎏金小油碗（Katori）+ 刷油小笔，点明面剂刷油工艺
  const bx = 224, by = 248;
  ctx.fillStyle = 'rgba(38,18,8,0.34)';
  ctx.beginPath(); ctx.ellipse(bx + 5, by + 6, 36, 36, 0, 0, Math.PI * 2); ctx.fill();
  // 铜金碗外沿
  const bg = ctx.createRadialGradient(bx - 10, by - 10, 4, bx, by, 36);
  bg.addColorStop(0, PAL.goldBright); bg.addColorStop(0.7, PAL.gold); bg.addColorStop(1, PAL.goldDark);
  ctx.fillStyle = bg; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(bx, by, 35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // 碗内琥珀清油
  const og = ctx.createRadialGradient(bx - 6, by - 8, 3, bx, by, 26);
  og.addColorStop(0, '#fae08a'); og.addColorStop(0.55, '#d5952a'); og.addColorStop(1, '#8c5310');
  ctx.fillStyle = og;
  ctx.beginPath(); ctx.arc(bx, by, 26, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PAL.goldBright; ctx.lineWidth = 1.0; ctx.stroke();
  // 油面弯月高光
  ctx.fillStyle = 'rgba(255,250,224,0.75)';
  ctx.beginPath(); ctx.ellipse(bx - 9, by - 10, 8, 3.5, -0.5, 0, Math.PI * 2); ctx.fill();
  // 搭在碗边的刷油小笔
  ctx.save();
  ctx.translate(bx + 18, by + 16); ctx.rotate(0.58);
  ctx.fillStyle = PAL.ruby; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(-24, -4, 62, 8, 3); ctx.fill(); ctx.stroke();
  ctx.fillStyle = PAL.goldBright; ctx.fillRect(-30, -5, 10, 10); ctx.strokeRect(-30, -5, 10, 10);
  ctx.fillStyle = '#f2dfb0';
  ctx.beginPath(); ctx.moveTo(-30, -5); ctx.lineTo(-46, -7); ctx.lineTo(-46, 7); ctx.lineTo(-30, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();

  // 右上角对称：一只青金镶金干辣椒/香料小碟（平衡构图，不与面剂和双手冲突）
  const sx = 776, sy = 248;
  ctx.fillStyle = 'rgba(38,18,8,0.34)';
  ctx.beginPath(); ctx.ellipse(sx + 5, sy + 6, 34, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PAL.lapis; ctx.strokeStyle = PAL.goldBright; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(sx, sy, 33, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = PAL.ivory; ctx.beginPath(); ctx.arc(sx, sy, 23, 0, Math.PI * 2); ctx.fill();
  // 小碟内盛着雪白细面粉（扑面）
  const flg = ctx.createRadialGradient(sx - 4, sy - 4, 2, sx, sy, 20);
  flg.addColorStop(0, '#fffdf5'); flg.addColorStop(0.75, '#f1e4c6'); flg.addColorStop(1, '#d8c394');
  ctx.fillStyle = flg;
  ctx.beginPath(); ctx.arc(sx, sy, 20, 0, Math.PI * 2); ctx.fill();

  ctx.restore(); // 结束案板顶面裁剪

  // 案板顶面金边细描
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.roundRect(wx0, wy0, ww, wh, 9); ctx.stroke();
  ctx.restore(); // 结束画心裁剪
}

// ---------- 缓存层 1：完整静态底图（深绿外框 + 未点亮花卉边框 + 多层金线 + 木纹案板） ----------
export function folioLayer() {
  return cached('s08:folio', () => {
    const W = 1920, H = 1080;
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');
    paintEmeraldHashiya(ctx, W, H);
    ctx.save();
    ctx.setTransform(LS, 0, 0, LS, BLEED_X * LS, 0);
    paintHashiyaGoldBotanicals(ctx);
    paintFloralBorderBand(ctx, false);
    paintJadwalRules(ctx);
    paintMiniatureBoard(ctx);
    ctx.restore();
    return cv;
  });
}

// ---------- 缓存层 2：点亮态花卉边框（用于 0–2 s 随金箔面带一节节亮起） ----------
export function borderLitLayer() {
  return cached('s08:borderLit', () => {
    const x0 = FRAME.bx0 - 6, y0 = FRAME.by0 - 6;
    const w = FRAME.bx1 - FRAME.bx0 + 12, h = FRAME.by1 - FRAME.by0 + 12;
    const S = 1.15;
    const cv = makeCanvas(Math.ceil(w * S), Math.ceil(h * S));
    const ctx = cv.getContext('2d');
    ctx.scale(S, S);
    ctx.translate(-x0, -y0);
    paintFloralBorderBand(ctx, true);
    return { cv, x0, y0, w, h };
  });
}

// ---------- 缓存层 3：单只刷油面剂（圆柱小面团 + 油润高光） ----------
export function doughSprites() {
  return cached('s08:dough', () => {
    const S = 2, W = 90, H = 160;
    const makeOne = (lit) => {
      const cv = makeCanvas(W * S, H * S);
      const ctx = cv.getContext('2d');
      ctx.scale(S, S);
      const cx = W / 2, cy = H / 2;
      const rw = 22, rh = 56;

      // 底部柔和阴影
      ctx.fillStyle = lit ? 'rgba(62,36,10,0.34)' : 'rgba(54,28,12,0.38)';
      ctx.beginPath(); ctx.ellipse(cx + 5, cy + 7, rw + 3, rh + 2, 0, 0, Math.PI * 2); ctx.fill();

      // 圆柱面剂主体（未点亮偏素雅生面，点亮泛起刷油后的琥珀金泽高光）
      const bodyGrad = ctx.createLinearGradient(cx - rw, cy, cx + rw, cy);
      if (lit) {
        bodyGrad.addColorStop(0, '#fffdf0');
        bodyGrad.addColorStop(0.28, '#fff2c2');
        bodyGrad.addColorStop(0.70, '#ebc568');
        bodyGrad.addColorStop(1, '#b9832a');
      } else {
        bodyGrad.addColorStop(0, '#e3d8be');
        bodyGrad.addColorStop(0.38, '#d5c6a4');
        bodyGrad.addColorStop(0.78, '#b9a682');
        bodyGrad.addColorStop(1, '#94805c');
      }
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(cx - rw, cy - rh, rw * 2, rh * 2, rw);
      ctx.fill();

      // 顶部与底部的微暖立体封口（圆柱感）
      const endGrad = ctx.createLinearGradient(cx, cy - rh, cx, cy + rh);
      endGrad.addColorStop(0, 'rgba(255,252,238,0.35)');
      endGrad.addColorStop(0.18, 'rgba(255,252,238,0)');
      endGrad.addColorStop(0.84, 'rgba(130,88,36,0)');
      endGrad.addColorStop(1, 'rgba(110,70,24,0.28)');
      ctx.fillStyle = endGrad;
      ctx.beginPath();
      ctx.roundRect(cx - rw, cy - rh, rw * 2, rh * 2, rw);
      ctx.fill();

      // 细密画式精致轮廓线（点亮态略泛金边）
      ctx.strokeStyle = lit ? PAL.goldDark : '#6d4b26';
      ctx.lineWidth = lit ? 2.0 : 1.7;
      ctx.beginPath();
      ctx.roundRect(cx - rw, cy - rh, rw * 2, rh * 2, rw);
      ctx.stroke();

      // 刷油后的温润高光带
      ctx.save();
      ctx.fillStyle = lit ? 'rgba(255,250,214,0.88)' : 'rgba(255,252,240,0.45)';
      ctx.beginPath();
      ctx.ellipse(cx - 8, cy - 6, lit ? 5.2 : 3.8, 36, -0.05, 0, Math.PI * 2);
      ctx.fill();
      // 右缘金色反光条（刷油面剂在灯下的金边反射）
      if (lit) {
        ctx.strokeStyle = 'rgba(250,224,132,0.85)';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + 14, cy - 36);
        ctx.quadraticCurveTo(cx + 18, cy, cx + 14, cy + 36);
        ctx.stroke();
      }
      ctx.restore();
      return cv;
    };
    return { dim: makeOne(false), lit: makeOne(true), w: W, h: H };
  });
}
