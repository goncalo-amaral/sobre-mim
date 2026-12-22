/**
 * Capturas de ecrã para rever antes de cada deploy: site público (PT/EN, telemóvel/computador,
 * claro/escuro), painel de administração e páginas de login do tema. Ficam em e2e/screenshots/.
 */
import { expect, test } from '@playwright/test';
import { login, openAdmin, publish, saveDraft } from './helpers.js';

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
    test(`painel de administração ${size} ${scheme}`, async ({ browser }) => {
      const ctx = await browser.newContext({
        ...opts,
        colorScheme: scheme,
        storageState: '.auth/user.json',
      });
      const page = await ctx.newPage();
      const pages = scheme === 'light' ? ADMIN_PAGES : ADMIN_PAGES.slice(0, 3);
      const overflow = [];
      for (const [name, path] of pages) {
        await page.goto(path);
        await expect(page.getByTestId('admin-ready')).toBeVisible();
        await page.waitForTimeout(300);
        // Nada mais largo do que o ecrã (sem scroll horizontal), em todos os tamanhos.
        const extra = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        if (extra > 0) overflow.push(`${name}: +${extra}px`);
        await page.screenshot({
          path: `${DIR}/admin-${name}-${size}-${scheme}.png`,
          fullPage: true,
        });
      }
      expect(overflow).toEqual([]);
      if (size === 'mobile' && scheme === 'light') {
        // Menu aberto, formulário de um item e recorte da foto, no telemóvel.
        await page.goto('/admin/');
        await expect(page.getByTestId('admin-ready')).toBeVisible();
        await page.getByRole('button', { name: 'Menu' }).click();
        await page.waitForTimeout(300);
        await page.screenshot({ path: `${DIR}/admin-menu-${size}-${scheme}.png` });
        await page.goto('/admin/experiencia');
        await page
          .getByRole('button', { name: /^Editar / })
          .first()
          .click();
        await page.waitForTimeout(300);
        await page.screenshot({ path: `${DIR}/admin-experiencia-editar-${size}-${scheme}.png` });
        await page.goto('/admin/perfil');
        await expect(page.getByTestId('admin-ready')).toBeVisible();
        const crop = page.getByRole('button', { name: 'Recortar' });
        if (await crop.isVisible()) {
          await crop.click();
          await page.waitForTimeout(300);
          await page.screenshot({ path: `${DIR}/admin-recortar-${size}-${scheme}.png` });
        }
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

/** Cada design do site (escolhido no painel de administração), com um logótipo na primeira experiência. */
const DESIGNS = ['professional', 'tech', 'bento', 'editorial', 'classic'];

test('designs do site', async ({ browser }) => {
  test.setTimeout(300_000);
  const admin = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    storageState: '.auth/user.json',
  });
  const page = await admin.newPage();

  // Logótipo: uma imagem da biblioteca na primeira experiência (se ainda não tiver).
  await openAdmin(page, '/admin/experiencia');
  await page
    .getByRole('button', { name: /^Editar / })
    .first()
    .click();
  const dialog = page.getByRole('dialog').first();
  const pick = dialog.getByRole('button', { name: 'Escolher imagem' });
  if (await pick.isVisible()) {
    await pick.click();
    const picker = page.getByRole('dialog', { name: 'Escolher imagem' });
    await picker
      .getByRole('button', { name: /^Escolher / })
      .first()
      .click();
    await dialog.getByRole('button', { name: 'Aplicar' }).click();
    await saveDraft(page);
    await publish(page);
  } else {
    await dialog.getByRole('button', { name: 'Cancelar' }).click();
  }

  for (const design of DESIGNS) {
    await openAdmin(page, '/admin/configuracoes');
    await page.getByTestId(`design-${design}`).click();
    if (design === 'classic') {
      await page.screenshot({ path: `${DIR}/admin-design-desktop-light.png`, fullPage: true });
    }
    // A sequência começa no clássico e muda sempre de design: há sempre alterações a guardar.
    await saveDraft(page);
    await publish(page);
    if (design === 'classic') break;
    if (['tech', 'bento', 'editorial'].includes(design)) {
      // Barra no topo: os links cabem numa só linha na largura mínima em que aparece.
      for (const width of [1280, 1440, 1680, 1920]) {
        const ctx = await browser.newContext({ viewport: { width, height: 800 } });
        const p = await ctx.newPage();
        await p.goto('/');
        await p.waitForLoadState('networkidle');
        const links = p.locator('.nav__link');
        await expect(links.first()).toBeVisible();
        const first = await links.first().boundingBox();
        const last = await links.last().boundingBox();
        expect(Math.abs(first.y - last.y), `${design} a ${width}px`).toBeLessThan(2);
        await p.locator('.nav').screenshot({ path: `${DIR}/site-nav-${design}-${width}.png` });
        await ctx.close();
      }
    }
    for (const [size, opts] of Object.entries(SIZES)) {
      for (const scheme of SCHEMES) {
        const ctx = await browser.newContext({
          ...opts,
          colorScheme: scheme,
          reducedMotion: 'reduce',
        });
        const p = await ctx.newPage();
        await p.goto('/');
        await expect(p.locator(`.site[data-design="${design}"]`)).toBeVisible();
        await p.waitForLoadState('networkidle');
        await p.screenshot({
          path: `${DIR}/site-design-${design}-${size}-${scheme}.png`,
          fullPage: true,
        });
        await ctx.close();
      }
    }
    if (design === 'bento') {
      // Bento com uma forma escolhida: a foto fica centrada no bloco, com essa forma.
      for (const shape of ['circle', 'portrait']) {
        await openAdmin(page, '/admin/perfil');
        await page.getByTestId(`shape-${shape}`).click();
        await saveDraft(page);
        await publish(page);
        for (const [size, opts] of Object.entries(SIZES)) {
          const ctx = await browser.newContext({ ...opts, reducedMotion: 'reduce' });
          const p = await ctx.newPage();
          await p.goto('/');
          await p.waitForLoadState('networkidle');
          await p.screenshot({ path: `${DIR}/site-design-bento-foto-${shape}-${size}-light.png` });
          await ctx.close();
        }
      }
      await openAdmin(page, '/admin/perfil');
      await page.getByTestId('shape-auto').click();
      await saveDraft(page);
      await publish(page);
    }
  }
  await admin.close();
});
