import { defineConfig } from '@playwright/test';

// Real-browser tests. Uses the locally installed Google Chrome (channel "chrome"), headless.
// - Most tests run against the production build served by `vite preview` (port 4173).
// - strict-mode.spec.ts runs against the dev server (port 5174), where React Strict Mode double-mounts effects.
export default defineConfig({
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
