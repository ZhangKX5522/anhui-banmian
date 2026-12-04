// 共用：启动服务器 + Chrome 页面，等待 FILM 就绪。
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { startServer } from './serve.mjs';

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].filter(Boolean);

export function chromePath() {
  const p = CHROME_CANDIDATES.find((c) => fs.existsSync(c));
  if (!p) throw new Error('找不到 Chrome，请设置环境变量 CHROME_PATH');
  return p;
}

export async function openFilm({ server } = {}) {
  const own = !server;
  if (own) server = await startServer(0);
  const browser = await puppeteer.launch({
    executablePath: chromePath(),
    headless: true,
    args: ['--force-device-scale-factor=1', '--hide-scrollbars', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--font-render-hinting=none'],
    defaultViewport: { width: 1920, height: 1080, deviceScaleFactor: 1 },
  });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('[page error]', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.error('[page]', m.text()); });
  await page.goto(`${server.url}/index.html?render=1`, { waitUntil: 'load' });
  await page.waitForFunction('window.FILM_READY === true', { timeout: 60000 });
  return {
    page, browser, server,
    async frame(t, type = 'png', quality = 0.92) {
      const data = await page.evaluate((t, type, q) => { window.FILM.renderAt(t); return window.FILM.canvas.toDataURL('image/' + type, q); }, t, type, quality);
      return Buffer.from(data.split(',')[1], 'base64');
    },
    async close() { await browser.close(); if (own) server.srv.close(); },
  };
}

export function parseArgs(argv = process.argv.slice(2)) {
  const a = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const k = argv[i].slice(2);
      const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
      a[k] = v;
    }
  }
  return a;
}
