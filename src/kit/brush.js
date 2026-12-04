// p5.brush 封装：p5.brush 需要一个 WEBGL 主画布，所以单独开一个隐藏的 p5 实例（BRUSH_W×BRUSH_H, WEBGL）专门给它画，
// 每次画完把结果拷成普通 2D canvas 并缓存。主画布仍是 2D。
// 推荐只用它画"静态或少量关键帧"的材质层（山石皴法、纸上晕染、油画笔触底、拓片肌理等），再在 renderAt(t) 里按时间合成；
// 这样逐帧确定，导出也快。
// p5.brush © Alejandro Campos Uribe，MIT（见 THIRD_PARTY_NOTICES.md）。
import { cached, makeCanvas } from './kit.js';

export const BRUSH_W = 2048, BRUSH_H = 2048;
let P = null, BP = null;
export function setP(p) { P = p; }
export function getP() { return P; }

/** 启动隐藏的 WEBGL p5 实例并绑定 p5.brush */
export function initBrush(container) {
  return new Promise((resolve) => {
    if (!window.brush) return resolve(null);
    const holder = document.createElement('div');
    holder.style.cssText = 'position:absolute;left:-99999px;top:0;width:1px;height:1px;overflow:hidden';
    container.appendChild(holder);
    new window.p5((p) => {
      window.brush.instance(p);
      p.setup = () => {
        p.pixelDensity(1);
        p.createCanvas(BRUSH_W, BRUSH_H, p.WEBGL);
        p.noLoop();
        BP = p;
        resolve(p);
      };
      p.draw = () => {};
    }, holder);
  });
}

/**
 * 生成并缓存一张 p5.brush 画层。
 * @param {string} key   缓存键（同 key 只画一次）
 * @param {number} W,H   像素尺寸（≤ 2048）
 * @param {(brush, p) => void} draw  作画函数；坐标原点在左上角，单位像素
 * @param {object} opts  { seed=1, scale（brush.scaleBrushes）, bg（底色；强烈建议给出与画面底材相同的不透明底色，
 *                        透明底上的 fill/wash 边缘会出现白边） }
 * @returns {HTMLCanvasElement}
 */
export function brushLayer(key, W, H, draw, opts = {}) {
  return cached('brush:' + key + ':' + W + 'x' + H, () => {
    const brush = window.brush;
    const out = makeCanvas(W, H);
    if (!brush || !BP) return out;
    const p = BP;
    p.clear();
    if (opts.bg) { p.push(); p.resetMatrix(); p.noStroke(); p.fill(opts.bg); p.rect(-BRUSH_W / 2, -BRUSH_H / 2, BRUSH_W, BRUSH_H); p.pop(); }
    brush.load();
    p.randomSeed(opts.seed ?? 1);
    p.noiseSeed(opts.seed ?? 1);
    if (brush.seed) brush.seed(opts.seed ?? 1);
    if (brush.noiseSeed) brush.noiseSeed(opts.seed ?? 1);
    if (opts.scale && brush.scaleBrushes) brush.scaleBrushes(opts.scale);
    p.push();
    p.translate(-BRUSH_W / 2, -BRUSH_H / 2); // WEBGL 原点在中心 → 改到左上角
    try { draw(brush, p); } catch (e) { console.error('[brushLayer ' + key + ']', e); }
    if (brush.render) brush.render();
    p.pop();
    out.getContext('2d').drawImage(p.canvas || p._renderer.canvas, 0, 0, W, H, 0, 0, W, H);
    return out;
  });
}
