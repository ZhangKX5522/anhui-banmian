// 节拍网格：120 BPM，4/4。全片时间常量与换算。
export const BPM = 120;
export const BEAT = 60 / BPM;          // 0.5 s
export const BAR = BEAT * 4;           // 2 s
export const INTRO = 5;                // 片头 5 s（2 小节 + 两拍预备）
export const PANEL = 6;                // 每格 3 小节
export const N_PANELS = 20;
export const MAIN_END = INTRO + PANEL * N_PANELS; // 125
export const OUTRO = 12;
export const TOTAL = MAIN_END + OUTRO; // 137

/** 第 k 格（1..20）的起点 */
export const panelStart = (k) => INTRO + PANEL * (k - 1);

/** 过框时刻列表：b=0 → 5s（Intro→01）… b=20 → 125s（20→Outro） */
export const BOUNDARIES = Array.from({ length: N_PANELS + 1 }, (_, b) => INTRO + PANEL * b);

/**
 * 段落定位。seg: 0 = intro, 1..20 = 格, 21 = outro
 * local: 段内时间；bar/beat 从 0 计。
 */
export function locate(t) {
  if (t < INTRO) {
    // 片头：0–4 s 两小节，4–5 s 预备两拍
    const bar = Math.floor(t / BAR);
    return { seg: 0, local: t, dur: INTRO, start: 0, bar, beat: Math.floor((t % BAR) / BEAT) };
  }
  if (t < MAIN_END) {
    const k = Math.min(N_PANELS, Math.floor((t - INTRO) / PANEL) + 1);
    const start = panelStart(k);
    const local = t - start;
    return { seg: k, local, dur: PANEL, start, bar: Math.floor(local / BAR), beat: Math.floor((local % BAR) / BEAT) };
  }
  const local = t - MAIN_END;
  return { seg: 21, local, dur: OUTRO, start: MAIN_END, bar: Math.floor(local / BAR), beat: Math.floor((local % BAR) / BEAT) };
}

/** 全局小节/拍（正片小节线从 5s 起算；片头单独计） */
export function musicalPos(t) {
  if (t < INTRO) return { bar: Math.floor(t / BAR) + 1, beat: Math.floor((t % BAR) / BEAT) + 1, section: 'intro' };
  const u = t - INTRO;
  return { bar: Math.floor(u / BAR) + 1, beat: Math.floor((u % BAR) / BEAT) + 1, section: t < MAIN_END ? 'main' : 'outro' };
}

// ---- 缓动 ----
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const inv = (a, b, x) => clamp((x - a) / (b - a));
export const smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
export const smoother = (u) => { u = clamp(u); return u * u * u * (u * (u * 6 - 15) + 10); };
export const easeOut = (u, p = 3) => 1 - Math.pow(1 - clamp(u), p);
export const easeIn = (u, p = 3) => Math.pow(clamp(u), p);
export const easeInOut = (u) => { u = clamp(u); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
export const backOut = (u, s = 1.70158) => { u = clamp(u) - 1; return u * u * ((s + 1) * u + s) + 1; };
/** 窗口 [a,b] 内 0→1 */
export const win = (x, a, b, fn = smooth) => fn(inv(a, b, x));
/** 拍点脉冲：在 at 处起，持续 len，形如快起慢落 */
export const pulse = (t, at, len = BEAT) => { const u = (t - at) / len; return u < 0 || u > 1 ? 0 : Math.sin(Math.PI * Math.pow(u, 0.45)); };

/** 每格强拍镜头轻推：第 1 拍内 +amp，余下 11 拍回落；段起点与终点都恰为 1 且导数为 0 */
export function nudgeZoom(local, dur = PANEL, amp = 0.025) {
  if (local < 0 || local > dur) return 1;
  const rise = BEAT;
  if (local < rise) return 1 + amp * smooth(local / rise);
  return 1 + amp * (1 - smooth((local - rise) / (dur - rise)));
}
