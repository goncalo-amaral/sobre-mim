import { expect, test } from '@playwright/test';
import { login, NO_ROLE } from './helpers.js';

test.use({ storageState: { cookies: [], origins: [] } });

test('utilizador sem o papel sobre-mim não acede aos dados', async ({ page }) => {
  await page.goto('/admin/');
  await login(page, NO_ROLE);
  await expect(
    page.getByText(/Não foi possível carregar os dados: Sem acesso ao back-office/),
  ).toBeVisible();
});

test('API do back-office sem token → 401', async ({ request }) => {
  expect((await request.get('/api/admin/content')).status()).toBe(401);
  expect((await request.put('/api/admin/content/profile', { data: {} })).status()).toBe(401);
});
