import { expect, test as setup } from '@playwright/test';
import { login } from './helpers.js';

setup('login no Keycloak de testes', async ({ page }) => {
  await page.goto('/admin/');
  // A página de login tem de ser a do tema sobre-mim, com passkeys.
  await expect(page.locator('.sm-brand__name')).toHaveText('goncaloamaral.pt');
  await expect(page.locator('#username')).toHaveAttribute('autocomplete', 'username webauthn');
  await expect(page.locator('#authenticateWebAuthnButton')).toBeVisible();
  await expect(page).toHaveTitle('goncaloamaral.pt · Iniciar sessão');
  await expect(page.getByLabel('Manter sessão iniciada')).toBeChecked();
  await login(page);
  await expect(page.getByTestId('admin-ready')).toBeVisible();
  await page.context().storageState({ path: '.auth/user.json' });
});
