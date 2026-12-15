import { defineConfig } from '@playwright/test';

// Real-browser tests. Uses the locally installed Google Chrome (channel "chrome"), headless.
// - Most tests run against the production build served by `vite preview` (port 4173).
// - strict-mode.spec.ts runs against the dev server (port 5174), where React Strict Mode double-mounts effects.
// RUVIA-005: every run keeps its own failure evidence (traces, screenshots) instead of overwriting the last run's,
// so an intermittent failure can still be investigated afterwards. Workers inherit the runner's environment, so
// they all write to the same run folder. Override with RUVIA_RUN_ID.
process.env.RUVIA_RUN_ID ||= new Date().toISOString().replace(/[:.]/g, '-');

export default defineConfig({
  outputDir: `test-results/e2e-${process.env.RUVIA_RUN_ID}`,
  testDir: 'tests/browser',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  workers: 2,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: [
    { command: 'npm run build && npm run preview -- --port 4173 --strictPort', port: 4173, reuseExistingServer: false, timeout: 180_000 },
    { command: 'npm run dev -- --port 5174 --strictPort', port: 5174, reuseExistingServer: false, timeout: 60_000 },
  ],
});
