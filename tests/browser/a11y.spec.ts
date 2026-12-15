// RUVIA-003 automated accessibility audit (axe-core via @axe-core/playwright), production build, Chrome.
// Every screen, dialog, drawer and recovery state, in light and dark. Rules: WCAG 2.0/2.1/2.2 A and AA, plus axe
// best practices (reported for review). The test fails on any serious or critical violation; moderate and minor
// findings must be in ACCEPTED below with a reason, or the test fails too.
//
// A clean axe run is not proof of WCAG conformance: axe checks about a third of the success criteria
// automatically. Manual keyboard and screen-reader checks are recorded in docs/engineering/ruvia-003-report.md.
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { addButton, fillTx, openRecord, startAt } from './iaib.helpers';

const OUT = process.env.RUVIA_AXE_OUT; // when set, the full results are written there as JSON (evidence)

/** Moderate/minor findings reviewed and accepted, with the reason. Keyed by axe rule id. */
const ACCEPTED: Record<string, string> = {};

interface Finding { state: string; rule: string; impact: string; help: string; targets: string[] }
/** axe "incomplete": checks it could not decide automatically (e.g. text over images). Recorded for manual review. */
const review: Finding[] = [];
interface Contrast { state: string; target: string; text?: string; ratio: number; minRatio: number; need: number }
const contrast: Contrast[] = [];

async function audit(page: Page, state: string, findings: Finding[]) {
  await page.waitForTimeout(350); // entrance tweens finished
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .exclude('.hero-lf canvas') // the WebGL background is decorative (aria-hidden); its pixels are not text
    .analyze();
  // axe cannot compute contrast where the background is an image, gradient fill or canvas. Measure those from the
  // rendered pixels: the most common non-text colour in the element is its background (minRatio = worst 10% of
  // background pixels, which matters over the Lightfall canvas). WCAG 1.4.3: 4.5:1, or 3:1 for large text.
  for (const v of r.incomplete.filter((x) => x.id === 'color-contrast')) {
    for (const n of v.nodes) {
      const sel = n.target[0] as string;
      if (n.target.length !== 1 || typeof sel !== 'string') continue;
      const loc = page.locator(sel).first();
      if (!(await loc.isVisible().catch(() => false))) continue;
      const png = (await loc.screenshot({ animations: 'disabled' })).toString('base64');
      const m = await loc.evaluate(async (el, b64) => {
        const lum = (c: number[]) => { const f = (x: number) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
        const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
        // Covered by a modal scrim or dialog: inert background, measured in its own state instead.
        const r = el.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (top && top !== el && !el.contains(top) && !top.contains(el)) return null;
        const cs = getComputedStyle(el);
        const tc = cs.color.match(/[\d.]+/g)!.map(Number);
        const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
        const cv = new OffscreenCanvas(img.width, img.height); const cx = cv.getContext('2d')!; cx.drawImage(img, 0, 0);
        const d = cx.getImageData(0, 0, img.width, img.height).data;
        const hist = new Map<string, number>(); const bg: number[][] = [];
        for (let i = 0; i < d.length; i += 4) {
          const px = [d[i], d[i + 1], d[i + 2]];
          if (Math.abs(px[0] - tc[0]) + Math.abs(px[1] - tc[1]) + Math.abs(px[2] - tc[2]) < 60) continue; // text and its anti-aliasing
          bg.push(px); const k = px.join(','); hist.set(k, (hist.get(k) ?? 0) + 1);
        }
        if (!bg.length) return null;
        const dom = [...hist.entries()].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number);
        const text = tc.length > 3 && tc[3] < 1 ? tc.slice(0, 3).map((c, i) => c * tc[3] + dom[i] * (1 - tc[3])) : tc.slice(0, 3);
        const rs = bg.map((p) => ratio(text, p)).sort((a, b) => a - b);
        const size = parseFloat(cs.fontSize), weight = parseInt(cs.fontWeight, 10);
        const large = size >= 24 || (size >= 18.66 && weight >= 700);
        return { text: el.textContent?.trim().slice(0, 30), ratio: +ratio(text, dom).toFixed(2), minRatio: +rs[Math.floor(rs.length * 0.1)].toFixed(2), need: large ? 3 : 4.5 };
      }, png);
      if (m) contrast.push({ state, target: sel, ...m });
    }
  }
  for (const v of r.incomplete) review.push({ state, rule: v.id, impact: v.impact ?? 'unknown', help: v.help, targets: v.nodes.slice(0, 5).map((n) => n.target.join(' ')) });
  for (const v of r.violations) findings.push({ state, rule: v.id, impact: v.impact ?? 'unknown', help: v.help, targets: v.nodes.slice(0, 5).map((n) => n.target.join(' ')) });
}

for (const theme of ['light', 'dark'] as const) {
  test(`axe audit · ${theme}`, async ({ page }) => {
    test.setTimeout(120_000);
    const findings: Finding[] = [];
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: theme });
    await page.addInitScript((t) => { try { if (!sessionStorage.getItem('th')) { localStorage.setItem('ruvia.theme', t); sessionStorage.setItem('th', '1'); } } catch { /* ignore */ } }, theme);

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await audit(page, 'landing', findings);

    await startAt(page, '/app');
    await audit(page, 'overview (empty)', findings);
    await page.goto('/app/transactions');
    await expect(page.locator('main#rv-main h1')).toHaveText('Transactions');
    await audit(page, 'transactions (empty)', findings);

    await page.goto('/app');
    await addButton(page).click();
    const dlg = page.getByRole('dialog', { name: 'Add transaction' });
    await dlg.getByRole('button', { name: 'Save transaction' }).click();
    await expect(dlg.locator('#tx-amt-err')).toBeVisible();
    await audit(page, 'add dialog (validation errors)', findings);
    await fillTx(dlg, { type: 'expense', amount: '120', category: 'Food and snacks', note: 'Canteen lunch' });
    await audit(page, 'add dialog (filled)', findings);
    await dlg.getByRole('button', { name: 'Close' }).click();

    await page.getByRole('button', { name: 'Load sample data' }).first().click();
    await expect(page.getByTestId('balance').locator('.sr-only')).toHaveText('₹2,450');
    await audit(page, 'overview (sample data)', findings);
    for (const [path, name] of [['/app/transactions', 'transactions'], ['/app/savings', 'savings studio'], ['/app/insights', 'insights'], ['/app/settings', 'settings']]) {
      await page.goto(path);
      await expect(page.locator('main#rv-main h1')).toBeVisible(); // the lazy route chunk has rendered
      await audit(page, name, findings);
    }
    await page.goto('/app/transactions');
    await page.getByRole('searchbox', { name: 'Search' }).fill('pocket');
    await page.getByLabel('Category', { exact: true }).selectOption('Pocket money');
    await audit(page, 'transactions (active filters)', findings);
    await page.getByRole('button', { name: 'Clear filters' }).first().click();

    const dr = await openRecord(page, 'Pizza night share');
    await audit(page, 'detail drawer', findings);
    await dr.getByRole('button', { name: 'Edit' }).click();
    await expect(page.getByRole('dialog', { name: 'Edit transaction' })).toBeVisible();
    await audit(page, 'edit dialog', findings);
    await page.keyboard.press('Escape');
    const dr2 = await openRecord(page, 'Pizza night share');
    await dr2.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('dialog', { name: 'Delete this transaction?' })).toBeVisible();
    await audit(page, 'delete confirmation', findings);
    await page.getByRole('dialog', { name: 'Delete this transaction?' }).getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Transaction deleted.' })).toBeVisible();
    await audit(page, 'toast with Undo', findings);

    await page.goto('/app/savings');
    await page.getByRole('button', { name: 'Edit goal' }).click();
    await expect(page.getByRole('dialog', { name: 'Edit savings goal' })).toBeVisible();
    await audit(page, 'goal dialog', findings);
    await page.keyboard.press('Escape');

    // RUVIA-005C: the sample-data notice is scanned with Overview and Transactions above; also its confirmation and
    // the "Keep as my own transaction" toggle in its pressed state.
    await page.goto('/app');
    await page.getByTestId('sample-notice').getByRole('button', { name: 'Remove sample data' }).click();
    await expect(page.getByRole('dialog', { name: 'Remove sample data?' })).toBeVisible();
    await audit(page, 'remove sample data confirmation', findings);
    await page.getByRole('dialog', { name: 'Remove sample data?' }).getByRole('button', { name: 'Cancel' }).click();
    await page.goto('/app/transactions');
    const dr3 = await openRecord(page, 'Canteen lunch');
    await dr3.getByRole('button', { name: 'Edit' }).click();
    await page.getByRole('dialog', { name: 'Edit transaction' }).getByRole('button', { name: 'Keep as my own transaction' }).click();
    await audit(page, 'edit dialog (sample, keep as own)', findings);
    await page.keyboard.press('Escape');

    await page.goto('/app/capture');
    await expect(page.getByRole('button', { name: 'Load the sample statement' })).toBeVisible();
    await audit(page, 'capture (start)', findings);
    await page.getByRole('button', { name: 'Load the sample statement' }).click();
    await audit(page, 'capture (import review)', findings);

    await page.goto('/app');
    await page.getByRole('banner').getByRole('button', { name: 'Help' }).click();
    await audit(page, 'help dialog', findings);
    await page.keyboard.press('Escape');

    // Storage recovery: unreadable saved data.
    await page.evaluate(() => localStorage.setItem('ruvia.v1', '{"app":"RUVIA","transactions":[oops'));
    await page.reload();
    await expect(page.getByRole('alert').filter({ hasText: "Saved data couldn't be read" })).toBeVisible();
    await audit(page, 'storage recovery (corrupt data)', findings);

    if (OUT) { mkdirSync(OUT, { recursive: true }); writeFileSync(`${OUT}/axe-${theme}.json`, JSON.stringify(findings, null, 2)); writeFileSync(`${OUT}/axe-${theme}-needs-review.json`, JSON.stringify(review.splice(0), null, 2)); writeFileSync(`${OUT}/contrast-measured-${theme}.json`, JSON.stringify(contrast, null, 2)); }
    const lowContrast = contrast.splice(0).filter((c) => c.ratio < c.need);
    expect(lowContrast, 'measured contrast below WCAG 1.4.3').toEqual([]);
    const blocking = findings.filter((f) => f.impact === 'serious' || f.impact === 'critical');
    const unreviewed = findings.filter((f) => !(f.impact === 'serious' || f.impact === 'critical') && !ACCEPTED[f.rule]);
    expect(blocking, 'serious/critical').toEqual([]);
    expect(unreviewed, 'moderate/minor not reviewed').toEqual([]);
  });
}
