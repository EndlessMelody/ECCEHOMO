import { defineConfig, devices } from '@playwright/test'
export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL: 'http://127.0.0.1:4173', trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false
  },
  projects: [
    { name: 'desktop', testIgnore: /environment\.spec/, use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', testIgnore: /environment\.spec/, use: { ...devices['iPhone 13'] } },
    // P-005: the WebGL layer renders on the CPU in headless browsers. Run it after the timing-sensitive
    // reading tests so it never competes with them for CPU.
    { name: 'environment-desktop', testMatch: /environment\.spec/, dependencies: ['desktop', 'mobile'], use: { ...devices['Desktop Chrome'] } },
    { name: 'environment-mobile', testMatch: /environment\.spec/, dependencies: ['desktop', 'mobile'], use: { ...devices['iPhone 13'] } }
  ]
})
