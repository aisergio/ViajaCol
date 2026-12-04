import { defineConfig, devices } from '@playwright/test';

// El sitio compuesto (spec 014): las dos zonas detrás del enrutador local, que reparte como CloudFront.
// Antes hay que compilarlas (npm run build:zones).
const PORT = 3100;
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/ViajaCol/`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      // En local se usa el Chrome instalado; en CI, el Chromium que instala Playwright.
      use: { ...devices['Desktop Chrome'], channel: isCI ? undefined : 'chrome' },
    },
  ],
  webServer: {
    command: `node ../../scripts/dev/zones.mjs start --port ${PORT}`,
    url: `http://localhost:${PORT}/ViajaCol`,
    reuseExistingServer: !isCI,
    timeout: 180_000,
  },
});
