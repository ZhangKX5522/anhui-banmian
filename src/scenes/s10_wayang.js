// s10 爪哇皮影 · Wayang Kulit（全片 59–65s，local 0–6s）。
// 10 Hz 量化皮影与灯影动作（tq = Math.floor(tau * 10) / 10），60fps 镜头与连续面带。
// 暖橙棉布灯幕 + 油灯闪烁 + 左右原创 Gunungan 镂空屏风 + 爪哇雕花皮影甩面师（清晰竹制操纵杆）
// + 2.0 / 2.5 / 3.0 节拍顿杆 + 案板右端合十"拜一拜"的原创皮影小猫 + 深褐镂空透光面带。
import { VIEW, hex, rgba, mix, ribbonPolygon, polyPath, hash2 } from '../kit/kit.js';
import { clamp, smooth, lerp, inv, pulse, BEAT, PANEL } from '../beat/beat.js';
import {
  PAL, LAMP, SCREEN_Y0, SCREEN_H,
  lampGlowColor, screenLayer, gununganSprite, tableSprite, masterPuppetParts, catPuppetParts,
} from './lib/s10_carving.js';

const cShadow = hex(PAL.shadow);
const cHide = hex(PAL.hide);
const cHideWarm = hex(PAL.hideWarm);
const cCore = hex(PAL.core);

// 人物与道具位置（逻辑坐标）
const MASTER = { x: 286, y: 506 }; // 肩部中心（脚落地 y ≈ 878，插进芭蕉干台座）
const TABLE  = { x: 325, y: 675 }; // 案板左上角（板面 y = 723，脚落地 y = 889）
const CAT    = { x: 754, y: 724 }; // 小猫坐在案板右端，面朝左拜面（避开风格卡 x>980,y>840）

// ---------- 2-关节逆运动学 / 关节角度 ----------
function limbPoints(shX, shY, len1, len2, a1, a2) {
  const elX = shX + Math.cos(a1) * len1;
  const elY = shY + Math.sin(a1) * len1;
  const wrX = elX + Math.cos(a1 + a2) * len2;
  const wrY = elY + Math.sin(a1 + a2) * len2;
  return { elX, elY, wrX, wrY, ang1: a1, ang2: a1 + a2 };
}

/**
 * 计算 10 Hz 量化时间 tq 下皮影师的姿态：
 * - 0–2s：操纵杆带动双臂抬起蓄势，迎接 09 格甩过来的面
 * - 2.0 / 2.5 / 3.0：每拍操纵杆顿一下（停住 2 个 10Hz 量化步 = 0.2s），随后脆生生甩动
 * - 4–6s：双臂舒展送面带向右下落出
 */
function masterPoseAt(tq) {
  // 顿杆函数：在拍点 [2.0, 2.2), [2.5, 2.7), [3.0, 3.2) 处停住并给一个干脆的停顿脉冲
  const inHold = (at) => tq >= at - 1e-4 && tq < at + 0.199;
  const hold1 = inHold(2.0), hold2 = inHold(2.5), hold3 = inHold(3.0);
  const holding = hold1 || hold2 || hold3;

  // 把拍点停顿期间的有效运动时间冻结在拍点本身，产生真实皮影的"顿一下"质感
  let tm = tq;
  if (hold1) tm = 2.0;
  else if (hold2) tm = 2.5;
  else if (hold3) tm = 3.0;

  // 躯干微倾（随甩面节奏前后晃动，10Hz 一顿一顿）
  let tilt = lerp(-0.04, 0.05, smooth(inv(0.0, 1.8, tm)));
  if (tm >= 2.0 && tm < 3.4) {
    tilt = 0.05 + 0.05 * Math.sin((tm - 2.0) * Math.PI * 2);
  } else if (tm >= 3.4) {
    tilt = lerp(0.07, 0.02, smooth(inv(3.4, 5.6, tm)));
  }
  const bob = holding ? -5 : Math.sin(tm * 3.1) * 2.5;

  // 前臂（主甩面右手）：从低处优雅抬高 → 2.0 高举顿住 → 2.5 前甩顿住 → 3.0 下压甩出顿住 → 4–6 优雅送面
  let a1F, a2F;
  if (tm < 1.99) {
    const u = smooth(inv(0.0, 1.9, tm));
    a1F = lerp(0.55, -0.78, u);
    a2F = lerp(-0.65, -0.52, u);
  } else if (tm < 2.49) {
    // 2.0 强拍高举顿一下，2.2–2.4 蓄势下摆
    const u = smooth(inv(2.15, 2.48, tm));
    a1F = lerp(-0.88, -0.22, u);
    a2F = lerp(-0.34, -0.78, u);
  } else if (tm < 2.99) {
    // 2.5 拍前甩顿一下，2.7–2.9 回拉
    const u = smooth(inv(2.65, 2.98, tm));
    a1F = lerp(-0.28, -0.62, u);
    a2F = lerp(-0.12, -0.68, u);
  } else if (tm < 3.55) {
    // 3.0 拍有力前下甩顿一下！
    const u = smooth(inv(3.15, 3.55, tm));
    a1F = lerp(0.18, -0.18, u);
    a2F = lerp(-0.26, -0.45, u);
  } else {
    // 4–6s 优雅送出面带
    const u = smooth(inv(3.55, 5.6, tm));
    a1F = lerp(-0.18, 0.24, u);
    a2F = lerp(-0.45, -0.22, u);
  }

  // 后臂（辅助左手，配合作揖/引带动作）
  let a1B, a2B;
  if (tm < 2.0) {
    const u = smooth(inv(0.0, 1.9, tm));
    a1B = lerp(0.95, 0.15, u);
    a2B = lerp(-0.85, -1.05, u);
  } else if (tm < 3.4) {
    const wave = Math.sin((tm - 2.0) * Math.PI * 2);
    a1B = 0.18 + 0.28 * wave;
    a2B = -0.95 - 0.25 * wave;
  } else {
    const u = smooth(inv(3.4, 5.6, tm));
    a1B = lerp(0.12, 0.62, u);
    a2B = lerp(-0.92, -0.58, u);
  }

  return { tilt, bob, a1F, a2F, a1B, a2B, holding, holdBeat: hold1 ? 2.0 : hold2 ? 2.5 : hold3 ? 3.0 : -1 };
}

/** 计算 10Hz 量化时间 tq 下小猫"拜一拜"的角度 */
function catPoseAt(tq) {
  // 2.0、2.5、3.0 随甩面拜三下，4.6 面带飞过头顶时再恭敬拜一下！
  const bow = (at) => {
    const d = tq - at;
    if (d < -0.1 || d > 0.36) return 0;
    if (d < 0.06) return smooth((d + 0.1) / 0.16);
    if (d < 0.18) return 1; // 拜下去顿住 1-2 步！
    return 1 - smooth((d - 0.18) / 0.18);
  };
  const b = Math.max(bow(2.0), bow(2.5), bow(3.0), bow(4.55) * 0.9);
  const idle = Math.sin(tq * 2.2) * 0.03;
  // 身体微前倾 + 前爪上下作揖
  return {
    bodyTilt: -b * 0.14 + idle * 0.5,
    pawAng: 0.18 - b * 0.62 + idle, // 向上举爪再下拜
    bowAmt: b,
  };
}

/** 画皮影竹制操纵杆（gapit / tuding），从手腕自然向下延伸到幕布外 */
function drawBambooRod(ctx, x, y, dxBot, yBot, w = 4.6, highlight = false) {
  ctx.save();
  // 灯光边缘微晕
  ctx.lineCap = 'round';
  ctx.strokeStyle = highlight ? 'rgba(255, 210, 120, 0.38)' : 'rgba(130, 62, 20, 0.30)';
  ctx.lineWidth = w + 3.5;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dxBot, yBot); ctx.stroke();

  // 竹杆本体（略带自然微弯）
  const mx = x + dxBot * 0.52 + (dxBot > 0 ? 5 : -5);
  const my = (y + yBot) * 0.5;
  ctx.strokeStyle = '#1f0d05';
  ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(mx, my, x + dxBot, yBot); ctx.stroke();

  // 竹节（每隔一段一处微小竹节突起）
  ctx.fillStyle = '#38190a';
  for (let k = 1; k <= 3; k++) {
    const u = k * 0.24;
    const bx = (1 - u) * (1 - u) * x + 2 * (1 - u) * u * mx + u * u * (x + dxBot);
    const by = (1 - u) * (1 - u) * y + 2 * (1 - u) * u * my + u * u * yBot;
    ctx.beginPath(); ctx.ellipse(bx, by, w * 0.85, w * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  }

  // 腕部细绳捆绑结
  ctx.fillStyle = '#3a1a0a';
  ctx.beginPath(); ctx.arc(x, y, w * 1.05, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(240, 178, 90, 0.55)';
  ctx.beginPath(); ctx.arc(x, y, w * 0.35, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** 顿杆一瞬间的暖光涟漪（对应甘美兰金属敲击的视觉节奏感） */
function drawRodBeatPulse(ctx, x, y, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.strokeStyle = `rgba(255, 232, 168, ${alpha * 0.65})`;
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(x, y, 16 + (1 - alpha) * 18, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = `rgba(240, 178, 90, ${alpha * 0.4})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(x, y, 28 + (1 - alpha) * 26, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

export default {
  id: 's10_wayang',

  // 镜头按 60fps 流畅运动（段首/段尾 ±0.3s 必为 {zoom:1, cx:500, cy:500}）
  camera(c) {
    const tau = c.local;
    if (tau <= 0.3 || tau >= 5.7) return { zoom: 1, cx: 500, cy: 500 };
    const env = smooth(inv(0.3, 1.1, tau)) * (1 - smooth(inv(4.9, 5.7, tau)));
    const beatKick = 0.008 * (pulse(tau, 2.0, 0.32) + pulse(tau, 2.5, 0.28) + pulse(tau, 3.0, 0.32));
    const zoom = 1 + (0.026 + beatKick) * env;
    const cx = 500 + (-10 * smooth(inv(1.2, 2.5, tau)) + 16 * smooth(inv(3.5, 5.2, tau))) * env;
    const cy = 500 - 12 * env;
    return { zoom, cx, cy };
  },

  draw(g, c) {
    const ctx = g.drawingContext;
    const tau = clamp(c.local, -0.3, 6.3);
    // 10 Hz 量化时间（皮影动作与油灯闪烁一顿一顿）
    const tq = Math.floor(tau * 10) / 10;

    // 1. 静态棉布灯幕底图
    ctx.drawImage(screenLayer(), VIEW.x0, SCREEN_Y0, VIEW.x1 - VIEW.x0, SCREEN_H);

    // 2. 油灯 blencong 暖光晕 + 10Hz 轻微闪烁 + 顿杆节拍微闪
    const stepIdx = Math.round(tq * 10) + 100;
    const poseForGlow = masterPoseAt(tq);
    const beatFlare = poseForGlow.holding ? 0.08 : 0;
    const flick = (hash2(stepIdx, 19, 77) - 0.5) * 0.14 + Math.sin(tq * 7.5) * 0.04 + beatFlare;
    const lampR = 395 * (1 + flick * 0.45);
    ctx.save();
    const lg = ctx.createRadialGradient(LAMP.x, LAMP.y, 12, LAMP.x, LAMP.y, lampR);
    lg.addColorStop(0, `rgba(255, 244, 206, ${0.34 + flick * 0.35})`);
    lg.addColorStop(0.35, `rgba(255, 226, 160, ${0.18 + flick * 0.22})`);
    lg.addColorStop(0.75, `rgba(240, 178, 90, ${0.06 + flick * 0.08})`);
    lg.addColorStop(1, 'rgba(240, 178, 90, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(LAMP.x, LAMP.y, lampR, 0, Math.PI * 2); ctx.fill();

    // 细微漂浮的油灯暖尘（10Hz 量化缓飘）
    for (let i = 0; i < 14; i++) {
      const ang = hash2(i, 3, 10) * Math.PI * 2 + tq * 0.18 * (i % 2 ? 1 : -1);
      const rad = 75 + hash2(i, 7, 10) * 260;
      const dx = LAMP.x + Math.cos(ang) * rad;
      const dy = LAMP.y + Math.sin(ang) * rad * 0.72 - ((tq * (10 + i * 2)) % 80) + 35;
      const a = (0.14 + 0.12 * Math.sin(tq * 3 + i)) * (1 - rad / 380);
      ctx.fillStyle = `rgba(255, 240, 196, ${Math.max(0, a)})`;
      ctx.beginPath(); ctx.arc(dx, dy, 1.8 + (i % 3) * 0.9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // 3. 左右 Gunungan 生命之树镂空屏风（轻微随空气脉动，开场/收场礼仪框景）
    const gun = gununganSprite(1);
    const swayL = Math.sin(tq * 1.1) * 0.012 - 0.06;
    const swayR = -Math.sin(tq * 1.1 + 1.2) * 0.012 + 0.05;
    // 左侧屏风（位于左延展区与左缘）
    ctx.save();
    ctx.translate(-140, 895);
    ctx.rotate(swayL);
    ctx.drawImage(gun, -210, -730, 420, 760);
    ctx.restore();
    // 远左第二层微淡屏风（层次纵深）
    ctx.save();
    ctx.globalAlpha = 0.58;
    ctx.translate(-305, 910);
    ctx.scale(0.84, 0.84);
    ctx.rotate(-0.14);
    ctx.drawImage(gun, -210, -730, 420, 760);
    ctx.restore();
    // 右侧屏风（位于右延展区，偏高且靠右，给风格卡区 x>980,y>840 留安静暗底）
    ctx.save();
    ctx.translate(1260, 895);
    ctx.rotate(swayR);
    ctx.scale(-0.96, 0.96);
    ctx.drawImage(gun, -210, -730, 420, 760);
    ctx.restore();

    // 4. 案板（带镂空花纹与醒面小碗）
    const tbl = tableSprite();
    ctx.drawImage(tbl, TABLE.x, TABLE.y, 520, 220);

    // 5. 拜一拜皮影小猫（坐在案板右端，面朝左望向甩出的面）
    const cat = catPuppetParts();
    const cp = catPoseAt(tq);
    ctx.save();
    ctx.translate(CAT.x, CAT.y);
    // 小猫中心插杆（向下穿过案板插进芭蕉干）
    ctx.strokeStyle = 'rgba(35, 16, 6, 0.72)';
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(4, 175); ctx.stroke();

    ctx.rotate(cp.bodyTilt);
    ctx.drawImage(cat.body.cv, -cat.body.ox, -cat.body.oy, cat.body.W, cat.body.H);
    // 关节前爪（合十作揖）
    const pawPivotX = -18, pawPivotY = -62;
    ctx.save();
    ctx.translate(pawPivotX, pawPivotY);
    ctx.rotate(cp.pawAng);
    ctx.drawImage(cat.paws.cv, -cat.paws.ox, -cat.paws.oy, cat.paws.W, cat.paws.H);
    ctx.restore();
    ctx.restore();

    // 小猫前爪迷你竹制操纵杆（世界坐标算出爪尖位置）
    const cosB = Math.cos(cp.bodyTilt), sinB = Math.sin(cp.bodyTilt);
    const pxLocal = -18 + Math.cos(cp.pawAng) * cat.paws.tipDx - Math.sin(cp.pawAng) * cat.paws.tipDy;
    const pyLocal = -62 + Math.sin(cp.pawAng) * cat.paws.tipDx + Math.cos(cp.pawAng) * cat.paws.tipDy;
    const catPawWX = CAT.x + pxLocal * cosB - pyLocal * sinB;
    const catPawWY = CAT.y + pxLocal * sinB + pyLocal * cosB;
    drawBambooRod(ctx, catPawWX, catPawWY, 18, 1020, 2.8, false);

    // 6. 主角皮影甩面师（后臂 → 躯干头饰；前臂与主操纵杆放在 drawFront 或此处分层）
    const mp = masterPuppetParts();
    const pose = masterPoseAt(tq);
    const mx = MASTER.x, my = MASTER.y + pose.bob;

    // 中轴支撑杆 gapit（穿过身体直插芭蕉干台座）
    ctx.save();
    ctx.strokeStyle = '#1d0b04';
    ctx.lineWidth = 6.2;
    ctx.beginPath(); ctx.moveTo(mx + 4, my - 110); ctx.lineTo(mx + 2, 1020); ctx.stroke();
    ctx.restore();

    // 后臂（左臂，在身体后方）
    const shBX = mx - 18 * Math.cos(pose.tilt) - (-8) * Math.sin(pose.tilt);
    const shBY = my - 18 * Math.sin(pose.tilt) + (-8) * Math.cos(pose.tilt);
    const limbB = limbPoints(shBX, shBY, mp.upperB.len, mp.foreB.len, pose.a1B, pose.a2B);
    drawBambooRod(ctx, limbB.wrX, limbB.wrY, 54, 1025, 4.0, false);

    ctx.save();
    ctx.translate(shBX, shBY); ctx.rotate(limbB.ang1);
    ctx.drawImage(mp.upperB.cv, -mp.upperB.ox, -mp.upperB.oy, mp.upperB.W, mp.upperB.H);
    ctx.restore();
    ctx.save();
    ctx.translate(limbB.elX, limbB.elY); ctx.rotate(limbB.ang2);
    ctx.drawImage(mp.foreB.cv, -mp.foreB.ox, -mp.foreB.oy, mp.foreB.W, mp.foreB.H);
    ctx.restore();

    // 躯干与头饰
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(pose.tilt);
    ctx.drawImage(mp.body.cv, -mp.body.ox, -mp.body.oy, mp.body.W, mp.body.H);
    ctx.restore();
  },

  // 60fps 连续面带：深褐色半透明镂空水牛皮剪影带 + 边缘暖橙灯光晕 + 规则镂空小孔
  drawRibbon(g, rib, c) {
    if (!rib.visible || rib.pts.length < 2) return;
    const ctx = g.drawingContext;
    const pts = rib.pts, n = pts.length, w = rib.w;
    const tau = clamp(c.local, -0.3, 6.3);
    const tq = Math.floor(tau * 10) / 10;
    const stepIdx = Math.round(tq * 10) + 100;
    const flick = (hash2(stepIdx, 19, 77) - 0.5) * 0.14;

    // 1. 边缘灯光晕散（油灯暖光绕射在半透明皮带两侧）
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    polyPath(ctx, pts);
    ctx.strokeStyle = 'rgba(255, 200, 102, 0.28)';
    ctx.lineWidth = w * 1.56;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(158, 78, 28, 0.36)';
    ctx.lineWidth = w * 1.22;
    ctx.stroke();
    ctx.restore();

    // 2. 深褐色水牛皮带本体（略微两端微收，中段饱满）
    const widthAt = (u) => w * (0.86 + 0.14 * Math.sin(Math.PI * u)) * Math.min(1, u * 16 + 0.35, (1 - u) * 16 + 0.35);
    const poly = ribbonPolygon(pts, widthAt);
    ctx.save();
    polyPath(ctx, poly, true);
    ctx.fillStyle = rgba(cShadow, 0.91);
    ctx.fill();
    // 两侧薄皮暖棕描边（皮影半透明感）
    ctx.strokeStyle = rgba(cHideWarm, 0.72);
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // 中脊一道极薄的琥珀透光带
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    polyPath(ctx, pts);
    ctx.strokeStyle = rgba(cHide, 0.36);
    ctx.lineWidth = w * 0.52;
    ctx.stroke();
    ctx.restore();

    // 3. 规则镂空小孔（按距面头的弧长排布，随面带整体自然前进，不滑移）
    const cum = new Float64Array(n);
    for (let i = 1; i < n; i++) {
      cum[i] = cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    }
    const totalL = cum[n - 1];
    const spacing = Math.max(24, w * 0.96);

    ctx.save();
    let segIdx = n - 2;
    let holeIdx = 0;
    for (let sFromHead = spacing * 0.75; sFromHead < totalL - spacing * 0.5; sFromHead += spacing) {
      const targetS = totalL - sFromHead;
      while (segIdx > 0 && cum[segIdx] > targetS) segIdx--;
      const segL = cum[segIdx + 1] - cum[segIdx] || 1;
      const u = clamp((targetS - cum[segIdx]) / segL);
      const a = pts[segIdx], b = pts[segIdx + 1];
      const x = a[0] + (b[0] - a[0]) * u;
      const y = a[1] + (b[1] - a[1]) * u;
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const localW = widthAt(targetS / (totalL || 1));

      // 该处背后的灯幕暖光色（透光极真实）
      const glowC = lampGlowColor(x, y, flick);
      const glowFill = rgba(glowC, 0.94);
      const rimCol = rgba(cHideWarm, 0.85);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      if (holeIdx % 2 === 0) {
        // 交替花样 A：爪哇菱形花孔 + 上下微针孔
        const rx = localW * 0.30, ry = localW * 0.21;
        ctx.beginPath();
        ctx.moveTo(rx, 0); ctx.lineTo(0, ry); ctx.lineTo(-rx, 0); ctx.lineTo(0, -ry);
        ctx.closePath();
        ctx.fillStyle = glowFill; ctx.fill();
        ctx.strokeStyle = rimCol; ctx.lineWidth = 1.2; ctx.stroke();

        // 两侧细小圆针孔
        ctx.fillStyle = rgba(cCore, 0.85);
        ctx.beginPath();
        ctx.arc(0, -localW * 0.34, Math.max(1.3, localW * 0.055), 0, Math.PI * 2);
        ctx.arc(0, localW * 0.34, Math.max(1.3, localW * 0.055), 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 交替花样 B：圆孔三联珠（tatah 传统联珠纹）
        const rMain = Math.max(2.4, localW * 0.145);
        const rSub = Math.max(1.4, localW * 0.072);
        ctx.fillStyle = glowFill;
        ctx.beginPath(); ctx.arc(0, 0, rMain, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = rimCol; ctx.lineWidth = 1.1; ctx.stroke();
        ctx.beginPath();
        ctx.arc(-localW * 0.25, 0, rSub, 0, Math.PI * 2);
        ctx.arc(localW * 0.25, 0, rSub, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      holeIdx++;
    }
    ctx.restore();
  },

  // 前景：主角前臂（右手）+ 清晰竹制主操纵杆 + 顿杆节拍光环
  drawFront(g, c) {
    const ctx = g.drawingContext;
    const tau = clamp(c.local, -0.3, 6.3);
    const tq = Math.floor(tau * 10) / 10;

    const mp = masterPuppetParts();
    const pose = masterPoseAt(tq);
    const mx = MASTER.x, my = MASTER.y + pose.bob;

    const shFX = mx + 24 * Math.cos(pose.tilt) - (-8) * Math.sin(pose.tilt);
    const shFY = my + 24 * Math.sin(pose.tilt) + (-8) * Math.cos(pose.tilt);
    const limbF = limbPoints(shFX, shFY, mp.upperF.len, mp.foreF.len, pose.a1F, pose.a2F);

    // 主甩面竹制操纵杆（清晰可见，斜向下延伸至幕底）
    drawBambooRod(ctx, limbF.wrX, limbF.wrY, 92, 1030, 5.0, pose.holding);

    // 2.0 / 2.5 / 3.0 顿杆瞬间：手腕与杆尖的微弱金属敲击光环（随 10Hz 量化闪现）
    if (pose.holding) {
      const elapsed = Math.max(0, tq - pose.holdBeat);
      const a = 1 - elapsed / 0.22;
      drawRodBeatPulse(ctx, limbF.wrX, limbF.wrY, clamp(a));
    }

    // 前臂上段与小臂+兰花指手
    ctx.save();
    ctx.translate(shFX, shFY); ctx.rotate(limbF.ang1);
    ctx.drawImage(mp.upperF.cv, -mp.upperF.ox, -mp.upperF.oy, mp.upperF.W, mp.upperF.H);
    ctx.restore();

    ctx.save();
    ctx.translate(limbF.elX, limbF.elY); ctx.rotate(limbF.ang2);
    ctx.drawImage(mp.foreF.cv, -mp.foreF.ox, -mp.foreF.oy, mp.foreF.W, mp.foreF.H);
    ctx.restore();

    // 极轻的油灯暖气辉光笼罩前景，让皮偶与灯幕浑然一体
    ctx.save();
    const fg = ctx.createRadialGradient(LAMP.x, LAMP.y, 60, LAMP.x, LAMP.y, 760);
    fg.addColorStop(0, 'rgba(255, 226, 160, 0.06)');
    fg.addColorStop(0.65, 'rgba(240, 178, 90, 0.02)');
    fg.addColorStop(1, 'rgba(42, 20, 8, 0.22)');
    ctx.fillStyle = fg;
    ctx.fillRect(VIEW.x0 - 20, -40, VIEW.x1 - VIEW.x0 + 40, 1080);
    ctx.restore();
  },
};
