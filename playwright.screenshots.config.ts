import { defineConfig } from '@playwright/test';

// Visual evidence capture (not assertions): writes PNGs to docs/engineering/ruvia-001/screenshots/.
export default defineConfig({
  testDir: 'tests/browser',
  testMatch: '**/*.capture.ts',
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173', channel: 'chrome' },
  webServer: { command: 'npm run build && npm run preview -- --port 4173 --strictPort', port: 4173, reuseExistingServer: false, timeout: 180_000 },
});
