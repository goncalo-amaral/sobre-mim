/**
 * Capturas de ecrã para rever antes de cada deploy: site público (PT/EN, telemóvel/computador,
 * claro/escuro), back-office e páginas de login do tema. Ficam em e2e/screenshots/.
 */
import { expect, test } from '@playwright/test';
import { login } from './helpers.js';

const KC_URL = process.env.KC_URL || 'http://keycloak:8080';
const DIR = 'screenshots';
const SIZES = {
  mobile: {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
const SCHEMES = ['light', 'dark'];

for (const [size, opts] of Object.entries(SIZES)) {
  for (const scheme of SCHEMES) {
    test(`site ${size} ${scheme}`, async ({ browser }) => {
      const ctx = await browser.newContext({
        ...opts,
        colorScheme: scheme,
        reducedMotion: 'reduce',
      });
      const page = await ctx.newPage();
      for (const [lang, path] of [
        ['pt', '/'],
        ['en', '/en/'],
      ]) {
        await page.goto(path);
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += 500) {
            window.scrollTo(0, y);
            await new Promise((r) => setTimeout(r, 40));
          }
          window.scrollTo(0, 0);
        });
        await page.waitForLoadState('networkidle');
        await page.screenshot({
          path: `${DIR}/site-${lang}-${size}-${scheme}.png`,
          fullPage: true,
        });
      }
      if (size === 'mobile') {
        await page.goto('/');
        await page.getByRole('button', { name: 'Menu' }).click();
        await page.screenshot({ path: `${DIR}/site-menu-${size}-${scheme}.png` });
      }
      await ctx.close();
    });
  }
}

const ADMIN_PAGES = [
  ['inicio', '/admin/'],
  ['perfil', '/admin/perfil'],
  ['experiencia', '/admin/experiencia'],
  ['competencias', '/admin/competencias'],
  ['configuracoes', '/admin/configuracoes'],
  ['imagens', '/admin/media'],
  ['mensagens', '/admin/mensagens'],
  ['historico', '/admin/historico'],
  ['backup', '/admin/backup'],
];

for (const [size, opts] of Object.entries(SIZES)) {
  for (const scheme of SCHEMES) {
    test(`back-office ${size} ${scheme}`, async ({ browser }) => {
      const ctx = await browser.newContext({
        ...opts,
        colorScheme: scheme,
        storageState: '.auth/user.json',
      });
      const page = await ctx.newPage();
      const pages =
        size === 'desktop' && scheme === 'light' ? ADMIN_PAGES : ADMIN_PAGES.slice(0, 3);
      for (const [name, path] of pages) {
        await page.goto(path);
        await expect(page.getByTestId('admin-ready')).toBeVisible();
        await page.waitForTimeout(300);
        await page.screenshot({
          path: `${DIR}/admin-${name}-${size}-${scheme}.png`,
          fullPage: true,
        });
      }
      if (size === 'desktop') {
        await page.goto('/admin/experiencia');
        await page
          .getByRole('button', { name: /^Editar / })
          .first()
          .click();
        await page.waitForTimeout(300);
        await page.screenshot({ path: `${DIR}/admin-experiencia-editar-${size}-${scheme}.png` });
        await page.goto('/admin/preview/en');
        await expect(page.getByTestId('preview')).toBeVisible();
        await page.screenshot({ path: `${DIR}/admin-preview-${size}-${scheme}.png` });
      }
      await ctx.close();
    });
  }
}

for (const [size, opts] of Object.entries(SIZES)) {
  for (const scheme of SCHEMES) {
    test(`login ${size} ${scheme}`, async ({ browser }) => {
      const ctx = await browser.newContext({ ...opts, colorScheme: scheme });
      const page = await ctx.newPage();
      await page.goto('/admin/');
      await page.waitForURL(/\/realms\/pessoal\//);
      await page.screenshot({ path: `${DIR}/login-${size}-${scheme}.png` });
      await page.locator('#username').fill('teste');
      await page.locator('#password').fill('errada');
      await page.locator('#kc-login').click();
      await expect(page.locator('.sm-alert, #input-error')).toBeVisible();
      await page.screenshot({ path: `${DIR}/login-erro-${size}-${scheme}.png` });
      await login(page);
      await expect(page.getByTestId('admin-ready')).toBeVisible();
      // Confirmação de saída (página logout-confirm do tema).
      await page.goto(`${KC_URL}/realms/pessoal/protocol/openid-connect/logout`);
      await page.screenshot({ path: `${DIR}/login-sair-${size}-${scheme}.png` });
      // Página de erro do tema (pedido inválido).
      await page.goto(
        `${KC_URL}/realms/pessoal/protocol/openid-connect/auth?client_id=nao-existe&response_type=code`,
      );
      await page.screenshot({ path: `${DIR}/login-pagina-erro-${size}-${scheme}.png` });
      await ctx.close();
    });
  }
}
