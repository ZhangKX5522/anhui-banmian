// 《安徽牛肉板面》乐谱与时间表：纯数据 + 纯函数，不依赖 Web Audio。
// 所有时间（秒）都从节拍网格推出：120 BPM，拍长 0.5 s，小节 2 s；正片从 5 s 起算小节线，每格 6 s。
import { BEAT, BAR, INTRO, PANEL, N_PANELS, MAIN_END, TOTAL, panelStart, BOUNDARIES } from '../src/beat/beat.js';

export { BEAT, BAR, INTRO, PANEL, N_PANELS, MAIN_END, TOTAL, panelStart, BOUNDARIES };
export const SR = 48000;
export const CHANNELS = 2;
export const FRAMES = Math.round(TOTAL * SR); // 6 576 000

/** 拍号 → 秒（正片拍网格；b 可以是小数） */
export const beatTime = (b) => INTRO + b * BEAT;
/** 第 k 格内第 bar 小节第 beat 拍（都从 0 计） */
export const at = (k, bar = 0, beat = 0) => panelStart(k) + bar * BAR + beat * BEAT;
/** 秒 → 样本序号（拍点恰为整数样本） */
export const toFrame = (t) => Math.round(t * SR);

// ---------------------------------------------------------------- 音高
export const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
// D 宫五声音阶（D E F# A B），朴素的北方街头小调气质。
const D4 = 62, E4 = 64, Fs4 = 66, A4 = 69, B4 = 71, D5 = 74, E5 = 76;

/**
 * 原创主旋律：6 小节（24 拍），分 A、B 两句，每句 3 小节 = 一格。
 * 每个音：[拍偏移, 时值（拍）, MIDI]
 *   A：「嗒 嗒嗒 嗒 嗒 | 嗒嗒 嗒 嗒 嗒 | 嗒 嗒嗒 嗒——」
 *   B：高八度起句，回落到主音收束。
 */
export const THEME_A = [
  [0, 1, A4], [1, 0.5, A4], [1.5, 0.5, B4], [2, 1, A4], [3, 1, Fs4],
  [4, 0.5, E4], [4.5, 0.5, Fs4], [5, 1, A4], [6, 1, B4], [7, 1, D5],
  [8, 1, B4], [9, 0.5, A4], [9.5, 0.5, Fs4], [10, 2, E4],
];
export const THEME_B = [
  [0, 1, D5], [1, 0.5, D5], [1.5, 0.5, E5], [2, 1, D5], [3, 1, B4],
  [4, 0.5, A4], [4.5, 0.5, B4], [5, 1, A4], [6, 1, Fs4], [7, 1, E4],
  [8, 1, Fs4], [9, 0.5, E4], [9.5, 0.5, D4], [10, 2, D4],
];

// 和声：每半小节（2 拍）一个和弦。根音 MIDI（第 2 八度）+ 三和弦性质。
const CH = {
  D: [50, [0, 4, 7]], G: [43, [0, 4, 7]], A: [45, [0, 4, 7]], Bm: [47, [0, 3, 7]], Em: [52, [0, 3, 7]],
};
export const HARM_A = ['D', 'D', 'G', 'G', 'Bm', 'A'];
export const HARM_B = ['G', 'G', 'D', 'Bm', 'A', 'D'];
/** 和弦名 → {root, tones:[pc 相对 root 的半音]} */
export const chord = (name) => ({ root: CH[name][0], tones: CH[name][1] });
/** 把和弦排成 base 附近的密集排列 */
export function voicing(name, base = 57, n = 3, extra = []) {
  const { root, tones } = chord(name);
  const pcs = tones.concat(extra).map((x) => (root + x) % 12);
  const out = [];
  for (let m = base; out.length < n && m < base + 24; m++) if (pcs.includes(m % 12)) out.push(m);
  return out;
}

/** 第 k 格用哪一句：奇数格 A、偶数格 B */
export const phraseOf = (k) => (k % 2 === 1 ? 'A' : 'B');
export const themeOf = (k) => (phraseOf(k) === 'A' ? THEME_A : THEME_B);
export const harmOf = (k) => (phraseOf(k) === 'A' ? HARM_A : HARM_B);

// ---------------------------------------------------------------- 配器表
// style：synth.js 里对应的编曲函数；gain：该格音乐的整体电平（线性）；rev：混响送量。
export const ORCH = {
  0: { style: 'intro', name: '片头·低音弦乐 + 纸声', gain: 1.00, rev: 0.35 },
  1: { style: 'rockart', name: '01 岩画·合成鼓 + 拨弦', gain: 0.92, rev: 0.15 },
  2: { style: 'egypt', name: '02 埃及·拨弦 + 手鼓', gain: 1.17, rev: 0.18 },
  3: { style: 'han', name: '03 汉画像石·编钟起 + 古琴轻拨', gain: 1.24, rev: 0.4 },
  4: { style: 'tang', name: '04 唐·古琴主旋律', gain: 0.60, rev: 0.4 },
  5: { style: 'song', name: '05 宋·箫 + 古琴', gain: 0.79, rev: 0.45 },
  6: { style: 'jiehua', name: '06 界画·古琴 + 木鱼', gain: 0.63, rev: 0.35 },
  7: { style: 'maya', name: '07 玛雅·鼓 + 木琴', gain: 1.45, rev: 0.2 },
  8: { style: 'mughal', name: '08 莫卧儿·西塔尔式拨弦 + 手鼓', gain: 0.71, rev: 0.25 },
  9: { style: 'bada', name: '09 八大山人·箫 + 古琴', gain: 0.92, rev: 0.5 },
  10: { style: 'wayang', name: '10 皮影·甘美兰', gain: 1.72, rev: 0.3 },
  11: { style: 'ukiyoe', name: '11 浮世绘·三味线 + 太鼓', gain: 1.08, rev: 0.2 },
  12: { style: 'postimp', name: '12 后印象·弦乐 + 钢琴', gain: 1.38, rev: 0.45 },
  13: { style: 'expr', name: '13 表现主义·不协和弦乐 + 低音长音', gain: 1.19, rev: 0.5 },
  14: { style: 'silent', name: '14 默片·ragtime 钢琴', gain: 1.55, rev: 0.12 },
  15: { style: 'scope', name: '15 示波器·纯正弦', gain: 0.52, rev: 0.2 },
  16: { style: 'pixel', name: '16 像素·四声道芯片', gain: 0.72, rev: 0.05 },
  17: { style: 'chat', name: '17 聊天·Lo-fi 拨号音色', gain: 1.08, rev: 0.15 },
  18: { style: 'vapor', name: '18 蒸汽波·FM 电钢 + 无品贝斯 + 磁带抖动', gain: 0.55, rev: 0.35 },
  19: { style: 'vertical', name: '19 竖屏短视频·轻快节拍', gain: 1.17, rev: 0.12 },
  20: { style: 'code', name: '20 代码·钢琴回归', gain: 1.76, rev: 0.3 },
  21: { style: 'outro', name: '片尾·钢琴主旋律 + 小店环境声', gain: 1.62, rev: 0.35 },
};

// ---------------------------------------------------------------- 拟音时间表
// type 对应 synth.js 中的拟音函数；g 为相对电平。
const drops13 = [79.5, 79.95, 80.45, 81.0]; // 越来越稀
export const SFX = [
  { t: 2.0, type: 'paper', g: 1.0, note: '招牌揭开：纸声（低弦重音在音乐声部）' },
  { t: 2.1, type: 'glow', g: 1.0, note: '「安徽」亮起微光' },
  { t: 3.0, type: 'push', g: 1.0, note: '推近半步' },
  { t: 8.0, type: 'lowdrum', g: 1.0, note: '01 剪影齐停' },
  { t: 13.0, type: 'pluckHit', g: 1.0, midi: 74, note: '02 指牌 1' },
  { t: 13.5, type: 'pluckHit', g: 0.9, midi: 81, note: '02 指牌 2' },
  { t: 19.0, type: 'tamp', g: 1.0, note: '03 拓包' },
  { t: 19.5, type: 'tamp', g: 0.9, note: '03 拓包' },
  { t: 20.0, type: 'tamp', g: 1.0, note: '03 拓包' },
  { t: 29.0, type: 'wind', g: 1.0, dur: 6.0, note: '05 风声 + 纸卷声' },
  { t: 37.0, type: 'toppings', g: 1.0, note: '06 浇头落碗' },
  ...[43.0, 43.5, 44.0, 44.5].map((t) => ({ t, type: 'muyu', g: 1.0, midi: 79, note: '07 手指落栏' })),
  { t: 55.0, type: 'slam', g: 1.0, note: '09 案板摔面' },
  { t: 56.0, type: 'slam', g: 0.55, note: '09 第二摔' },
  ...[61.0, 61.5, 62.0, 62.5, 63.0].map((t, i) => ({ t, type: 'clank', g: 0.9, i, note: '10 操纵杆顿挫' })),
  { t: 67.0, type: 'splash', g: 1.0, note: '11 溅浪' },
  { t: 73.0, type: 'bubble', g: 1.0, dur: 2.0, density: 9, seed: 73, note: '12 卤锅咕嘟' },
  ...drops13.map((t, i) => ({ t, type: 'drop', g: 0.8 + 0.05 * i, note: '13 水滴' })),
  // 最后一滴：画面 81.5 落下，随后 81.5–81.75 全静。为了让"滴"的瞬态被听见又不侵入静音区，
  // 起音提前 30 ms（81.47），短促的"嗒"在 81.5 前结束。
  { t: 81.47, type: 'drop', g: 1.0, last: true, note: '13 最后一滴' },
  { t: 89.0, type: 'zap', g: 1.0, note: '14→15 通电' },
  { t: 93.0, type: 'beep', g: 1.0, note: '15 轻敲 嘀' },
  { t: 97.0, type: 'chipSelect', g: 1.0, note: '16 选中卤蛋' },
  { t: 97.5, type: 'chipPlus', g: 1.0, note: '16 加蛋 +1' },
  { t: 102.0, type: 'msg', g: 1.0, note: '17 消息提示音' },
  { t: 103.5, type: 'gifMsg', g: 1.0, note: '17 动图消息提示音' },
  { t: 109.0, type: 'porcelain', g: 1.0, note: '18 碗落桌' },
  { t: 136.0, type: 'ding', g: 1.0, note: '片尾 筷子碰碗沿' },
];

// 全静半拍（所有声部，主总线门限）
export const SILENCE = [81.5, 81.75];

// ---------------------------------------------------------------- 对白
// file：audio/voice/<file>.wav；t：起音时刻（合成时自动去掉文件开头的静音，让第一个字落在 t）；
// maxDur：不能超出的时长（超出则略微加快）；rate：音高/语速微调；fx：'window' 为窗外（远、带混响）。
export const DIALOG = [
  { t: 115.0, file: 'v115_customer', who: '画外', text: '老板，加个蛋。', maxDur: 1.35, rate: 1.0, g: 1.0 },
  { t: 116.4, file: 'v116_owner', who: '摊主', text: '已经加了。', maxDur: 1.9, rate: 0.97, g: 1.0 },
  { t: 130.0, file: 'v130_owner', who: '店内', text: '宽的细的？', maxDur: 1.45, rate: 0.98, g: 0.95 },
  { t: 131.5, file: 'v131_customer', who: '画外', text: '宽的。', maxDur: 1.4, rate: 1.0, g: 1.0 },
  { t: 134.0, file: 'v134_window', who: '窗外', text: '老板，再来一碗。', maxDur: 1.85, rate: 1.0, g: 0.8, fx: 'window' },
];

// ---------------------------------------------------------------- 混音参数
export const MIX = {
  masterGain: 1.0,      // 由 tools/render-audio.mjs 的 --calibrate 测量后写入（见 README）
  duckDb: -8,           // 对白时音乐闪避
  duckAttack: 0.12,     // 对白前提前多少秒开始压
  duckRelease: 0.35,    // 对白后多少秒恢复
  fadeEdge: 0.010,      // 首尾 10 ms
  ceiling: 0.80,        // 软限幅上限（≈ −1.9 dBFS）
  knee: 0.50,           // 软限幅起始
  busGain: { music: 0.9, sfx: 1.0, dialog: 1.15 },
};

/** 对白闪避窗口（秒），重叠时合并 */
export function duckWindows(lens) {
  const w = DIALOG.map((d) => [d.t - MIX.duckAttack, d.t + (lens?.[d.file] ?? d.maxDur) + MIX.duckRelease]);
  w.sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const x of w) {
    if (out.length && x[0] <= out[out.length - 1][1]) out[out.length - 1][1] = Math.max(out[out.length - 1][1], x[1]);
    else out.push(x.slice());
  }
  return out;
}

/** 确定性 PRNG（mulberry32） */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
