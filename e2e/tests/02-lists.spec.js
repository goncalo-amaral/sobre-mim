import { expect, test } from '@playwright/test';
import { openAdmin, publish, saveDraft } from './helpers.js';

test('acrescentar, reordenar e esconder experiência', async ({ page, context }) => {
  await openAdmin(page, '/admin/experiencia');
  await page.getByRole('button', { name: 'Acrescentar experiência' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Entidade', exact: true }).fill('Empresa E2E');
  await dialog.getByRole('textbox', { name: 'Cargo (PT)' }).fill('Cargo E2E');
  await dialog.getByRole('textbox', { name: 'Cargo (EN)' }).fill('E2E Role');
  await dialog.getByLabel('Início').fill('2018-01');
  await dialog.getByRole('button', { name: 'Atual' }).click();
  await dialog.getByLabel('Fim').fill('2019-06');

  // Tecnologias: escrever, arrastar com o rato e mover com o teclado.
  const techs = dialog.getByRole('textbox', { name: 'Tecnologias' });
  for (const t of ['Linux', 'Docker', 'Ansible']) {
    await techs.fill(t);
    await techs.press('Enter');
  }
  const tags = dialog.locator('.sortable-tag');
  await expect(tags).toHaveText(['Linux', 'Docker', 'Ansible']);
  await tags.first().scrollIntoViewIfNeeded();
  const from = await tags.nth(2).boundingBox();
  const to = await tags.nth(0).boundingBox();
  await page.mouse.move(from.x + 12, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 12, to.y + to.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect(tags).toHaveText(['Ansible', 'Linux', 'Docker']);
  await tags.nth(2).focus();
  await page.keyboard.press('Space');
  await expect(tags.nth(2)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByText('Posição 2 de 3.')).toBeAttached();
  await page.keyboard.press('Space');
  await expect(tags).toHaveText(['Ansible', 'Docker', 'Linux']);
  // Escape a meio cancela só o movimento; a janela fica aberta.
  await tags.first().focus();
  await page.keyboard.press('Space');
  await expect(tags.first()).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(tags.first()).not.toHaveAttribute('aria-pressed', 'true');
  await expect(dialog).toBeVisible();
  await expect(tags).toHaveText(['Ansible', 'Docker', 'Linux']);
  await page.screenshot({ path: 'screenshots/admin-tecnologias-desktop-light.png' });
  await dialog.getByRole('button', { name: 'Aplicar' }).click();

  const row = page.getByText('Cargo E2E — Empresa E2E');
  await expect(row).toBeVisible();
  // Botões ↑ (alternativa ao arrastar): sobe para primeiro.
  for (let i = 0; i < 2; i++)
    await page.getByRole('button', { name: 'Subir Cargo E2E — Empresa E2E' }).click();
  await expect(page.getByRole('button', { name: 'Subir Cargo E2E — Empresa E2E' })).toBeDisabled();

  // Esconde a segunda experiência do seed.
  await page.getByRole('switch', { name: /Mostrar Técnico de Informática/ }).dispatchEvent('click');
  await saveDraft(page);
  await publish(page);

  const pub = await context.newPage();
  await pub.goto('/');
  const items = pub.locator('.timeline__item .card__title');
  await expect(items.first()).toHaveText('Cargo E2E');
  await expect(pub.locator('.timeline__item').first().locator('.tags li')).toHaveText([
    'Ansible',
    'Docker',
    'Linux',
  ]);
  await expect(pub.getByText('Técnico de Informática')).toHaveCount(0);
});

test('reordenar com o teclado (arrastar acessível)', async ({ page }) => {
  await openAdmin(page, '/admin/idiomas');
  const handle = page.getByRole('button', { name: 'Arrastar Inglês' });
  await handle.focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Space');
  await expect(page.locator('text=Inglês').first()).toBeVisible();
  const labels = await page
    .locator('[aria-label^="Arrastar "]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  expect(labels[0]).toBe('Arrastar Inglês');
  await page.getByRole('button', { name: 'Anular' }).click();
});

test('mudar de lista pelo menu (a página nova não usa os itens da anterior)', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openAdmin(page, '/admin/experiencia');
  const nav = page.getByRole('navigation', { name: 'Painel de administração' });
  const lists = [
    ['Formação', 'Formação académica'],
    ['Certificações', 'Certificações'],
    ['Projetos', 'Projetos'],
    ['Idiomas', 'Idiomas'],
    ['Experiência', 'Experiência profissional'],
  ];
  for (const [link, title] of lists) {
    await nav.getByRole('link', { name: link, exact: true }).click();
    await expect(page.getByRole('heading', { level: 2, name: title, exact: true })).toBeVisible();
  }
  expect(errors).toEqual([]);
});
