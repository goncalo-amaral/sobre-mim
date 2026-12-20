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

test('recusa ficheiros que não são imagens', async ({ page }) => {
  await openAdmin(page, '/admin/media');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'falso.png',
    mimeType: 'image/png',
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'),
  });
  await expect(page.getByText(/Tipo de imagem não suportado/)).toBeVisible();
});
