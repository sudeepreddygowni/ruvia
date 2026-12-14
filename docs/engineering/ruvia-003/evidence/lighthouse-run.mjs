// RUVIA-003 Lighthouse runner (not part of the app or its dependencies).
// Runs Lighthouse N times per page and form factor against a local production preview and writes medians to
// <out>/summary.json. Lighthouse is not a project dependency: install it in a separate folder first, e.g.
//   mkdir /tmp/lh && cd /tmp/lh && npm init -y && npm i lighthouse@13.8.0
//   cp <this file> /tmp/lh/run.mjs
//   (in the project) npm run build && npx vite preview --port 4180 --strictPort
//   node /tmp/lh/run.mjs http://localhost:4180 <out-folder> 3            # Lighthouse default (simulated throttling)
//   THROTTLE=devtools node /tmp/lh/run.mjs http://localhost:4180 <out> 3  # applied (DevTools) throttling
// Uses the installed Google Chrome. Laboratory numbers from one Mac; they are not real-user Core Web Vitals.
import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';
import { writeFileSync, mkdirSync } from 'node:fs';

const [, , base, out, runs = '3'] = process.argv;
mkdirSync(out, { recursive: true });
const pages = [['landing', '/'], ['workspace', '/app']];
const forms = ['mobile', 'desktop'];
const chrome = await chromeLauncher.launch({ chromePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', chromeFlags: ['--headless=new', '--no-first-run'] });
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const rows = [];
for (const [name, path] of pages) for (const ff of forms) {
  const res = [];
  for (let i = 0; i < +runs; i++) {
    const cfg = ff === 'desktop' ? (await import('lighthouse/core/config/desktop-config.js')).default : undefined;
    const flags = { port: chrome.port, output: 'json', logLevel: 'error', disableStorageReset: false, ...(process.env.THROTTLE ? { throttlingMethod: process.env.THROTTLE } : {}) };
    const l = (await lighthouse(base + path, flags, cfg)).lhr, a = l.audits;
    const bytes = (t) => a['network-requests'].details.items.filter((x) => x.resourceType === t).reduce((s, x) => s + (x.transferSize || 0), 0);
    res.push({
      perf: l.categories.performance.score * 100, a11y: l.categories.accessibility.score * 100, bp: l.categories['best-practices'].score * 100, seo: l.categories.seo.score * 100,
      fcp: a['first-contentful-paint'].numericValue, lcp: a['largest-contentful-paint'].numericValue, cls: a['cumulative-layout-shift'].numericValue,
      tbt: a['total-blocking-time'].numericValue, si: a['speed-index'].numericValue, mainThread: a['mainthread-work-breakdown'].numericValue, bootup: a['bootup-time'].numericValue,
      jsKB: bytes('Script') / 1024, imgKB: bytes('Image') / 1024, cssKB: bytes('Stylesheet') / 1024, fontKB: bytes('Font') / 1024, totalKB: a['total-byte-weight'].numericValue / 1024,
      failed: Object.values(a).filter((x) => x.score !== null && x.score < 0.9 && !['informative', 'notApplicable', 'manual'].includes(x.scoreDisplayMode)).map((x) => x.id),
    });
  }
  const m = {}; for (const k of Object.keys(res[0])) if (k !== 'failed') m[k] = +med(res.map((x) => x[k])).toFixed(k === 'cls' ? 4 : 1);
  rows.push({ page: name, form: ff, runs: res.length, ...m, failedAudits: [...new Set(res.flatMap((x) => x.failed))].join(' ') });
}
await chrome.kill();
writeFileSync(`${out}/summary.json`, JSON.stringify(rows, null, 2));
for (const r of rows) console.log(JSON.stringify(r));
