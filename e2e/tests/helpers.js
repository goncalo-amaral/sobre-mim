import { expect } from '@playwright/test';

export const USER = { username: 'teste', password: 'teste-e2e-password' };
export const NO_ROLE = { username: 'semacesso', password: 'teste-e2e-password' };

/** Login no Keycloak de testes (página do tema sobre-mim). */
export async function login(page, user = USER) {
  await page.waitForURL(/\/realms\/pessoal\//);
  await page.locator('#username').fill(user.username);
  await page.locator('#password').fill(user.password);
  await page.locator('#kc-login').click();
}

/** Abre o painel de administração e espera que os dados estejam carregados. */
export async function openAdmin(page, path = '/admin/') {
  await page.goto(path);
  await expect(page.getByTestId('admin-ready')).toBeVisible();
}

export async function saveDraft(page) {
  await page.getByRole('button', { name: 'Guardar rascunho' }).click();
  // .last(): pode ainda estar à vista a notificação de uma gravação anterior (navegação sem recarregar).
  await expect(page.getByText('Rascunho guardado', { exact: true }).last()).toBeVisible();
}

/** Responde à janela de confirmação do painel (nunca o confirm() do browser). */
export async function answerConfirm(page, title, button) {
  const dialog = page.getByRole('dialog', { name: title });
  await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  await dialog.getByRole('button', { name: button, exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

export async function publish(page) {
  await page.getByRole('button', { name: /^Publicar/ }).click();
  await page.getByRole('button', { name: 'Publicar agora' }).click();
  await expect(page.getByText('O site público foi atualizado.')).toBeVisible();
}

/** Falha o teste se o browser receber respostas 4xx/5xx (o fail2ban bloqueia IPs com muitos 403/404). */
export function trackBadResponses(page) {
  const bad = [];
  page.on('response', (res) => {
    if (res.status() >= 400 && res.url().startsWith(process.env.BASE_URL || 'http://web:3000')) {
      bad.push(`${res.status()} ${res.url()}`);
    }
  });
  return bad;
}
