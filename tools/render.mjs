// 逐帧导出：Puppeteer 多进程并行，每帧调用 renderAt(f/fps)，写 PNG。
// 用法：node tools/render.mjs --fps 30 [--from 0] [--to 137] [--workers 6] [--out frames/main]
//       时间单位为秒；导出帧号 = round(t*fps)，文件名为全片帧号，便于分段补渲。
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { openFilm, parseArgs } from './browser.mjs';
import { startServer, ROOT } from './serve.mjs';

const a = parseArgs();
const fps = parseInt(a.fps || '60', 10);
const TOTAL = 137;
const from = Math.round(parseFloat(a.from ?? '0') * fps);
const to = Math.min(Math.round(TOTAL * fps) - 1, Math.round(parseFloat(a.to ?? String(TOTAL)) * fps) - (a.to ? 0 : 1));
const workers = parseInt(a.workers || String(Math.max(1, Math.min(8, os.cpus().length - 2))), 10);
const out = path.resolve(ROOT, a.out || `frames/f${fps}`);
fs.mkdirSync(out, { recursive: true });

const frames = [];
for (let f = from; f <= to; f++) if (a.force || !fs.existsSync(path.join(out, `${String(f).padStart(5, '0')}.png`))) frames.push(f);
console.log(`导出 ${frames.length} 帧（${from}–${to} @${fps}fps）→ ${path.relative(ROOT, out)}，${workers} 个进程`);

const server = await startServer(0);
let done = 0;
const t0 = Date.now();
async function worker(id) {
  const film = await openFilm({ server });
  // 连续分块：每个进程只接触少数几格，缓存占用小
  const a0 = Math.floor((frames.length * id) / workers), a1 = Math.floor((frames.length * (id + 1)) / workers);
  for (let i = a0; i < a1; i++) {
    const f = frames[i];
    const buf = await film.frame(f / fps);
    fs.writeFileSync(path.join(out, `${String(f).padStart(5, '0')}.png`), buf);
    done++;
    if (done % 500 === 0 || done === frames.length) {
      const el = (Date.now() - t0) / 1000;
      process.stdout.write(`\r  ${done}/${frames.length}  ${(done / el).toFixed(1)} 帧/秒  剩余约 ${Math.round((frames.length - done) / (done / el))} 秒   `);
    }
  }
  await film.close();
}
await Promise.all(Array.from({ length: workers }, (_, i) => worker(i)));
server.srv.close();
console.log(`\n完成，用时 ${((Date.now() - t0) / 1000).toFixed(1)} 秒`);
