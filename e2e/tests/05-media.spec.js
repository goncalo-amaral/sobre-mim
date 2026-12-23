import { expect, test } from '@playwright/test';
import { openAdmin, publish, saveDraft } from './helpers.js';

// PNG 64×64 gerado aqui mesmo (sem ficheiros binários no repositório).
async function pngBuffer(page) {
  const b64 = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 640;
    const g = c.getContext('2d');
    g.fillStyle = '#2f7d6d';
    g.fillRect(0, 0, 640, 640);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(320, 260, 120, 0, Math.PI * 2);
    g.fill();
    return c.toDataURL('image/png').split(',')[1];
  });
  return Buffer.from(b64, 'base64');
}

test('enviar a foto do perfil e publicar', async ({ page, context }) => {
  await openAdmin(page, '/admin/perfil');
  await page.getByRole('button', { name: 'Escolher imagem' }).click();
  await page
    .getByRole('dialog')
    .locator('input[type="file"]')
    .setInputFiles({
      name: 'foto.png',
      mimeType: 'image/png',
      buffer: await pngBuffer(page),
    });
  await expect(page.getByText('Imagem enviada')).toBeVisible();
  await saveDraft(page);
  await publish(page);
  const pub = await context.newPage();
  await pub.goto('/');
  const img = pub.locator('img.hero__photo');
  await expect(img).toBeVisible();
  expect(await img.getAttribute('src')).toMatch(/^\/media\/[a-f0-9]{16}-\d+\.webp$/);
  expect(await img.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);
});

test('recortar a foto, escolher a forma, alinhar o Sobre mim e mudar de linha na frase curta', async ({
  page,
  browser,
}) => {
  const visit = async (opts = {}) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce', ...opts });
    const v = await ctx.newPage();
    await v.goto('/');
    return { ctx, v };
  };
  let { ctx, v } = await visit();
  const before = await v.locator('img.hero__photo').getAttribute('src');
  // Por omissão: forma do design e texto justificado.
  await expect(v.locator('.site')).toHaveAttribute('data-photo', 'auto');
  await expect(v.locator('.prose--lead')).toHaveClass(/prose--justify/);
  await ctx.close();

  await openAdmin(page, '/admin/perfil');
  const tagline = page.getByRole('textbox', { name: 'Frase curta (PT)' });
  const original = await tagline.inputValue();
  try {
    await page.getByRole('button', { name: 'Recortar' }).click();
    const dialog = page.getByRole('dialog', { name: 'Recortar imagem' });
    await dialog.getByText('4:5 (retrato)').click();
    await dialog.getByRole('button', { name: 'Recortar', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await page.getByTestId('shape-square').click();
    await page.getByText('Alinhado à esquerda').click();
    await tagline.fill('Primeira linha');
    await tagline.press('Shift+Enter');
    await tagline.pressSequentially('segunda linha');
    await page.screenshot({
      path: 'screenshots/admin-perfil-foto-forma-desktop-light.png',
      fullPage: true,
    });
    await saveDraft(page);
    await publish(page);

    ({ ctx, v } = await visit());
    const img = v.locator('img.hero__photo');
    expect(await img.getAttribute('src')).not.toBe(before);
    await expect(v.locator('.site')).toHaveAttribute('data-photo', 'square');
    const box = await img.boundingBox();
    expect(Math.abs(box.width - box.height)).toBeLessThan(2);
    expect(await img.evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe('0px');
    await expect(v.locator('.prose--lead')).not.toHaveClass(/prose--justify/);
    const tag = v.locator('.hero__tagline');
    await expect(tag.locator('.hero__line')).toHaveText(['Primeira linha', 'segunda linha']);
    // Duas linhas no ecrã (o \n não é juntado numa só).
    const lines = await tag.evaluate((el) => {
      const lh = parseFloat(getComputedStyle(el).lineHeight);
      return Math.round(el.getBoundingClientRect().height / lh);
    });
    expect(lines).toBe(2);
    await v.screenshot({ path: 'screenshots/site-foto-quadrada-desktop-light.png' });
    await ctx.close();

    // Retrato no telemóvel.
    await openAdmin(page, '/admin/perfil');
    await page.getByTestId('shape-portrait').click();
    await saveDraft(page);
    await publish(page);
    ({ ctx, v } = await visit({ viewport: { width: 390, height: 844 }, isMobile: true }));
    const p = await v.locator('img.hero__photo').boundingBox();
    expect(Math.abs(p.height / p.width - 1.25)).toBeLessThan(0.03);
    await v.screenshot({ path: 'screenshots/site-foto-retrato-mobile-light.png' });
    await ctx.close();
  } finally {
    await openAdmin(page, '/admin/perfil');
    await page.getByTestId('shape-auto').click();
    await page.getByText('Justificado', { exact: true }).click();
    await page.getByRole('textbox', { name: 'Frase curta (PT)' }).fill(original);
    await saveDraft(page);
    await publish(page);
  }
});

test('repor a imagem original depois de recortar', async ({ page }) => {
  await openAdmin(page, '/admin/perfil');
  // O teste anterior deixou um recorte (4:5) no perfil; a original é quadrada.
  const restore = page.getByRole('button', { name: 'Repor original' });
  const thumb = page.getByTestId('media-thumb').locator('img');
  const ratio = () => thumb.evaluate((el) => el.naturalWidth / el.naturalHeight);
  await expect.poll(ratio).toBeCloseTo(0.8, 1);
  const crop = page.getByRole('button', { name: 'Recortar', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Recortar imagem' });
  for (const [size, viewport] of [
    ['mobile', { width: 390, height: 844 }],
    ['desktop', { width: 1280, height: 720 }],
  ]) {
    await page.setViewportSize(viewport);
    await openAdmin(page, '/admin/perfil');
    await expect(thumb).toBeVisible();
    await thumb.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `screenshots/admin-campo-imagem-${size}-light.png` });
    await crop.click();
    await expect(restore).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `screenshots/admin-repor-original-${size}-light.png` });
    if (size === 'mobile') await dialog.getByRole('button', { name: 'Cancelar' }).click();
    else await restore.click();
    await expect(dialog).toHaveCount(0);
  }
  await expect.poll(ratio).toBeCloseTo(1, 1);
  // Na original não há nada para repor.
  await crop.click();
  await expect(dialog).toBeVisible();
  await expect(restore).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await saveDraft(page);
  await publish(page);
});

test('recusa ficheiros que não são imagens', async ({ page }) => {
  await openAdmin(page, '/admin/media');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'falso.png',
    mimeType: 'image/png',
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'),
  });
  await expect(page.getByText(/Tipo de imagem não suportado/)).toBeVisible();
});
