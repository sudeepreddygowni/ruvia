import { defineConfig } from '@playwright/test';
// RUVIA-005 production verification: the independent specs against the live deployment (no local server).
//   BASE_URL=https://<project>.vercel.app npx playwright test -c prod.config.ts
// Fresh browser contexts only (no saved sign-in): this is also the "works without logging in" check.
const BASE = process.env.BASE_URL;
if (!BASE) throw new Error('Set BASE_URL to the production URL');
export default defineConfig({
  testDir: '.',
  testMatch: ['scenario.indep.ts', 'edges.indep.ts', 'lightfall.indep.ts', 'manifesto.indep.ts', 'brand.indep.ts', 'footer.indep.ts'],
  timeout: 120_000,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  outputDir: `./out-prod-${new Date().toISOString().replace(/[:.]/g, '-')}`,
  use: { baseURL: BASE, channel: 'chrome', trace: 'retain-on-failure' },
});
