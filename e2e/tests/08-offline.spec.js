import { expect, test } from '@playwright/test';
import { openAdmin } from './helpers.js';

test('desligar e voltar a ligar o site público', async ({ page, browser }) => {
  await openAdmin(page, '/admin/configuracoes');
  await page.getByRole('button', { name: 'Desligar o site' }).click();
  const dialog = page.getByRole('dialog', { name: 'Desligar o site público?' });
  await dialog.getByRole('button', { name: 'Desligar', exact: true }).click();
  await expect(page.getByText('O site público está desligado', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'screenshots/admin-site-desligado-desktop.png' });

  try {
    // Um visitante (sem sessão): 503 com a página de indisponível, em PT e EN.
    const visitor = await browser.newContext();
    const v = await visitor.newPage();
    const res = await v.goto('/');
    expect(res.status()).toBe(503);
    await expect(
      v.getByRole('heading', { name: 'Site temporariamente indisponível' }),
    ).toBeVisible();
    await v.screenshot({ path: 'screenshots/site-desligado-desktop.png' });
    expect((await v.goto('/en/')).status()).toBe(503);
    await expect(v.getByRole('heading', { name: 'Site temporarily unavailable' })).toBeVisible();
    await visitor.close();

    // A pré-visualização do painel de administração continua a funcionar.
    await page.goto('/admin/preview/pt');
    await expect(page.locator('.hero__name')).toBeVisible();
  } finally {
    await openAdmin(page, '/admin/configuracoes');
    await page.getByRole('button', { name: 'Ligar o site' }).click();
    await expect(page.getByText('O site público está desligado', { exact: true })).toHaveCount(0);
  }
  expect((await page.request.get('/')).status()).toBe(200);
});
