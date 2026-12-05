// 02 埃及壁画 · 两位新王国正侧混合姿态人物（男红赭、女金黄，正肩侧腿侧头正眼）
// 动作踩拍：2.0 左人抬臂指「石家庄」；2.5 右人抬臂指「安徽牛肉板面」；
// 3.0 两人僵硬伸颈昂头互看对方牌子（身体与指牌手臂纹丝不动）；3.5 僵硬转回确认自家牌子；4.0 平视互盯。
import { PAL, plasterSpeckTile, getPattern } from './s02_wall.js';
import { inv, easeOut, backOut, clamp } from '../../beat/beat.js';

/** 计算两人动作参数（确定性纯函数） */
export function figurePose(local, isRight) {
  const L = clamp(local, 0, 6);
  // 2.0 左人指牌，2.5 右人指牌（带一点点壁画木偶式的干脆回弹）
  const pointAt = isRight ? 2.5 : 2.0;
  const pointU = backOut(inv(pointAt, pointAt + 0.17, L), 1.35);

  // 头部僵硬切换：只动头颈，绝不动身！
  // 0..pointAt: 0（正视前）
  // pointAt..3.0: 稍微低头看自家牌子（+10°）
  // 3.0..3.5: 僵硬探颈抬颌越过自家牌子看向对方牌子（-19° + 向前伸颈 12）
  // 3.5..4.0: 僵硬转回低头复核自家牌子（+11°）
  // 4.0..6.0: 僵硬抬平，与对方远远死盯（-5° + 伸颈 5）
  const ownLook = easeOut(inv(pointAt, pointAt + 0.12, L), 3);
  const across1 = easeOut(inv(3.0, 3.09, L), 3);
  const backOwn = easeOut(inv(3.5, 3.59, L), 3);
  const finalStare = easeOut(inv(4.0, 4.10, L), 3);

  // 角度（弧度，正值=低头看下方牌子，负值=昂头越过牌子看远处）
  let headTilt = 0;
  headTilt += 0.22 * ownLook;            // +13° 郑重低头看自家牌子
  headTilt += (-0.40 - 0.22) * across1;  // 3.0 → -23° 僵硬抬颌探颈看对方牌子（动作幅度一眼可见）
  headTilt += (0.24 - (-0.40)) * backOwn; // 3.5 → +14° 僵硬转回低头复核自家牌子
  headTilt += (-0.11 - 0.24) * finalStare; // 4.0 → -6° 平视僵硬互盯

  // 颈部水平前探（壁画式僵硬平移感）
  let neckFwd = 0;
  neckFwd += 15 * across1;
  neckFwd += -17 * backOwn;
  neckFwd += 9 * finalStare;

  // 眼珠与眉梢微妙变化（3.0 看对方时眼珠偏内角、眉略挑）
  const lookAcross = across1 - backOwn + 0.75 * finalStare;

  // 0..0.4s 轻柔入定感（极轻微站稳，不打破壁画庄重）
  const settle = easeOut(inv(0, 0.35, L), 2);

  return { pointU, headTilt, neckFwd, lookAcross, settle };
}

function drawUsekhCollar(ctx, cx, cy, rx, ry) {
  // 埃及宽珠串项领（Usekh collar）：红/金/绿/蓝四圈叠弧
  const bands = [
    { s: 1.0, col: PAL.blue },
    { s: 0.80, col: PAL.green },
    { s: 0.60, col: PAL.gold },
    { s: 0.42, col: PAL.red },
  ];
  ctx.save();
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 1.6;
  for (const b of bands) {
    ctx.fillStyle = b.col;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * b.s, ry * b.s, 0, 0.08 * Math.PI, 0.92 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // 外圈水滴珠饰点
  ctx.fillStyle = PAL.gold;
  for (let i = 0; i < 9; i++) {
    const a = (0.14 + (i / 8) * 0.72) * Math.PI;
    const px = cx + Math.cos(a) * (rx * 1.02);
    const py = cy + Math.sin(a) * (ry * 1.02);
    ctx.beginPath();
    ctx.ellipse(px, py, 2.2, 4.2, a - Math.PI / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawEgyptianEye(ctx, ex, ey, lookAcross, isWoman) {
  // 经典埃及正视图大眼（侧脸上的正面眼睛 + 黑色眼线延伸 + 眉弓）
  ctx.save();
  // 眼白（杏仁形）
  ctx.fillStyle = PAL.white;
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(ex - 9.5, ey);
  ctx.quadraticCurveTo(ex, ey - 6.2, ex + 9.5, ey);
  ctx.quadraticCurveTo(ex, ey + 5.2, ex - 9.5, ey);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 黑色眼尾拉长（Kohl eyeliner）
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(ex - 9.5, ey);
  ctx.lineTo(ex - 16.5, ey + 1.4);
  ctx.stroke();

  // 瞳孔（看对方牌子时明显偏向前角）
  const pupilShift = 1.8 + lookAcross * 2.4;
  ctx.fillStyle = PAL.ink;
  ctx.beginPath();
  ctx.arc(ex + pupilShift, ey - 0.2, isWoman ? 3.2 : 3.4, 0, Math.PI * 2);
  ctx.fill();

  // 浓黑弯眉（看对方时微挑，增加一本正经的疑惑感）
  const browLift = lookAcross * 2.2;
  ctx.lineWidth = isWoman ? 2.1 : 2.5;
  ctx.beginPath();
  ctx.moveTo(ex - 15.5, ey - 5.2);
  ctx.quadraticCurveTo(ex - 1, ey - 10.2 - browLift, ex + 10.5, ey - 6.2 - browLift * 0.4);
  ctx.stroke();
  ctx.restore();
}

function drawEgyptianProfileHead(ctx, opts) {
  // 在局部坐标系中画向 +X（右）看的经典新王国侧面头像；原点在颈底 (0, 0)
  const { skin, isWoman, tilt, neckFwd, lookAcross } = opts;
  ctx.save();
  ctx.translate(neckFwd, 0);
  ctx.rotate(tilt);

  ctx.strokeStyle = PAL.ink;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.2;

  // 颈部（拉长优雅的新王国颈线）
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.moveTo(-10, 6);
  ctx.lineTo(-9, -24);
  ctx.lineTo(10, -24);
  ctx.lineTo(12, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 侧面头部轮廓（高额、直鼻、微抿唇、方正下巴）
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.moveTo(-14, -22);
  ctx.lineTo(-18, -56);
  ctx.quadraticCurveTo(-16, -78, 8, -78);
  ctx.quadraticCurveTo(22, -77, 24, -62); // 额头
  ctx.lineTo(31, -46); // 埃及直鼻梁
  ctx.lineTo(24.5, -43); // 鼻底
  ctx.lineTo(26.5, -39); // 上唇
  ctx.lineTo(23.5, -36); // 唇缝
  ctx.lineTo(25.5, -33); // 下唇
  ctx.quadraticCurveTo(24.5, -24, 15, -23); // 下巴
  ctx.lineTo(6, -23);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 嘴角细线
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(23.5, -36);
  ctx.lineTo(17.5, -36);
  ctx.stroke();

  // 正面大眼（置于侧面脸颊上——埃及正侧混合灵魂！）
  drawEgyptianEye(ctx, 13.5, -52.5, lookAcross, isWoman);

  // 黑发假发（Wig）：男性为齐肩斜切条纹假发，女性为披肩长假发 + 额头蓝莲花额带
  ctx.fillStyle = PAL.ink;
  ctx.lineWidth = 2.2;
  if (!isWoman) {
    // 男性新王国经典厚重黑假发（露出一只耳朵）
    ctx.beginPath();
    ctx.moveTo(21, -72);
    ctx.quadraticCurveTo(10, -86, -12, -83);
    ctx.quadraticCurveTo(-30, -78, -32, -46);
    ctx.lineTo(-35, -8);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-4, -36);
    ctx.lineTo(4, -56);
    ctx.quadraticCurveTo(13, -64, 21, -66);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 假发细梳条纹（暗青灰微反光）
    ctx.strokeStyle = 'rgba(226,207,158,0.24)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(-26 + i * 5.2, -74 + i * 2);
      ctx.lineTo(-30 + i * 4.5, -10);
      ctx.stroke();
    }
    // 金色额箍（Fillet）
    ctx.strokeStyle = PAL.gold;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-29, -63);
    ctx.quadraticCurveTo(-4, -69, 20, -67);
    ctx.stroke();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 露出的耳廓
    ctx.fillStyle = skin;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(-2, -44, 4.5, 7, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // 女性长披肩三股黑假发（一缕垂胸前，大束垂背后）
    ctx.beginPath();
    ctx.moveTo(22, -71);
    ctx.quadraticCurveTo(10, -87, -14, -84);
    ctx.quadraticCurveTo(-34, -78, -36, -34);
    ctx.lineTo(-34, 42);
    ctx.lineTo(-10, 42);
    ctx.lineTo(-10, -28);
    ctx.lineTo(0, -48);
    ctx.quadraticCurveTo(11, -63, 22, -65);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 垂于前肩的一小缕发辫
    ctx.beginPath();
    ctx.moveTo(0, -44);
    ctx.lineTo(10, -42);
    ctx.lineTo(11, 18);
    ctx.lineTo(0, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 发丝纹理
    ctx.strokeStyle = 'rgba(226,207,158,0.22)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(-30 + i * 4, -68);
      ctx.lineTo(-30 + i * 4, 38);
      ctx.stroke();
    }

    // 额间彩珠花冠带 + 垂额蓝莲花苞（绝美新王国女贵族标志！）
    ctx.strokeStyle = PAL.gold;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(-32, -64);
    ctx.quadraticCurveTo(-4, -71, 21, -67);
    ctx.stroke();
    // 莲花花冠垂落额前
    ctx.fillStyle = PAL.blue;
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(21, -67);
    ctx.lineTo(35, -63);
    ctx.lineTo(29, -57);
    ctx.lineTo(34, -52);
    ctx.lineTo(19, -59);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 额顶小香膏锥（墓室宴会壁画经典细节）
    ctx.fillStyle = PAL.cream;
    ctx.beginPath();
    ctx.moveTo(-14, -82);
    ctx.quadraticCurveTo(-4, -104, 6, -82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PAL.gold;
    ctx.fillRect(-14, -85, 20, 4);
    ctx.strokeRect(-14, -85, 20, 4);

    // 金色大圆耳环
    ctx.fillStyle = PAL.gold;
    ctx.beginPath();
    ctx.arc(-1, -40, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawPointingArm(ctx, sx, sy, skin, pointU, targetX, targetY) {
  // 手臂从肩部 (sx, sy) 出发：静止时自然垂曲持礼，pointU=1 时僵直抬起伸食指直指目标牌子
  const restElbow = [sx + 18, sy + 56];
  const restHand = [sx + 48, sy + 44];

  const dx = targetX - sx, dy = targetY - sy;
  const dist = Math.hypot(dx, dy) || 1;
  const armLen = Math.min(118, dist * 0.88);
  const ux = dx / dist, uy = dy / dist;
  const pElbow = [sx + ux * armLen * 0.48, sy + uy * armLen * 0.48 + 3];
  const pHand = [sx + ux * armLen, sy + uy * armLen];

  const ex = restElbow[0] + (pElbow[0] - restElbow[0]) * pointU;
  const ey = restElbow[1] + (pElbow[1] - restElbow[1]) * pointU;
  const hx = restHand[0] + (pHand[0] - restHand[0]) * pointU;
  const hy = restHand[1] + (pHand[1] - restHand[1]) * pointU;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 先画黑轮廓粗底，再填肤色，形成地道壁画双黑边手臂
  const armPath = () => {
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.lineTo(hx, hy);
  };
  armPath();
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 17.5;
  ctx.stroke();
  armPath();
  ctx.strokeStyle = skin;
  ctx.lineWidth = 13.0;
  ctx.stroke();

  // 金蓝腕镯
  const ang = Math.atan2(hy - ey, hx - ex);
  ctx.save();
  ctx.translate(hx - Math.cos(ang) * 9, hy - Math.sin(ang) * 9);
  ctx.rotate(ang);
  ctx.fillStyle = PAL.gold;
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 1.6;
  ctx.fillRect(-4, -7.5, 8, 15);
  ctx.strokeRect(-4, -7.5, 8, 15);
  ctx.fillStyle = PAL.blue;
  ctx.fillRect(-1.5, -7.5, 3, 15);
  ctx.restore();

  // 埃及修长侧面手掌 + 伸直指牌的食指
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ang);
  ctx.fillStyle = skin;
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-2, -5.5);
  ctx.lineTo(12, -5.5);
  // 伸直的长食指
  ctx.lineTo(27, -4.0);
  ctx.quadraticCurveTo(30, -1.5, 27, 0.8);
  ctx.lineTo(12, 1.2);
  // 蜷曲余指与拇指
  ctx.quadraticCurveTo(14, 6.5, 7, 7.2);
  ctx.lineTo(-2, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/** 绘制左侧新王国男性壁画人物（站立在 x=142, 地平线 y=550，面向右） */
export function drawLeftMan(ctx, local) {
  const pose = figurePose(local, false);
  const cx = 142, gy = 550;
  const skin = PAL.red;

  ctx.save();
  ctx.translate(cx, gy);
  ctx.strokeStyle = PAL.ink;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.2;

  // 1) 后腿与前腿（侧面跨步，双足平踏地平线）
  // 后腿
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.moveTo(-16, -135);
  ctx.lineTo(-42, -52);
  ctx.lineTo(-48, -12);
  ctx.lineTo(-26, -12);
  ctx.lineTo(-20, -48);
  ctx.lineTo(4, -135);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // 后足
  ctx.beginPath();
  ctx.moveTo(-48, -14); ctx.lineTo(-48, 0); ctx.lineTo(-8, 0);
  ctx.quadraticCurveTo(-8, -8, -26, -12); ctx.closePath();
  ctx.fill(); ctx.stroke();

  // 前腿
  ctx.beginPath();
  ctx.moveTo(4, -135);
  ctx.lineTo(26, -54);
  ctx.lineTo(22, -12);
  ctx.lineTo(42, -12);
  ctx.lineTo(48, -56);
  ctx.lineTo(26, -135);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // 前足
  ctx.beginPath();
  ctx.moveTo(22, -14); ctx.lineTo(22, 0); ctx.lineTo(66, 0);
  ctx.quadraticCurveTo(64, -8, 42, -12); ctx.closePath();
  ctx.fill(); ctx.stroke();

  // 脚踝金镯
  for (const ax of [-37, 32]) {
    ctx.fillStyle = PAL.gold;
    ctx.fillRect(ax - 11, -18, 22, 6);
    ctx.strokeRect(ax - 11, -18, 22, 6);
  }

  // 2) 后臂（自然垂于体后，手握一小卷纸莎草/短权杖，保持稳重）
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-36, -242); ctx.lineTo(-48, -186); ctx.lineTo(-34, -138);
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 17; ctx.stroke();
  ctx.strokeStyle = skin; ctx.lineWidth = 12.5; ctx.stroke();
  // 手握白色纸莎草卷
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2;
  ctx.fillStyle = PAL.white;
  ctx.save();
  ctx.translate(-34, -138); ctx.rotate(0.25);
  ctx.fillRect(-15, -5, 30, 10); ctx.strokeRect(-15, -5, 30, 10);
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.ellipse(0, 0, 7, 6.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();

  // 3) 躯干（正面宽肩倒梯形 → 侧面窄腰）
  ctx.fillStyle = skin;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(-40, -248);
  ctx.quadraticCurveTo(0, -256, 40, -248); // 正面宽肩
  ctx.lineTo(36, -214);
  ctx.lineTo(20, -166); // 窄腰
  ctx.lineTo(-18, -166);
  ctx.lineTo(-34, -214);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // 4) 白色褶皱亚麻短裙（Shendyt kilt + 经典三角形前片 + 蓝金彩腰带）
  ctx.fillStyle = PAL.white;
  ctx.beginPath();
  ctx.moveTo(-22, -168);
  ctx.lineTo(24, -168);
  ctx.lineTo(44, -92);
  ctx.lineTo(-34, -92);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // 三角挺括前裙片
  ctx.fillStyle = PAL.cream;
  ctx.beginPath();
  ctx.moveTo(4, -162);
  ctx.lineTo(24, -162);
  ctx.lineTo(54, -92);
  ctx.lineTo(14, -92);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // 精细裙褶线
  ctx.strokeStyle = 'rgba(29,27,34,0.34)';
  ctx.lineWidth = 1.2;
  for (let px = -24; px <= 40; px += 8) {
    ctx.beginPath();
    ctx.moveTo(px * 0.55, -160);
    ctx.lineTo(px, -93);
    ctx.stroke();
  }
  // 彩织腰带与垂带
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2;
  ctx.fillStyle = PAL.gold;
  ctx.fillRect(-23, -172, 48, 12);
  ctx.strokeRect(-23, -172, 48, 12);
  ctx.fillStyle = PAL.blue;
  ctx.fillRect(-23, -169, 48, 5);
  // 中央垂带（青金+红+金）
  ctx.fillStyle = PAL.blue;
  ctx.fillRect(-3, -160, 12, 68);
  ctx.strokeRect(-3, -160, 12, 68);
  ctx.fillStyle = PAL.gold;
  ctx.fillRect(1, -160, 4, 68);

  // 5) 宽珠串项领
  drawUsekhCollar(ctx, 0, -246, 36, 26);

  // 6) 侧面头与僵硬转动动画（原点在颈底 (0, -252)）
  ctx.save();
  ctx.translate(0, -252);
  drawEgyptianProfileHead(ctx, {
    skin,
    isWoman: false,
    tilt: pose.headTilt,
    neckFwd: pose.neckFwd,
    lookAcross: pose.lookAcross,
  });
  ctx.restore();

  // 7) 前臂：2.0 僵硬抬起直指「石家庄」石碑 (相对坐标 x=282-142=140, y=346-550=-204)
  drawPointingArm(ctx, 32, -238, skin, pose.pointU, 134, -206);

  ctx.restore();
}

/** 绘制右侧新王国女性壁画人物（站立在 x=858, 地平线 y=550，面向左） */
export function drawRightWoman(ctx, local) {
  const pose = figurePose(local, true);
  const cx = 858, gy = 550;
  const skin = PAL.gold;

  ctx.save();
  ctx.translate(cx, gy);
  ctx.scale(-1, 1); // 镜像面向左，内部几何沿 +X（指向中央「安徽牛肉板面」）
  ctx.strokeStyle = PAL.ink;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.2;

  // 1) 双足与脚踝（新王国女性双足较拢，轻迈一小步）
  ctx.fillStyle = skin;
  // 后足
  ctx.beginPath();
  ctx.moveTo(-24, -36); ctx.lineTo(-24, 0); ctx.lineTo(14, 0);
  ctx.quadraticCurveTo(12, -8, -6, -12); ctx.lineTo(-6, -36);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // 前足
  ctx.beginPath();
  ctx.moveTo(4, -36); ctx.lineTo(4, 0); ctx.lineTo(44, 0);
  ctx.quadraticCurveTo(42, -8, 22, -12); ctx.lineTo(22, -36);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // 金蓝脚镯
  for (const ax of [-15, 13]) {
    ctx.fillStyle = PAL.blue;
    ctx.fillRect(ax - 9, -20, 18, 6);
    ctx.strokeRect(ax - 9, -20, 18, 6);
  }

  // 2) 后臂（自然轻垂，手拈一朵蓝莲花）
  ctx.beginPath();
  ctx.moveTo(-30, -236); ctx.lineTo(-42, -182); ctx.lineTo(-32, -132);
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 15; ctx.stroke();
  ctx.strokeStyle = skin; ctx.lineWidth = 10.5; ctx.stroke();
  // 手中莲花茎与花
  ctx.strokeStyle = PAL.green; ctx.lineWidth = 2.8;
  ctx.beginPath(); ctx.moveTo(-32, -132); ctx.quadraticCurveTo(-48, -110, -44, -92); ctx.stroke();
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.6;
  ctx.fillStyle = PAL.blue;
  ctx.beginPath();
  ctx.moveTo(-44, -92); ctx.lineTo(-54, -76); ctx.lineTo(-44, -82); ctx.lineTo(-34, -76); ctx.closePath();
  ctx.fill(); ctx.stroke();

  // 3) 躯干肩背（金黄肤色）
  ctx.fillStyle = skin;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-34, -242);
  ctx.quadraticCurveTo(0, -250, 34, -242);
  ctx.lineTo(28, -208);
  ctx.lineTo(-26, -208);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // 4) 修身白色亚麻长裙（Kalasiris 紧身细褶长裙 + 红腰带 + 彩织裙摆边）
  ctx.fillStyle = PAL.white;
  ctx.beginPath();
  ctx.moveTo(-24, -214);
  ctx.lineTo(24, -214);
  ctx.lineTo(18, -168); // 细腰
  ctx.quadraticCurveTo(26, -130, 26, -28);
  ctx.lineTo(-26, -28);
  ctx.quadraticCurveTo(-26, -130, -18, -168);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // 细亚麻竖褶
  ctx.strokeStyle = 'rgba(29,27,34,0.25)';
  ctx.lineWidth = 1.1;
  for (let px = -18; px <= 18; px += 6) {
    ctx.beginPath();
    ctx.moveTo(px * 0.8, -210);
    ctx.lineTo(px * 1.1, -38);
    ctx.stroke();
  }
  // 红色织带与飘带
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 1.8;
  ctx.fillStyle = PAL.red;
  ctx.fillRect(-19, -175, 38, 9);
  ctx.strokeRect(-19, -175, 38, 9);
  ctx.beginPath();
  ctx.moveTo(4, -166); ctx.lineTo(14, -166); ctx.lineTo(18, -106); ctx.lineTo(8, -106); ctx.closePath();
  ctx.fill(); ctx.stroke();

  // 裙摆彩织边（蓝/绿/金几何条）
  ctx.fillStyle = PAL.green;
  ctx.fillRect(-26, -40, 52, 6); ctx.strokeRect(-26, -40, 52, 6);
  ctx.fillStyle = PAL.blue;
  ctx.fillRect(-26, -34, 52, 6); ctx.strokeRect(-26, -34, 52, 6);

  // 5) 宽珠串项领
  drawUsekhCollar(ctx, 0, -240, 32, 24);

  // 6) 侧面头与僵硬转动动画（原点在颈底 (0, -246)）
  ctx.save();
  ctx.translate(0, -246);
  drawEgyptianProfileHead(ctx, {
    skin,
    isWoman: true,
    tilt: pose.headTilt,
    neckFwd: pose.neckFwd,
    lookAcross: pose.lookAcross,
  });
  ctx.restore();

  // 7) 前臂：2.5 僵硬抬起直指「安徽牛肉板面」店招 (镜像后相对坐标 x=858-738=120, y=346-550=-204)
  drawPointingArm(ctx, 27, -234, skin, pose.pointU, 126, -204);

  ctx.restore();
}
