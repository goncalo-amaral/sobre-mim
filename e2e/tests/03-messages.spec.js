import { expect, test } from '@playwright/test';
import { answerConfirm, openAdmin } from './helpers.js';

test('mensagens do formulário: por ler, ler, apagar', async ({ page, request }) => {
  // Mensagem enviada como um visitante (API pública, com o tempo mínimo).
  const res = await request.post('/api/public/contact', {
    data: {
      name: 'Pessoa Teste',
      email: 'pessoa@example.test',
      message: 'Mensagem enviada pelo teste E2E do painel de administração.',
      lang: 'en',
      website: '',
      t: Date.now() - 5000,
    },
  });
  expect(res.status()).toBe(202);

  await openAdmin(page, '/admin/');
  await expect(page.getByTestId('unread-count')).not.toHaveText('0');
  await page.getByRole('link', { name: 'Mensagens', exact: true }).click();
  const msg = page.getByTestId('message').filter({ hasText: 'Pessoa Teste' });
  await expect(msg.getByText('nova')).toBeVisible();
  await msg.getByRole('button', { name: /Pessoa Teste/ }).click();
  await expect(msg.getByText('Mensagem enviada pelo teste E2E')).toBeVisible();
  await expect(msg.getByText('nova')).toHaveCount(0);
  await msg.getByRole('button', { name: 'Apagar mensagem' }).click();
  await answerConfirm(page, 'Apagar mensagem?', 'Cancelar');
  await expect(msg).toBeVisible();
  await msg.getByRole('button', { name: 'Apagar mensagem' }).click();
  await answerConfirm(page, 'Apagar mensagem?', 'Apagar');
  await expect(page.getByTestId('message').filter({ hasText: 'Pessoa Teste' })).toHaveCount(0);
});
