// RUVIA-004 diagnosis: does the landing page's renderer crash or close under repeated load? Logs every event.
import { test } from '@playwright/test';
test.describe.configure({ mode: 'parallel' });
for (let w = 0; w < 4; w++) {
  test(`landing stress ${w}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const ev: string[] = [];
    for (let i = 0; i < 40; i++) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      page.on('crash', () => ev.push(`#${i} CRASH`));
      page.on('close', () => ev.push(`#${i} close`));
      page.on('framedetached', (f) => { if (f === page.mainFrame()) ev.push(`#${i} main frame detached`); });
      browser.on('disconnected', () => ev.push(`#${i} BROWSER DISCONNECTED`));
      try {
        await page.goto(i % 2 ? '/#product' : '/');
        await page.waitForLoadState('networkidle');
        await page.locator('#product figure img').scrollIntoViewIfNeeded();
        await page.waitForTimeout(300);
        await page.goto('/app');
        await page.waitForLoadState('networkidle');
      } catch (e) { ev.push(`#${i} ERROR ${(e as Error).message.split('\n')[0]}`); }
      await ctx.close();
    }
    console.log(`worker-test ${w}:`, JSON.stringify(ev.filter((e) => !/ close$/.test(e))), 'closes', ev.filter((e) => / close$/.test(e)).length);
  });
}
