// Screenshot capture for visual review (Phase III). Not part of `npm run e2e`: run with
// `npx playwright test -c playwright.visual.config.ts`; PNGs land in test-results/screens/<SHOTS_LABEL>/.
import { defineConfig, devices } from '@playwright/test'
export default defineConfig({
  testDir: './tests/visual',
  workers: 1,
  outputDir: 'test-results/visual-run',
  use: { baseURL: 'http://127.0.0.1:4173' },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
  },
  projects: [{ name: 'chrome', use: { ...devices['Desktop Chrome'] } }],
})
