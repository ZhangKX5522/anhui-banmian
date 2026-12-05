// 03 汉画像石拓片 · 托裱浅褐绫、宣纸边、石碑拓片底图（基于 ink.js rubbingLayer + paper + seal）
// 含：汉画像石边饰（锯齿纹/连菱纹/流云纹）、左下汉隶阴刻「安徽」、三角重叠山纹、水波纹河流、
// 车辙路与汉代轺车出行小图、双阙楼阁城邑、天空流云与日月纹（全部一次性缓存）。
import { makeCanvas, cached, rng, fbm, vnoise, hash2, FONTS } from '../../kit/kit.js';
import { rubbingLayer, paper, seal } from '../../kit/ink.js';

export const PAL3 = {
  ink: '#16161a',
  inkMid: '#3a3a3e',
  paper: '#e9e3d4',
  paperWarm: '#dfd6c2',
  silk: '#cdbf9f',
  silkDark: '#b3a17c',
  sealRed: '#b3261e',
};

// 拓片石板在逻辑坐标中的范围（左右延展区展示宣纸边与托裱浅褐绫）
export const SLAB = { x0: -84, y0: 64, w: 1168, h: 872 };
export const SHEET = { x0: -144, y0: 32, w: 1288, h: 936 };

/** 汉隶风格阴刻字（宽扁庄重、略带蚕头燕尾收放感） */
export function drawLishuText(ctx, text, cx, cy, size, opts = {}) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(opts.sx ?? 1.14, opts.sy ?? 0.86);
  ctx.font = `900 ${size}px ${FONTS.song}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = (opts.tracking ?? 6) + 'px';
  ctx.fillStyle = opts.color ?? '#fff';
  ctx.strokeStyle = opts.color ?? '#fff';
  ctx.lineWidth = opts.strokeW ?? 1.2;
  ctx.lineJoin = 'round';
  ctx.strokeText(text, 0, 0);
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

// ---------- 汉画像石传统纹样绘制（画在 rubbingLayer 的白色阴刻遮罩上） ----------

function drawSawtoothBand(ctx, x0, x1, y, h, dir = 1) {
  // 东汉画像石最经典的三角锯齿纹边饰
  const step = 18;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.moveTo(x0, y + dir * h);
  ctx.lineTo(x1, y + dir * h);
  ctx.stroke();

  ctx.beginPath();
  for (let x = x0; x < x1 - step * 0.5; x += step) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + step * 0.5, y + dir * h);
    ctx.lineTo(x + step, y);
    // 锯齿内套小三角增强汉石凿刻层次
    ctx.moveTo(x + step * 0.28, y + dir * h * 0.16);
    ctx.lineTo(x + step * 0.5, y + dir * h * 0.62);
    ctx.lineTo(x + step * 0.72, y + dir * h * 0.16);
  }
  ctx.stroke();
}

function drawLozengeBandH(ctx, x0, x1, cy, h) {
  // 汉代菱形连环套纹（横带）
  const step = 28;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x0, cy - h / 2); ctx.lineTo(x1, cy - h / 2);
  ctx.moveTo(x0, cy + h / 2); ctx.lineTo(x1, cy + h / 2);
  for (let x = x0; x < x1 - step * 0.5; x += step) {
    const mx = x + step / 2;
    ctx.moveTo(x, cy); ctx.lineTo(mx, cy - h * 0.44); ctx.lineTo(x + step, cy); ctx.lineTo(mx, cy + h * 0.44); ctx.closePath();
    ctx.moveTo(mx - 4, cy); ctx.lineTo(mx, cy - 3.5); ctx.lineTo(mx + 4, cy); ctx.lineTo(mx, cy + 3.5); ctx.closePath();
  }
  ctx.stroke();
}

function drawLozengeBandV(ctx, cx, y0, y1, w) {
  // 汉代竖向连菱穿璧纹
  const step = 30;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, y0); ctx.lineTo(cx - w / 2, y1);
  ctx.moveTo(cx + w / 2, y0); ctx.lineTo(cx + w / 2, y1);
  for (let y = y0; y < y1 - step * 0.5; y += step) {
    const my = y + step / 2;
    ctx.moveTo(cx, y); ctx.lineTo(cx + w * 0.44, my); ctx.lineTo(cx, y + step); ctx.lineTo(cx - w * 0.44, my); ctx.closePath();
    ctx.moveTo(cx + 3.5, my);
    ctx.arc(cx, my, 3.5, 0, Math.PI * 2);
  }
  ctx.stroke();
}

function drawMountainRange(ctx, peaks) {
  // 汉画像石三角重叠山纹（多层叠峰 + 内廓V形刻线 + 简笔汉代松柏）
  ctx.save();
  ctx.lineJoin = 'miter';
  for (const [cx, baseY, halfW, h, hasTree] of peaks) {
    // 外三角主轮廓
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx - halfW, baseY);
    ctx.lineTo(cx, baseY - h);
    ctx.lineTo(cx + halfW, baseY);
    ctx.stroke();
    // 内部重叠平行刻纹（汉画像石“山纹”特征）
    ctx.lineWidth = 1.5;
    for (let k = 1; k <= 3; k++) {
      const f = 1 - k * 0.22;
      ctx.beginPath();
      ctx.moveTo(cx - halfW * f, baseY);
      ctx.lineTo(cx, baseY - h * f);
      ctx.lineTo(cx + halfW * f, baseY);
      ctx.stroke();
    }
    // 山脊中央短竖棱线
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx, baseY - h);
    ctx.lineTo(cx, baseY - h * 0.18);
    ctx.stroke();

    // 峰顶简笔汉代柏树/嘉树
    if (hasTree) {
      const ty = baseY - h;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx, ty);
      ctx.lineTo(cx, ty - 24);
      ctx.moveTo(cx, ty - 10); ctx.quadraticCurveTo(cx - 12, ty - 14, cx - 15, ty - 21);
      ctx.moveTo(cx, ty - 12); ctx.quadraticCurveTo(cx + 12, ty - 16, cx + 14, ty - 23);
      ctx.moveTo(cx, ty - 18); ctx.quadraticCurveTo(cx - 9, ty - 22, cx - 10, ty - 28);
      ctx.moveTo(cx, ty - 18); ctx.quadraticCurveTo(cx + 9, ty - 22, cx + 10, ty - 28);
      ctx.stroke();
      // 枝头小圆叶簇
      for (const [lx, ly] of [[cx - 15, ty - 22], [cx + 14, ty - 24], [cx - 10, ty - 29], [cx + 10, ty - 29], [cx, ty - 28]]) {
        ctx.beginPath(); ctx.arc(lx, ly, 3.2, 0, Math.PI * 2); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawHanQueCity(ctx, cx, baseY, scale = 1, grand = false) {
  // 东汉画像石城邑阙楼（双阙 + 斗拱 + 上翘瓦檐 + 栖凤/瑞鸟）
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const drawTower = (tx, w, h, tiers) => {
    // 阙身
    ctx.lineWidth = 2.2;
    ctx.strokeRect(tx - w / 2, -h, w, h);
    // 墙砖网格线
    ctx.lineWidth = 1.2;
    for (let yy = -h + 18; yy < -6; yy += 16) {
      ctx.beginPath(); ctx.moveTo(tx - w / 2, yy); ctx.lineTo(tx + w / 2, yy); ctx.stroke();
    }
    // 斗拱挑檐（每一层）
    for (let t = 0; t < tiers; t++) {
      const ey = -h + t * 34;
      const ew = w * (1.75 - t * 0.14);
      // 斗拱斜撑
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(tx - w * 0.45, ey + 11); ctx.lineTo(tx - ew * 0.42, ey);
      ctx.moveTo(tx + w * 0.45, ey + 11); ctx.lineTo(tx + ew * 0.42, ey);
      ctx.stroke();
      // 上翘飞檐屋顶
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(tx - ew * 0.56, ey - 3);
      ctx.quadraticCurveTo(tx - ew * 0.25, ey + 2, tx, ey - 16);
      ctx.quadraticCurveTo(tx + ew * 0.25, ey + 2, tx + ew * 0.56, ey - 3);
      ctx.lineTo(tx + ew * 0.48, ey + 5);
      ctx.lineTo(tx - ew * 0.48, ey + 5);
      ctx.closePath();
      ctx.stroke();
      // 瓦垄竖线
      ctx.lineWidth = 1.2;
      for (let rx = -ew * 0.34; rx <= ew * 0.34; rx += 8) {
        ctx.beginPath();
        ctx.moveTo(tx + rx, ey + 4);
        ctx.lineTo(tx + rx * 0.62, ey - 10);
        ctx.stroke();
      }
    }
    // 脊顶瑞鸟（汉代阙楼典型细节）
    const topY = -h - 16;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(tx - 10, topY + 2);
    ctx.quadraticCurveTo(tx - 2, topY - 12, tx + 8, topY - 4);
    ctx.quadraticCurveTo(tx + 14, topY - 10, tx + 18, topY - 14);
    ctx.stroke();
  };

  // 城墙基座与拱门
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-76, 0); ctx.lineTo(76, 0);
  ctx.moveTo(-64, 0); ctx.lineTo(-64, -36); ctx.lineTo(64, -36); ctx.lineTo(64, 0);
  ctx.stroke();
  // 中央城门洞
  ctx.beginPath();
  ctx.moveTo(-16, 0); ctx.lineTo(-16, -24);
  ctx.arc(0, -24, 16, Math.PI, 0, false);
  ctx.lineTo(16, 0);
  ctx.stroke();

  if (grand) {
    // 东侧太和主城邑：中央双层高阁 + 左右子母阙
    drawTower(0, 44, 114, 2);
    drawTower(-54, 24, 72, 1);
    drawTower(54, 24, 72, 1);
  } else {
    // 西侧城邑：经典汉代双阙 + 城门
    drawTower(-42, 28, 86, 2);
    drawTower(42, 28, 86, 2);
  }
  ctx.restore();
}

function drawHanRiver(ctx) {
  // 东汉画像石水波纹河流（鱼鳞叠弧波纹 + 阴刻游鱼，纵贯中下部向东北汇向太和）
  ctx.save();
  // 河道中心脊线（从左下 x=35, y=795 蜿蜒至中下 x=610, y=765 再折东北至 x=1020, y=585）
  const riverPts = [];
  for (let i = 0; i <= 48; i++) {
    const u = i / 48;
    const x = -20 + u * 1055;
    const y = 785 - 165 * Math.pow(Math.max(0, u - 0.35) / 0.65, 1.45) + Math.sin(u * Math.PI * 2.5) * 32;
    riverPts.push([x, y]);
  }
  const halfW = 36;

  // 河岸双边刻线
  ctx.lineWidth = 2.4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    riverPts.forEach(([x, y], i) => {
      const yy = y + side * halfW;
      i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy);
    });
    ctx.stroke();
  }

  // 河内三排汉式水波鱼鳞纹
  ctx.lineWidth = 1.6;
  for (let row = -1; row <= 1; row++) {
    const rOff = row * 18;
    for (let i = 1; i < riverPts.length - 1; i += 2) {
      const [x, y] = riverPts[i];
      const [nx, ny] = riverPts[i + 1];
      const ang = Math.atan2(ny - y, nx - x);
      ctx.save();
      ctx.translate(x, y + rOff);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.arc(0, 4, 11, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 8, 7, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 两条经典汉画像石阴刻游鱼
  const drawFish = (fx, fy, ang, s = 1) => {
    ctx.save();
    ctx.translate(fx, fy); ctx.rotate(ang); ctx.scale(s, s);
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.quadraticCurveTo(0, -11, 18, 0);
    ctx.quadraticCurveTo(0, 11, -18, 0);
    ctx.moveTo(-18, 0); ctx.lineTo(-28, -9); ctx.lineTo(-24, 0); ctx.lineTo(-28, 9); ctx.closePath();
    ctx.stroke();
    // 鱼鳃与鱼眼
    ctx.beginPath(); ctx.arc(9, -1, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(3, 0, 6, -0.7, 0.7); ctx.stroke();
    ctx.restore();
  };
  drawFish(225, 796, -0.1, 0.95);
  drawFish(840, 678, -0.42, 0.9);

  // 石拱桥（横跨水波河，位于 x=575, y=735 车辙路过河处）
  ctx.save();
  ctx.translate(585, 742);
  ctx.rotate(-0.24);
  ctx.lineWidth = 2.6;
  // 桥面护栏
  ctx.beginPath();
  ctx.moveTo(-54, -26); ctx.quadraticCurveTo(0, -44, 54, -26);
  ctx.moveTo(-54, -14); ctx.quadraticCurveTo(0, -32, 54, -14);
  ctx.stroke();
  // 桥拱与桥柱
  ctx.beginPath();
  ctx.moveTo(-48, -14); ctx.lineTo(-48, 12);
  ctx.moveTo(48, -14); ctx.lineTo(48, 12);
  ctx.moveTo(-36, 12); ctx.arc(0, 12, 36, Math.PI, 0, false);
  ctx.stroke();
  // 桥栏望柱
  ctx.lineWidth = 1.8;
  for (let bx = -44; bx <= 44; bx += 22) {
    const archY = -28 - (1 - (bx / 54) * (bx / 54)) * 12;
    ctx.beginPath(); ctx.moveTo(bx, archY + 12); ctx.lineTo(bx, archY - 6); ctx.stroke();
    ctx.beginPath(); ctx.arc(bx, archY - 8, 2.6, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

function drawWheelRutRoadAndChariot(ctx) {
  // 车辙双线道（从「安徽」下方沿着面带路线引向太和）+ 汉代轺车出行微图
  ctx.save();
  const roadPts = [
    [300, 642], [375, 702], [465, 735], [580, 725], [695, 695], [795, 632], [862, 558], [866, 488], [848, 415],
  ];
  ctx.lineWidth = 1.6;
  ctx.setLineDash([12, 6]);
  for (const off of [-7, 7]) {
    ctx.beginPath();
    roadPts.forEach(([x, y], i) => {
      i ? ctx.lineTo(x, y + off) : ctx.moveTo(x, y + off);
    });
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // 经典东汉轺车出行小图（画在路旁 x=440, y=696，剪影化阴刻，极富汉风！）
  ctx.save();
  ctx.translate(458, 692);
  ctx.scale(0.88, 0.88);
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 车轮（多辐条圆轮）
  const wx = -32, wy = 0, wr = 18;
  ctx.beginPath(); ctx.arc(wx, wy, wr, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(wx, wy, 3.5, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(wx + Math.cos(a) * 3.5, wy + Math.sin(a) * 3.5);
    ctx.lineTo(wx + Math.cos(a) * wr, wy + Math.sin(a) * wr);
    ctx.stroke();
  }
  // 车舆（车厢）与华盖伞
  ctx.beginPath();
  ctx.moveTo(-54, -4); ctx.lineTo(-14, -4); ctx.lineTo(-10, -24); ctx.lineTo(-50, -24); ctx.closePath();
  ctx.stroke();
  // 华盖伞柄与穹顶
  ctx.beginPath();
  ctx.moveTo(-32, -24); ctx.lineTo(-32, -52);
  ctx.moveTo(-60, -44); ctx.quadraticCurveTo(-32, -62, -4, -44);
  ctx.stroke();
  // 御者剪影（拱手戴冠）
  ctx.beginPath();
  ctx.arc(-26, -34, 4.5, 0, Math.PI * 2);
  ctx.moveTo(-26, -29); ctx.lineTo(-26, -18);
  ctx.moveTo(-26, -26); ctx.lineTo(-14, -26);
  ctx.stroke();
  // 曲辕连马
  ctx.beginPath();
  ctx.moveTo(-14, -8); ctx.quadraticCurveTo(8, -6, 26, -24);
  ctx.stroke();

  // 昂首高步汉马（武梁祠马造型：圆尻、细腰、高弓颈、扬蹄）
  ctx.beginPath();
  ctx.moveTo(14, -22);
  ctx.quadraticCurveTo(32, -26, 48, -22); // 马背
  ctx.quadraticCurveTo(56, -38, 60, -48); // 高弓颈
  ctx.lineTo(72, -42); // 马头
  ctx.lineTo(68, -36);
  ctx.lineTo(58, -38);
  ctx.quadraticCurveTo(55, -22, 50, -14); // 胸
  ctx.quadraticCurveTo(32, -12, 16, -14); // 腹
  ctx.closePath();
  ctx.stroke();
  // 四蹄高扬
  ctx.beginPath();
  ctx.moveTo(20, -14); ctx.lineTo(10, 4); ctx.lineTo(14, 14);
  ctx.moveTo(26, -14); ctx.lineTo(28, 12);
  ctx.moveTo(46, -14); ctx.lineTo(58, -4); ctx.lineTo(66, 6);
  ctx.moveTo(42, -14); ctx.lineTo(44, 12);
  // 飘尾
  ctx.moveTo(14, -20); ctx.quadraticCurveTo(2, -16, 0, -2);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

function drawHanCloudScroll(ctx, x, y, len, flip = false) {
  // 汉代经典 S 形卷云气纹
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-len * 0.5, 4);
  ctx.bezierCurveTo(-len * 0.2, -18, len * 0.2, 18, len * 0.5, -4);
  ctx.stroke();
  // 左右螺旋云头
  for (const [cx, cy, r, dir] of [[-len * 0.44, 2, 10, 1], [len * 0.44, -2, 11, -1], [0, 0, 8, 1]]) {
    ctx.beginPath();
    ctx.arc(cx, cy - dir * r * 0.5, r, dir > 0 ? 0.2 : Math.PI + 0.2, dir > 0 ? Math.PI * 1.65 : Math.PI * 2.65);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAnhuiHanPlaque(ctx) {
  // 左下汉隶阴刻「安徽」题榜（精准接上一格 s02 的「安徽」王名圈位置 x=248..404, y=556..630！）
  const x0 = 248, x1 = 404, y0 = 556, y1 = 630;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  ctx.save();
  // 双线阴刻汉榜框 + 四角回纹
  ctx.lineWidth = 2.6;
  ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x0 + 6, y0 + 6, x1 - x0 - 12, y1 - y0 - 12);
  // 榜框左右小耳饰
  for (const side of [-1, 1]) {
    const ex = side < 0 ? x0 : x1;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(ex, cy - 14);
    ctx.lineTo(ex + side * 10, cy - 8);
    ctx.lineTo(ex + side * 10, cy + 8);
    ctx.lineTo(ex, cy + 14);
    ctx.stroke();
  }
  // 汉隶阴刻「安 徽」
  drawLishuText(ctx, '安徽', cx, cy + 2, 42, { tracking: 10, strokeW: 1.5 });
  ctx.restore();
}

function drawSunMoonMedallions(ctx) {
  // 东汉画像石左右上角日月星辰小圆徽（金乌/蟾蜍简笔象征，极富博物馆感）
  ctx.save();
  // 左上日轮
  ctx.lineWidth = 2.0;
  ctx.beginPath(); ctx.arc(46, 178, 22, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(46, 178, 17, 0, Math.PI * 2); ctx.stroke();
  // 简笔日鸟剪影
  ctx.beginPath();
  ctx.moveTo(35, 180); ctx.quadraticCurveTo(46, 168, 57, 178);
  ctx.moveTo(46, 176); ctx.lineTo(41, 188); ctx.moveTo(46, 176); ctx.lineTo(51, 188);
  ctx.stroke();

  // 右上星宿连珠（北斗小星连线）
  const stars = [[940, 168], [964, 164], [984, 176], [974, 194], [948, 192]];
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  stars.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  stars.forEach(([x, y]) => {
    ctx.beginPath(); ctx.arc(x, y, 4.2, 0, Math.PI * 2); ctx.stroke();
  });
  ctx.restore();
}

// ---------- 1. 主拓片底板（使用 ink.js rubbingLayer 缓存生成 + 叠加纸褶与石裂纹理） ----------
export function mainRubbingSlab() {
  return cached('s03:mainSlab', () => {
    const { x0, y0, w: W, h: H } = SLAB;
    // 用共享 ink.js rubbingLayer 生成真正的黑底白纹阴刻拓片
    const base = rubbingLayer(
      's03-han-map',
      W,
      H,
      (mc) => {
        mc.save();
        mc.translate(-x0, -y0);
        mc.strokeStyle = '#fff';
        mc.fillStyle = '#fff';

        // 1) 画像石四周边饰框
        const ix0 = x0 + 18, ix1 = x0 + W - 18, iy0 = y0 + 18, iy1 = y0 + H - 18;
        mc.lineWidth = 2.8;
        mc.strokeRect(ix0, iy0, ix1 - ix0, iy1 - iy0);
        drawSawtoothBand(mc, ix0, ix1, iy0, 20, 1);
        drawLozengeBandH(mc, ix0, ix1, iy0 + 32, 18);
        drawSawtoothBand(mc, ix0, ix1, iy1, 20, -1);
        drawLozengeBandH(mc, ix0, ix1, iy1 - 32, 18);
        drawLozengeBandV(mc, ix0 + 14, iy0 + 44, iy1 - 44, 24);
        drawLozengeBandV(mc, ix1 - 14, iy0 + 44, iy1 - 44, 24);

        // 2) 天空流云与日月纹
        drawSunMoonMedallions(mc);
        drawHanCloudScroll(mc, 220, 184, 145, false);
        drawHanCloudScroll(mc, 540, 178, 170, true);
        drawHanCloudScroll(mc, 795, 182, 130, false);

        // 3) 三角重叠山纹（左上连峰、左下远峰、右缘远峰）
        drawMountainRange(mc, [
          [72, 345, 86, 118, true],
          [178, 355, 96, 142, true],
          [295, 348, 84, 110, false],
          [392, 326, 62, 76, false],
          [66, 842, 76, 92, true],
          [164, 848, 68, 72, false],
          [948, 836, 74, 112, true],
          [870, 842, 62, 76, false],
        ]);

        // 4) 城邑阙楼（左：阜阳颍州城邑；右上：太和城邑）
        drawHanQueCity(mc, 132, 512, 0.92, false);
        drawHanQueCity(mc, 928, 376, 0.88, true);

        // 5) 水波纹河流 + 游鱼 + 石拱桥
        drawHanRiver(mc);

        // 6) 车辙路 + 汉代轺车出行图
        drawWheelRutRoadAndChariot(mc);

        // 7) 左下汉隶阴刻「安徽」（精准接上一格 H2）
        drawAnhuiHanPlaque(mc);

        // 8) 减地平雕典型斜向细凿痕（极淡白丝，赋予真实山东/徐州画像石肌理）
        const R = rng(347);
        mc.strokeStyle = 'rgba(255,255,255,0.20)';
        mc.lineWidth = 0.9;
        for (let i = 0; i < 650; i++) {
          const sx = ix0 + 36 + R() * (ix1 - ix0 - 72);
          const sy = iy0 + 48 + R() * (iy1 - iy0 - 96);
          const sl = 10 + R() * 22;
          mc.beginPath();
          mc.moveTo(sx, sy);
          mc.lineTo(sx + sl * 0.72, sy + sl * 0.68);
          mc.stroke();
        }
        mc.restore();
      },
      { ink: PAL3.ink, paper: PAL3.paper, seed: 307 },
    );

    // 二次加工：把拓片边缘做出石碑不规则崩茬、真实宣纸折痕（纸褶）与石裂
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');
    ctx.drawImage(base, 0, 0);

    // 1) 拓片纸褶（斜向与纵向微白折痕，极有真实古拓气息！）
    const R = rng(353);
    ctx.save();
    for (let i = 0; i < 9; i++) {
      const vertical = i % 3 !== 0;
      const x1 = vertical ? 90 + R() * (W - 180) : 20 + R() * 140;
      const y1 = vertical ? 15 + R() * 90 : 120 + R() * (H - 240);
      const x2 = vertical ? x1 + (R() - 0.5) * 90 : W - 20 - R() * 140;
      const y2 = vertical ? H - 15 - R() * 90 : y1 + (R() - 0.5) * 110;
      // 折痕细白亮线 + 旁侧微墨阴影
      ctx.strokeStyle = 'rgba(233,227,212,0.16)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo((x1 + x2) / 2 + (R() - 0.5) * 28, (y1 + y2) / 2 + (R() - 0.5) * 28, x2, y2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(10,10,12,0.25)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x1 + 2, y1 + 1);
      ctx.quadraticCurveTo((x1 + x2) / 2 + 2 + (R() - 0.5) * 28, (y1 + y2) / 2 + 1 + (R() - 0.5) * 28, x2 + 2, y2 + 1);
      ctx.stroke();
    }

    // 2) 石碑微细裂痕（白纹石裂，避开核心题榜与碗）
    const cracks = [
      [18, 220, 0.25, 165],
      [W - 16, 480, 2.85, 145],
      [270, 12, 1.48, 125],
      [790, H - 14, -1.65, 110],
    ];
    for (const [cx, cy, ang, len] of cracks) {
      let px = cx, py = cy, a = ang;
      ctx.strokeStyle = 'rgba(233,227,212,0.58)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px, py);
      for (let s = 0; s < len / 8; s++) {
        a += (R() - 0.5) * 0.55 + (ang - a) * 0.16;
        px += Math.cos(a) * 8;
        py += Math.sin(a) * 8;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // 3) 拓片四边不规则石缘（外侧切出自然毛边纸白，使拓片像真实从石块拓下）
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    const pad = 7;
    const step = 12;
    const pts = [];
    for (let x = pad; x <= W - pad; x += step) pts.push([x, pad + (vnoise(x * 0.04, 1, 367) - 0.5) * 8]);
    for (let y = pad; y <= H - pad; y += step) pts.push([W - pad + (vnoise(2, y * 0.04, 367) - 0.5) * 8, y]);
    for (let x = W - pad; x >= pad; x -= step) pts.push([x, H - pad + (vnoise(x * 0.04, 3, 367) - 0.5) * 8]);
    for (let y = H - pad; y >= pad; y -= step) pts.push([pad + (vnoise(4, y * 0.04, 367) - 0.5) * 8, y]);
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    return { cv, x0, y0, w: W, h: H };
  });
}

// ---------- 2. 托裱浅褐绫 + 拓片宣纸边 + 收藏朱印背景层（一次性缓存） ----------
export function mountingBackdrop() {
  return cached('s03:backdrop', () => {
    const X0 = -430, Y0 = -30, W = 1860, H = 1060;
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');

    // 1) 托裱浅褐绫（使用 ink.js paper('silk') + 精致织绫经纬暗纹）
    const silkTex = paper('silk', 2000, 1100, 17);
    ctx.drawImage(silkTex, 0, 0, W, H);
    // 调和至规范色票 #cdbf9f 浅褐绫基调
    ctx.fillStyle = 'rgba(205,191,159,0.42)';
    ctx.fillRect(0, 0, W, H);

    // 细腻绫缎经纬纹与古典回纹暗花（左右延展区极有博物馆装裱质感）
    ctx.save();
    ctx.strokeStyle = 'rgba(138,120,86,0.12)';
    ctx.lineWidth = 1;
    for (let y = 0; y < H; y += 6) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(246,238,218,0.14)';
    for (let x = 0; x < W; x += 8) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(-X0, -Y0);

    // 2) 装裱内镶牙色锦边线（惊燕细牙条）
    ctx.strokeStyle = 'rgba(244,236,216,0.75)';
    ctx.lineWidth = 4;
    ctx.strokeRect(SHEET.x0 - 14, SHEET.y0 - 12, SHEET.w + 28, SHEET.h + 24);
    ctx.strokeStyle = 'rgba(112,96,68,0.45)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(SHEET.x0 - 18, SHEET.y0 - 16, SHEET.w + 36, SHEET.h + 32);

    // 3) 拓片宣纸整张底纸（#e9e3d4，带装裱微阴影与轻柔宣纸纹理）
    ctx.save();
    ctx.shadowColor = 'rgba(30,24,16,0.28)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = PAL3.paper;
    ctx.fillRect(SHEET.x0, SHEET.y0, SHEET.w, SHEET.h);
    ctx.restore();

    const xuanTex = paper('xuan', 2000, 1100, 23);
    ctx.save();
    ctx.beginPath();
    ctx.rect(SHEET.x0, SHEET.y0, SHEET.w, SHEET.h);
    ctx.clip();
    ctx.globalAlpha = 0.65;
    ctx.drawImage(xuanTex, SHEET.x0 - 40, SHEET.y0 - 40, SHEET.w + 80, SHEET.h + 80);
    ctx.restore();

    // 纸边细描线
    ctx.strokeStyle = 'rgba(120,108,88,0.38)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(SHEET.x0, SHEET.y0, SHEET.w, SHEET.h);

    // 4) 左侧宣纸边上的收藏白文朱印（使用 ink.js seal，右下风格卡区保持干净！）
    seal(ctx, -134, 770, 42, '太和古拓', { style: 'white', color: PAL3.sealRed, seed: 31, rot: -0.04, alpha: 0.86 });
    seal(ctx, -132, 822, 34, '金石', { style: 'red', color: PAL3.sealRed, seed: 37, rot: 0.03, alpha: 0.80 });

    // 左侧托裱绫上极淡的传统竖排鉴藏小签条（左侧延展区细节）
    ctx.fillStyle = 'rgba(242,235,218,0.82)';
    ctx.strokeStyle = 'rgba(98,84,62,0.45)';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-318, 128, 44, 242);
    ctx.strokeRect(-318, 128, 44, 242);
    ctx.strokeRect(-313, 133, 34, 232);
    ctx.font = `600 22px ${FONTS.song}`;
    ctx.fillStyle = '#3b332a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelChars = ['东', '汉', '画', '像', '石', '拓', '本'];
    labelChars.forEach((ch, i) => ctx.fillText(ch, -296, 156 + i * 31));

    ctx.restore();
    return { cv, x0: X0, y0: Y0, w: W, h: H };
  });
}
