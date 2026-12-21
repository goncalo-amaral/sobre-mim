import { expect, test } from '@playwright/test';
import { openAdmin, publish, saveDraft, trackBadResponses } from './helpers.js';

const NAMES = { en: 'Inglês', es: 'Espanhol', fr: 'Francês', de: 'Alemão', it: 'Italiano' };

/** Deixa ativas só as línguas indicadas (além do PT), guarda e publica. */
async function setLanguages(page, on) {
  await openAdmin(page, '/admin/configuracoes');
  for (const [code, name] of Object.entries(NAMES)) {
    await page.getByRole('checkbox', { name, exact: true }).setChecked(on.includes(code));
  }
  await saveDraft(page);
  await publish(page);
}

test('idiomas: ligar espanhol e francês, seletor no site e desligar o inglês', async ({
  page,
  browser,
}) => {
  try {
    await setLanguages(page, ['en', 'es', 'fr']);
    // O PT não se desliga; os idiomas ligados mostram o que falta traduzir.
    await expect(page.getByRole('checkbox', { name: 'Português' })).toBeDisabled();
    await expect(page.getByText(/textos? por traduzir/).first()).toBeVisible();

    // Os formulários passam a ter um campo por idioma ativo.
    await openAdmin(page, '/admin/perfil');
    await expect(page.getByRole('textbox', { name: /\(ES\)$/ }).first()).toBeVisible();
    await expect(page.getByRole('textbox', { name: /\(FR\)$/ }).first()).toBeVisible();
    await expect(page.getByRole('textbox', { name: /\(DE\)$/ })).toHaveCount(0);

    // Visitante: menu de idiomas (sem JS também funciona: <details>).
    for (const size of ['desktop', 'mobile']) {
      const ctx = await browser.newContext(
        size === 'mobile'
          ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
          : { viewport: { width: 1440, height: 900 } },
      );
      const v = await ctx.newPage();
      const bad = trackBadResponses(v);
      await v.goto('/');
      await v.locator('.nav__tools .lang-menu > summary').click();
      const menu = v.locator('.lang-menu__list');
      await expect(menu.getByRole('link')).toHaveText([/English/, /Español/, /Français/]);
      await v.screenshot({ path: `screenshots/site-idiomas-menu-${size}-light.png` });
      await menu.getByRole('link', { name: /Español/ }).click();
      await expect(v).toHaveURL(/\/es\/$/);
      await expect(v.locator('html')).toHaveAttribute('lang', 'es');
      await expect(v.getByRole('heading', { level: 2, name: 'Experiencia' })).toBeVisible();
      await expect(v.locator('.footer__langs a')).toHaveText(['Português', 'English', 'Français']);
      expect(bad).toEqual([]);
      await ctx.close();
    }

    // Só PT: sem seletor de idioma e /en/ volta ao início.
    await setLanguages(page, []);
    const ctx = await browser.newContext();
    const v = await ctx.newPage();
    await v.goto('/');
    await expect(v.locator('.lang-btn')).toHaveCount(0);
    await expect(v.locator('.footer__langs')).toHaveCount(0);
    await v.goto('/en/');
    await expect(v).toHaveURL(/\/$/);
    await expect(v.locator('html')).toHaveAttribute('lang', 'pt-PT');
    await ctx.close();
  } finally {
    await setLanguages(page, ['en']);
  }
  expect((await page.request.get('/en/')).status()).toBe(200);
});
