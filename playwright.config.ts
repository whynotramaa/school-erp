import { defineConfig, devices } from '@playwright/test';
import { flowEnvironment, flowUrl } from './tests/flows/environment';

const { CHROMIUM_PATH } = process.env;

export default defineConfig({
  testDir: './tests/flows',
  globalSetup: './tests/flows/global-setup.ts',
  workers: 1,
  timeout: 60_000,
  reporter: 'list',
  use: {
    ...devices['Pixel 7'],
    baseURL: flowUrl,
    launchOptions: CHROMIUM_PATH ? { executablePath: CHROMIUM_PATH } : {},
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'pnpm exec next start -p 3200',
    url: `${flowUrl}/manifest.webmanifest`,
    env: flowEnvironment,
    reuseExistingServer: false,
  },
});
