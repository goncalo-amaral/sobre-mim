import { expect, test } from '@playwright/test';
import { login, NO_ROLE } from './helpers.js';

test.use({ storageState: { cookies: [], origins: [] } });

test('utilizador sem o papel sobre-mim não acede aos dados', async ({ page }) => {
  await page.goto('/admin/');
  await login(page, NO_ROLE);
  await expect(page.getByRole('heading', { name: 'Sem acesso' })).toBeVisible();
  await expect(page.getByText(/Não tem permissão para aceder a esta aplicação/)).toBeVisible();
  await expect(page.getByTestId('admin-ready')).toHaveCount(0);
  await page.screenshot({ path: 'screenshots/admin-sem-acesso-desktop.png' });
  // Entrar com outra conta: termina a sessão e volta ao login do Keycloak.
  await page.getByRole('button', { name: 'Entrar com outra conta' }).click();
  await expect(page.locator('#username')).toBeVisible();
});

test('API do painel de administração sem token → 401', async ({ request }) => {
  expect((await request.get('/api/admin/content')).status()).toBe(401);
  expect((await request.put('/api/admin/content/profile', { data: {} })).status()).toBe(401);
});
