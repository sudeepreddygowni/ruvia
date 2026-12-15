// RUVIA-004 manifesto contrast evidence: the dimmed words at the start of the scroll reveal, both themes.
import { test } from '@playwright/test';
import path from 'node:path';
const TAG = process.env.MF_TAG ?? 'measured';
function lum([r, g, b]: number[]) { const f = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); }
for (const theme of ['light', 'dark'] as const) {
  test(`manifesto ${TAG} ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const mf = page.locator('.mf');
    // Put the paragraph's top at 85% of the viewport: the reveal has not started, every word is at its floor.
    await mf.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.86));
    await page.waitForTimeout(400);
    const r = await mf.evaluate((el) => {
      const ws = Array.from(el.querySelectorAll<HTMLElement>('.w'));
      const op = ws.map((w) => parseFloat(getComputedStyle(w).opacity));
      const parse = (c: string) => c.match(/[\d.]+/g)!.slice(0, 3).map(Number);
      let bgEl: HTMLElement | null = el; let bg = 'rgba(0, 0, 0, 0)';
      while (bgEl && /rgba\(0, 0, 0, 0\)|transparent/.test(bg)) { bg = getComputedStyle(bgEl).backgroundColor; bgEl = bgEl.parentElement; }
      return { min: Math.min(...op), max: Math.max(...op), ink: parse(getComputedStyle(el).color), bg: parse(bg), fontPx: getComputedStyle(el).fontSize, weight: getComputedStyle(el).fontWeight };
    });
    const mix = r.ink.map((c, i) => Math.round(r.min * c + (1 - r.min) * r.bg[i]));
    const [a, b] = [lum(mix), lum(r.bg)].sort((x, y) => y - x);
    console.log(`MF ${TAG} ${theme}: word opacity min ${r.min} max ${r.max}; ink ${r.ink} on ${r.bg}; dimmed word colour ${mix}; contrast ${((a + 0.05) / (b + 0.05)).toFixed(2)}:1; font ${r.fontPx} weight ${r.weight}`);
    await page.locator('section:has(.mf)').screenshot({ path: path.join(import.meta.dirname, 'shots', `manifesto-${TAG}-${theme}.png`) });
    // Then the reveal: scroll until the paragraph is fully lit.
    await mf.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - (window.innerHeight * 0.3 - el.getBoundingClientRect().height - 20)));
    await page.waitForTimeout(400);
    const lit = await mf.evaluate((el) => Math.min(...Array.from(el.querySelectorAll<HTMLElement>('.w')).map((w) => parseFloat(getComputedStyle(w).opacity))));
    console.log(`MF ${TAG} ${theme}: after scrolling through, min word opacity ${lit}`);
  });
}
