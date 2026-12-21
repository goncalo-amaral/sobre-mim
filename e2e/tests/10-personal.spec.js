import { expect, test } from '@playwright/test';
import { openAdmin, publish, saveDraft } from './helpers.js';

test('dados pessoais e telefone: aparecem no site e a data não é publicada com "só a idade"', async ({
  page,
  browser,
}) => {
  try {
    await openAdmin(page, '/admin/perfil');
    await page.getByLabel('Data de nascimento').fill('1990-06-15');
    await expect(page.getByText(/^Idade hoje: \d+ anos$/)).toBeVisible();
    await page.getByText('Só a idade', { exact: true }).click();
    await page.getByRole('textbox', { name: 'Nacionalidade (PT)' }).fill('Portuguesa');
    await page.getByRole('textbox', { name: 'Carta de condução (PT)' }).fill('Categoria B');
    await saveDraft(page);

    // Os contactos estão nas configurações (há um atalho no Perfil).
    await page.getByRole('link', { name: 'Configurações → Links e contacto' }).click();
    await expect(page).toHaveURL(/\/admin\/configuracoes$/);
    await expect(page.getByTestId('admin-ready')).toBeVisible();
    await page.getByLabel('Telefone (público)').fill('+351 912 345 678');
    await saveDraft(page);
    await publish(page);

    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const v = await ctx.newPage();
    const res = await v.goto('/');
    const html = await res.text();
    expect(html).not.toContain('1990-06-15');
    const facts = v.locator('.hero__facts');
    await expect(facts).toContainText(/Idade: \d+ anos/);
    await expect(facts).toContainText('Nacionalidade: Portuguesa');
    await expect(facts).toContainText('Carta de condução: Categoria B');
    await expect(v.locator('.hero a[href="tel:+351912345678"]')).toHaveAttribute(
      'aria-label',
      'Telefone: +351 912 345 678',
    );
    await v.screenshot({ path: 'screenshots/site-dados-pessoais-desktop-light.png' });
    await ctx.close();
  } finally {
    await openAdmin(page, '/admin/perfil');
    await page.getByText('Não mostrar', { exact: true }).click();
    await page.getByLabel('Data de nascimento').fill('');
    await page.getByRole('textbox', { name: 'Nacionalidade (PT)' }).fill('');
    await page.getByRole('textbox', { name: 'Carta de condução (PT)' }).fill('');
    await saveDraft(page);
    await openAdmin(page, '/admin/configuracoes');
    await page.getByLabel('Telefone (público)').fill('');
    await saveDraft(page);
    await publish(page);
  }
});
