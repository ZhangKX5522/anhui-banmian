// 接触表：在浏览器内把多个时间点的画面拼成一张大图并标注。
// 用法：
//   node tools/contact.mjs --preset panels      每段 4 个时间点（建立 / 知识点 / 交接 / 过框前一帧）
//   node tools/contact.mjs --preset handoffs    每个过框点 T-2f…T+2f（检查面带衔接）
//   node tools/contact.mjs --preset around --at 89 --span 6   某时刻前后逐帧
//   node tools/contact.mjs --times 1,2,3 --cols 3
//   可选 --fps 30（逐帧预设用）、--w 384（缩略图宽）、--out contact/xxx.png
import fs from 'node:fs';
import path from 'node:path';
import { openFilm, parseArgs } from './browser.mjs';
import { ROOT } from './serve.mjs';

const a = parseArgs();
const fps = parseInt(a.fps || '60', 10);
const BOUND = Array.from({ length: 21 }, (_, b) => 5 + 6 * b);
const fr = (t) => Math.round(t * fps) / fps;
let items = [], cols = parseInt(a.cols || '0', 10), name = a.preset || 'custom';

if (a.preset === 'panels') {
  items.push(...[0.5, 2.1, 3.1, 4.6].map((t) => ({ t, label: `Intro ${t.toFixed(2)}s` })));
  for (let k = 1; k <= 20; k++) {
    const s = 5 + 6 * (k - 1);
    [[0.6, '建立'], [3.0, '知识点'], [5.0, '交接'], [6 - 1 / fps, '过框前']].forEach(([l, tag]) => items.push({ t: fr(s + l), label: `${String(k).padStart(2, '0')} ${tag} ${fr(s + l).toFixed(2)}s` }));
  }
  [125.5, 128.9, 132, 136.8].forEach((t) => items.push({ t, label: `Outro ${t}s` }));
  cols = cols || 4;
} else if (a.preset === 'handoffs') {
  BOUND.forEach((T, b) => [-2, -1, 0, 1, 2].forEach((d) => items.push({ t: fr(T) + d / fps, label: `H${b} ${d >= 0 ? '+' : ''}${d}f  ${(fr(T) + d / fps).toFixed(3)}s` })));
  cols = cols || 5;
} else if (a.preset === 'panel') {
  // 单格自查：段内 16 个时间点 + 进出两个过框点各前后 2 帧
  const k = parseInt(a.k || '1', 10), s = 5 + 6 * (k - 1);
  [-2, -1, 0, 1, 2].forEach((d) => items.push({ t: fr(s) + d / fps, label: `入框 ${d >= 0 ? '+' : ''}${d}f ${(fr(s) + d / fps).toFixed(3)}s` }));
  for (let i = 0; i < 15; i++) { const l = 0.2 + i * 0.4; items.push({ t: fr(s + l), label: `${String(k).padStart(2, '0')} 段内 ${l.toFixed(1)}s` }); }
  [-2, -1, 0, 1, 2].forEach((d) => items.push({ t: fr(s + 6) + d / fps, label: `出框 ${d >= 0 ? '+' : ''}${d}f ${(fr(s + 6) + d / fps).toFixed(3)}s` }));
  cols = cols || 5;
  name = `panel${String(k).padStart(2, '0')}`;
} else if (a.preset === 'around') {
  const at = parseFloat(a.at || '89'), span = parseInt(a.span || '6', 10);
  for (let d = -span; d <= span; d++) items.push({ t: fr(at) + d / fps, label: `${d >= 0 ? '+' : ''}${d}f  ${(fr(at) + d / fps).toFixed(3)}s` });
  cols = cols || Math.min(6, items.length);
  name = `around_${at}`;
} else {
  items = String(a.times || '0').split(',').map((s) => ({ t: parseFloat(s), label: `${parseFloat(s).toFixed(3)}s` }));
  cols = cols || Math.min(5, items.length);
}

const W = parseInt(a.w || '384', 10), H = Math.round(W * 9 / 16);
const film = await openFilm();
const data = await film.page.evaluate(async (items, cols, W, H) => {
  const rows = Math.ceil(items.length / cols), pad = 6, lab = 22;
  const sheet = document.createElement('canvas');
  sheet.width = cols * (W + pad) + pad; sheet.height = rows * (H + lab + pad) + pad;
  const c = sheet.getContext('2d');
  c.fillStyle = '#161616'; c.fillRect(0, 0, sheet.width, sheet.height);
  items.forEach((it, i) => {
    window.FILM.renderAt(it.t);
    const x = pad + (i % cols) * (W + pad), y = pad + Math.floor(i / cols) * (H + lab + pad);
    c.drawImage(window.FILM.canvas, x, y, W, H);
    c.fillStyle = '#ddd'; c.font = '13px Menlo, monospace'; c.fillText(it.label, x + 2, y + H + 16);
  });
  return sheet.toDataURL('image/jpeg', 0.88);
}, items, cols, W, H);
const out = path.resolve(ROOT, a.out || `contact/${name}_${fps}.jpg`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'));
console.log(path.relative(ROOT, out), `（${items.length} 格）`);
await film.close();
