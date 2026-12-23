import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { answerConfirm, openAdmin } from './helpers.js';

test('exportar e voltar a importar o backup', async ({ page }) => {
  await openAdmin(page, '/admin/backup');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exportar .zip' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^sobre-mim-\d{4}-\d{2}-\d{2}\.zip$/);
  const file = await download.path();
  expect(fs.statSync(file).size).toBeGreaterThan(500);

  await page.locator('input[type="file"]').setInputFiles(file);
  await page.getByRole('dialog', { name: 'Importar backup?' }).waitFor();
  await page.screenshot({
    path: 'screenshots/admin-confirmar-backup-desktop-light.png',
    animations: 'disabled',
  });
  await answerConfirm(page, 'Importar backup?', 'Cancelar');
  // Depois de cancelar, o mesmo ficheiro pode ser escolhido outra vez.
  await page.locator('input[type="file"]').setInputFiles(file);
  await answerConfirm(page, 'Importar backup?', 'Importar e substituir');
  await expect(page.getByText('Backup importado')).toBeVisible();
});

test('importar um ficheiro inválido não muda nada', async ({ page }) => {
  await openAdmin(page, '/admin/backup');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'falso.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from('isto não é um zip'),
  });
  await answerConfirm(page, 'Importar backup?', 'Importar e substituir');
  await expect(page.getByText(/Backup inválido/)).toBeVisible();
});
