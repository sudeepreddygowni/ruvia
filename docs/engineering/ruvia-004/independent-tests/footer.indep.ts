import { test, expect } from '@playwright/test';
test('footer logo loads when scrolled into view (lazy)', async ({ page }) => {
  await page.goto('/'); 
  const img = page.locator('footer img').first();
  console.log('footer img loading attr', await img.getAttribute('loading'), 'complete before scroll', await img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0));
  await img.scrollIntoViewIfNeeded();
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  console.log('after scroll naturalWidth', await img.evaluate((i: HTMLImageElement) => i.naturalWidth), await img.evaluate((i: HTMLImageElement) => i.currentSrc.replace(location.origin, '')));
  await img.screenshot({ path: 'verify-ruvia004/shots/footer-logo.png' });
});
