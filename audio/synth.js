// 《安徽牛肉板面》全片离线合成：OfflineAudioContext，48 kHz 立体声，137 s。
// 只用 Web Audio 原生节点：Oscillator、Gain、BiquadFilter、WaveShaper、Delay、Convolver、AudioBuffer(Source)。
// 所有噪声和合成样本都由确定性 PRNG / 纯函数生成；同样的输入 → 逐样本一致的输出。
import * as S from './score.js';

const { SR, BEAT, BAR, MIX, rng, midiHz: hz, panelStart } = S;
const TAU = Math.PI * 2;

// =====================================================================
// 纯函数：样本生成（Float32Array）
// =====================================================================

/** 白噪声 */
function whiteNoise(sec, seed) {
  const n = Math.round(sec * SR), y = new Float32Array(n), r = rng(seed);
  for (let i = 0; i < n; i++) y[i] = r() * 2 - 1;
  return y;
}

/** 芯片噪声：15 位 LFSR；short=true 为 6 位短周期（金属感） */
function lfsrNoise(sec, hold, short) {
  const n = Math.round(sec * SR), y = new Float32Array(n);
  let reg = 1, v = 1;
  for (let i = 0; i < n; i++) {
    if (i % hold === 0) {
      const bit = (reg ^ (reg >> (short ? 6 : 1))) & 1;
      reg = (reg >> 1) | (bit << 14);
      v = reg & 1 ? 1 : -1;
    }
    y[i] = v;
  }
  return y;
}

/** 单周期波表（周期 480 样本 = 100 Hz），循环播放，playbackRate = f/100 */
const CYC = 480;
function cycleWave(kind) {
  const y = new Float32Array(CYC);
  if (kind === 'tri') {
    for (let i = 0; i < CYC; i++) { const ph = i / CYC; const tri = ph < 0.5 ? 4 * ph - 1 : 3 - 4 * ph; y[i] = Math.round(tri * 7.5) / 7.5; } // 4-bit
  } else {
    const duty = { p125: 0.125, p25: 0.25, p50: 0.5 }[kind];
    let mean = 0;
    for (let i = 0; i < CYC; i++) { y[i] = i < CYC * duty ? 1 : -1; mean += y[i]; }
    mean /= CYC;
    for (let i = 0; i < CYC; i++) y[i] -= mean;
  }
  return y;
}

/**
 * Karplus-Strong 拨弦。整数延迟线，返回实际基频 f0（播放时用 playbackRate 校正到目标音高）。
 * decay：每周期损耗；blend：环路低通混合（0.5 最暗）；bright：激励噪声的一阶低通系数。
 */
function ksData(freq, dur, { decay = 0.996, blend = 0.5, bright = 0.7, seed = 1, pick = 0 } = {}) {
  const N = Math.max(4, Math.round(SR / freq));
  const n = Math.round(dur * SR), y = new Float32Array(n), r = rng(seed);
  let lp = 0, mean = 0;
  for (let i = 0; i < N && i < n; i++) { lp += bright * (r() * 2 - 1 - lp); y[i] = lp; mean += lp; }
  mean /= N;
  for (let i = 0; i < N && i < n; i++) y[i] -= mean;
  if (pick > 0) { // 拨弦位置的梳状滤波
    const P = Math.max(1, Math.round(N * pick)); const tmp = y.slice(0, N);
    for (let i = 0; i < N; i++) y[i] = tmp[i] - tmp[(i + P) % N] * 0.9;
  }
  let pk = 0;
  for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(y[i]));
  for (let i = 0; i < N; i++) y[i] /= pk || 1;
  for (let i = N; i < n; i++) y[i] = decay * ((1 - blend) * y[i - N] + blend * y[i - N - 1 < 0 ? 0 : i - N - 1]);
  const fo = Math.round(0.004 * SR);
  for (let i = 0; i < fo; i++) y[n - 1 - i] *= i / fo;
  return { data: y, f0: SR / N };
}

/**
 * 加法合成：partials = [[频率 Hz, 幅度, T60 秒, 初相?]...]；可选击打噪声。
 */
function additive(dur, partials, { attack = 0.0008, click = 0, clickLP = 0.35, clickT = 0.004, seed = 9 } = {}) {
  const n = Math.round(dur * SR), y = new Float32Array(n);
  for (const [f, a, T, ph0 = 0] of partials) {
    if (f <= 0 || f > SR * 0.45 || a === 0) continue;
    const w = (TAU * f) / SR, c = Math.cos(w), s = Math.sin(w), k = Math.exp(-6.9 / (T * SR));
    let re = Math.cos(ph0), im = Math.sin(ph0), amp = a;
    const m = Math.min(n, Math.ceil(T * 1.3 * SR));
    for (let i = 0; i < m; i++) { y[i] += amp * im; const r2 = re * c - im * s; im = re * s + im * c; re = r2; amp *= k; }
  }
  const na = Math.max(1, Math.round(attack * SR));
  for (let i = 0; i < na && i < n; i++) y[i] *= i / na;
  if (click) {
    const r = rng(seed); let lp = 0; const nc = Math.min(n, Math.round(clickT * 10 * SR));
    for (let i = 0; i < nc; i++) { lp += clickLP * (r() * 2 - 1 - lp); y[i] += click * lp * Math.exp(-i / (clickT * SR)); }
  }
  const fo = Math.min(n, Math.round(0.005 * SR));
  for (let i = 0; i < fo; i++) y[n - 1 - i] *= i / fo;
  return y;
}

/** 钢琴（加法 + 非谐性 + 双弦拍频 + 槌击噪声） */
function pianoData(m) {
  const f = hz(m);
  const Bc = 0.00025 * Math.pow(2, (m - 60) / 18);
  const Tb = Math.min(7, Math.max(1.4, 6 * Math.pow(0.5, (m - 45) / 22)));
  const parts = [];
  for (let n = 1; n <= 14; n++) {
    const fn = n * f * Math.sqrt(1 + Bc * n * n);
    if (fn > 15000) break;
    let a = 1 / Math.pow(n, 1.15);
    a *= 0.35 + 0.65 * Math.abs(Math.sin((Math.PI * n) / 7.3)); // 槌击位置
    const T = Tb / (1 + 0.45 * (n - 1));
    parts.push([fn * (1 - 0.00035), a * 0.5, T, n * 0.7], [fn * (1 + 0.00035), a * 0.5, T * 0.85, n * 1.3]);
  }
  const y = additive(Math.min(Tb * 1.05, 5), parts, { attack: 0.0015, click: 0.25, clickLP: 0.5, clickT: 0.003, seed: m });
  return normalize(y, 0.6);
}

function normalize(y, peak) {
  let p = 0;
  for (let i = 0; i < y.length; i++) p = Math.max(p, Math.abs(y[i]));
  if (p > 0) for (let i = 0; i < y.length; i++) y[i] *= peak / p;
  return y;
}

/** 各种敲击乐器的分音表（相对基频） */
const BELL = {
  // 编钟：一钟双音（正鼓音 + 小三度侧鼓音）+ 非谐高分音
  bianzhong: { dur: 4, parts: [[0.5, 0.25, 3.5], [1, 1, 2.8], [1.19, 0.55, 2.2], [2.0, 0.3, 1.3], [2.76, 0.28, 0.9], [3.8, 0.18, 0.55], [5.2, 0.1, 0.32], [7.1, 0.06, 0.18]], click: 0.15 },
  saron: { dur: 2.6, parts: [[1, 1, 2.2], [1.006, 0.6, 2.0], [2.71, 0.32, 0.9], [5.15, 0.14, 0.4], [8.4, 0.07, 0.2]], click: 0.2 },
  bonang: { dur: 1.6, parts: [[1, 1, 1.3], [1.009, 0.5, 1.2], [1.98, 0.25, 0.6], [3.1, 0.2, 0.35], [4.6, 0.1, 0.2]], click: 0.1 },
  gong: { dur: 5, parts: [[1, 1, 4.5], [1.007, 0.8, 4.0], [1.52, 0.35, 2.4], [2.03, 0.3, 2.0], [2.44, 0.2, 1.6], [3.2, 0.12, 1.0], [4.1, 0.06, 0.6]], click: 0.05 },
  marimba: { dur: 1.4, parts: [[1, 1, 0.95], [3.93, 0.3, 0.25], [9.2, 0.1, 0.08]], click: 0.25 },
  glock: { dur: 2.2, parts: [[1, 1, 1.8], [2.76, 0.25, 0.6], [5.4, 0.15, 0.3], [8.9, 0.06, 0.15]], click: 0.08 },
  fanyin: { dur: 2.5, parts: [[1, 1, 2.0], [2, 0.18, 1.0], [3, 0.06, 0.5]], click: 0.02 }, // 古琴泛音
};

// =====================================================================
// 引擎
// =====================================================================

class Engine {
  constructor(ctx, { solo = null } = {}) {
    this.ctx = ctx;
    this.solo = solo;
    this.bufCache = new Map();
    this.R = rng(0xb4a1);
    this.noiseA = this.mkBuf(whiteNoise(6, 101));
    this.noiseB = this.mkBuf(whiteNoise(6, 202));
    this.lfsrL = this.mkBuf(lfsrNoise(2, 3, false));
    this.lfsrS = this.mkBuf(lfsrNoise(2, 3, true));
    this.waves = {};
    for (const k of ['p125', 'p25', 'p50', 'tri']) this.waves[k] = this.mkBuf(cycleWave(k));
    this.ir = this.makeIR(2.6, 2.1, 303);
    this.buildMaster();
    this.buses = {
      music: this.mkBus('music'),
      sfx: this.mkBus('sfx'),
      dialog: this.mkBus('dialog'),
    };
    this.buildLFOs();
  }

  // ------------------------------------------------------------ 基础节点
  mkBuf(data, ch2 = null) {
    const b = this.ctx.createBuffer(ch2 ? 2 : 1, data.length, SR);
    b.copyToChannel(data, 0);
    if (ch2) b.copyToChannel(ch2, 1);
    return b;
  }
  cached(key, fn) {
    let b = this.bufCache.get(key);
    if (!b) { b = fn(); this.bufCache.set(key, b); }
    return b;
  }
  gain(v = 1) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  filt(type, f, Q = 0.707, gainDb = 0) {
    const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; b.gain.value = gainDb; return b;
  }
  osc(type, f, t, stop) {
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = f; o.start(t); o.stop(stop); return o;
  }
  src(buf, t, stop, { rate = 1, offset = 0, loop = false } = {}) {
    const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = loop; s.playbackRate.value = rate;
    s.start(t, offset); if (stop != null) s.stop(stop); return s;
  }
  chain(...nodes) { for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]); return nodes[nodes.length - 1]; }

  /** 打击包络：T 为 −60 dB 时间 */
  perc(p, t, peak, T, a = 0.001) {
    p.setValueAtTime(0, t); p.linearRampToValueAtTime(peak, t + a); p.setTargetAtTime(0, t + a, T / 6.9); return t + a + T;
  }
  /** ADSR：返回可以安全 stop 的时刻 */
  adsr(p, t, dur, peak, a = 0.01, d = 0.2, s = 0.7, r = 0.2) {
    p.setValueAtTime(0, t); p.linearRampToValueAtTime(peak, t + a);
    if (s < 1) p.setTargetAtTime(peak * s, t + a, Math.max(d, 1e-3) / 3);
    const te = Math.max(t + a + 1e-4, t + dur);
    p.setTargetAtTime(0, te, Math.max(r, 1e-3) / 5);
    return te + r * 1.6;
  }

  /** 确定性冲激响应：立体声、指数衰减、高频随时间衰减 */
  makeIR(sec, rt60, seed) {
    const n = Math.round(sec * SR), L = new Float32Array(n), Rr = new Float32Array(n);
    const pre = Math.round(0.012 * SR);
    for (const [y, sd] of [[L, seed], [Rr, seed + 1]]) {
      const r = rng(sd); let lp = 0;
      for (let i = pre; i < n; i++) {
        const t = (i - pre) / SR;
        const env = Math.exp((-6.9 * t) / rt60);
        const a = 0.85 * Math.exp(-t * 2.2) + 0.08; // 越往后越暗
        lp += a * (r() * 2 - 1 - lp);
        y[i] = lp * env;
      }
      // 早期反射
      const er = rng(sd + 50);
      for (let j = 0; j < 14; j++) { const i = pre + Math.round(er() * 0.07 * SR); y[i] += (er() < 0.5 ? -1 : 1) * (0.5 - j * 0.03); }
    }
    let e = 0;
    for (let i = 0; i < n; i++) e += L[i] * L[i] + Rr[i] * Rr[i];
    const k = 0.9 / Math.sqrt(e / 2);
    for (let i = 0; i < n; i++) { L[i] *= k; Rr[i] *= k; }
    return this.mkBuf(L, Rr);
  }

  /** 主总线：求和 → 预增益 → 软限幅 WaveShaper → 门（全静、首尾淡化）→ 输出 */
  buildMaster() {
    const c = this.ctx;
    this.sum = this.gain(1);
    const pre = this.gain(MIX.masterGain * 0.5); // ×0.5：让 ±2 的输入落进曲线的 ±1
    const sh = c.createWaveShaper();
    const N = 65537, curve = new Float32Array(N), C = MIX.ceiling, T = MIX.knee;
    for (let i = 0; i < N; i++) {
      const x = ((i / (N - 1)) * 2 - 1) * 2, ax = Math.abs(x);
      const y = ax <= T ? ax : T + (C - T) * Math.tanh((ax - T) / (C - T));
      curve[i] = Math.sign(x) * y;
    }
    sh.curve = curve; sh.oversample = 'none'; // 不用过采样：它会引入延迟，破坏样本级拍点
    this.gate = this.gain(0);
    const g = this.gate.gain, [s0, s1] = S.SILENCE, e = MIX.fadeEdge, END = S.TOTAL;
    g.setValueAtTime(0, 0); g.linearRampToValueAtTime(1, e);
    g.setValueAtTime(1, s0 - 0.003); g.linearRampToValueAtTime(0, s0);
    g.setValueAtTime(0, s1); g.linearRampToValueAtTime(1, s1 + 0.003);
    g.setValueAtTime(1, 136.3); g.exponentialRampToValueAtTime(0.03, END - e); g.linearRampToValueAtTime(0, END);
    this.chain(this.sum, pre, sh, this.gate, c.destination);
  }

  mkBus(name) {
    const on = !this.solo || this.solo === name ? 1 : 0;
    const out = this.gain(MIX.busGain[name] * on);
    out.connect(this.sum);
    const duck = this.gain(1); duck.connect(out);
    const rev = this.ctx.createConvolver(); rev.normalize = false; rev.buffer = this.ir;
    const revIn = this.gain(1);
    this.chain(revIn, rev, duck);
    return { name, out, duck, rev, revIn, pans: new Map(), outs: new Map() };
  }

  /** 声像：用单样本立体声冲激的 Convolver 实现（等功率，中置为 1:1） */
  panNode(bus, p) {
    if (p === 0) return bus.duck;
    const key = p.toFixed(2);
    let n = bus.pans.get(key);
    if (!n) {
      const th = ((p + 1) * Math.PI) / 4, L = new Float32Array(128), R = new Float32Array(128);
      L[0] = Math.cos(th) * Math.SQRT2; R[0] = Math.sin(th) * Math.SQRT2;
      n = this.ctx.createConvolver(); n.normalize = false; n.buffer = this.mkBuf(L, R);
      n.connect(bus.duck); bus.pans.set(key, n);
    }
    return n;
  }
  /** 取一个输出口：bus（music/sfx/dialog）、声像 pan、混响送量 send、电平 g */
  out(busName = 'music', pan = 0, send = 0.2, g = 1) {
    const bus = this.buses[busName];
    const key = `${pan.toFixed(2)}|${send.toFixed(3)}|${g.toFixed(4)}`;
    let n = bus.outs.get(key);
    if (!n) {
      n = this.gain(g);
      n.connect(this.panNode(bus, pan));
      if (send > 0) { const s = this.gain(send); n.connect(s); s.connect(bus.revIn); }
      bus.outs.set(key, n);
    }
    return n;
  }

  buildLFOs() {
    // 磁带 wow/flutter（蒸汽波段用；接到各音源的 detune，单位音分）
    const wow = this.osc('sine', 0.55, 0, S.TOTAL), wg = this.gain(9);
    const flt = this.osc('sine', 6.3, 0, S.TOTAL), fg = this.gain(3);
    this.wow = this.gain(1);
    this.chain(wow, wg, this.wow); this.chain(flt, fg, this.wow);
  }

  noiseSrc(t, stop, which = 'A') {
    const buf = which === 'B' ? this.noiseB : this.noiseA;
    const off = Math.floor(this.R() * 4 * SR) / SR; // 确定性偏移
    return this.src(buf, t, stop, { offset: off, loop: true });
  }

  /** 滤波噪声冲击：{type, f, q, f2(扫频终点), sweep(秒), a, T, g} */
  nz(t, o, dest) {
    const { type = 'bandpass', f = 1000, q = 0.8, f2 = null, sweep = 0.1, a = 0.001, T = 0.1, g = 0.5, which = 'A' } = o;
    const stop = t + a + T + 0.05;
    const s = this.noiseSrc(t, stop, which), fl = this.filt(type, f, q), gg = this.gain(0);
    if (f2) { fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(f2, t + sweep); }
    this.perc(gg.gain, t, g, T, a);
    this.chain(s, fl, gg, dest);
    return gg;
  }
  /** 正弦/其它波形的音高下滑冲击 */
  thump(t, f0, f1, glide, T, g, dest, type = 'sine', a = 0.001) {
    const o = this.osc(type, f0, t, t + a + T + 0.05), gg = this.gain(0);
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + glide);
    this.perc(gg.gain, t, g, T, a);
    this.chain(o, gg, dest);
  }
  playBuf(buf, t, g, dest, { rate = 1, stop = null, detuneLFO = null, rel = null, dur = null } = {}) {
    const end = stop ?? t + buf.duration / rate + 0.01;
    const s = this.src(buf, t, end, { rate }), gg = this.gain(g);
    if (rel != null && dur != null) { gg.gain.setValueAtTime(g, t + dur); gg.gain.setTargetAtTime(0, t + dur, rel / 5); }
    if (detuneLFO) detuneLFO.connect(s.detune);
    this.chain(s, gg, dest);
    return s;
  }

  // ------------------------------------------------------------ 乐器
  piano(t, m, dur, vel, dest, { rel = 0.18, detune = 0, lfo = null } = {}) {
    const buf = this.cached('pno' + m, () => this.mkBuf(pianoData(m)));
    const end = Math.min(t + buf.duration, t + dur + rel * 2);
    const s = this.src(buf, t, end + 0.01), g = this.gain(vel);
    if (detune) s.detune.value = detune;
    if (lfo) lfo.connect(s.detune);
    if (t + dur < t + buf.duration) { g.gain.setValueAtTime(vel, t + dur); g.gain.setTargetAtTime(0, t + dur, rel / 5); }
    // 力度越大越亮：用一个高架滤波
    const br = this.filt('highshelf', 2500, 0.7, (vel - 0.6) * 10);
    this.chain(s, br, g, dest);
  }

  /** KS 拨弦家族：opts {decay, blend, bright, pick, slide(半音), slideT, vib(音分), buzz, lp, rel} */
  pluck(t, m, dur, vel, dest, o = {}) {
    const { decay = 0.996, blend = 0.5, bright = 0.7, pick = 0, slide = 0, slideT = 0.12, slideAt = 0, vib = 0, vibRate = 5, buzz = 0, lp = 0, rel = 0.1, len = 3, lfo = null } = o;
    const f = hz(m);
    const key = `ks${m}|${decay}|${blend}|${bright}|${pick}|${len}`;
    const K = this.cached(key, () => { const r = ksData(f, len, { decay, blend, bright, pick, seed: m * 13 + 7 }); const b = this.mkBuf(r.data); b.f0 = r.f0; return b; });
    const rate = f / K.f0;
    const end = t + Math.min(len, dur + rel * 2) + 0.01;
    const s = this.src(K, t, end, { rate });
    if (slide) {
      const t1 = t + slideAt;
      s.playbackRate.setValueAtTime(slideAt > 0 ? rate : rate * Math.pow(2, slide / 12), t);
      if (slideAt > 0) { s.playbackRate.setValueAtTime(rate, t1); s.playbackRate.exponentialRampToValueAtTime(rate * Math.pow(2, slide / 12), t1 + slideT); }
      else s.playbackRate.exponentialRampToValueAtTime(rate, t + slideT);
    }
    if (vib) {
      const l = this.osc('sine', vibRate, t, end), lg = this.gain(0);
      lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(vib, t + Math.min(0.5, dur));
      this.chain(l, lg, s.detune);
    }
    if (lfo) lfo.connect(s.detune);
    let node = s;
    if (buzz) {
      const ws = this.ctx.createWaveShaper(), N = 1025, c = new Float32Array(N);
      for (let i = 0; i < N; i++) { const x = (i / (N - 1)) * 2 - 1; c[i] = Math.tanh(x * (1 + buzz * 3)) + buzz * 0.3 * x * x; }
      ws.curve = c; const pre = this.gain(0.8), hp = this.filt('highpass', 120);
      node = this.chain(s, pre, ws, hp);
    }
    if (lp) node = this.chain(node, this.filt('lowpass', lp, 0.7));
    const g = this.gain(vel);
    if (dur < len) { g.gain.setValueAtTime(vel, t + dur); g.gain.setTargetAtTime(0, t + dur, rel / 5); }
    this.chain(node, g, dest);
  }
  guqin(t, m, dur, vel, dest, o = {}) {
    this.pluck(t, m, dur, vel, dest, { decay: 0.9993, blend: 0.45, bright: 0.35, pick: 0.13, lp: 2600, len: 3.5, rel: 0.4, ...o });
  }

  bell(kind, t, m, vel, dest, { f = null, rate = 1, lfo = null, dur = null, rel = 0.3 } = {}) {
    const B = BELL[kind], f0 = f ?? hz(m);
    const key = `bell${kind}${f0.toFixed(2)}`;
    const buf = this.cached(key, () => this.mkBuf(normalize(additive(B.dur, B.parts.map(([r, a, T]) => [f0 * r, a, T * Math.min(1.6, Math.max(0.5, Math.pow(440 / f0, 0.35)))]), { click: B.click, seed: Math.round(f0) }), 0.6)));
    this.playBuf(buf, t, vel, dest, { rate, detuneLFO: lfo, dur, rel });
  }
  /** 任意分音表的一次性敲击（拟音用） */
  hit(t, parts, dur, g, dest, opts = {}) {
    const key = 'hit' + JSON.stringify(parts) + JSON.stringify(opts);
    const buf = this.cached(key, () => this.mkBuf(normalize(additive(dur, parts, opts), 0.6)));
    this.playBuf(buf, t, g, dest);
  }

  /** 弦乐：3 路失谐锯齿波 → 低通 → 慢起音 */
  strings(t, ms, dur, vel, dest, { a = 0.35, r = 0.5, lp = 1400, det = 9, s = 1, trem = 0, lpEnv = 0 } = {}) {
    for (const m of ms) {
      const f = hz(m), g = this.gain(0), fl = this.filt('lowpass', lp, 0.8);
      if (lpEnv) { fl.frequency.setValueAtTime(lp * lpEnv, t); fl.frequency.setTargetAtTime(lp, t, 0.25); }
      const stop = this.adsr(g.gain, t, dur, vel / Math.sqrt(ms.length), a, 0.4, s, r);
      for (const d of [-det, 0.3, det]) {
        const o = this.osc('sawtooth', f, t, stop); o.detune.value = d + (m % 3) * 0.7;
        const og = this.gain(0.33); this.chain(o, og, fl);
      }
      let node = this.chain(fl, g);
      if (trem) {
        const tg = this.gain(1 - trem / 2), l = this.osc('sine', 7, t, stop), lg = this.gain(trem / 2);
        this.chain(l, lg, tg.gain); node = this.chain(node, tg);
      }
      node.connect(dest);
    }
  }

  /** 箫：三角波 + 二次谐波 + 气声 + 颤音 */
  xiao(t, m, dur, vel, dest, { slide = 0 } = {}) {
    const f = hz(m), stop = t + dur + 0.5;
    const g = this.gain(0);
    this.adsr(g.gain, t, dur, vel, 0.07, 0.3, 0.85, 0.18);
    const o1 = this.osc('triangle', f, t, stop), o2 = this.osc('sine', f * 2, t, stop), g2 = this.gain(0.12);
    const lp = this.filt('lowpass', 2400, 0.5);
    const l = this.osc('sine', 5.2, t, stop), lg = this.gain(0);
    lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(0, t + 0.25); lg.gain.linearRampToValueAtTime(14, t + Math.max(0.3, dur));
    this.chain(l, lg); lg.connect(o1.detune); lg.connect(o2.detune);
    if (slide) for (const o of [o1, o2]) { o.detune.setValueAtTime(slide * 100, t); o.detune.linearRampToValueAtTime(0, t + 0.09); }
    o1.connect(lp); this.chain(o2, g2, lp); this.chain(lp, g, dest);
    // 气声
    const n = this.noiseSrc(t, stop, 'B'), bp = this.filt('bandpass', f, 9), ng = this.gain(0);
    this.adsr(ng.gain, t, dur, vel * 0.5, 0.04, 0.2, 0.45, 0.15);
    this.chain(n, bp, ng, dest);
    this.nz(t, { type: 'highpass', f: 3500, T: 0.08, a: 0.01, g: vel * 0.06, which: 'B' }, dest);
  }

  sine(t, m, dur, vel, dest, { a = 0.006, r = 0.06, s = 0.8, f = null } = {}) {
    const g = this.gain(0), stop = this.adsr(g.gain, t, dur, vel, a, 0.2, s, r);
    this.chain(this.osc('sine', f ?? hz(m), t, stop), g, dest);
  }

  /** 芯片：单周期波表循环 + 60 Hz 步进包络 */
  chip(t, m, dur, vel, dest, wave = 'p25', { decay = 0.6, f = null } = {}) {
    const fr = f ?? hz(m), s = this.src(this.waves[wave], t, t + dur + 0.005, { loop: true, rate: fr / 100 });
    const g = this.gain(0), steps = Math.max(1, Math.floor(dur * 60));
    for (let i = 0; i < steps; i++) g.gain.setValueAtTime(vel * Math.max(0.25, 1 - (decay * i) / Math.max(steps, 8)), t + i / 60);
    g.gain.setValueAtTime(0, t + dur);
    this.chain(s, g, dest);
  }
  chipNoise(t, dur, vel, dest, { short = false, hp = 0, rate = 1 } = {}) {
    const s = this.src(short ? this.lfsrS : this.lfsrL, t, t + dur + 0.005, { loop: true, rate, offset: Math.floor(this.R() * SR) / SR });
    const g = this.gain(0), steps = Math.max(1, Math.round(dur * 60));
    for (let i = 0; i < steps; i++) g.gain.setValueAtTime(vel * (1 - i / steps), t + i / 60);
    g.gain.setValueAtTime(0, t + dur);
    let n = s; if (hp) n = this.chain(s, this.filt('highpass', hp));
    this.chain(n, g, dest);
  }

  /** FM 电钢琴：1:1 主调制 + 14:1 金属音叉 */
  fmEP(t, m, dur, vel, dest, { lfo = null } = {}) {
    const f = hz(m), stop = t + dur + 0.6;
    const car = this.osc('sine', f, t, stop), mod = this.osc('sine', f, t, stop), tine = this.osc('sine', f * 14, t, stop);
    const mg = this.gain(0), tg = this.gain(0);
    mg.gain.setValueAtTime(f * 1.8 * vel, t); mg.gain.setTargetAtTime(f * 0.35, t, 0.3);
    tg.gain.setValueAtTime(f * 0.9, t); tg.gain.setTargetAtTime(0, t, 0.02);
    this.chain(mod, mg, car.frequency); this.chain(tine, tg, car.frequency);
    const g = this.gain(0); this.adsr(g.gain, t, dur, vel, 0.002, 1.0, 0.35, 0.3);
    if (lfo) { lfo.connect(car.detune); lfo.connect(mod.detune); }
    this.chain(car, g, dest);
  }

  /** 拨号式 Lo-fi：双音 → 位压缩 → 电话频带 */
  dialChain(dest) {
    if (this._dial) return this._dial;
    const ws = this.ctx.createWaveShaper(), N = 4097, c = new Float32Array(N);
    for (let i = 0; i < N; i++) { const x = (i / (N - 1)) * 2 - 1; c[i] = Math.round(x * 6) / 6; }
    ws.curve = c;
    const inp = this.gain(1);
    this.chain(inp, ws, this.filt('highpass', 320, 0.7), this.filt('lowpass', 3200, 0.9), this.gain(0.8), dest);
    return (this._dial = inp);
  }
  dial(t, m, dur, vel, dest) {
    const inp = this.dialChain(dest), f = hz(m), g = this.gain(0), stop = t + dur + 0.05;
    this.adsr(g.gain, t, dur * 0.8, vel, 0.003, 0.05, 0.9, 0.02);
    for (const [r, a] of [[1, 0.55], [1.5, 0.35], [2, 0.1]]) { const o = this.osc('sine', f * r, t, stop), og = this.gain(a); this.chain(o, og, g); }
    g.connect(inp);
  }

  /** 短视频式明亮拨奏：双锯齿 → 包络低通 */
  pluckSaw(t, m, dur, vel, dest) {
    const f = hz(m), stop = t + dur + 0.4, fl = this.filt('lowpass', 600, 3), g = this.gain(0);
    fl.frequency.setValueAtTime(5000, t); fl.frequency.setTargetAtTime(700, t, 0.08);
    for (const d of [-6, 6]) { const o = this.osc('sawtooth', f, t, stop); o.detune.value = d; this.chain(o, this.gain(0.5), fl); }
    this.adsr(g.gain, t, dur, vel, 0.003, 0.15, 0.4, 0.12);
    this.chain(fl, g, dest);
  }

  // ------------------------------------------------------------ 鼓
  kick(t, vel, dest, { f0 = 140, f1 = 46, T = 0.45, click = 0.25 } = {}) {
    this.thump(t, f0, f1, 0.11, T, vel, dest);
    if (click) this.nz(t, { type: 'highpass', f: 2500, T: 0.012, g: vel * click }, dest);
  }
  handdrum(t, kind, vel, dest) {
    if (kind === 'D') { this.thump(t, 190, 115, 0.06, 0.35, vel, dest); this.nz(t, { f: 350, q: 1, T: 0.08, g: vel * 0.3 }, dest); }
    else { this.nz(t, { f: 3200, q: 1.4, T: 0.06, g: vel * 0.7 }, dest); this.thump(t, 700, 520, 0.02, 0.05, vel * 0.25, dest); }
  }
  tom(t, vel, dest, f = 120) { this.thump(t, f, f * 0.65, 0.08, 0.32, vel, dest); this.nz(t, { type: 'lowpass', f: 900, T: 0.05, g: vel * 0.25 }, dest); }
  taiko(t, kind, vel, dest) {
    if (kind === 'don') { this.thump(t, 82, 52, 0.12, 0.9, vel, dest); this.nz(t, { type: 'lowpass', f: 260, T: 0.18, g: vel * 0.5 }, dest); }
    else { this.nz(t, { f: 2400, q: 2, T: 0.03, g: vel * 0.6 }, dest); this.thump(t, 950, 880, 0.01, 0.025, vel * 0.3, dest); }
  }
  clap(t, vel, dest) {
    for (const d of [0, 0.011, 0.022]) this.nz(t + d, { f: 1200, q: 1.1, T: d === 0.022 ? 0.16 : 0.012, g: vel }, dest);
  }
  hat(t, vel, dest, open = false) { this.nz(t, { type: 'highpass', f: 7500, q: 0.7, T: open ? 0.28 : 0.045, g: vel }, dest); }
  muyu(t, m, vel, dest) {
    const f = hz(m);
    this.thump(t, f * 1.05, f, 0.015, 0.11, vel, dest);
    this.thump(t, f * 2.32, f * 2.3, 0.01, 0.04, vel * 0.25, dest);
    this.nz(t, { f, q: 8, T: 0.05, g: vel * 0.5 }, dest);
  }
  tabla(t, kind, vel, dest) {
    if (kind === 'ge') { // 低音鼓：音高上扬
      const o = this.osc('sine', 80, t, t + 0.7), g = this.gain(0);
      o.frequency.setValueAtTime(78, t); o.frequency.linearRampToValueAtTime(108, t + 0.12); o.frequency.exponentialRampToValueAtTime(92, t + 0.5);
      this.perc(g.gain, t, vel, 0.55); this.chain(o, g, dest);
    } else { // 高音鼓 na/tin：有音高的鸣响
      this.hit(t, [[hz(62), 1, 0.45], [hz(62) * 2.02, 0.5, 0.3], [hz(62) * 3.01, 0.3, 0.2], [hz(62) * 4.1, 0.15, 0.1]], 0.6, vel, dest, { click: 0.4 });
    }
  }
  accent(t, vel = 1) { // 过框强拍：低音 + 轻镲
    const d = this.out('music', 0, 0.15, 1);
    this.thump(t, 62, 40, 0.18, 0.8, 0.32 * vel, d);
    this.nz(t, { type: 'highpass', f: 5200, q: 0.5, T: 1.3, a: 0.002, g: 0.05 * vel, which: 'B' }, this.out('music', 0.3, 0.3, 1));
  }

  // ------------------------------------------------------------ 环境
  /** 远处人声嘈杂：滤波噪声 + 缓慢起伏 + 稀疏"音节"爆发 */
  murmur(t0, t1, level, seed) {
    const r = rng(seed), d = this.out('sfx', 0, 0.35, 1);
    for (const [f, q, w] of [[480, 0.9, 1], [1150, 1.4, 0.6]]) {
      const s = this.noiseSrc(t0, t1 + 0.1), fl = this.filt('bandpass', f, q), g = this.gain(0);
      const n = Math.max(2, Math.round((t1 - t0) * 6)), curve = new Float32Array(n);
      let v = 0.7;
      for (let i = 0; i < n; i++) {
        v += (r() - 0.5) * 0.25; v = Math.min(1, Math.max(0.45, v));
        const edge = Math.min(1, i / 6, (n - 1 - i) / 6);
        curve[i] = level * w * v * edge;
      }
      g.gain.setValueCurveAtTime(curve, t0, t1 - t0);
      this.chain(s, fl, g, d);
    }
    // 音节
    for (let t = t0 + 0.2; t < t1 - 0.3; t += 0.08 + r() * 0.22) {
      const pan = (r() - 0.5) * 1.2;
      this.nz(t, { f: 500 + r() * 1300, q: 3 + r() * 4, a: 0.02 + r() * 0.03, T: 0.1 + r() * 0.15, g: level * (0.6 + r()) * 1.3 }, this.out('sfx', Math.round(pan * 4) / 4, 0.4, 1));
    }
  }
  clinks(t0, t1, rate, level, seed) {
    const r = rng(seed);
    for (let t = t0 + r() / rate; t < t1 - 0.2; t += (0.4 + r() * 1.2) / rate) {
      const f = 1900 + r() * 2200, pan = Math.round((r() - 0.5) * 6) / 4;
      this.hit(t, [[f, 0.6, 0.35], [f * 1.53, 0.35, 0.25], [f * 2.7, 0.2, 0.15]], 0.5, level * (0.5 + r() * 0.5), this.out('sfx', pan, 0.4, 1), { click: 0.3 });
    }
  }
  bubbles(t0, dur, density, level, seed, dest = null) {
    const r = rng(seed), d = dest ?? this.out('sfx', 0, 0.25, 1);
    for (let t = t0 + r() * 0.1; t < t0 + dur; t += (0.3 + r() * 1.4) / density) {
      const f = 160 + r() * 240, o = this.osc('sine', f, t, t + 0.12), g = this.gain(0);
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (2 + r()), t + 0.03 + r() * 0.03);
      this.perc(g.gain, t, level * (0.5 + r() * 0.5), 0.07, 0.004);
      this.chain(o, g, d);
    }
    const s = this.noiseSrc(t0, t0 + dur + 0.1), fl = this.filt('lowpass', 380, 0.7), g = this.gain(0);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(level * 0.25, t0 + 0.2);
    g.gain.setValueAtTime(level * 0.25, t0 + dur - 0.2); g.gain.linearRampToValueAtTime(0, t0 + dur);
    this.chain(s, fl, g, d);
  }

  // =================================================================
  // 编曲
  // =================================================================
  phrase(k, T0 = panelStart(k), theme = S.themeOf(k)) {
    return theme.map(([b, d, m]) => ({ t: T0 + b * BEAT, d: d * BEAT, m }));
  }
  harmony(k, T0 = panelStart(k), harm = S.harmOf(k)) {
    return harm.map((n, i) => ({ t: T0 + i * (BAR / 2), d: BAR / 2, n, ...S.chord(n) }));
  }
  bassOf(root) { return root > 46 ? root - 12 : root; } // D2..A2 一带

  music() {
    this.accentsAll();
    this.intro();
    for (let k = 1; k <= 20; k++) this['seg_' + S.ORCH[k].style](k, S.ORCH[k]);
    this.outro();
  }
  accentsAll() {
    for (const t of S.BOUNDARIES) if (t !== 89.0) this.accent(t, t === 125 ? 0.8 : 1);
    this.accent(89.0, 0.7);
  }

  mo(o, pan = 0, sendMul = 1, g = 1) { return this.out('music', pan, Math.min(1, o.rev * sendMul), o.gain * g); }

  intro() {
    const o = S.ORCH[0], d = this.mo(o, 0, 1, 1), dl = this.mo(o, -0.35, 1, 1), dr = this.mo(o, 0.35, 1, 1);
    this.strings(0.0, [38, 45], 2.05, 0.30, d, { a: 1.4, r: 0.3, lp: 700 });
    this.strings(2.0, [26, 38, 45, 50], 2.1, 0.55, d, { a: 0.03, r: 0.5, lp: 1200, lpEnv: 2.2 }); // 招牌揭开：低弦重音
    this.strings(2.0, [54, 57], 2.0, 0.16, dr, { a: 0.6, r: 0.6, lp: 1600 });
    // 主旋律第一句的影子（大提琴音区），4–5 s 两拍预备
    const hint = [[2.0, 1, 57], [3.0, 0.5, 57], [3.5, 0.5, 59], [4.0, 0.5, 52], [4.5, 0.5, 54]];
    for (const [t, dd, m] of hint) this.strings(t, [m], dd + 0.05, 0.24, dl, { a: 0.08, r: 0.25, lp: 1500, det: 6 });
    this.strings(4.0, [38, 45], 1.0, 0.22, d, { a: 0.25, r: 0.2, lp: 800 });
    // 纸面轻噪声
    const s = this.noiseSrc(0, 5.2), bp = this.filt('bandpass', 3000, 0.6), g = this.gain(0);
    const r = rng(11), n = 50, c = new Float32Array(n);
    for (let i = 0; i < n; i++) c[i] = 0.018 * (0.4 + r()) * Math.min(1, i / 4, (n - 1 - i) / 4);
    g.gain.setValueCurveAtTime(c, 0, 5.0);
    this.chain(s, bp, g, this.out('sfx', 0, 0.2, 1));
  }

  seg_rockart(k, o) {
    const T0 = panelStart(k), mel = this.phrase(k), dm = this.mo(o, 0, 1), dp = this.mo(o, -0.25, 1), dh = this.mo(o, 0.3, 1);
    for (const n of mel) this.pluck(n.t, n.m, n.d, 0.5, dp, { decay: 0.994, blend: 0.5, bright: 0.6, len: 2, rel: 0.08 });
    for (const h of this.harmony(k)) {
      this.pluck(h.t, this.bassOf(h.root), h.d * 0.9, 0.45, dm, { decay: 0.995, bright: 0.4, len: 2 });
      this.pluck(h.t + BEAT, h.root + 12 + h.tones[1], 0.3, 0.16, dh, { decay: 0.99, bright: 0.7, len: 1 });
    }
    for (let b = 0; b < 12; b++) {
      const t = T0 + b * BEAT;
      if (b % 4 === 0 || b % 4 === 2) this.kick(t, 0.55, dm, { f0: 110, f1: 45, T: 0.5, click: 0.1 });
      this.handdrum(t + BEAT / 2, 'T', 0.18, dh);
      if (b % 4 === 3) this.handdrum(t + 0.75 * BEAT, 'T', 0.12, dh);
    }
  }
  seg_egypt(k, o) {
    const T0 = panelStart(k), mel = this.phrase(k), dm = this.mo(o, 0, 1), dp = this.mo(o, 0.2, 1), dh = this.mo(o, -0.3, 1);
    for (const n of mel) this.pluck(n.t, n.m, n.d, 0.45, dp, { decay: 0.993, blend: 0.3, bright: 0.85, pick: 0.2, len: 2, buzz: 0.25, rel: 0.08 });
    for (let bar = 0; bar < 3; bar++) {
      const t = T0 + bar * BAR;
      this.pluck(t, 38, 1.9, 0.35, dm, { decay: 0.996, bright: 0.4, len: 2 });
      this.pluck(t, 45, 1.9, 0.18, dm, { decay: 0.996, bright: 0.4, len: 2 });
      // 手鼓 doum-tek：D . T T | D . T .
      for (const [b, kind, v] of [[0, 'D', 0.5], [1, 'T', 0.25], [1.5, 'T', 0.2], [2, 'D', 0.42], [3, 'T', 0.25], [3.5, 'T', 0.12]]) this.handdrum(t + b * BEAT, kind, v, kind === 'D' ? dm : dh);
    }
  }
  seg_han(k, o) {
    const T0 = panelStart(k), mel = this.phrase(k), db = this.mo(o, 0.15, 1), dq = this.mo(o, -0.3, 0.8);
    for (const n of mel) this.bell('bianzhong', n.t, n.m - 12, n.d >= 1 ? 0.5 : 0.42, db);
    for (const h of this.harmony(k)) if ((h.t - T0) % BAR === 0) this.guqin(h.t, h.root, 1.9, 0.35, dq);
    this.bell('bianzhong', T0, 38, 0.35, db); // 低钟定调
  }
  seg_tang(k, o) {
    const T0 = panelStart(k), mel = this.phrase(k), dq = this.mo(o, 0.1, 1), dl = this.mo(o, -0.35, 0.9);
    for (const n of mel) {
      const long = n.d >= 1;
      this.guqin(n.t, n.m - 12, n.d + 0.25, 0.55, dq, long ? { slide: -1, slideT: 0.09, vib: 12 } : {});
    }
    for (const h of this.harmony(k)) if ((h.t - T0) % BAR === 0) {
      this.guqin(h.t, this.bassOf(h.root), 1.9, 0.3, dl);
      this.bell('fanyin', h.t + 3 * BEAT, null, 0.12, dl, { f: hz(h.root + 24 + h.tones[2]) });
    }
  }
  seg_song(k, o) {
    const T0 = panelStart(k), mel = this.phrase(k), dx = this.mo(o, 0.15, 1), dq = this.mo(o, -0.3, 1);
    for (const n of mel) this.xiao(n.t, n.m, n.d * 0.95, 0.32, dx, { slide: n.d >= 1 ? -1 : 0 });
    for (const h of this.harmony(k)) {
      const [a, b, c] = [this.bassOf(h.root), h.root + 7, h.root + 12];
      this.guqin(h.t, a, 1.0, 0.3, dq); this.guqin(h.t + BEAT, b > 57 ? b - 12 : b, 0.6, 0.18, dq);
    }
  }
  seg_jiehua(k, o) {
    const T0 = panelStart(k), mel = this.phrase(k), dq = this.mo(o, 0, 1), dw = this.mo(o, 0.4, 0.5), dl = this.mo(o, -0.3, 1);
    for (const n of mel) this.guqin(n.t, n.m - 12, n.d + 0.2, 0.55, dq, n.d >= 1 ? { slide: -1, slideT: 0.08, vib: 10 } : {});
    for (const h of this.harmony(k)) this.guqin(h.t, this.bassOf(h.root), 0.9, 0.22, dl);
    for (let b = 0; b < 12; b++) this.muyu(T0 + b * BEAT, b % 4 === 0 ? 76 : 72, b % 4 === 0 ? 0.22 : 0.12, dw);
    this.murmur(T0 - 0.3, T0 + 6.2, 0.01, 606); // 街市人声极轻
  }
  seg_maya(k, o) {
    const T0 = panelStart(k), mel = this.phrase(k), dm = this.mo(o, 0.15, 1), dd = this.mo(o, -0.2, 1), db = this.mo(o, 0, 1);
    for (const n of mel) {
      this.bell('marimba', n.t, n.m, 0.55, dm);
      if (n.d >= 1) this.bell('marimba', n.t + BEAT / 2, n.m, 0.25, dm); // 木琴滚奏感
    }
    for (const h of this.harmony(k)) { this.bell('marimba', h.t, this.bassOf(h.root) + 12, 0.4, db); this.bell('marimba', h.t + BEAT, h.root + 12 + h.tones[2], 0.2, db); }
    for (let b = 0; b < 12; b++) {
      const t = T0 + b * BEAT;
      this.tom(t, b % 2 === 0 ? 0.45 : 0.2, dd, b % 4 === 0 ? 105 : 140);
      if (b % 4 === 3) this.tom(t + BEAT / 2, 0.22, dd, 170);
    }
  }
  seg_mughal(k, o) {
    const T0 = panelStart(k), mel = this.phrase(k), ds = this.mo(o, 0.15, 1), dt = this.mo(o, -0.35, 1), dd = this.mo(o, 0, 0.6);
    for (const n of mel) this.pluck(n.t, n.m, n.d + 0.1, 0.42, ds, { decay: 0.997, blend: 0.25, bright: 0.9, pick: 0.08, buzz: 0.6, len: 2.5, slide: n.d >= 1 ? -2 : 0, slideT: 0.14, vib: n.d >= 1 ? 18 : 0 });
    // 面剂点亮一串高音（local 4.5–5.0 的上行琶音）
    [74, 76, 78, 81, 83, 86].forEach((m, i) => this.pluck(T0 + 4.5 + i * 0.0833, m, 0.3, 0.22, ds, { decay: 0.995, blend: 0.25, bright: 0.9, buzz: 0.5, len: 1 }));
    // 坦布拉持续音：Pa Sa Sa Sa
    for (let bar = 0; bar < 3; bar++) [45, 50, 50, 38].forEach((m, i) => this.pluck(T0 + bar * BAR + i * BEAT, m, 1.8, 0.16, dd, { decay: 0.9992, blend: 0.35, bright: 0.6, buzz: 0.8, len: 2.5 }));
    // 塔布拉
    for (let bar = 0; bar < 3; bar++) {
      const t = T0 + bar * BAR;
      for (const [b, kind, v] of [[0, 'ge', 0.4], [0.5, 'na', 0.2], [1, 'na', 0.25], [1.5, 'ge', 0.25], [2, 'ge', 0.35], [2.5, 'na', 0.2], [3, 'na', 0.28], [3.5, 'na', 0.15]]) this.tabla(t + b * BEAT, kind, v, dt);
    }
  }
  seg_bada(k, o) {
    const T0 = panelStart(k), mel = this.phrase(k), dx = this.mo(o, 0.2, 1), dq = this.mo(o, -0.3, 1);
    // 箫主奏，第 2 小节（摔面的地方）让出空间：只留长音
    for (const n of mel) {
      const inBar2 = n.t >= T0 + BAR && n.t < T0 + 2 * BAR;
      if (inBar2 && n.d < 1) continue;
      this.xiao(n.t, n.m, n.d * 0.95, inBar2 ? 0.2 : 0.3, dx, { slide: n.d >= 1 ? -1 : 0 });
    }
    for (const h of this.harmony(k)) if ((h.t - T0) % BAR === 0) this.guqin(h.t, this.bassOf(h.root), 1.9, 0.32, dq, { slide: -1, slideT: 0.2, slideAt: 1.2 });
  }
  seg_wayang(k, o) {
    const T0 = panelStart(k), mel = this.phrase(k), ds = this.mo(o, 0.1, 1), dn = this.mo(o, 0.4, 0.8), dg = this.mo(o, -0.2, 1.2);
    for (const n of mel) this.bell('saron', n.t, n.m, 0.42, ds, { dur: n.d + 0.15, rel: 0.25 });
    // 伯能（bonang）八分音符交错
    for (const h of this.harmony(k)) {
      const pcs = [h.root + 24, h.root + 24 + h.tones[1], h.root + 24 + h.tones[2], h.root + 36];
      for (let i = 0; i < 4; i++) this.bell('bonang', h.t + i * BEAT / 2, pcs[(i * 3) % 4] - 12 + 12, 0.16, dn);
    }
    this.bell('gong', T0, null, 0.55, dg, { f: hz(38) });
    this.bell('gong', T0 + 2 * BAR, null, 0.3, dg, { f: hz(45) }); // kempul
  }
  seg_ukiyoe(k, o) {
    const T0 = panelStart(k), mel = this.phrase(k), ds = this.mo(o, 0.2, 1), dt = this.mo(o, -0.1, 1.3);
    for (const n of mel) {
      this.pluck(n.t, n.m, Math.min(n.d, 0.4), 0.45, ds, { decay: 0.985, blend: 0.15, bright: 0.95, pick: 0.06, buzz: 0.45, len: 1.2, rel: 0.05 });
      this.nz(n.t, { type: 'highpass', f: 2500, T: 0.02, g: 0.08 }, ds); // 拨子
    }
    for (const h of this.harmony(k)) this.pluck(h.t + BEAT, h.root + 12, 0.3, 0.18, ds, { decay: 0.985, blend: 0.15, bright: 0.9, buzz: 0.4, len: 1 });
    for (let bar = 0; bar < 3; bar++) {
      const t = T0 + bar * BAR;
      this.taiko(t, 'don', 0.65, dt);
      this.taiko(t + 1.5 * BEAT, 'ka', 0.25, dt);
      this.taiko(t + 2 * BEAT, 'don', 0.4, dt);
      this.taiko(t + 3 * BEAT, 'ka', 0.2, dt);
      this.taiko(t + 3.5 * BEAT, 'ka', 0.25, dt);
    }
  }
  seg_postimp(k, o) {
    const T0 = panelStart(k), mel = this.phrase(k), dp = this.mo(o, 0.1, 1), ds = this.mo(o, -0.3, 1), da = this.mo(o, 0.35, 1);
    for (const n of mel) this.piano(n.t, n.m + 12, n.d + 0.2, 0.42, dp, { rel: 0.4 });
    for (const h of this.harmony(k)) {
      const ext = h.tones[1] === 3 ? [10, 14] : [11, 14]; // 七、九音：印象派色彩
      if ((h.t - T0) % BAR === 0) this.strings(h.t, S.voicing(h.n, 52, 4, ext), 2.0, 0.22, ds, { a: 0.5, r: 0.6, lp: 1800 });
      const arp = S.voicing(h.n, 57, 4, ext);
      arp.forEach((m, i) => this.piano(h.t + i * BEAT / 2, m, 0.6, 0.16, da, { rel: 0.5 }));
    }
  }
  seg_expr(k, o) {
    const T0 = panelStart(k), END = S.SILENCE[0] - 0.12, ds = this.mo(o, -0.2, 1), dh = this.mo(o, 0.3, 1), dd = this.mo(o, 0, 0.6);
    // 低音长音
    this.strings(T0, [26, 38], END - T0, 0.42, dd, { a: 1.2, r: 0.06, lp: 320, det: 12 });
    // 不协和弦乐（颤弓）
    this.strings(T0, [62, 63, 68], 2.0, 0.2, ds, { a: 0.6, r: 0.3, lp: 2200, trem: 0.6 });
    this.strings(T0 + 2, [61, 62, 67, 70], END - T0 - 2, 0.24, ds, { a: 0.4, r: 0.06, lp: 2400, trem: 0.7 });
    // 主旋律第一小节的变形（降 VI、降 III：B→Bb、F#→F）
    const bent = { 71: 70, 66: 65 };
    for (const n of this.phrase(k).filter((n) => n.t < T0 + BAR)) this.strings(n.t, [(bent[n.m] ?? n.m) + 12], n.d, 0.16, dh, { a: 0.05, r: 0.15, lp: 3000, det: 4 });
    // 静音之后：低音 + Dm 和弦轻轻回来，交给 14
    const R = S.SILENCE[1];
    this.strings(R, [38], 83.0 - R, 0.3, dd, { a: 0.3, r: 0.3, lp: 300 });
    this.strings(R, [50, 57, 62, 65], 83.0 - R, 0.2, ds, { a: 0.35, r: 0.25, lp: 1600 });
  }
  seg_silent(k, o) {
    const T0 = panelStart(k), mel = this.phrase(k), dr = this.mo(o, 0.15, 1), dl = this.mo(o, -0.15, 1);
    const end = panelStart(k + 1);
    for (const n of mel) {
      const dur = Math.min(n.d, end - n.t - 0.005);
      for (const det of [-7, 7]) { this.piano(n.t, n.m + 12, dur, 0.3, dr, { rel: 0.03, detune: det }); this.piano(n.t, n.m, dur, 0.16, dr, { rel: 0.03, detune: det }); }
      if (n.d >= 1 && n.t > T0) this.piano(n.t - 0.07, n.m + 11, 0.07, 0.12, dr, { rel: 0.03 }); // 半音倚音
    }
    // Stride 左手：低音—和弦—五度—和弦
    for (const h of this.harmony(k)) {
      const bass = this.bassOf(h.root), chordV = S.voicing(h.n, 55, 3);
      const halfIdx = Math.round((h.t - T0) / (BAR / 2));
      const b1 = halfIdx % 2 === 0 ? bass : bass + 7 > 50 ? bass - 5 : bass + 7;
      this.piano(h.t, b1, 0.45, 0.42, dl, { rel: 0.03 });
      this.piano(h.t, b1 - 12, 0.45, 0.18, dl, { rel: 0.03 });
      for (const m of chordV) this.piano(h.t + BEAT, m, Math.min(0.3, end - h.t - BEAT - 0.005), 0.18, dl, { rel: 0.03 });
    }
  }
  seg_scope(k, o) {
    const T0 = panelStart(k), mel = this.phrase(k), dl = this.mo(o, 0.1, 1), db = this.mo(o, -0.1, 1);
    for (const n of mel) this.sine(n.t, n.m + 12, n.d * 0.9, 0.3, dl, { a: 0.004, r: 0.05, s: 0.85 });
    for (const h of this.harmony(k)) {
      this.sine(h.t, this.bassOf(h.root), h.d * 0.95, 0.35, db, { a: 0.004, r: 0.04, s: 0.9 });
      this.sine(h.t + BEAT, h.root + 12 + h.tones[2], BEAT * 0.4, 0.08, db, { a: 0.003, r: 0.03 });
    }
  }
  seg_pixel(k, o) {
    const T0 = panelStart(k), mel = this.phrase(k), dl = this.mo(o, 0.2, 1), da = this.mo(o, -0.35, 1), db = this.mo(o, 0, 1);
    for (const n of mel) this.chip(n.t, n.m + 12, n.d * 0.9, 0.14, dl, 'p25', { decay: 0.4 });
    for (const h of this.harmony(k)) {
      const arp = [h.root + 24, h.root + 24 + h.tones[1], h.root + 24 + h.tones[2], h.root + 36];
      for (let i = 0; i < 8; i++) this.chip(h.t + i * BEAT / 4, arp[i % 4], BEAT / 4 * 0.8, 0.05, da, 'p125', { decay: 0.8 });
      for (let i = 0; i < 4; i++) this.chip(h.t + i * BEAT / 2, this.bassOf(h.root) + (i % 2 ? 12 : 0), BEAT / 2 * 0.85, 0.32, db, 'tri', { decay: 0 });
    }
    for (let b = 0; b < 12; b++) {
      const t = T0 + b * BEAT;
      if (b % 2 === 0) { this.chip(t, 0, 0.08, 0.35, db, 'tri', { f: 110, decay: 1 }); this.chipNoise(t, 0.05, 0.08, db, { rate: 0.5 }); }
      else this.chipNoise(t, 0.12, 0.12, db, { rate: 1 });
      this.chipNoise(t + BEAT / 2, 0.03, 0.05, da, { short: true, hp: 5000 });
    }
  }
  seg_chat(k, o) {
    const T0 = panelStart(k), mel = this.phrase(k), dl = this.mo(o, 0.15, 1), db = this.mo(o, 0, 0.5);
    for (const n of mel) this.dial(n.t, n.m + 12, n.d * 0.75, 0.22, dl);
    // 拨号开场的短"调制解调器"啁啾（效果）
    for (let i = 0; i < 6; i++) this.dial(T0 + 5.25 + i * 0.04, [86, 79, 88, 81, 90, 83][i], 0.035, 0.08, dl);
    // Lo-fi 轻节拍
    for (let b = 0; b < 12; b++) {
      const t = T0 + b * BEAT;
      if (b % 4 === 0 || b % 8 === 5) this.kick(t, 0.45, db, { f0: 100, f1: 48, T: 0.35, click: 0 });
      if (b % 4 === 2) this.nz(t, { f: 1500, q: 0.8, T: 0.14, g: 0.15 }, db);
      this.hat(t + BEAT * 0.58, 0.035, db);
    }
    for (const h of this.harmony(k)) this.sine(h.t, this.bassOf(h.root), h.d * 0.9, 0.22, db, { a: 0.01, r: 0.08 });
    // 黑胶沙沙
    const r = rng(1717);
    for (let t = T0; t < T0 + 6; t += 0.03 + r() * 0.12) this.nz(t, { type: 'highpass', f: 3000, T: 0.004, g: 0.02 + r() * 0.03 }, db);
  }
  seg_vapor(k, o) {
    const T0 = panelStart(k), mel = this.phrase(k), lpf = this.filt('lowpass', 3000, 0.6);
    lpf.connect(this.mo(o, 0, 1));
    const dep = this.chain(this.gain(1), lpf); // 所有声部经同一低通
    const lfo = this.wow;
    for (const n of mel) this.fmEP(n.t, n.m + 12, n.d * 0.95, 0.22, dep, { lfo });
    for (const h of this.harmony(k)) {
      const v = S.voicing(h.n, 57, 4, [h.tones[1] === 3 ? 10 : 11]);
      const halfIdx = Math.round((h.t - T0) / (BAR / 2));
      for (const m of v) this.fmEP(h.t + (halfIdx % 2 ? BEAT / 2 : 0), m, 0.8, 0.09, dep, { lfo });
    }
    // 无品贝斯：一条三角波，音间滑音
    const hs = this.harmony(k), end = T0 + 6, bo = this.osc('triangle', hz(this.bassOf(hs[0].root)), T0, end + 0.3), bs = this.osc('sine', hz(this.bassOf(hs[0].root)), T0, end + 0.3);
    const bg = this.gain(0), blp = this.filt('lowpass', 700, 1.2);
    lfo.connect(bo.detune); lfo.connect(bs.detune);
    hs.forEach((h, i) => {
      const f = hz(this.bassOf(h.root));
      for (const oo of [bo, bs]) { if (i === 0) oo.frequency.setValueAtTime(f, T0); else oo.frequency.setTargetAtTime(f, h.t - 0.04, 0.03); }
      bg.gain.setValueAtTime(i === 0 ? 0 : 0.12, h.t); bg.gain.linearRampToValueAtTime(0.32, h.t + 0.06); bg.gain.setTargetAtTime(0.18, h.t + 0.06, 0.3);
    });
    bg.gain.setValueAtTime(0.18, end - 0.05); bg.gain.linearRampToValueAtTime(0, end + 0.2);
    this.chain(bo, blp); this.chain(bs, this.gain(0.6), blp); this.chain(blp, bg, dep);
    // 轻拍
    for (let b = 0; b < 12; b++) { const t = T0 + b * BEAT; if (b % 2 === 0) this.kick(t, 0.3, dep, { f0: 90, f1: 45, T: 0.3, click: 0 }); else this.clap(t, 0.08, dep); }
    // ——效果声部（不影响主时间轴）：跳针 + 磁带减速——
    const fx = this.mo(o, 0.4, 1.4, 0.7);
    for (let i = 0; i < 4; i++) this.fmEP(T0 + 3.5 + i * 0.0625, 81, 0.05, 0.08, fx, {}); // 跳针
    const ts = T0 + 5.0, v = [62, 66, 69, 73];
    for (const m of v) {
      const f = hz(m), oo = this.osc('triangle', f, ts, ts + 0.95), g = this.gain(0);
      oo.detune.setValueAtTime(0, ts); oo.detune.linearRampToValueAtTime(-1400, ts + 0.85);
      g.gain.setValueAtTime(0, ts); g.gain.linearRampToValueAtTime(0.05, ts + 0.02); g.gain.linearRampToValueAtTime(0, ts + 0.9);
      this.chain(oo, g, fx);
    }
  }
  seg_vertical(k, o) {
    const T0 = panelStart(k), mel = this.phrase(k), dl = this.mo(o, 0.15, 1), dd = this.mo(o, 0, 0.5), dh = this.mo(o, -0.3, 0.6);
    for (const n of mel) this.pluckSaw(n.t, n.m + 12, n.d * 0.8, 0.16, dl);
    for (let b = 0; b < 12; b++) {
      const t = T0 + b * BEAT;
      this.kick(t, 0.5, dd, { f0: 150, f1: 48, T: 0.32, click: 0.2 });
      if (b % 2 === 1) this.clap(t, 0.22, dh);
      this.hat(t + BEAT / 2, 0.08, dh, b % 4 === 3);
      this.hat(t + BEAT / 4, 0.03, dh); this.hat(t + 3 * BEAT / 4, 0.03, dh);
    }
    // 侧链"抽吸"的低音
    for (const h of this.harmony(k)) for (let i = 0; i < 4; i++) {
      const t = h.t + i * BEAT / 2, g = this.gain(0), m = this.bassOf(h.root);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.28, t + 0.09); g.gain.setTargetAtTime(0, t + 0.2, 0.02);
      this.chain(this.osc('sine', hz(m), t, t + 0.3), g, dd);
    }
    this.murmur(T0, T0 + 6.3, 0.012, 1919);
    this.clinks(T0, T0 + 6, 0.5, 0.05, 1920);
  }
  seg_code(k, o) {
    const T0 = panelStart(k), mel = this.phrase(k), dp = this.mo(o, 0.1, 1), dl = this.mo(o, -0.2, 1);
    for (const n of mel) this.piano(n.t, n.m + 12, n.d + 0.25, 0.42, dp, { rel: 0.35 });
    for (const h of this.harmony(k)) { const v = S.voicing(h.n, 50, 3); v.forEach((m, i) => this.piano(h.t + i * 0.02, m, h.d, 0.14, dl, { rel: 0.4 })); this.piano(h.t, this.bassOf(h.root), h.d, 0.2, dl, { rel: 0.4 }); }
    // 键盘敲击（随代码行）
    const r = rng(2020), dk = this.out('sfx', 0.25, 0.1, 1);
    for (let t = T0 + 0.3; t < T0 + 5.8;) {
      const burst = 4 + Math.floor(r() * 6);
      for (let i = 0; i < burst && t < T0 + 5.8; i++, t += 0.07 + r() * 0.06) { this.nz(t, { f: 3500 + r() * 2000, q: 1.5, T: 0.018, g: 0.03 + r() * 0.02 }, dk); this.thump(t, 320, 250, 0.01, 0.02, 0.025, dk); }
      t += 0.25 + r() * 0.4;
    }
    this.murmur(T0, T0 + 6.3, 0.012, 2021);
    this.clinks(T0, T0 + 6, 0.5, 0.045, 2022);
    this.bubbles(T0, 6, 2.5, 0.03, 2023);
  }
  outro() {
    const o = S.ORCH[21], T0 = S.MAIN_END, dp = this.mo(o, 0.1, 1), dl = this.mo(o, -0.2, 1);
    const A = this.phrase(1, T0, S.THEME_A), B = this.phrase(2, T0 + 6, S.THEME_B).filter((n) => n.t < T0 + 10);
    const tail = [{ t: 135.0, d: 0.5, m: 66 }, { t: 135.5, d: 0.5, m: 64 }];
    for (const n of [...A, ...B, ...tail]) this.piano(n.t, n.m + 12, n.d + 0.25, 0.38, dp, { rel: 0.35 });
    const H = [...this.harmony(1, T0, S.HARM_A), ...this.harmony(2, T0 + 6, S.HARM_B).slice(0, 4)];
    H.push({ t: 135.0, d: 1, n: 'A', ...S.chord('A') });
    for (const h of H) { S.voicing(h.n, 50, 3).forEach((m, i) => this.piano(h.t + i * 0.02, m, h.d, 0.13, dl, { rel: 0.4 })); this.piano(h.t, this.bassOf(h.root), h.d, 0.2, dl, { rel: 0.4 }); }
    // 136.0 终止和弦（琶音式），余音收到 137
    [38, 45, 50, 54, 57, 62, 66, 74].forEach((m, i) => this.piano(136.0 + i * 0.025, m, 1.0, i === 7 ? 0.3 : 0.2, i < 3 ? dl : dp, { rel: 0.5 }));
    // 小店环境声
    this.murmur(T0, S.TOTAL, 0.014, 2121);
    this.clinks(T0, 135.5, 0.6, 0.05, 2122);
    this.bubbles(T0, 11.5, 3, 0.035, 2123);
  }

  // =================================================================
  // 拟音
  // =================================================================
  sfx() {
    for (const e of S.SFX) this['fx_' + e.type](e.t, e, this.out('sfx', 0, 0.2, e.g));
  }
  fx_paper(t, e, d) {
    // 纸张掀开：一串快速衰减的"沙"声 + 低频"呼"
    const r = rng(2);
    for (let i = 0; i < 14; i++) this.nz(t + i * 0.028 + r() * 0.01, { f: 2000 + r() * 2500, q: 0.9, T: 0.05, a: 0.002, g: 0.22 * (1 - i / 16) }, d);
    this.nz(t, { type: 'lowpass', f: 450, T: 0.25, a: 0.01, g: 0.35 }, d);
    this.nz(t + 0.05, { f: 900, q: 0.5, f2: 3500, sweep: 0.3, T: 0.35, a: 0.05, g: 0.12 }, d);
  }
  fx_glow(t, e, d) {
    const dg = this.out('sfx', 0, 0.7, 1);
    [86, 90, 93, 98].forEach((m, i) => {
      const g = this.gain(0), o = this.osc('sine', hz(m), t, t + 2.5);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06 - i * 0.008, t + 0.06 + i * 0.03); g.gain.setTargetAtTime(0, t + 0.1 + i * 0.03, 0.4);
      const l = this.osc('sine', 5 + i, t, t + 2.5), lg = this.gain(6); this.chain(l, lg, o.detune);
      this.chain(o, g, dg);
    });
    this.nz(t, { type: 'highpass', f: 7000, a: 0.08, T: 0.9, g: 0.04 }, dg);
  }
  fx_push(t, e, d) { this.nz(t, { f: 300, q: 1.2, f2: 1500, sweep: 0.45, a: 0.18, T: 0.5, g: 0.12, which: 'B' }, d); }
  fx_lowdrum(t, e, d) {
    const dr = this.out('sfx', 0, 0.35, 1);
    this.thump(t, 85, 42, 0.15, 1.3, 0.8, dr); this.nz(t, { type: 'lowpass', f: 320, T: 0.35, g: 0.5 }, dr); this.nz(t, { type: 'highpass', f: 1800, T: 0.02, g: 0.12 }, dr);
  }
  fx_pluckHit(t, e, d) {
    this.pluck(t, e.midi, 0.8, 0.5 * e.g, d, { decay: 0.994, blend: 0.3, bright: 0.9, pick: 0.15, len: 1.2 });
    this.pluck(t, e.midi + 12, 0.5, 0.18 * e.g, d, { decay: 0.99, blend: 0.3, bright: 0.9, len: 0.8 });
  }
  fx_tamp(t, e, d) {
    this.nz(t, { type: 'lowpass', f: 550, q: 1, T: 0.1, a: 0.002, g: 0.55 }, d);
    this.thump(t, 150, 85, 0.05, 0.1, 0.35, d);
    this.nz(t, { f: 2500, q: 0.7, T: 0.04, g: 0.08 }, d);
  }
  fx_wind(t, e, d) {
    const dur = e.dur, r = rng(29), n = Math.round(dur * 8);
    for (const [f0, q, lvl, w] of [[500, 1.2, 0.07, 'A'], [1300, 2.0, 0.035, 'B']]) {
      const s = this.noiseSrc(t, t + dur + 0.1, w), fl = this.filt('bandpass', f0, q), g = this.gain(0);
      const fc = new Float32Array(n), gc = new Float32Array(n);
      let v = 0.5;
      for (let i = 0; i < n; i++) {
        v += (r() - 0.5) * 0.3; v = Math.min(1, Math.max(0, v));
        fc[i] = f0 * (0.7 + 0.8 * v);
        gc[i] = lvl * (0.4 + 0.6 * v) * Math.min(1, i / 8, (n - 1 - i) / 8);
      }
      fl.frequency.setValueCurveAtTime(fc, t, dur); g.gain.setValueCurveAtTime(gc, t, dur);
      this.chain(s, fl, g, this.out('sfx', w === 'A' ? -0.3 : 0.3, 0.3, 1));
    }
    // 纸卷：细碎的高频摩擦
    for (let tt = t + 0.5; tt < t + dur - 0.5; tt += 0.04 + r() * 0.1) this.nz(tt, { f: 3000 + r() * 3000, q: 2, T: 0.03, g: 0.03 * (0.5 + r()) }, this.out('sfx', 0.4, 0.2, 1));
  }
  fx_toppings(t, e, d) {
    this.thump(t, 160, 80, 0.06, 0.15, 0.45, d);
    this.nz(t, { type: 'lowpass', f: 1500, T: 0.1, g: 0.35 }, d);
    for (const dt of [0.03, 0.07, 0.12, 0.18]) this.nz(t + dt, { f: 900 + dt * 4000, q: 1.5, T: 0.05, g: 0.15 }, d);
    this.hit(t + 0.01, [[2400, 0.5, 0.4], [3700, 0.3, 0.3], [5900, 0.2, 0.2]], 0.5, 0.12, d, { click: 0.2 });
  }
  fx_muyu(t, e, d) { this.muyu(t, e.midi, 0.4 * e.g, this.out('sfx', 0.15, 0.25, 1)); }
  fx_slam(t, e, d) {
    const g = e.g, k = g < 1 ? 1.08 : 1, dr = this.out('sfx', 0, 0.3, 1);
    this.thump(t, 95 * k, 38 * k, 0.09, 0.55, 1.0 * g, dr);        // 面团砸板的闷响
    this.nz(t, { type: 'lowpass', f: 1800, q: 0.9, a: 0.0005, T: 0.08, g: 0.9 * g }, dr); // 拍击
    this.nz(t, { f: 800, q: 0.8, a: 0.0005, T: 0.14, g: 0.4 * g }, dr);
    this.hit(t, [[170 * k, 0.5, 0.38], [315 * k, 0.35, 0.3], [520 * k, 0.25, 0.22], [760 * k, 0.15, 0.15], [1130 * k, 0.08, 0.1]], 0.6, 0.75 * g, dr, { click: 0.3, clickLP: 0.6 }); // 木板共鸣
    this.nz(t + 0.01, { type: 'highpass', f: 3000, a: 0.005, T: 0.22, g: 0.08 * g }, dr); // 面粉
  }
  fx_clank(t, e, d) {
    const k = 1 + (e.i % 2 ? 0.035 : -0.02), dc = this.out('sfx', e.i % 2 ? 0.25 : -0.25, 0.25, 1);
    this.hit(t, [[620 * k, 1, 0.3], [1440 * k, 0.6, 0.22], [2310 * k, 0.4, 0.16], [3550 * k, 0.25, 0.1], [5100 * k, 0.15, 0.06]], 0.4, 0.4 * e.g, dc, { click: 0.4, clickLP: 0.8 });
    this.thump(t, 260, 200, 0.02, 0.06, 0.2 * e.g, dc);
  }
  fx_splash(t, e, d) {
    const ds = this.out('sfx', 0, 0.35, 1), r = rng(67);
    this.nz(t, { f: 1200, q: 0.5, a: 0.006, T: 0.75, g: 0.45 }, ds);
    this.nz(t, { type: 'highpass', f: 4000, a: 0.01, T: 0.55, g: 0.2, which: 'B' }, ds);
    this.nz(t, { type: 'lowpass', f: 400, a: 0.003, T: 0.25, g: 0.35 }, ds);
    for (let i = 0; i < 12; i++) {
      const tt = t + 0.08 + r() * 0.7, f = 900 + r() * 1300, o = this.osc('sine', f, tt, tt + 0.1), g = this.gain(0);
      o.frequency.setValueAtTime(f, tt); o.frequency.exponentialRampToValueAtTime(f * 1.6, tt + 0.02);
      this.perc(g.gain, tt, 0.06 + r() * 0.05, 0.05); this.chain(o, g, ds);
    }
  }
  fx_bubble(t, e, d) { this.bubbles(t, e.dur, e.density, 0.14 * e.g, e.seed); }
  fx_drop(t, e, d) {
    const dd = this.out('sfx', 0.1, 0.4, 1), T = e.last ? 0.026 : 0.07;
    const o = this.osc('sine', 1300, t, t + T + 0.03), g = this.gain(0);
    o.frequency.setValueAtTime(1300, t); o.frequency.exponentialRampToValueAtTime(2600, t + 0.02);
    this.perc(g.gain, t, 0.3 * e.g, T, 0.0005); this.chain(o, g, dd);
    this.thump(t, 520, 900, 0.015, e.last ? 0.02 : 0.04, 0.15 * e.g, dd);
  }
  fx_zap(t, e, d) {
    const dz = this.out('sfx', 0, 0.2, 1);
    const o = this.osc('sawtooth', 100, t, t + 0.6), bp = this.filt('bandpass', 1500, 2), g = this.gain(0);
    bp.frequency.setValueAtTime(600, t); bp.frequency.exponentialRampToValueAtTime(3000, t + 0.12);
    this.perc(g.gain, t, 0.25, 0.4, 0.001); this.chain(o, bp, g, dz);
    this.thump(t, 150, 3000, 0.12, 0.2, 0.12, dz);
    const r = rng(89);
    for (let i = 0; i < 7; i++) this.nz(t + r() * 0.15, { type: 'highpass', f: 3000, T: 0.01, g: 0.12 }, dz);
    const h = this.osc('sine', 50, t, t + 0.9), h2 = this.osc('sine', 100, t, t + 0.9), hg = this.gain(0);
    this.perc(hg.gain, t, 0.12, 0.8, 0.02); this.chain(h, hg, dz); this.chain(h2, this.gain(0.5), hg);
  }
  fx_beep(t, e, d) { this.sine(t, 0, 0.07, 0.22, d, { f: 1760, a: 0.002, r: 0.02, s: 1 }); this.sine(t, 0, 0.07, 0.03, d, { f: 3520, a: 0.002, r: 0.02, s: 1 }); }
  fx_chipSelect(t, e, d) { [81, 85, 88, 93].forEach((m, i) => this.chip(t + i * 0.03, m, 0.03, 0.12, d, 'p25', { decay: 0 })); }
  fx_chipPlus(t, e, d) {
    this.chip(t, 86, 0.05, 0.12, d, 'p50', { decay: 0 }); this.chip(t + 0.05, 93, 0.18, 0.12, d, 'p50', { decay: 0.6 });
    this.chip(t + 0.05, 81, 0.18, 0.15, d, 'tri', { decay: 0.5 });
  }
  fx_msg(t, e, d) {
    for (const [dt, m] of [[0, 88], [0.09, 95]]) { this.sine(t + dt, m, 0.08, 0.16, d, { a: 0.002, r: 0.25, s: 0.5 }); this.sine(t + dt, m + 12, 0.04, 0.03, d, { a: 0.002, r: 0.1, s: 0.3 }); }
  }
  fx_gifMsg(t, e, d) {
    [84, 88, 91].forEach((m, i) => this.sine(t + i * 0.06, m, 0.05, 0.12, d, { a: 0.002, r: 0.04 }));
    const o = this.osc('triangle', hz(96), t + 0.18, t + 0.7), g = this.gain(0), l = this.osc('sine', 12, t + 0.18, t + 0.7), lg = this.gain(40);
    this.chain(l, lg, o.detune); this.perc(g.gain, t + 0.18, 0.1, 0.4, 0.004); this.chain(o, g, d);
  }
  fx_porcelain(t, e, d) {
    const dp = this.out('sfx', 0, 0.3, 1);
    this.thump(t, 420, 300, 0.03, 0.05, 0.3, dp); this.nz(t, { f: 2000, q: 1, T: 0.03, g: 0.2 }, dp);
    this.hit(t, [[1820, 0.5, 0.9], [2960, 0.4, 0.7], [4310, 0.3, 0.5], [6120, 0.2, 0.35], [8200, 0.1, 0.2]], 1.0, 0.22, dp, { click: 0.3 });
  }
  fx_ding(t, e, d) {
    const dd = this.out('sfx', 0.1, 0.4, 1);
    this.hit(t, [[1980, 0.7, 1.5], [2870, 0.35, 1.1], [5310, 0.25, 0.7], [7420, 0.12, 0.4]], 1.6, 0.3, dd, { click: 0.4, clickLP: 0.8 });
  }

  // =================================================================
  // 对白
  // =================================================================
  async dialog(voices) {
    const lens = {};
    if (!voices || Object.keys(voices).length === 0) return lens;
    const dd = this.out('dialog', 0, 0.06, 1);
    const win = this.chain(this.gain(1), this.filt('highpass', 350, 0.7), this.filt('lowpass', 3000, 0.7));
    win.connect(this.out('dialog', 0.3, 0.5, 0.75));
    for (const d of S.DIALOG) {
      const ab = voices[d.file];
      if (!ab) { console.warn(`[audio] 缺少对白文件 audio/voice/${d.file}.wav，跳过`); continue; }
      const buf = await this.ctx.decodeAudioData(ab.slice(0));
      const x = buf.getChannelData(0);
      let a = 0, b = x.length - 1;
      while (a < x.length && Math.abs(x[a]) < 0.01) a++;
      while (b > a && Math.abs(x[b]) < 0.004) b--;
      a = Math.max(0, a - Math.round(0.004 * SR)); // 保留 4 ms 起音
      const len = (b - a) / SR;
      let rate = d.rate;
      if (len / rate > d.maxDur) rate = len / d.maxDur;
      lens[d.file] = len / rate;
      const s = this.ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
      const g = this.gain(0);
      g.gain.setValueAtTime(0, d.t); g.gain.linearRampToValueAtTime(d.g, d.t + 0.004);
      g.gain.setValueAtTime(d.g, d.t + len / rate); g.gain.linearRampToValueAtTime(0, d.t + len / rate + 0.03);
      s.start(d.t, a / SR); s.stop(d.t + len / rate + 0.05);
      this.chain(s, g, d.fx === 'window' ? win : dd);
    }
    // 仅在存在人声对白时才做音乐闪避
    if (Object.keys(lens).length > 0) {
      const dg = this.buses.music.duck.gain, low = Math.pow(10, MIX.duckDb / 20);
      for (const [a, b] of S.duckWindows(lens)) {
        dg.setValueAtTime(1, a); dg.linearRampToValueAtTime(low, a + 0.1);
        dg.setValueAtTime(low, b - 0.25); dg.linearRampToValueAtTime(1, b);
      }
    }
    return lens;
  }
}

/**
 * 合成全片。voices: { file: ArrayBuffer }；solo: 'music'|'sfx'|'dialog'|null。
 * 返回 { buffer, lens, nodes }
 */
export async function synthesize({ voices = {}, solo = null, masterGain = null } = {}) {
  if (masterGain != null) MIX.masterGain = masterGain;
  const ctx = new OfflineAudioContext({ numberOfChannels: S.CHANNELS, length: S.FRAMES, sampleRate: SR });
  const E = new Engine(ctx, { solo });
  E.music();
  E.sfx();
  const lens = await E.dialog(voices);
  const buffer = await ctx.startRendering();
  return { buffer, lens };
}
