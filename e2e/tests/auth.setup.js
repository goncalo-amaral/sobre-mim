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
  const request = page.waitForRequest((r) => r.url().includes('/api/admin/'));
  await login(page);
  await expect(page.getByTestId('admin-ready')).toBeVisible();
  // Como em produção: o token leva só o papel desta app (sem os de outras apps nem os da conta).
  const token = (await (await request).headerValue('authorization')).replace('Bearer ', '');
  const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
  expect(claims.realm_access.roles).toEqual(['sobre-mim']);
  expect(claims.resource_access).toBeUndefined();
  expect(claims.aud).toBeUndefined();
  await page.context().storageState({ path: '.auth/user.json' });
});
