import { expect, test } from '@playwright/test';
import { openAdmin, publish, saveDraft } from './helpers.js';

/** Escolhe a opção do CV em português, guarda e publica. */
async function setCvPt(page, option) {
  await openAdmin(page, '/admin/configuracoes');
  const group = page.getByRole('radiogroup', { name: 'CV em PDF: Português' });
  await group.getByText(option, { exact: true }).click();
  await expect(group.getByRole('radio', { name: option })).toBeChecked();
  await group.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `screenshots/admin-cv-${option.toLowerCase()}-desktop-light.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await group.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `screenshots/admin-cv-${option.toLowerCase()}-mobile-light.png` });
  await page.setViewportSize({ width: 1440, height: 900 });
  await saveDraft(page);
  await publish(page);
}

test('CV oculto: sai o botão e o ficheiro só da língua escolhida', async ({ page, browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const v = await ctx.newPage();
  const button = v.locator('a[href^="/cv/"]');
  await v.goto('/');
  const href = await button.first().getAttribute('href');
  try {
    await setCvPt(page, 'Oculto');
    await v.goto('/');
    await expect(v.locator('h1')).toBeVisible();
    await expect(button).toHaveCount(0);
    await v.screenshot({ path: 'screenshots/site-cv-oculto-desktop-light.png' });
    expect((await v.request.get(href)).status()).toBe(404);
    await v.goto('/en/');
    await expect(button.first()).toBeVisible();
  } finally {
    await setCvPt(page, 'Gerado');
  }
  await v.goto('/');
  await expect(button.first()).toBeVisible();
  expect((await v.request.get(href)).status()).toBe(200);
  await ctx.close();
});
