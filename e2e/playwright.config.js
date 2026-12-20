import { defineConfig, devices } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://web:3000';
const KC_URL = process.env.KC_URL || 'http://keycloak:8080';

// Na stack de testes tudo é HTTP; o PKCE (crypto.subtle) e o WebAuthn exigem contexto seguro.
// A flag só funciona no Chromium completo (channel 'chromium'), não no headless shell.
const chromium = {
  channel: 'chromium',
  launchOptions: { args: [`--unsafely-treat-insecure-origin-as-secure=${BASE_URL},${KC_URL}`] },
};

/** Tamanhos: telemóvel, tablet e computador. */
const SIZES = {
  mobile: {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  },
  tablet: {
    viewport: { width: 820, height: 1180 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};

const BROWSERS = {
  chromium: { ...devices['Desktop Chrome'], ...chromium },
  firefox: devices['Desktop Firefox'],
  webkit: devices['Desktop Safari'],
};

const publicProjects = [];
for (const [b, use] of Object.entries(BROWSERS)) {
  for (const [s, size] of Object.entries(SIZES)) {
    // O Firefox não suporta isMobile: só muda o tamanho e o toque.
    const { isMobile, ...rest } = size;
    const sizeFor = b === 'firefox' ? rest : { ...rest, isMobile };
    publicProjects.push({
      name: `public-${b}-${s}`,
      testMatch: /public\.spec\.js/,
      use: { ...use, ...sizeFor },
    });
  }
}

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: BASE_URL,
    locale: 'pt-PT',
    timezoneId: 'Europe/Lisbon',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    ...publicProjects,
    { name: 'setup', testMatch: /auth\.setup\.js/, use: BROWSERS.chromium },
    {
      name: 'admin',
      testMatch: /\d+-.*\.spec\.js/,
      dependencies: ['setup'],
      use: { ...BROWSERS.chromium, storageState: '.auth/user.json' },
    },
    {
      name: 'screenshots',
      testMatch: /screenshots\.spec\.js/,
      dependencies: ['admin'],
      use: BROWSERS.chromium,
    },
  ],
});
