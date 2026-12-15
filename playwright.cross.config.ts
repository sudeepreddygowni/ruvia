import { defineConfig, devices } from '@playwright/test';

// RUVIA-003 cross-browser run (`npm run test:cross`): the IAIB F1–F6 suite, the workspace data/recovery suite, the
// browser-compatibility checks, the axe audit (both themes), the Lightfall lifecycle checks and the viewport sweep
// on Playwright's WebKit (and Firefox where it starts), plus the compatibility checks on an emulated iPhone (WebKit)
// and Android phone (Chrome). The main config (`npm run test:e2e`) covers Google Chrome on the desktop.
//
// These are browser *engines* under Playwright, not the installed Safari app or physical phones: Playwright WebKit
// is close to Safari's engine but is not Safari, and device emulation is not a real device.
// RUVIA-005: every run keeps its own failure evidence (traces, screenshots) instead of overwriting the last run's,
// so an intermittent failure can still be investigated afterwards. Workers inherit the runner's environment, so
// they all write to the same run folder. Override with RUVIA_RUN_ID.
process.env.RUVIA_RUN_ID ||= new Date().toISOString().replace(/[:.]/g, '-');

export default defineConfig({
  outputDir: `test-results/cross-${process.env.RUVIA_RUN_ID}`,
  testDir: 'tests/browser',
  // RUVIA-005C: the sample-data lifecycle suite runs on WebKit too. RUVIA-005E: so does bulk management.
  testMatch: ['iaib-f1-f6.spec.ts', 'workspace-data.spec.ts', 'compat.spec.ts', 'a11y.spec.ts', 'lightfall.spec.ts', 'viewports.spec.ts', 'sample-lifecycle.spec.ts', 'toast-dialogs.spec.ts', 'bulk-management.spec.ts'],
  fullyParallel: false,
  workers: 2,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173', trace: 'retain-on-failure' },
  projects: [
    // Playwright's Firefox build (162, v1586) exits at launch on macOS 27.0.1 ("Could not find profile folder"),
    // with or without a sandbox, and no Firefox app is installed on the development Mac. Opt in with
    // RUVIA_FIREFOX=1 on a machine where it starts.
    ...(process.env.RUVIA_FIREFOX ? [{ name: 'firefox', use: { browserName: 'firefox' as const, viewport: { width: 1440, height: 900 } } }] : []),
    { name: 'webkit', use: { browserName: 'webkit', viewport: { width: 1440, height: 900 } } },
    { name: 'iphone-webkit', use: { ...devices['iPhone 15'] }, testMatch: ['compat.spec.ts'] },
    { name: 'android-chrome', use: { ...devices['Pixel 7'], channel: 'chrome' }, testMatch: ['compat.spec.ts'] },
  ],
  webServer: { command: 'npm run build && npm run preview -- --port 4173 --strictPort', port: 4173, reuseExistingServer: false, timeout: 180_000 },
});
