import { expect, test } from '@playwright/test';
import { openAdmin, saveDraft } from './helpers.js';

test('dois separadores: o segundo a gravar recebe conflito (409) e recarrega', async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await openAdmin(page, '/admin/perfil');
  await openAdmin(other, '/admin/perfil');

  await page.getByRole('textbox', { name: 'Localização (PT)' }).fill('Lisboa');
  await saveDraft(page);

  await other.getByRole('textbox', { name: 'Localização (PT)' }).fill('Porto');
  await other.getByRole('button', { name: 'Guardar rascunho' }).click();
  await expect(other.getByText('Conflito')).toBeVisible();
  await expect(other.getByRole('textbox', { name: 'Localização (PT)' })).toHaveValue('Lisboa');
});
