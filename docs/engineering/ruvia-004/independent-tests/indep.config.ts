import { defineConfig } from '@playwright/test';
// RUVIA-004 independent verification: separate from the project's own suites. Production build on port 4273.
export default defineConfig({
  testDir: '.',
  testMatch: ['*.indep.ts'],
  timeout: 120_000,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  outputDir: './out',
  use: { baseURL: 'http://localhost:4273', channel: 'chrome', trace: 'retain-on-failure' },
  webServer: { command: 'npx vite preview --port 4273 --strictPort', cwd: '..', port: 4273, reuseExistingServer: false, timeout: 60_000 },
});
