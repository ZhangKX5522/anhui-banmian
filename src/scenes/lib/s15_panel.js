// 15 格「示波器」静态硬件面板与 CRT 荧光屏刻度缓存（1950s 复古金属仪器「BM-1」）。
// 全离屏预绘制并按静态 key 缓存，逐帧只需一次 drawImage，保证单帧远低于 30ms。
import { VIEW, cached, makeCanvas, fbm, hash2, FONTS } from '../../kit/kit.js';
import { clamp } from '../../beat/beat.js';

export const W_VIEW = VIEW.x1 - VIEW.x0;
export const H_VIEW = VIEW.y1 - VIEW.y0;

// CRT 荧光屏逻辑区域（居中于 1000×1000 方格内，完整容纳长柄勺、卤汁流与面碗）
export const CRT = {
  x: 62,
  y: 68,
  w: 876,
  h: 864,
  r: 58,
  cx: 500,
  cy: 500,
};

export function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** 绘制 1950s 复古胶木旋钮（含刻度圈、铝制裙边、凹凸槽、白色指针） */
function drawBakeliteKnob(ctx, cx, cy, R, angleRad, label, ticks = 11) {
  ctx.save();
  ctx.translate(cx, cy);

  // 外圈刻度与微弱金属蚀刻圆
  ctx.strokeStyle = 'rgba(218, 224, 214, 0.55)';
  for (let i = 0; i < ticks; i++) {
    const a = (-Math.PI * 1.25) + (i / (ticks - 1)) * (Math.PI * 1.5);
    const isMajor = i % 2 === 0;
    const r0 = R + 9;
    const r1 = R + (isMajor ? 20 : 14);
    ctx.lineWidth = isMajor ? 2.0 : 1.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }

  // 旋钮投在面板上的阴影
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.beginPath();
  ctx.arc(5, 9, R + 3, 0, Math.PI * 2);
  ctx.fill();

  // 拉丝铝制底裙
  const skirt = ctx.createLinearGradient(-R, -R, R, R);
  skirt.addColorStop(0, '#8d928c');
  skirt.addColorStop(0.5, '#525652');
  skirt.addColorStop(1, '#262926');
  ctx.fillStyle = skirt;
  ctx.beginPath();
  ctx.arc(0, 0, R + 2, 0, Math.PI * 2);
  ctx.fill();

  // 胶木主体
  const body = ctx.createRadialGradient(-R * 0.28, -R * 0.28, 3, 0, 0, R * 0.88);
  body.addColorStop(0, '#3e423e');
  body.addColorStop(0.65, '#191c1a');
  body.addColorStop(1, '#0d0f0e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.86, 0, Math.PI * 2);
  ctx.fill();

  // 胶木侧棱凹槽（6 瓣经典示波器旋钮）
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  for (let k = 0; k < 6; k++) {
    const a = angleRad + (k * Math.PI) / 3;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * R * 0.84, Math.sin(a) * R * 0.84, R * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = '#242825';
    ctx.fill();
  }

  // 中心金属盖帽
  const cap = ctx.createLinearGradient(-R * 0.35, -R * 0.35, R * 0.35, R * 0.35);
  cap.addColorStop(0, '#aeb4ad');
  cap.addColorStop(0.5, '#686e68');
  cap.addColorStop(1, '#343834');
  ctx.fillStyle = cap;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.38, 0, Math.PI * 2);
  ctx.fill();

  // 白色指示线
  ctx.strokeStyle = '#ecefe8';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(Math.cos(angleRad) * R * 0.32, Math.sin(angleRad) * R * 0.32);
  ctx.lineTo(Math.cos(angleRad) * R * 0.82, Math.sin(angleRad) * R * 0.82);
  ctx.stroke();

  // 下方蚀刻标签
  if (label) {
    ctx.font = `600 16px ${FONTS.mono}`;
    ctx.fillStyle = 'rgba(222, 228, 218, 0.78)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(label, 0, R + 28);
  }
  ctx.restore();
}

/** 绘制一字沉头螺钉 */
function drawScrew(ctx, x, y, r = 9, rot = 0.6) {
  ctx.save();
  ctx.translate(x, y);
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, '#787d78');
  g.addColorStop(1, '#262826');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#121412';
  ctx.lineWidth = 2.4;
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(-r * 0.72, 0);
  ctx.lineTo(r * 0.72, 0);
  ctx.stroke();
  ctx.restore();
}

/** 绘制 BNC 同轴金属接口 */
function drawBncJack(ctx, x, y, label) {
  ctx.save();
  ctx.translate(x, y);
  // 六角螺母阴影与底座
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.arc(3, 5, 22, 0, Math.PI * 2); ctx.fill();
  const metal = ctx.createLinearGradient(-20, -20, 20, 20);
  metal.addColorStop(0, '#c0c5be');
  metal.addColorStop(0.5, '#727772');
  metal.addColorStop(1, '#343834');
  ctx.fillStyle = metal;
  ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
  // 内环与绝缘芯
  ctx.fillStyle = '#1b1e1c';
  ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d4c9a8';
  ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#151715';
  ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill();
  // 标签
  ctx.font = `600 14px ${FONTS.mono}`;
  ctx.fillStyle = 'rgba(218, 224, 214, 0.74)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(label, 0, 27);
  ctx.restore();
}

/** 缓存整张 1950s 示波器底盘面板 + 墨绿 CRT 屏幕 + 暗绿刻度网格 + 细扫描线 */
export function getScopeChassisCanvas() {
  return cached('s15:chassis:1920x1080', () => {
    const W = 1920, H = 1080;
    const cv = makeCanvas(W, H);
    const ctx = cv.getContext('2d');

    // 1. 锤纹烤漆灰金属面板底纹（#3a3d3a，确定性金属细粒）
    const pW = 480, pH = 270;
    const texCv = makeCanvas(pW, pH);
    const tctx = texCv.getContext('2d');
    const img = tctx.createImageData(pW, pH);
    const d = img.data;
    for (let y = 0; y < pH; y++) {
      for (let x = 0; x < pW; x++) {
        const n = fbm(x * 0.06, y * 0.06, 151, 3);
        const grain = hash2(x, y, 157) - 0.5;
        // 轻微上下光照梯度
        const grad = 1 - (y / pH) * 0.22;
        const v = (58 + (n - 0.5) * 20 + grain * 12) * grad;
        const i = 4 * (y * pW + x);
        d[i] = clamp(v * 0.98, 22, 95);
        d[i + 1] = clamp(v * 1.03, 24, 100);
        d[i + 2] = clamp(v * 0.98, 22, 95);
        d[i + 3] = 255;
      }
    }
    tctx.putImageData(img, 0, 0);
    ctx.drawImage(texCv, 0, 0, W, H);

    // 切换至逻辑坐标绘制所有精密仪器细节
    ctx.save();
    ctx.scale(W / W_VIEW, H / H_VIEW);
    ctx.translate(-VIEW.x0, -VIEW.y0);

    // 面板边缘金属倒角与分栏刻线
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    ctx.strokeRect(VIEW.x0 + 14, 14, W_VIEW - 28, H_VIEW - 28);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.strokeRect(VIEW.x0 + 16, 16, W_VIEW - 32, H_VIEW - 32);

    // 面板四角螺钉（右下避开风格卡，放外角）
    drawScrew(ctx, VIEW.x0 + 36, 36, 9, 0.4);
    drawScrew(ctx, VIEW.x0 + 36, 964, 9, 1.8);
    drawScrew(ctx, VIEW.x1 - 36, 36, 9, 2.3);
    drawScrew(ctx, -12, 36, 8, 1.1);
    drawScrew(ctx, 1012, 36, 8, 0.7);

    // ---------- 左侧仪器面板 (x ∈ [-389, 26]) ----------
    const lx = -182;

    // 1) 铆接复古刻字铭牌「BM-1」
    ctx.save();
    const plateX = -336, plateY = 76, plateW = 308, plateH = 104;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRectPath(ctx, plateX + 3, plateY + 5, plateW, plateH, 8);
    ctx.fill();
    const plateGrd = ctx.createLinearGradient(plateX, plateY, plateX, plateY + plateH);
    plateGrd.addColorStop(0, '#222623');
    plateGrd.addColorStop(0.5, '#191c1a');
    plateGrd.addColorStop(1, '#292d2a');
    ctx.fillStyle = plateGrd;
    roundRectPath(ctx, plateX, plateY, plateW, plateH, 8);
    ctx.fill();
    ctx.strokeStyle = '#9aa098';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(154,160,152,0.35)';
    ctx.lineWidth = 1;
    roundRectPath(ctx, plateX + 6, plateY + 6, plateW - 12, plateH - 12, 4);
    ctx.stroke();
    // 铭牌四铆钉
    for (const [rx, ry] of [
      [plateX + 16, plateY + 16], [plateX + plateW - 16, plateY + 16],
      [plateX + 16, plateY + plateH - 16], [plateX + plateW - 16, plateY + plateH - 16],
    ]) {
      ctx.fillStyle = '#aeb4ac';
      ctx.beginPath(); ctx.arc(rx, ry, 4, 0, Math.PI * 2); ctx.fill();
    }
    // 型号大字 BM-1
    ctx.font = `bold 44px ${FONTS.mono}`;
    ctx.fillStyle = '#dde4d8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BM-1', plateX + plateW / 2, plateY + 42);
    ctx.font = `600 13px ${FONTS.mono}`;
    ctx.fillStyle = '#97a698';
    ctx.fillText('CATHODE-RAY OSCILLOSCOPE', plateX + plateW / 2, plateY + 80);
    ctx.restore();

    // 2) 左侧大旋钮 TIME / DIV 与 TRIGGER
    drawBakeliteKnob(ctx, lx, 316, 56, -0.65, 'TIME / DIV', 11);
    drawBakeliteKnob(ctx, lx, 514, 44, 0.42, 'TRIGGER', 9);

    // 3) 电源拨动开关 + 指示灯座（发光灯珠逐帧在 draw 中叠画）
    ctx.save();
    // 开关底座
    const swX = -258, swY = 665;
    ctx.fillStyle = '#1b1e1c';
    ctx.beginPath(); ctx.arc(swX, swY, 20, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#9ea49c'; ctx.lineWidth = 3; ctx.stroke();
    // 金属拨杆（向上开启位置）
    const tog = ctx.createLinearGradient(swX - 6, swY - 26, swX + 6, swY);
    tog.addColorStop(0, '#dce0da'); tog.addColorStop(1, '#585e58');
    ctx.strokeStyle = tog; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(swX, swY); ctx.lineTo(swX, swY - 22); ctx.stroke();
    ctx.font = `600 14px ${FONTS.mono}`;
    ctx.fillStyle = 'rgba(218, 224, 214, 0.74)';
    ctx.textAlign = 'center';
    ctx.fillText('POWER', swX, swY + 34);

    // 指示灯金属座（坐标 (-108, 665)）
    const lpX = -108, lpY = 665;
    ctx.fillStyle = '#191c1a';
    ctx.beginPath(); ctx.arc(lpX, lpY, 20, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8f968e'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillText('PILOT', lpX, lpY + 34);
    ctx.restore();

    // 4) 左下 BNC 输入端 + 散热百叶窗
    drawBncJack(ctx, -258, 792, 'CH-A');
    drawBncJack(ctx, -108, 792, 'GND');
    ctx.fillStyle = '#181a18';
    for (let i = 0; i < 4; i++) {
      roundRectPath(ctx, -310, 882 + i * 16, 256, 7, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(-308, 889 + i * 16, 252, 1.5);
      ctx.fillStyle = '#181a18';
    }

    // ---------- 右侧仪器面板 (x ∈ [974, 1389]) ----------
    const rx = 1182;
    // 上部控制区：VOLTS / DIV 主旋钮 + INTENSITY / FOCUS 微调旋钮
    drawBakeliteKnob(ctx, rx, 198, 56, -0.35, 'VOLTS / DIV', 11);
    drawBakeliteKnob(ctx, rx - 82, 378, 34, 0.85, 'INTENS', 7);
    drawBakeliteKnob(ctx, rx + 82, 378, 34, -0.45, 'FOCUS', 7);

    // 中部 y=520 对齐信号输出端（93.0s 触发灯 + SIG OUT 标尺，94-95s 波形从此顺势而出）
    ctx.save();
    // 水平输出槽线（极克制，与出框线 H15 y=520 呼应）
    ctx.strokeStyle = 'rgba(88, 255, 154, 0.16)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(1002, 520);
    ctx.lineTo(1360, 520);
    ctx.stroke();
    ctx.setLineDash([]);

    // 触发指示灯座（坐标 (1085, 588)）与 SYNC/OUT 铭刻
    ctx.fillStyle = '#181b19';
    ctx.beginPath(); ctx.arc(1085, 588, 16, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8b928a'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.font = `600 14px ${FONTS.mono}`;
    ctx.fillStyle = 'rgba(218, 224, 214, 0.72)';
    ctx.textAlign = 'center';
    ctx.fillText('TRIG', 1085, 616);

    drawBncJack(ctx, 1235, 588, 'SIG OUT');

    // 右侧微弱刻线边框（止于 y=790，确保右下风格卡区 x>980, y>840 完全干净安静！）
    ctx.strokeStyle = 'rgba(218, 224, 214, 0.18)';
    ctx.lineWidth = 1.4;
    roundRectPath(ctx, 1022, 74, 320, 680, 10);
    ctx.stroke();
    ctx.restore();

    // ---------- 中央 CRT 凹陷边框与墨绿荧光屏 ----------
    // 外层深灰铸铝凸缘
    const bx = CRT.x - 36, by = CRT.y - 36, bw = CRT.w + 72, bh = CRT.h + 72, br = CRT.r + 18;
    ctx.fillStyle = 'rgba(0,0,0,0.58)';
    roundRectPath(ctx, bx + 4, by + 8, bw, bh, br);
    ctx.fill();

    const bezelGrd = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
    bezelGrd.addColorStop(0, '#545954');
    bezelGrd.addColorStop(0.25, '#2a2e2b');
    bezelGrd.addColorStop(0.75, '#191c1a');
    bezelGrd.addColorStop(1, '#3d423e');
    ctx.fillStyle = bezelGrd;
    roundRectPath(ctx, bx, by, bw, bh, br);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 内层黑色橡胶密封圈
    ctx.fillStyle = '#0e120f';
    roundRectPath(ctx, CRT.x - 14, CRT.y - 14, CRT.w + 28, CRT.h + 28, CRT.r + 6);
    ctx.fill();

    // CRT 荧光屏玻璃底色（#04140b 墨绿荧光屏 + 中心极微弱辉光晕）
    ctx.save();
    roundRectPath(ctx, CRT.x, CRT.y, CRT.w, CRT.h, CRT.r);
    ctx.clip();

    const scrGrd = ctx.createRadialGradient(CRT.cx, CRT.cy - 20, 40, CRT.cx, CRT.cy, CRT.w * 0.68);
    scrGrd.addColorStop(0, '#092415');
    scrGrd.addColorStop(0.55, '#04140b');
    scrGrd.addColorStop(1, '#020905');
    ctx.fillStyle = scrGrd;
    ctx.fillRect(CRT.x, CRT.y, CRT.w, CRT.h);

    // 暗绿刻度网格（10×10 主格 + 中心十字细刻度，#1d4a2c）
    const cols = 10, rows = 10;
    const dx = CRT.w / cols, dy = CRT.h / rows;
    ctx.strokeStyle = '#1d4a2c';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let i = 1; i < cols; i++) {
      const gx = CRT.x + i * dx;
      ctx.moveTo(gx, CRT.y);
      ctx.lineTo(gx, CRT.y + CRT.h);
    }
    for (let j = 1; j < rows; j++) {
      const gy = CRT.y + j * dy;
      ctx.moveTo(CRT.x, gy);
      ctx.lineTo(CRT.x + CRT.w, gy);
    }
    ctx.stroke();

    // 中央主坐标轴（稍亮）+ 每格 5 等分细刻度
    ctx.strokeStyle = '#2a683f';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(CRT.cx, CRT.y); ctx.lineTo(CRT.cx, CRT.y + CRT.h);
    ctx.moveTo(CRT.x, CRT.cy); ctx.lineTo(CRT.x + CRT.w, CRT.cy);
    ctx.stroke();

    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 1; i < cols * 5; i++) {
      const tx = CRT.x + (i / (cols * 5)) * CRT.w;
      const tick = i % 5 === 0 ? 10 : 5;
      ctx.moveTo(tx, CRT.cy - tick); ctx.lineTo(tx, CRT.cy + tick);
    }
    for (let j = 1; j < rows * 5; j++) {
      const ty = CRT.y + (j / (rows * 5)) * CRT.h;
      const tick = j % 5 === 0 ? 10 : 5;
      ctx.moveTo(CRT.cx - tick, ty); ctx.lineTo(CRT.cx + tick, ty);
    }
    ctx.stroke();

    // 屏幕边角细微刻度标号
    ctx.font = `500 13px ${FONTS.mono}`;
    ctx.fillStyle = 'rgba(56, 130, 82, 0.65)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('CH-A  2V/DIV', CRT.x + 26, CRT.y + 18);
    ctx.textAlign = 'right';
    ctx.fillText('10ms/DIV', CRT.x + CRT.w - 26, CRT.y + 18);

    // CRT 细扫描线（极淡，保留清晰荧光线）
    ctx.fillStyle = 'rgba(0, 6, 3, 0.22)';
    for (let sy = CRT.y; sy < CRT.y + CRT.h; sy += 4) {
      ctx.fillRect(CRT.x, sy, CRT.w, 1.5);
    }

    // 屏幕内缘球面暗角阴影
    const edgeSh = ctx.createRadialGradient(CRT.cx, CRT.cy, CRT.w * 0.36, CRT.cx, CRT.cy, CRT.w * 0.64);
    edgeSh.addColorStop(0, 'rgba(0,0,0,0)');
    edgeSh.addColorStop(0.8, 'rgba(0,0,0,0.18)');
    edgeSh.addColorStop(1, 'rgba(0,0,0,0.68)');
    ctx.fillStyle = edgeSh;
    ctx.fillRect(CRT.x, CRT.y, CRT.w, CRT.h);

    ctx.restore(); // end CRT clip
    ctx.restore(); // end logical transform
    return cv;
  });
}
