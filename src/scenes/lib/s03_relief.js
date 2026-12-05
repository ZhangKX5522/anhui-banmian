// 03 汉画像石拓片 · 核心特写区（太和题榜「安徽阜阳·太和」、汉石刻碗、升起云气纹）
// 两态缓存：1) 拍墨前的凹凸湿宣纸压印纹理；2) ink.js rubbingLayer 拍墨后的黑底白纹阴刻拓片。
// 踩拍（2.0 / 2.5 / 3.0 / 3.5 / 4.0）由拓包逐拍拍墨显影，每帧仅做轻量离屏合成（<1.5ms）。
import { makeCanvas, cached, fbm, hash2, vnoise } from '../../kit/kit.js';
import { rubbingLayer } from '../../kit/ink.js';
import { PAL3, drawLishuText } from './s03_slab.js';
import { inv, easeOut, easeInOut, smooth, clamp } from '../../beat/beat.js';

export const HERO = { x0: 312, y0: 230, w: 560, h: 400 };
export const BOWL = { cx: 740, cy: 508, rx: 98, ry: 35 };

// 五拍拓包落点与显影半径（2.0/2.5 拍出题榜，3.0/3.5 拍出碗身，4.0 拍出碗上云气纹）
export const DABS = [
  { at: 2.0, x: 422, y: 382, r: 148 },
  { at: 2.5, x: 562, y: 384, r: 152 },
  { at: 3.0, x: 740, y: 492, r: 146 },
  { at: 3.5, x: 740, y: 564, r: 142 },
  { at: 4.0, x: 746, y: 348, r: 156 },
];

/** 在遮罩上画出太和题榜「安徽阜阳·太和」的阴刻白线 */
function drawTaihePlaqueShapes(ctx) {
  const x0 = 342, x1 = 626, y0 = 322, y1 = 442;
  const cx = (x0 + x1) / 2, w = x1 - x0, h = y1 - y0;
  ctx.save();
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'round';

  // 汉代题榜外框（双线 + 四角回纹折角）
  ctx.lineWidth = 3.0;
  ctx.strokeRect(x0, y0, w, h);
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x0 + 7, y0 + 7, w - 14, h - 14);

  // 顶部云气眉额装饰（汉代碑额样式）
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(cx - 58, y0);
  ctx.quadraticCurveTo(cx - 32, y0 - 20, cx, y0 - 16);
  ctx.quadraticCurveTo(cx + 32, y0 - 20, cx + 58, y0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, y0 - 7, 5, 0, Math.PI * 2);
  ctx.stroke();

  // 左右回纹小耳
  for (const side of [-1, 1]) {
    const ex = side < 0 ? x0 : x1;
    const cy = (y0 + y1) / 2;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(ex, cy - 22);
    ctx.lineTo(ex + side * 12, cy - 14);
    ctx.lineTo(ex + side * 12, cy + 14);
    ctx.lineTo(ex, cy + 22);
    ctx.stroke();
  }

  // 四角小方回纹
  ctx.lineWidth = 1.5;
  for (const [qx, qy] of [[x0 + 13, y0 + 13], [x1 - 13, y0 + 13], [x0 + 13, y1 - 13], [x1 - 13, y1 - 13]]) {
    ctx.strokeRect(qx - 4, qy - 4, 8, 8);
  }

  // 汉隶阴刻题字：上行「安徽阜阳」，下行「· 太和 ·」
  drawLishuText(ctx, '安徽阜阳', cx, y0 + 44, 34, { tracking: 6, strokeW: 1.3 });
  // 中间极细汉刻分格线
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x0 + 40, y0 + 71);
  ctx.lineTo(x1 - 40, y0 + 71);
  ctx.stroke();
  drawLishuText(ctx, '· 太 和 ·', cx, y0 + 98, 40, { tracking: 8, strokeW: 1.5 });

  ctx.restore();
}

/** 在遮罩上画出东汉画像石风格的阴刻面碗（汉式大碗 + 弦纹 + 云气腰带 + 锯齿饰边 + 碗内面纹） */
function drawHanBowlShapes(ctx) {
  const { cx, cy, rx, ry } = BOWL;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 1) 碗口双椭圆线（宽唇口）
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2, rx - 8, ry - 5.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 2) 碗身深腹外轮廓（饱满端庄的汉代器型）
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.moveTo(cx - rx, cy);
  ctx.bezierCurveTo(cx - rx * 0.96, cy + 56, cx - rx * 0.62, cy + 78, cx - 44, cy + 80);
  ctx.lineTo(cx + 44, cy + 80);
  ctx.bezierCurveTo(cx + rx * 0.62, cy + 78, cx + rx * 0.96, cy + 56, cx + rx, cy);
  ctx.stroke();

  // 3) 圈足（外撇高圈足，汉代陶/漆碗标志）
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy + 79);
  ctx.lineTo(cx - 50, cy + 96);
  ctx.quadraticCurveTo(cx, cy + 104, cx + 50, cy + 96);
  ctx.lineTo(cx + 42, cy + 79);
  ctx.stroke();
  // 圈足底弦纹
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - 46, cy + 90);
  ctx.quadraticCurveTo(cx, cy + 97, cx + 46, cy + 90);
  ctx.stroke();

  // 4) 碗腹汉代弦纹腰带与锯齿纹饰
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.91, cy + 24);
  ctx.quadraticCurveTo(cx, cy + 54, cx + rx * 0.91, cy + 24);
  ctx.moveTo(cx - rx * 0.80, cy + 46);
  ctx.quadraticCurveTo(cx, cy + 72, cx + rx * 0.80, cy + 46);
  ctx.stroke();

  // 腰带间汉代连续菱格/卷云纹
  ctx.lineWidth = 1.5;
  const nSeg = 9;
  for (let i = 0; i < nSeg; i++) {
    const u0 = i / nSeg, u1 = (i + 1) / nSeg;
    const um = (u0 + u1) / 2;
    const ax = cx - rx * 0.84 + u0 * rx * 1.68;
    const bx = cx - rx * 0.84 + u1 * rx * 1.68;
    const mx = (ax + bx) / 2;
    const curveY = (u) => {
      const k = 1 - Math.pow(u * 2 - 1, 2);
      return cy + 24 + k * 15;
    };
    ctx.beginPath();
    ctx.moveTo(ax, curveY(u0) + 12);
    ctx.lineTo(mx, curveY(um) + 3);
    ctx.lineTo(bx, curveY(u1) + 12);
    ctx.lineTo(mx, curveY(um) + 21);
    ctx.closePath();
    ctx.stroke();
  }

  // 下腹莲瓣/垂弧刻纹
  ctx.lineWidth = 1.5;
  for (let k = -3; k <= 3; k++) {
    const px = cx + k * 16;
    ctx.beginPath();
    ctx.arc(px, cy + 66, 8, 0, Math.PI, false);
    ctx.stroke();
  }

  // 5) 碗内几道细阴刻汤波与宽面褶纹（为 4-6s 挑起面带作铺垫）
  ctx.lineWidth = 1.5;
  for (let k = -1; k <= 1; k++) {
    ctx.beginPath();
    ctx.moveTo(cx - 56 + Math.abs(k) * 14, cy + k * 9);
    ctx.bezierCurveTo(cx - 18, cy + k * 9 - 8, cx + 18, cy + k * 9 + 10, cx + 56 - Math.abs(k) * 14, cy + k * 9);
    ctx.stroke();
  }

  ctx.restore();
}

/** 升起的汉代云气纹（= 碗中热气）：地道东汉 S 形流云气带 + 如意卷云头 */
function drawBowlCloudSteamShapes(ctx) {
  const { cx, cy } = BOWL;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 辅助函数：画一朵饱满的汉代螺旋卷云头（如意蕨菜卷）
  const drawSpiralHead = (hx, hy, r, dir, ang = 0) => {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(ang);
    ctx.scale(dir, 1);
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(r * 1.4, -r * 0.2, r * 1.65, -r * 1.45, r * 0.75, -r * 1.6);
    ctx.bezierCurveTo(r * 0.1, -r * 1.7, -r * 0.1, -r * 0.85, r * 0.45, -r * 0.72);
    ctx.bezierCurveTo(r * 0.85, -r * 0.62, r * 0.92, -r * 1.15, r * 0.58, -r * 1.18);
    ctx.stroke();
    ctx.restore();
  };

  // 三股舒展盘升的汉代云气脉（宽幅大 S 曲线 + 双并气丝 + 左右如意云头）
  const plumes = [
    // 左股云气
    {
      pts: [[cx - 50, cy - 28], [cx - 92, cy - 86], [cx - 24, cy - 152], [cx - 66, cy - 224]],
      heads: [
        [cx - 72, cy - 84, 15, -1, -0.2],
        [cx - 42, cy - 146, 16, 1, 0.15],
        [cx - 64, cy - 214, 14, -1, 0.1],
      ],
    },
    // 中股主云气
    {
      pts: [[cx + 2, cy - 34], [cx - 32, cy - 94], [cx + 36, cy - 156], [cx - 6, cy - 236]],
      heads: [
        [cx - 18, cy - 92, 14, -1, 0.1],
        [cx + 22, cy - 154, 16, 1, -0.15],
        [cx - 2, cy - 226, 15, 1, 0.2],
      ],
    },
    // 右股云气
    {
      pts: [[cx + 52, cy - 26], [cx + 96, cy - 82], [cx + 34, cy - 148], [cx + 78, cy - 218]],
      heads: [
        [cx + 76, cy - 82, 15, 1, 0.2],
        [cx + 48, cy - 144, 15, -1, -0.15],
        [cx + 74, cy - 208, 14, 1, -0.1],
      ],
    },
  ];

  for (const p of plumes) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p.pts;
    // 主气脉（粗细双并线，尽显汉代漆器/石刻云气流动感）
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x1, y1, x2, y2, x3, y3);
    ctx.stroke();

    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x0 + 6, y0 - 2);
    ctx.bezierCurveTo(x1 + 7, y1 - 3, x2 + 6, y2 - 2, x3 + 5, y3 - 2);
    ctx.stroke();

    for (const [hx, hy, r, dir, ang] of p.heads) {
      drawSpiralHead(hx, hy, r, dir, ang);
    }
  }

  // 碗口上方两缕横向飘逸小云尾
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 72, cy - 118); ctx.quadraticCurveTo(cx - 24, cy - 134, cx + 16, cy - 116);
  ctx.moveTo(cx - 12, cy - 182); ctx.quadraticCurveTo(cx + 32, cy - 196, cx + 68, cy - 178);
  ctx.stroke();

  ctx.restore();
}

function drawAllHeroShapes(ctx) {
  ctx.save();
  ctx.translate(-HERO.x0, -HERO.y0);
  ctx.strokeStyle = '#fff';
  ctx.fillStyle = '#fff';
  drawTaihePlaqueShapes(ctx);
  drawHanBowlShapes(ctx);
  drawBowlCloudSteamShapes(ctx);
  ctx.restore();
}

/** 1) 拍墨前状态：湿宣纸压入石刻后的凹凸压痕（淡纸色上的浅浮雕受光与暗影，边缘柔和羽化） */
export function heroEmbossedLayer() {
  return cached('s03:heroEmbossed', () => {
    const { w: W, h: H } = HERO;
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');

    // 先生成带柔和有机边界的未上墨淡湿宣纸底（覆于题榜与碗区域，尚未拍墨）
    const mask = makeCanvas(W, H);
    const mctx = mask.getContext('2d');
    const blobs = [
      [484 - HERO.x0, 382 - HERO.y0, 172, 86],
      [740 - HERO.x0, 514 - HERO.y0, 134, 108],
      [742 - HERO.x0, 355 - HERO.y0, 114, 118],
    ];
    for (const [bx, by, rx, ry] of blobs) {
      mctx.save();
      mctx.translate(bx, by);
      mctx.scale(1, ry / rx);
      const gr = mctx.createRadialGradient(0, 0, rx * 0.45, 0, 0, rx);
      gr.addColorStop(0, 'rgba(255,255,255,0.92)');
      gr.addColorStop(0.7, 'rgba(255,255,255,0.68)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      mctx.fillStyle = gr;
      mctx.beginPath();
      mctx.arc(0, 0, rx, 0, Math.PI * 2);
      mctx.fill();
      mctx.restore();
    }

    // 淡灰墨湿纸底色（模拟刚贴实石面、仅轻扑一层淡底灰的凹凸石刻质感，绝不做成刺眼白光团）
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const md = mctx.getImageData(0, 0, W, H).data;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const ma = md[i + 3] / 255;
        if (ma < 0.01) continue;
        const n = fbm(x * 0.028, y * 0.028, 389, 3);
        const gr = hash2(x, y, 397);
        // 沉稳青灰石纸色（#464440–#6c685f），低调凸显凹凸石刻肌理
        const v = 78 + (n - 0.5) * 40 + (gr - 0.5) * 20;
        d[i] = Math.min(255, v * 1.01);
        d[i + 1] = Math.min(255, v * 0.99);
        d[i + 2] = Math.min(255, v * 0.94);
        d[i + 3] = Math.min(255, ma * (0.72 + 0.28 * n) * 255);
      }
    }
    ctx.putImageData(img, 0, 0);

    // 压入石刻的凹凸浮雕双偏移线（左上深凹槽阴影 + 右下受光纸脊，石刻浮雕感极强！）
    const lineCv = makeCanvas(W, H);
    drawAllHeroShapes(lineCv.getContext('2d'));

    // 凹槽深影
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.drawImage(tintCanvas(lineCv, '#151418'), -1.6, -1.6);
    // 受光纸脊（克制暖灰白，像侧光下的未墨宣纸凹凸印痕）
    ctx.globalAlpha = 0.44;
    ctx.drawImage(tintCanvas(lineCv, '#c8c0ae'), 1.5, 1.5);
    ctx.restore();

    return { cv, ...HERO };
  });
}

function tintCanvas(src, color) {
  const cv = makeCanvas(src.width, src.height);
  const c = cv.getContext('2d');
  c.drawImage(src, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = color;
  c.fillRect(0, 0, src.width, src.height);
  return cv;
}

/** 2) 拍墨后状态：使用共享 ink.js rubbingLayer 生成的黑底白纹阴刻拓片 */
export function heroRubbedLayer() {
  return cached('s03:heroRubbed', () => {
    const cv = rubbingLayer('s03-hero-taihe-bowl', HERO.w, HERO.h, drawAllHeroShapes, {
      ink: PAL3.ink,
      paper: PAL3.paper,
      seed: 331,
    });
    return { cv, ...HERO };
  });
}

/** 拓包拍墨的有机颗粒羽化印记（一次性缓存，每帧直接按半径贴到显影遮罩上） */
function dabMaskCanvas() {
  return cached('s03:dabMask', () => {
    const S = 256, R = S / 2;
    const cv = makeCanvas(S, S);
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(S, S);
    const d = img.data;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dx = (x - R) / R, dy = (y - R) / R;
        const dist = Math.hypot(dx, dy);
        const n = fbm(x * 0.045, y * 0.045, 419, 3);
        const gran = hash2(x, y, 421);
        const edge = dist + (n - 0.5) * 0.34 + (gran - 0.5) * 0.14;
        const a = clamp(1 - smooth(inv(0.54, 0.98, edge)));
        const i = (y * S + x) * 4;
        d[i] = 255; d[i + 1] = 255; d[i + 2] = 255;
        d[i + 3] = (a * 255) | 0;
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv;
  });
}

// 复用一块轻量化离屏合成缓冲（每帧完全清空重绘，100% 确定性无残留）
let _scratch = null;
function getScratch() {
  if (!_scratch) _scratch = makeCanvas(HERO.w, HERO.h);
  return _scratch;
}

/** 绘制核心特写区：先铺凹凸湿纸底，再根据 2.0/2.5/3.0/3.5/4.0 拍墨进度将黑墨阴刻拓片逐拍拍出 */
export function drawHeroRelief(ctx, local) {
  const emb = heroEmbossedLayer();
  const rub = heroRubbedLayer();

  // 1) 拍墨进度未满时先绘凹凸湿纸（完全拍墨后仍保留底层无缝衔接）
  ctx.drawImage(emb.cv, emb.x0, emb.y0, emb.w, emb.h);

  // 2) 计算 5 拍拓墨显影遮罩
  const activeDabs = DABS.filter((d) => local >= d.at - 0.01);
  if (activeDabs.length === 0) return;

  const sc = getScratch();
  const sctx = sc.getContext('2d');
  sctx.save();
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.globalCompositeOperation = 'source-over';
  sctx.clearRect(0, 0, HERO.w, HERO.h);

  const mask = dabMaskCanvas();
  for (const dab of activeDabs) {
    const u = easeOut(inv(dab.at, dab.at + 0.24, local), 2.2);
    if (u <= 0.005) continue;
    const rad = dab.r * (0.35 + 0.78 * u);
    const lx = dab.x - HERO.x0;
    const ly = dab.y - HERO.y0;
    sctx.globalAlpha = Math.min(1, 0.35 + 0.72 * u);
    sctx.drawImage(mask, lx - rad, ly - rad, rad * 2, rad * 2);
  }

  // 把拍墨后的黑底白纹阴刻拓片按有机拓包遮罩裁出
  sctx.globalCompositeOperation = 'source-in';
  sctx.globalAlpha = 1;
  sctx.drawImage(rub.cv, 0, 0);
  sctx.restore();

  ctx.drawImage(sc, HERO.x0, HERO.y0, HERO.w, HERO.h);

  // 3) 3.5s 后碗上云气纹略微活起来（轻柔上浮的淡白阴刻热气虚线，保持拓片克制质感）
  const steamShow = easeOut(inv(3.75, 4.45, local), 2);
  if (steamShow > 0.01) {
    ctx.save();
    ctx.strokeStyle = PAL3.paper;
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const ph = ((local - 3.5) * 0.42 + k * 0.33) % 1;
      const a = Math.sin(Math.PI * ph) * 0.32 * steamShow;
      if (a < 0.01) continue;
      ctx.globalAlpha = a;
      ctx.lineWidth = 1.8;
      const bx = BOWL.cx + (k - 1) * 44;
      const by = BOWL.cy - 36 - ph * 145;
      ctx.beginPath();
      ctx.moveTo(bx, by + 28);
      ctx.quadraticCurveTo(bx + (k % 2 ? 12 : -12), by + 12, bx, by - 4);
      ctx.quadraticCurveTo(bx + (k % 2 ? -10 : 10), by - 16, bx + (k % 2 ? 4 : -4), by - 26);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** 前景拓包（Tuobao）拍墨动画：1.75s 从右上方入画，精准在 2.0/2.5/3.0/3.5/4.0 拍下，4.45s 优雅抬离 */
export function drawInkDabber(ctx, local) {
  if (local < 1.65 || local > 4.65) return;

  // 确定当前拓包位置与高度 z（z=0 贴石拍下，z=1 抬起在空中）
  const entry = { x: 880, y: 120 };
  const exit = { x: 960, y: 110 };

  let x = entry.x, y = entry.y, z = 1, press = 0, alpha = 1;

  if (local < DABS[0].at) {
    const u = easeInOut(inv(1.65, DABS[0].at, local));
    x = entry.x + (DABS[0].x - entry.x) * u;
    y = entry.y + (DABS[0].y - entry.y) * u;
    z = 1 - Math.pow(u, 2.2);
    alpha = smooth(inv(1.65, 1.82, local));
  } else if (local >= DABS[DABS.length - 1].at + 0.16) {
    const last = DABS[DABS.length - 1];
    const u = easeInOut(inv(last.at + 0.16, 4.62, local));
    x = last.x + (exit.x - last.x) * u;
    y = last.y + (exit.y - last.y) * u;
    z = Math.pow(u, 0.7);
    alpha = 1 - smooth(inv(4.32, 4.62, local));
  } else {
    // 找当前所在拍段 [cur, next]
    let idx = 0;
    for (let i = 0; i < DABS.length; i++) {
      if (local >= DABS[i].at) idx = i;
    }
    const cur = DABS[idx];
    const nxt = DABS[idx + 1];
    const dt = local - cur.at;
    if (dt < 0.10 || !nxt) {
      // 拍下按压瞬间（0..0.10s）
      x = cur.x;
      y = cur.y;
      z = 0;
      press = Math.sin((dt / 0.10) * Math.PI);
    } else {
      // 抬起飞向下一拍（0.10..0.50s）
      const span = nxt.at - (cur.at + 0.10);
      const u = clamp((dt - 0.10) / span);
      const moveU = easeInOut(u);
      x = cur.x + (nxt.x - cur.x) * moveU;
      y = cur.y + (nxt.y - cur.y) * moveU;
      // 抛物线抬起再干脆拍落
      z = Math.sin(Math.pow(u, 0.72) * Math.PI) * 0.92;
    }
  }

  // 拍落瞬间的微墨雾震荡环
  for (const dab of DABS) {
    const dt = local - dab.at;
    if (dt >= 0 && dt < 0.28) {
      const pu = easeOut(dt / 0.28, 2);
      ctx.save();
      ctx.strokeStyle = `rgba(233,227,212,${0.32 * (1 - pu)})`;
      ctx.lineWidth = 2.2 * (1 - pu * 0.6);
      ctx.beginPath();
      ctx.arc(dab.x, dab.y, 26 + pu * 58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 绘制传统丝绸包棉拓包（俯斜视角：底面染墨圆垫 + 绸布褶皱 + 束扎提柄）
  const liftY = -z * 68;
  const liftX = z * 22;
  const scale = (1 + z * 0.18) * (1 + press * 0.06);

  ctx.save();
  ctx.globalAlpha = alpha;

  // 1) 石面投下的软阴影（随高度偏移淡化）
  ctx.save();
  ctx.translate(x + 12 + z * 28, y + 10 + z * 34);
  ctx.scale(1.05 + z * 0.15, 0.85 + z * 0.1);
  const sh = ctx.createRadialGradient(0, 0, 8, 0, 0, 56);
  sh.addColorStop(0, `rgba(0,0,0,${0.48 * (1 - z * 0.55)})`);
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2) 拓包本体
  ctx.translate(x + liftX, y + liftY);
  ctx.scale(scale, scale * (1 - press * 0.08));

  // 下部吸墨深黑圆肚
  const belly = ctx.createRadialGradient(-8, -8, 6, 0, 0, 44);
  belly.addColorStop(0, '#4a4742');
  belly.addColorStop(0.55, '#252427');
  belly.addColorStop(1, '#121216');
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.ellipse(0, 4, 42, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(233,227,212,0.32)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 上部未染黑的素绢布面与收口褶皱
  const cloth = ctx.createRadialGradient(-6, -12, 4, 0, -6, 36);
  cloth.addColorStop(0, '#dcd2bc');
  cloth.addColorStop(0.6, '#9c927e');
  cloth.addColorStop(1, '#3b3835');
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.ellipse(0, -6, 34, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  // 放射状丝绸收口细褶
  ctx.strokeStyle = 'rgba(30,28,26,0.45)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 8, -12 + Math.sin(a) * 6);
    ctx.lineTo(Math.cos(a) * 32, -5 + Math.sin(a) * 22);
    ctx.stroke();
  }

  // 束扎细麻绳 + 顶部捏握绸蒂
  ctx.strokeStyle = '#c8b68e';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, -14, 10, 6.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#c9bfa8';
  ctx.strokeStyle = '#332f29';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-9, -15);
  ctx.quadraticCurveTo(-14, -34, -4, -40);
  ctx.quadraticCurveTo(2, -44, 10, -37);
  ctx.quadraticCurveTo(16, -28, 9, -15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}
