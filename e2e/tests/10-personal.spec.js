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
    // Campos livres: o terceiro sobe para segundo; um por preencher não deixa guardar.
    const add = page.getByRole('button', { name: 'Acrescentar campo' });
    const label = page.getByRole('textbox', { name: 'Atributo (PT)' });
    const fieldValue = page.getByRole('textbox', { name: 'Valor (PT)' });
    await add.click();
    await label.first().fill('Nacionalidade');
    await fieldValue.first().fill('Portuguesa');
    await add.click();
    await label.nth(1).fill('Carta de condução');
    await fieldValue.nth(1).fill('Categoria B');
    await add.click();
    await label.nth(2).fill('Disponibilidade');
    await page.getByRole('button', { name: 'Guardar rascunho' }).click();
    await expect(page.getByText('Obrigatório', { exact: true })).toBeVisible();
    // O erro acompanha o campo quando a ordem muda e sai quando é preenchido.
    await page.getByRole('button', { name: 'Subir Disponibilidade' }).click();
    await expect(label.nth(1)).toHaveValue('Disponibilidade');
    await expect(fieldValue.nth(1)).toHaveAttribute('aria-invalid', 'true');
    await expect(fieldValue.nth(2)).not.toHaveAttribute('aria-invalid', 'true');
    await fieldValue.nth(1).fill('Imediata');
    await expect(page.getByText('Obrigatório', { exact: true })).toHaveCount(0);
    await label.first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'screenshots/admin-campos-desktop-light.png' });
    const size = page.viewportSize();
    await page.setViewportSize({ width: 390, height: 844 });
    await label.first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'screenshots/admin-campos-mobile-light.png' });
    await page.setViewportSize(size);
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
    await expect(facts.locator('li').nth(1)).toHaveText('Nacionalidade: Portuguesa');
    await expect(facts.locator('li').nth(2)).toHaveText('Disponibilidade: Imediata');
    await expect(facts.locator('li').nth(3)).toHaveText('Carta de condução: Categoria B');
    // Sem tradução, os campos não aparecem em inglês.
    expect(await (await v.request.get('/en/')).text()).not.toContain('Categoria B');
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
    for (const name of ['Nacionalidade', 'Disponibilidade', 'Carta de condução']) {
      const remove = page.getByRole('button', { name: `Remover ${name}` });
      if (await remove.count()) await remove.click();
    }
    await saveDraft(page);
    await openAdmin(page, '/admin/configuracoes');
    await page.getByLabel('Telefone (público)').fill('');
    await saveDraft(page);
    await publish(page);
  }
});
