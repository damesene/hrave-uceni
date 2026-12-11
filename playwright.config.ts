import { defineConfig, devices } from '@playwright/test';

// Own port (not vite preview's 4173), overridable so parallel checkouts do not collide.
const PORT = Number(process.env.E2E_PORT ?? 4317);

export default defineConfig({
  testDir: 'e2e',
  // Specs only (CI finds the domains by *.spec.ts; a *.test.ts would run in no job).
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Playwright defaults to half the cores; every core, in CI too (each e2e job has
  // its own runner).
  workers: '100%',
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  // The app is used in Chromium-based browsers only: desktop and Android.
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    // A phone runs only the tests tagged @touch: one play-through of each game by
    // touch, dragging, and layouts on narrow screens. The logic is covered on desktop.
    {
      name: 'android',
      use: { ...devices['Pixel 7'] },
      grep: /@touch/,
    },
  ],
  // The real static output with the SPA fallback, as on the hosting.
  webServer: {
    command: `pnpm build && pnpm exec sirv build --single --port ${PORT} --quiet`,
    port: PORT,
    // Always build and serve this checkout; never test someone else's server.
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
