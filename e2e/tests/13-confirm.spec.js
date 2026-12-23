import { expect, test } from '@playwright/test';
import { answerConfirm, openAdmin, saveDraft } from './helpers.js';

// Uma janela nativa (confirm/alert) seria uma regressão. O Playwright fecha-as sozinho; aqui o teste falha.
let native;
test.beforeEach(({ page }) => {
  native = [];
  page.on('dialog', (d) => {
    native.push(d.message());
    return d.dismiss();
  });
});
test.afterEach(() => expect(native).toEqual([]));

test('apagar item de uma lista: Escape e Cancelar não apagam', async ({ page }) => {
  await openAdmin(page, '/admin/idiomas');
  const del = page.getByRole('button', { name: 'Apagar Inglês' });
  await del.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('«Inglês» sai da lista');
  await page.screenshot({
    path: 'screenshots/admin-confirmar-apagar-desktop-light.png',
    animations: 'disabled',
  });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(del).toBeVisible();
  await del.click();
  // O foco começa em Cancelar: Enter não apaga.
  await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(del).toBeVisible();
  await del.click();
  await answerConfirm(page, /^Apagar .*\?$/, 'Apagar');
  await expect(del).toHaveCount(0);
  await page.getByRole('button', { name: 'Anular' }).click();
  await expect(del).toBeVisible();
});

test('apagar categoria de competências (telemóvel)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openAdmin(page, '/admin/competencias');
  const all = page.getByRole('button', { name: /^Apagar categoria/ });
  const count = await all.count();
  await all.first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.screenshot({
    path: 'screenshots/admin-confirmar-apagar-mobile-light.png',
    animations: 'disabled',
  });
  await answerConfirm(page, 'Apagar categoria?', 'Apagar');
  await expect(all).toHaveCount(count - 1);
  await page.getByRole('button', { name: 'Anular' }).click();
  await expect(all).toHaveCount(count);
});

test('repor uma versão do histórico', async ({ page }) => {
  await openAdmin(page, '/admin/configuracoes');
  const phone = page.getByLabel('Telefone (público)');
  await phone.fill('+351 900 000 000');
  await saveDraft(page);
  await openAdmin(page, '/admin/historico');
  await page.getByRole('textbox', { name: 'Secção' }).click();
  await page.getByRole('option', { name: 'Configurações' }).click();
  await page.getByRole('button', { name: 'Repor no rascunho' }).first().click();
  await answerConfirm(page, 'Repor esta versão?', 'Repor');
  await expect(page.getByText('Versão reposta no rascunho.')).toBeVisible();
  await openAdmin(page, '/admin/configuracoes');
  await expect(phone).toHaveValue('');
});

test('apagar uma imagem', async ({ page }) => {
  await openAdmin(page, '/admin/media');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'apagar-e2e.png',
    mimeType: 'image/png',
    buffer: await page.screenshot(),
  });
  const del = page.getByRole('button', { name: 'Apagar apagar-e2e.png' });
  await del.click();
  await answerConfirm(page, 'Apagar imagem?', 'Apagar');
  await expect(del).toHaveCount(0);
});
