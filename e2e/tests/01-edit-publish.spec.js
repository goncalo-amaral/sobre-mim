import { expect, test } from '@playwright/test';
import { openAdmin, publish, saveDraft } from './helpers.js';

test('editar o perfil: rascunho só aparece na pré-visualização até publicar', async ({
  page,
  context,
}) => {
  await openAdmin(page, '/admin/perfil');
  const name = page.getByRole('textbox', { name: 'Nome', exact: true });
  await name.fill('Nome Editado E2E');
  await page.getByRole('textbox', { name: 'Título profissional (PT)' }).fill('Título de rascunho');
  await saveDraft(page);

  const pub = await context.newPage();
  await pub.goto('/');
  await expect(pub.getByRole('heading', { level: 1 })).not.toHaveText('Nome Editado E2E');

  await pub.goto('/admin/preview/pt');
  await expect(pub.getByTestId('preview').getByRole('heading', { level: 1 })).toHaveText(
    'Nome Editado E2E',
  );
  await expect(pub.getByText('Título de rascunho')).toBeVisible();

  await publish(page);
  await pub.goto('/');
  await expect(pub.getByRole('heading', { level: 1 })).toHaveText('Nome Editado E2E');
  await openAdmin(page, '/admin/');
  await expect(page.getByTestId('last-published')).not.toHaveText('—');
});

test('validação no browser: campo obrigatório vazio não grava', async ({ page }) => {
  await openAdmin(page, '/admin/perfil');
  await page.getByRole('textbox', { name: 'Nome', exact: true }).fill('');
  await page.getByRole('button', { name: 'Guardar rascunho' }).click();
  await expect(page.getByText('Há campos por corrigir')).toBeVisible();
  await page.getByRole('button', { name: 'Anular' }).click();
});
