// RUVIA-003: makes the WebP copies of the landing showcase captures that the page serves (the PNGs stay as the
// originals and as the fallback). Uses Chrome's own WebP encoder through Playwright, so no extra tool is needed,
// and prints each file's size and its difference from the PNG (PSNR; higher is closer, above 40 dB is visually
// indistinguishable for text and UI). Run after `npm run screenshots`:  npm run images
/* global createImageBitmap, OffscreenCanvas -- browser globals: this code runs inside page.evaluate */
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
const Q = 0.9; // quality chosen in RUVIA-003 after comparing 0.85/0.9 on text-heavy crops
const jobs = ['dark', 'light'].flatMap((t) => [
  { in: `public/images/workspace-${t}.png`, out: `public/images/workspace-${t}.webp`, q: Q },
  { in: `public/images/workspace-${t}.png`, out: `public/images/workspace-${t}.1426.webp`, w: 1426, q: Q },
]);
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage();
await p.goto('about:blank');
for (const j of jobs) {
  const b64 = readFileSync(j.in).toString('base64');
  const r = await p.evaluate(async ({ b64, w, q }) => {
    const src = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const W = w ?? src.width, H = Math.round(src.height * W / src.width);
    const c = new OffscreenCanvas(W, H); const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, W, H);
    const ref = x.getImageData(0, 0, W, H).data;
    const blob = await c.convertToBlob({ type: 'image/webp', quality: q });
    const back = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const c2 = new OffscreenCanvas(W, H); const x2 = c2.getContext('2d'); x2.drawImage(back, 0, 0);
    const d = x2.getImageData(0, 0, W, H).data;
    let maxDiff = 0, se = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (ref[i + 3] === 0 && d[i + 3] === 0) continue;
      for (let k = 0; k < 4; k++) { const e = Math.abs(d[i + k] - ref[i + k]); maxDiff = Math.max(maxDiff, e); se += e * e; n++; }
    }
    const mse = se / n; const psnr = mse === 0 ? Infinity : 10 * Math.log10(255 * 255 / mse);
    const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (const v of buf) s += String.fromCharCode(v);
    return { W, H, type: blob.type, bytes: blob.size, maxDiff, psnr: +psnr.toFixed(2), b64: btoa(s) };
  }, { b64, w: j.w, q: j.q });
  if (j.out) writeFileSync(j.out, Buffer.from(r.b64, 'base64'));
  console.log(j.in.split('/').pop(), '→', j.out?.split('/').pop() ?? '(dry)', r.W + 'x' + r.H, r.type, r.bytes, 'B', 'maxDiff', r.maxDiff, 'PSNR', r.psnr);
}
await b.close();
