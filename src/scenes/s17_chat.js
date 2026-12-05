// 17 · 早期聊天窗口 · Early Web Chat（101–107 s，local 0–6）
// 1990s 末–2000s 虚构经典桌面与 3D 斜边灰窗，全部界面/图标/头像/表情 100% 原创；
// 动图、输入光标与状态点按 8 Hz 量化，窗口与窗外柔和蒸汽按 60fps 平滑运行。
import { ctext, FONTS, polyPath, ribbonPolygon, hash2 } from '../kit/kit.js';
import { clamp, smooth, easeOut, easeInOut, nudgeZoom, inv } from '../beat/beat.js';
import {
  CHAT_PAL, bevelRaised, bevelSunken,
  getDesktopWallpaper, getDesktopIcon, getAvatarSprite,
  getEmojiThumbsUp, getEmojiDrool, getBanmianGifFrame,
  getHandoffBowlSprite, GIF_W, GIF_H,
} from './lib/s17_chat_lib.js';

// 聊天主窗口静止坐标（留足顶部 y∈[0,166] 给蒸汽升入真实空间，留足右下避让风格卡）
const WX = 116, WY = 166, WW = 768, WH = 720;

// 绘制经典桌面像素图标 + 白字黑影标签
function drawDesktopIcon(g, kind, label, x, y) {
  const ctx = g.drawingContext;
  const sp = getDesktopIcon(kind);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sp, Math.round(x), Math.round(y), 48, 48);
  ctx.restore();
  ctext(g, label, x + 24, y + 66, {
    size: 16, align: 'center', font: FONTS.hei, color: '#ffffff',
    shadow: 'rgba(0,0,0,0.85)', shadowBlur: 2,
  });
}

// 绘制底部经典 3D 灰色任务栏（铺满含左右延展区，右下角保持安静以衬托风格卡）
function drawTaskbar(g, winOpen) {
  const ctx = g.drawingContext;
  const ty = 950, th = 56;
  ctx.fillStyle = CHAT_PAL.face;
  ctx.fillRect(-450, ty, 1900, th);
  ctx.fillStyle = CHAT_PAL.hi;
  ctx.fillRect(-450, ty, 1900, 2);
  ctx.fillStyle = CHAT_PAL.light;
  ctx.fillRect(-450, ty + 2, 1900, 1);

  // 左下原创 3D「开始/菜单」按钮（无真实系统徽标）
  bevelRaised(ctx, -368, ty + 7, 112, 36);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(getDesktopIcon('chatapp'), -358, ty + 13, 24, 24);
  ctx.restore();
  ctext(g, '菜单', -326, ty + 31, { size: 18, weight: 'bold', font: FONTS.hei, color: CHAT_PAL.text });

  // 分隔竖线
  ctx.fillStyle = CHAT_PAL.shadow;
  ctx.fillRect(-246, ty + 9, 2, 32);
  ctx.fillStyle = CHAT_PAL.hi;
  ctx.fillRect(-244, ty + 9, 2, 32);

  // 已打开的「午饭群（3）」活动标签
  if (winOpen > 0.2) {
    bevelSunken(ctx, -234, ty + 7, 224, 36, '#d6d6d6');
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(getDesktopIcon('chatapp'), -224, ty + 13, 24, 24);
    ctx.restore();
    ctext(g, '午饭群（3）', -192, ty + 31, { size: 17, weight: 'bold', font: FONTS.hei, color: CHAT_PAL.text });
  }
}

// 聊天记录面板内消息绘制
function drawMessages(g, local, frame8) {
  const ctx = g.drawingContext;
  const tx = WX + 14, ty = WY + 76, tw = 532, th = 486;

  ctx.save();
  ctx.beginPath();
  ctx.rect(tx + 2, ty + 2, tw - 4, th - 4);
  ctx.clip();

  // 0.0–0.95s 的承接碗由 drawChatWindow 外层稳态绘制，避免随窗口缩放跳变

  // 消息 1（1.0s）：老张「中午吃啥？」
  if (local >= 1.0) {
    const p = easeOut(inv(1.0, 1.18, local), 3);
    const y0 = 252 + (1 - p) * 14;
    ctx.save();
    ctx.globalAlpha = p;
    // 头像
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(getAvatarSprite('laozhang'), tx + 14, y0 + 4, 38, 38);
    ctx.strokeStyle = '#808080'; ctx.lineWidth = 1;
    ctx.strokeRect(tx + 14.5, y0 + 4.5, 37, 37);
    // 昵称与时间
    ctext(g, '老张  11:58:04', tx + 62, y0 + 16, { size: 15, font: FONTS.hei, color: '#2b4f8a', weight: 'bold' });
    // 消息气泡
    const bx = tx + 62, by = y0 + 23, bw = 162, bh = 38;
    ctx.fillStyle = CHAT_PAL.bubbleOther;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = CHAT_PAL.bubbleBorder;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    ctext(g, '中午吃啥？', bx + 16, by + 26, { size: 22, font: FONTS.hei, color: CHAT_PAL.text, weight: '500' });
    ctx.restore();
  }

  // 2.0–2.49s：小王「正在输入…」占位气泡
  if (local >= 2.0 && local < 2.5) {
    const p = easeOut(inv(2.0, 2.16, local), 2);
    const y0 = 326 + (1 - p) * 10;
    const dots = '.'.repeat((frame8 % 3) + 1);
    ctx.save();
    ctx.globalAlpha = p;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(getAvatarSprite('xiaowang'), tx + 14, y0 + 4, 38, 38);
    ctx.strokeStyle = '#808080'; ctx.lineWidth = 1;
    ctx.strokeRect(tx + 14.5, y0 + 4.5, 37, 37);
    ctext(g, '小王  正在输入' + dots, tx + 62, y0 + 16, { size: 15, font: FONTS.hei, color: '#9c4c1c', weight: 'bold' });
    const bx = tx + 62, by = y0 + 23, bw = 112, bh = 32;
    ctx.fillStyle = '#f7f7f7';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#b0b0b8';
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    ctx.setLineDash([]);
    // 3 个 8Hz 跳动小圆点
    for (let i = 0; i < 3; i++) {
      const active = (frame8 % 4) === i;
      ctx.fillStyle = active ? '#2d5ea8' : '#9aa4b5';
      ctx.fillRect(bx + 26 + i * 24, by + (active ? 10 : 14), 8, 8);
    }
    ctx.restore();
  }

  // 消息 2（2.5s）：小王直接发来带 Bayer 抖动的 8Hz 冒热气板面动图！
  if (local >= 2.5) {
    const p = easeOut(inv(2.5, 2.68, local), 3);
    const y0 = 324 + (1 - p) * 14;
    ctx.save();
    ctx.globalAlpha = p;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(getAvatarSprite('xiaowang'), tx + 14, y0 + 4, 38, 38);
    ctx.strokeStyle = '#808080'; ctx.lineWidth = 1;
    ctx.strokeRect(tx + 14.5, y0 + 4.5, 37, 37);
    ctext(g, '小王  11:58:07', tx + 62, y0 + 16, { size: 15, font: FONTS.hei, color: '#9c4c1c', weight: 'bold' });

    // 动图消息框
    const bx = tx + 62, by = y0 + 22;
    const gw = GIF_W * 2, gh = GIF_H * 2; // 244 × 176 逻辑单位（整倍 2× 放大无糊边！）
    ctx.fillStyle = CHAT_PAL.bubbleOther;
    ctx.fillRect(bx - 5, by - 5, gw + 10, gh + 10);
    ctx.strokeStyle = CHAT_PAL.bubbleBorder;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx - 4.5, by - 4.5, gw + 9, gh + 9);

    const gifFrame = getBanmianGifFrame(frame8);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(gifFrame, Math.round(bx), Math.round(by), gw, gh);
    ctx.restore();
  }

  // 消息 3（3.0s）：老张回复原创像素表情（竖大拇指像素手）
  if (local >= 3.0) {
    const p = easeOut(inv(3.0, 3.18, local), 3);
    const y0 = 544 + (1 - p) * 14;
    ctx.save();
    ctx.globalAlpha = p;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(getAvatarSprite('laozhang'), tx + 14, y0 + 4, 38, 38);
    ctx.strokeStyle = '#808080'; ctx.lineWidth = 1;
    ctx.strokeRect(tx + 14.5, y0 + 4.5, 37, 37);
    ctext(g, '老张  11:58:09', tx + 62, y0 + 16, { size: 15, font: FONTS.hei, color: '#2b4f8a', weight: 'bold' });

    const bx = tx + 62, by = y0 + 22, bw = 152, bh = 54;
    ctx.fillStyle = CHAT_PAL.bubbleOther;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = CHAT_PAL.bubbleBorder;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(getEmojiThumbsUp(frame8), bx + 10, by + 5, 44, 44);
    ctext(g, '安排！', bx + 64, by + 35, { size: 22, font: FONTS.hei, color: CHAT_PAL.text, weight: '500' });
    ctx.restore();
  }

  // 消息 4（3.5s）：我（右侧绿色气泡 #b5e7a0）回复原创像素表情（流口水小圆脸）
  if (local >= 3.5) {
    const p = easeOut(inv(3.5, 3.68, local), 3);
    const y0 = 630 + (1 - p) * 14;
    ctx.save();
    ctx.globalAlpha = p;
    const avX = tx + tw - 54;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(getAvatarSprite('me'), avX, y0 + 4, 38, 38);
    ctx.strokeStyle = '#808080'; ctx.lineWidth = 1;
    ctx.strokeRect(avX + 0.5, y0 + 4.5, 37, 37);
    ctext(g, '11:58:11  我', avX - 10, y0 + 16, { size: 15, align: 'right', font: FONTS.hei, color: '#266b38', weight: 'bold' });

    const bw = 186, bh = 54;
    const bx = avX - 10 - bw, by = y0 + 22;
    ctx.fillStyle = CHAT_PAL.bubbleSelf;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = CHAT_PAL.bubbleSelfBorder;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(getEmojiDrool(frame8), bx + 12, by + 5, 44, 44);
    ctext(g, '加个蛋！', bx + 64, by + 35, { size: 22, font: FONTS.hei, color: CHAT_PAL.text, weight: '500' });
    ctx.restore();
  }

  ctx.restore();
}

// 绘制完整经典 3D 聊天窗口
function drawChatWindow(g, local, frame8) {
  const ctx = g.drawingContext;

  // 0.0–0.65s：窗口按 60fps 平滑弹出（0-0.2s 经典虚线框放大 + 0.16-0.65s 实体窗展开）
  const openU = easeOut(inv(0.14, 0.62, local), 3);

  // 经典 90s 虚线缩放预告框（0.0–0.28s）
  if (local < 0.28) {
    const wu = easeOut(inv(0.0, 0.24, local), 2);
    const rx = 500 + (WX - 500) * wu;
    const ry = 528 + (WY - 528) * wu;
    const rw = 200 + (WW - 200) * wu;
    const rh = 140 + (WH - 140) * wu;
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.restore();
  }

  if (openU <= 0.01) {
    // 窗口尚未实体化时，单独显示承接 16 格的缩小像素碗（精确对接 H16，scale=0.68 → 218×152）
    const bowlSp = getHandoffBowlSprite(frame8);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bowlSp, 500 - 109, 528 - 76, 218, 152);
    ctx.restore();
    return;
  }

  ctx.save();
  // 围绕碗中心 (500, 528) 平滑缩放到位
  const sc = 0.32 + 0.68 * openU;
  const ox = 500 + (WX + WW / 2 - 500) * openU;
  const oy = 528 + (WY + WH / 2 - 528) * openU;
  ctx.translate(ox, oy);
  ctx.scale(sc, sc);
  ctx.translate(-(WX + WW / 2), -(WY + WH / 2));

  // 窗口柔和投影
  ctx.fillStyle = 'rgba(10,20,38,0.34)';
  ctx.fillRect(WX + 8, WY + 8, WW, WH);

  // 1. 经典 3D 斜边主灰窗外框
  bevelRaised(ctx, WX, WY, WW, WH);

  // 2. 深蓝渐变标题栏「午饭群（3）」
  const tbx = WX + 5, tby = WY + 5, tbw = WW - 10, tbh = 36;
  const tGrd = ctx.createLinearGradient(tbx, tby, tbx + tbw, tby);
  tGrd.addColorStop(0, CHAT_PAL.titleL);
  tGrd.addColorStop(0.6, CHAT_PAL.titleM);
  tGrd.addColorStop(1, CHAT_PAL.titleR);
  ctx.fillStyle = tGrd;
  ctx.fillRect(tbx, tby, tbw, tbh);

  // 标题栏左原创图标 + 标题字
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(getDesktopIcon('chatapp'), tbx + 8, tby + 6, 24, 24);
  ctx.restore();
  ctext(g, '午饭群（3）', tbx + 40, tby + 25, { size: 20, weight: 'bold', font: FONTS.hei, color: '#ffffff' });

  // 标题栏右三个 3D 按钮（最小化 / 最大化 / 关闭）
  const btnLabels = ['_', '□', '×'];
  for (let i = 0; i < 3; i++) {
    const bx = tbx + tbw - 86 + i * 28, by = tby + 6;
    bevelRaised(ctx, bx, by, 24, 24);
    ctext(g, btnLabels[i], bx + 12, by + (i === 0 ? 16 : 18), {
      size: i === 2 ? 17 : 15, align: 'center', weight: 'bold', font: FONTS.mono, color: CHAT_PAL.text,
    });
  }

  // 3. 菜单栏
  const mby = WY + 45;
  ctext(g, '聊天(C)     表情(E)     图片(I)     记录(H)', WX + 16, mby + 19, {
    size: 15, font: FONTS.hei, color: CHAT_PAL.text,
  });
  ctx.fillStyle = CHAT_PAL.shadow;
  ctx.fillRect(WX + 8, mby + 26, WW - 16, 1);
  ctx.fillStyle = CHAT_PAL.hi;
  ctx.fillRect(WX + 8, mby + 27, WW - 16, 1);

  // 4. 左侧聊天消息区（白色 3D 凹陷框 + 经典滚动条）
  const msgX = WX + 12, msgY = WY + 76, msgW = 556, msgH = 486;
  bevelSunken(ctx, msgX, msgY, msgW, msgH, CHAT_PAL.bubbleW);

  // 右侧经典 3D 滚动条
  const sbx = msgX + msgW - 22, sby = msgY + 2, sbw = 20, sbh = msgH - 4;
  ctx.fillStyle = '#dcdcdc';
  ctx.fillRect(sbx, sby, sbw, sbh);
  // 上下箭头按钮
  bevelRaised(ctx, sbx, sby, sbw, 20);
  bevelRaised(ctx, sbx, sby + sbh - 20, sbw, 20);
  ctx.fillStyle = CHAT_PAL.text;
  ctx.beginPath(); ctx.moveTo(sbx + 10, sby + 6); ctx.lineTo(sbx + 5, sby + 13); ctx.lineTo(sbx + 15, sby + 13); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(sbx + 10, sby + sbh - 6); ctx.lineTo(sbx + 5, sby + sbh - 13); ctx.lineTo(sbx + 15, sby + sbh - 13); ctx.closePath(); ctx.fill();
  // 随消息增多平滑下移的滚动条滑块
  const scrollP = smooth(inv(1.0, 3.6, local));
  const thumbH = 120;
  const thumbY = sby + 22 + scrollP * (sbh - 44 - thumbH);
  bevelRaised(ctx, sbx, thumbY, sbw, thumbH);

  // 绘制聊天消息内容
  drawMessages(g, local, frame8);

  // 5. 右侧群成员栏（凹陷浅灰面板）
  const memX = WX + 578, memY = WY + 76, memW = 178, memH = 486;
  bevelSunken(ctx, memX, memY, memW, memH, '#f5f7fb');
  ctx.fillStyle = '#d4dfee';
  ctx.fillRect(memX + 3, memY + 3, memW - 6, 28);
  ctext(g, '群成员 (3/3)', memX + 12, memY + 22, { size: 15, weight: 'bold', font: FONTS.hei, color: CHAT_PAL.titleL });

  const members = [
    { id: 'laozhang', name: '老张', status: '在线' },
    { id: 'xiaowang', name: '小王', status: (local >= 2.0 && local < 2.5) ? '输入中…' : '在线' },
    { id: 'me', name: '我', status: '在线' },
  ];
  members.forEach((m, i) => {
    const my = memY + 42 + i * 54;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(getAvatarSprite(m.id), memX + 12, my, 34, 34);
    ctx.restore();
    ctx.strokeStyle = '#808080'; ctx.lineWidth = 1;
    ctx.strokeRect(memX + 12.5, my + 0.5, 33, 33);
    // 在线绿点
    ctx.fillStyle = (local >= 2.0 && local < 2.5 && m.id === 'xiaowang') ? '#f28530' : '#3fae5a';
    ctx.fillRect(memX + 40, my + 27, 8, 8);
    ctx.strokeStyle = '#ffffff';
    ctx.strokeRect(memX + 40.5, my + 27.5, 7, 7);

    ctext(g, m.name, memX + 56, my + 16, { size: 16, weight: 'bold', font: FONTS.hei, color: CHAT_PAL.text });
    ctext(g, m.status, memX + 56, my + 33, {
      size: 13, font: FONTS.hei, color: m.status === '在线' ? '#4a7a4a' : '#c85a1c',
    });
  });

  // 群成员栏下部：群公告小便签
  const noteY = memY + 224;
  ctx.fillStyle = '#d4dfee';
  ctx.fillRect(memX + 3, noteY, memW - 6, 26);
  ctext(g, '群公告', memX + 12, noteY + 18, { size: 14, weight: 'bold', font: FONTS.hei, color: CHAT_PAL.titleL });
  ctx.fillStyle = '#fffce6';
  ctx.fillRect(memX + 10, noteY + 34, memW - 20, 126);
  ctx.strokeStyle = '#d6c89a';
  ctx.strokeRect(memX + 10.5, noteY + 34.5, memW - 21, 125);
  ctext(g, '十二点准时出发！', memX + 18, noteY + 62, { size: 15, font: FONTS.hei, color: '#3b2e1a', weight: 'bold' });
  ctext(g, '路口老店牛肉板面', memX + 18, noteY + 90, { size: 14, font: FONTS.hei, color: '#5c4b32' });
  ctext(g, '宽面 · 红汤 · 加蛋', memX + 18, noteY + 114, { size: 14, font: FONTS.hei, color: '#a83424' });

  // 6. 中间小工具条
  const barY = WY + 568;
  const tools = ['A', '☺', '图', '截'];
  tools.forEach((t, i) => {
    bevelRaised(ctx, WX + 12 + i * 38, barY, 32, 24);
    ctext(g, t, WX + 28 + i * 38, barY + 17, { size: 14, align: 'center', font: FONTS.hei, color: CHAT_PAL.text });
  });

  // 7. 底部输入框（带 8Hz 量化闪烁光标）与发送按钮
  const inX = WX + 12, inY = WY + 598, inW = 636, inH = 82;
  bevelSunken(ctx, inX, inY, inW, inH, CHAT_PAL.bubbleW);
  // 闪烁输入光标（按 8Hz 时钟每 4 步切换一次，硬切换）
  if ((frame8 % 6) < 3) {
    ctx.fillStyle = CHAT_PAL.text;
    ctx.fillRect(inX + 14, inY + 14, 2, 22);
  }
  if (local >= 3.2 && local < 3.5) {
    ctext(g, '加个蛋！', inX + 18, inY + 32, { size: 18, font: FONTS.hei, color: CHAT_PAL.text });
  }

  // 右侧「发送(S)」和「关闭(C)」3D 按钮
  const sbtnX = WX + 658;
  bevelRaised(ctx, sbtnX, inY + 2, 98, 36);
  ctext(g, '发送(S)', sbtnX + 49, inY + 26, { size: 16, align: 'center', weight: 'bold', font: FONTS.hei, color: CHAT_PAL.text });
  bevelRaised(ctx, sbtnX, inY + 44, 98, 36);
  ctext(g, '关闭(C)', sbtnX + 49, inY + 68, { size: 16, align: 'center', font: FONTS.hei, color: CHAT_PAL.text });

  // 8. 窗口最底部状态条（2.0–2.5s 高亮显示「小王 正在输入…」）
  const stY = WY + 686;
  const typing = local >= 2.0 && local < 2.5;
  bevelSunken(ctx, WX + 10, stY, 560, 24, typing ? '#fff7c7' : '#d4d4d4');
  bevelSunken(ctx, WX + 576, stY, 182, 24, '#d4d4d4');
  const statusTxt = typing
    ? `✎ 小王 正在输入${'.'.repeat((frame8 % 3) + 1)}`
    : local >= 2.5
      ? '午饭群（3）· 收到 1 张动态图片'
      : '午饭群（3）· 已连接';
  ctext(g, statusTxt, WX + 20, stY + 17, {
    size: 15, font: FONTS.hei, color: typing ? '#0a246a' : '#333333', weight: typing ? 'bold' : 'normal',
  });
  ctext(g, '拨号 56K · 在线', WX + 588, stY + 17, { size: 13, font: FONTS.hei, color: '#2b5e36' });

  ctx.restore();

  // 0.0–0.96s：在窗口展开期间稳态承接 16 格缩小的像素碗（不被窗口缩放挤压，平滑落入图片预载卡片再淡出）
  if (local < 0.96) {
    const fade = 1 - smooth(inv(0.58, 0.94, local));
    if (fade > 0.01) {
      const settle = easeInOut(inv(0.08, 0.68, local));
      const bx = 500 + (392 - 500) * settle;
      const by = 528 + (454 - 528) * settle;
      const bw = 218, bh = 152;
      ctx.save();
      ctx.globalAlpha = fade;
      if (openU > 0.45) {
        const cardA = smooth(inv(0.45, 0.85, openU));
        ctx.fillStyle = `rgba(244,247,252,${(0.92 * cardA).toFixed(3)})`;
        ctx.fillRect(bx - bw / 2 - 12, by - bh / 2 - 8, bw + 24, bh + 32);
        ctx.strokeStyle = `rgba(130,152,184,${cardA.toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx - bw / 2 - 12, by - bh / 2 - 8, bw + 24, bh + 32);
        if (cardA > 0.5) {
          ctext(g, '正在载入板面图片…', bx, by + bh / 2 + 16, { size: 14, align: 'center', font: FONTS.hei, color: CHAT_PAL.muted });
        }
      }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(getHandoffBowlSprite(frame8), Math.round(bx - bw / 2), Math.round(by - bh / 2), bw, bh);
      ctx.restore();
    }
  }
}

export default {
  id: 's17_chat',

  camera(c) {
    // 镜头运动按 60fps 平滑走，首尾 ±0.35s 精确回 {zoom:1, cx:500, cy:500}
    const z = nudgeZoom(c.local, c.dur, 0.02);
    return { zoom: z, cx: 500, cy: 500 };
  },

  draw(g, c) {
    const ctx = g.drawingContext;
    const local = clamp(c.local, -0.5, 6.5);
    // 动图、光标、表情按 8 Hz 量化
    const frame8 = Math.floor(Math.max(0, local) * 8);

    // 1. 青蓝复古桌面壁纸（铺满含左右延展区）
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(getDesktopWallpaper(), -440, -40, 1880, 1080);
    ctx.restore();

    // 2. 桌面虚构原创像素小图标（左侧延展区 + 右上延展区，避开右下风格卡区）
    drawDesktopIcon(g, 'computer', '我的电脑', -326, 62);
    drawDesktopIcon(g, 'folder', '午餐资料', -326, 188);
    drawDesktopIcon(g, 'chatapp', '午饭通', -326, 314);
    drawDesktopIcon(g, 'bin', '回收桶', -326, 440);
    drawDesktopIcon(g, 'note', '菜单.txt', -196, 62);
    // 右上轻点缀一个小图标（远高于 y=840 风格卡区）
    drawDesktopIcon(g, 'note', '今日食谱', 1138, 72);

    // 3. 底部灰色立体任务栏
    const winOpen = easeOut(inv(0.14, 0.62, local), 3);
    drawTaskbar(g, winOpen);

    // 4. 中央经典 3D 斜边聊天窗口（60fps 平滑弹出，内部动图/表情 8Hz 量化）
    drawChatWindow(g, local, frame8);
  },

  // 白色蒸汽面带：窗内呈 8Hz 像素化颗粒，越过消息框与窗顶蓝栏后化作 60fps 柔和真实蒸汽飘向 H17=(960,110)！
  drawRibbon(g, rib, c) {
    if (!rib.visible || rib.pts.length < 2) return;
    const ctx = g.drawingContext;
    const local = clamp(c.local, 0, 6);
    const frame8 = Math.floor(local * 8);
    const pts = rib.pts;
    const n = pts.length;
    const wBase = rib.w;

    // 计算每个点的「破窗逃逸度」esc ∈ [0, 1]：
    // 窗内 (y > 175 且 x ∈ [116, 884]) 为 0（硬像素蒸汽），
    // 越过顶栏 y = 166 升入桌面天空（或向右出窗）后平滑变为 1（柔和真实空间蒸汽）！
    const escOf = (p) => {
      const topEsc = smooth(inv(192, 132, p[1]));
      const rightEsc = smooth(inv(845, 905, p[0]));
      return Math.max(topEsc, rightEsc);
    };

    ctx.save();

    // --- 阶段 A：破窗后进入真实空间的柔和蒸汽带（60fps 丝滑多层次光晕） ---
    // 找出 esc > 0.08 的区间并绘制柔和丝带
    let firstSoft = -1;
    for (let i = 0; i < n; i++) {
      if (escOf(pts[i]) > 0.06) { firstSoft = i; break; }
    }
    if (firstSoft >= 0 && firstSoft < n - 1) {
      const softPts = pts.slice(Math.max(0, firstSoft - 2));
      const m = softPts.length;
      if (m >= 2) {
        const taper = (u) => {
          const idx = Math.min(m - 1, Math.round(u * (m - 1)));
          const e = escOf(softPts[idx]);
          return (0.28 + 0.72 * Math.min(1, u * 4)) * e;
        };
        // 外层柔和粉白光晕（提前呼应第 18 格蒸汽波微暖粉紫！）
        const haloPoly = ribbonPolygon(softPts, (u) => wBase * 2.5 * taper(u));
        polyPath(ctx, haloPoly, true);
        ctx.fillStyle = 'rgba(255, 224, 245, 0.22)';
        ctx.fill();

        // 中层柔白雾带
        const midPoly = ribbonPolygon(softPts, (u) => wBase * 1.45 * taper(u));
        polyPath(ctx, midPoly, true);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
        ctx.fill();

        // 内层丝滑白芯
        const corePoly = ribbonPolygon(softPts, (u) => wBase * 0.78 * taper(u));
        polyPath(ctx, corePoly, true);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
        ctx.fill();
      }
    }

    // --- 阶段 B：窗内及边界处的 8Hz 像素化白蒸汽颗粒 ---
    const PS = 5; // 5 逻辑单位一格的像素热气块
    const snap = (v) => Math.round(v / PS) * PS;
    const seen = new Set();

    // 中段（窗展开后、破窗前）让陈旧尾部自然如热气般淡散，避免白底上悬着僵硬长管；
    // 段首 0.45s 保持完整以严密衔接 H16
    const midWindow = smooth(inv(0.35, 0.9, local)) * (1 - smooth(inv(4.8, 5.7, local)));

    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const p = pts[i];
      const esc = escOf(p);
      if (esc > 0.88) continue;

      const tailFade = 1 - midWindow * (1 - smooth(inv(0.18, 0.62, u)));
      const pixWeight = (1 - esc) * tailFade;
      if (pixWeight < 0.04) continue;

      // 8Hz 轻微像素抖动（只作用于像素化蒸汽内部）
      const jitterX = Math.round(Math.sin(frame8 * 1.3 + i * 0.65) * 1.1) * PS * (1 - esc);
      const w = Math.max(PS, snap(wBase * (0.42 + 0.58 * Math.min(1, u * 4)) * (0.42 + 0.58 * (1 - esc))));
      const gx = snap(p[0] + jitterX - w / 2);
      const gy = snap(p[1] - w / 2);
      const key = `${gx},${gy}`;
      if (seen.has(key)) continue;
      seen.add(key);

      // 窗内白底上采用轻透雾蓝细边 + 纯白蒸汽块，既有像素空气感又清晰可读
      const inWhitePane = p[1] > WY + 46 && p[0] > WX + 10 && p[0] < WX + 570;
      const edgeCol = inWhitePane
        ? `rgba(148, 186, 226, ${(0.34 * pixWeight).toFixed(3)})`
        : `rgba(218, 234, 252, ${(0.4 * pixWeight).toFixed(3)})`;
      ctx.fillStyle = edgeCol;
      ctx.fillRect(gx - 3, gy - 3, w + 6, w + 6);
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.88 * pixWeight).toFixed(3)})`;
      ctx.fillRect(gx, gy, w, w);

      // 正在穿越窗框顶栏（esc ∈ [0.08, 0.82]）时，向两侧散开几粒正在融化的白色像素尘！
      if (esc > 0.08 && esc < 0.82 && hash2(i, frame8, 177) > 0.42) {
        const dx = (hash2(i, 1, 178) - 0.5) * 56 * esc;
        const dy = -hash2(i, 2, 178) * 30 * esc;
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.78 * (1 - esc * 0.65)).toFixed(3)})`;
        ctx.fillRect(snap(p[0] + dx), snap(p[1] + dy), PS, PS);
      }
    }

    // --- 阶段 C：4.0–6.0s 伴随主蒸汽越过窗顶升空的 2 缕柔和副蒸汽 ---
    if (local >= 3.8) {
      const grow = smooth(inv(3.8, 5.4, local));
      for (let k = 0; k < 2; k++) {
        const sx = 282 + k * 92;
        const sy = 385;
        const wispPts = [];
        for (let s = 0; s <= 16; s++) {
          const u = s / 16;
          const reach = u * grow;
          const px = sx + Math.pow(reach, 1.35) * (240 + k * 140) + Math.sin(u * 5.2 - local * 2.4 + k * 2.1) * 14 * u;
          const py = sy - reach * (275 + k * 35);
          wispPts.push([px, py]);
        }
        // 窗内段用像素块，窗外段用柔和曲线
        for (let s = 0; s < wispPts.length; s++) {
          const wp = wispPts[s];
          if (wp[1] > WY + 4) {
            ctx.fillStyle = `rgba(255,255,255,${(0.45 * grow * (1 - s / 22)).toFixed(3)})`;
            ctx.fillRect(snap(wp[0]), snap(wp[1]), PS, PS);
          }
        }
        const outPts = wispPts.filter((wp) => wp[1] <= WY + 18);
        if (outPts.length >= 2) {
          ctx.strokeStyle = `rgba(255, 250, 255, ${(0.38 * grow).toFixed(3)})`;
          ctx.lineWidth = 10 - k * 3;
          ctx.lineCap = 'round';
          polyPath(ctx, outPts);
          ctx.stroke();
        }
      }
    }

    ctx.restore();
  },
};
