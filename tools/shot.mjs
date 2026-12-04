// 截图：node tools/shot.mjs --t 12.5,30,89 [--out shots]
import fs from 'node:fs';
import path from 'node:path';
import { openFilm, parseArgs } from './browser.mjs';
import { ROOT } from './serve.mjs';

const a = parseArgs();
const times = String(a.t || '0').split(',').map(parseFloat);
const out = path.resolve(ROOT, a.out || 'shots');
fs.mkdirSync(out, { recursive: true });
const film = await openFilm();
for (const t of times) {
  const f = path.join(out, `t${t.toFixed(3).padStart(7, '0')}.png`);
  fs.writeFileSync(f, await film.frame(t));
  console.log(path.relative(ROOT, f));
}
await film.close();
