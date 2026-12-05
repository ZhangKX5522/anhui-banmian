// 离线渲染全片音频 → audio/mix.wav（24-bit PCM，48 kHz，立体声）。
// 用法：
//   node tools/render-audio.mjs              生成纯音乐 + 拟音的 audio/mix.wav（不含人声对白）
//   node tools/render-audio.mjs --solo music 仅输出纯音乐（不含拟音与人声）
//   node tools/render-audio.mjs --with-voices 附加 audio/voice/*.wav 人声对白
//   node tools/render-audio.mjs --stems      另外输出 audio/stems/{music,sfx}.wav
//   node tools/render-audio.mjs --calibrate  校准 MIX.masterGain 至约 −16 LUFS 并写回 audio/score.js
//   --out <路径>  --bits 16|24
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';
import { startServer, ROOT } from './serve.mjs';
import { chromePath, parseArgs } from './browser.mjs';

const args = parseArgs();
const BITS = parseInt(args.bits || '24', 10);
const OUT = path.resolve(ROOT, args.out || 'audio/mix.wav');
const TARGET_LUFS = parseFloat(args.target || '-16');

function wavBuffer(chs, sr, bits) {
  const n = chs[0].length, C = chs.length, bps = bits / 8;
  const data = Buffer.alloc(n * C * bps);
  let o = 0, clipped = 0;
  const max = bits === 24 ? 8388607 : 32767;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < C; c++) {
      let x = chs[c][i];
      if (x > 1) { x = 1; clipped++; } else if (x < -1) { x = -1; clipped++; }
      const v = Math.round(x * max);
      if (bits === 24) { data.writeIntLE(v, o, 3); o += 3; } else { data.writeInt16LE(v, o); o += 2; }
    }
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(C, 22);
  h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * C * bps, 28); h.writeUInt16LE(C * bps, 32); h.writeUInt16LE(bits, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return { buf: Buffer.concat([h, data]), clipped };
}

async function renderOnce(page, opts) {
  const info = await page.evaluate((o) => window.AUDIO.render(o), opts);
  const chs = [];
  const CH = 48000 * 8;
  for (let c = 0; c < info.channels; c++) {
    const arr = new Float32Array(info.length);
    for (let s = 0; s < info.length; s += CH) {
      const len = Math.min(CH, info.length - s);
      const b64 = await page.evaluate((c, s, len) => window.AUDIO.chunk(c, s, len), c, s, len);
      const b = Buffer.from(b64, 'base64');
      arr.set(new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4), s);
    }
    chs.push(arr);
  }
  return { info, chs };
}

function writeWav(file, chs, sr) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const { buf, clipped } = wavBuffer(chs, sr, BITS);
  fs.writeFileSync(file, buf);
  return clipped;
}

function loudness(file) {
  const r = execFileSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return r;
}
function parseEbu(txt) {
  const sum = txt.slice(txt.lastIndexOf('Summary:'));
  const I = parseFloat((sum.match(/I:\s+(-?[\d.]+) LUFS/) || [])[1]);
  const TP = parseFloat((sum.match(/Peak:\s+(-?[\d.]+) dBFS/) || [])[1]);
  const LRA = parseFloat((sum.match(/LRA:\s+(-?[\d.]+) LU/) || [])[1]);
  return { I, TP, LRA };
}
function ebu(file) {
  try { return parseEbu(execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostats -i "${file}" -af ebur128=peak=true -f null - 2>&1`], { encoding: 'utf8', maxBuffer: 1 << 28 })); }
  catch (e) { console.warn('ffmpeg 测量失败：', e.message); return null; }
}

const server = await startServer(0);
const browser = await puppeteer.launch({
  executablePath: chromePath(), headless: true, protocolTimeout: 900000,
  args: ['--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--autoplay-policy=no-user-gesture-required'],
});
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('[page error]', e.message));
  page.on('console', (m) => { if (['error', 'warning', 'warn'].includes(m.type())) console.error('[page]', m.text()); });
  await page.goto(`${server.url}/audio/audio.html`, { waitUntil: 'load' });
  await page.waitForFunction('window.AUDIO_READY === true', { timeout: 60000 });

  if (args.calibrate) {
    const scorePath = path.join(ROOT, 'audio/score.js');
    let src = fs.readFileSync(scorePath, 'utf8');
    let g = parseFloat(src.match(/masterGain:\s*([\d.]+)/)[1]);
    const tmp = path.join(ROOT, 'audio/.calib.wav');
    for (let it = 0; it < 4; it++) {
      const { info, chs } = await renderOnce(page, { masterGain: g });
      writeWav(tmp, chs, info.sampleRate);
      const m = ebu(tmp);
      console.log(`[calibrate] #${it} masterGain=${g.toFixed(4)} → I=${m.I} LUFS, TP=${m.TP} dBFS`);
      if (Math.abs(m.I - TARGET_LUFS) < 0.15) break;
      g *= Math.pow(10, (TARGET_LUFS - m.I) / 20);
    }
    fs.rmSync(tmp, { force: true });
    console.log(`[calibrate] 建议 MIX.masterGain = ${g.toFixed(4)}`);
    if (!args.dry) { src = src.replace(/masterGain:\s*[\d.]+/, `masterGain: ${g.toFixed(4)}`); fs.writeFileSync(scorePath, src); console.log('[calibrate] 已写回 audio/score.js'); }
  }

  const renderOpts = { withVoices: Boolean(args['with-voices']), solo: args.solo || null };
  const t0 = Date.now();
  const { info, chs } = await renderOnce(page, renderOpts);
  const clipped = writeWav(OUT, chs, info.sampleRate);
  console.log(`[render-audio] ${path.relative(ROOT, OUT)}  ${info.length} 帧 = ${(info.length / info.sampleRate).toFixed(3)} s，${info.channels} ch，${info.sampleRate} Hz，${BITS}-bit；合成 ${info.ms} ms，总计 ${Date.now() - t0} ms`);
  console.log(`[render-audio] 模式：${renderOpts.solo || (renderOpts.withVoices ? 'music+sfx+dialog' : '纯音乐+拟音（无人声）')}`);
  if (clipped) console.warn(`[render-audio] 警告：${clipped} 个样本超出 ±1 被截断`);
  const m = ebu(OUT);
  if (m) console.log(`[render-audio] 积分响度 ${m.I} LUFS，真峰值 ${m.TP} dBTP，LRA ${m.LRA} LU`);

  if (args.stems) {
    const stems = renderOpts.withVoices ? ['music', 'sfx', 'dialog'] : ['music', 'sfx'];
    for (const solo of stems) {
      const r = await renderOnce(page, { solo, withVoices: renderOpts.withVoices });
      const f = path.join(ROOT, `audio/stems/${solo}.wav`);
      writeWav(f, r.chs, r.info.sampleRate);
      console.log(`[render-audio] 分轨 ${path.relative(ROOT, f)}`);
    }
  }
} finally {
  await browser.close();
  server.srv.close();
}
