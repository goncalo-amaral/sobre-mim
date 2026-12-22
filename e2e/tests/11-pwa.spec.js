import { expect, test } from '@playwright/test';
import { openAdmin } from './helpers.js';

test('painel como PWA: manifesto, service worker, sem ligação e API fora da cache', async ({
  page,
  context,
}) => {
  // Manifesto válido, com âmbito /admin/ e ícones que existem.
  const res = await page.request.get('/admin/manifest.webmanifest');
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('application/manifest+json');
  const manifest = await res.json();
  expect(manifest).toMatchObject({ start_url: '/admin/', scope: '/admin/', display: 'standalone' });
  for (const icon of manifest.icons) {
    expect((await page.request.get(icon.src)).status()).toBe(200);
  }
  expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);
  const sw = await page.request.get('/admin/sw.js');
  expect(sw.headers()['cache-control']).toBe('no-cache');

  // O service worker regista-se e passa a controlar o painel.
  await openAdmin(page);
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    'href',
    '/admin/manifest.webmanifest',
  );
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  expect(scope).toMatch(/\/admin\/$/);
  await page.reload();
  await expect(page.getByTestId('admin-ready')).toBeVisible();
  expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  // Só ficam em cache a página "Sem ligação" e os ficheiros do build: nada da API, imagens ou CV.
  const cached = await page.evaluate(async () => {
    const urls = [];
    for (const name of await caches.keys()) {
      for (const req of await (await caches.open(name)).keys())
        urls.push(new URL(req.url).pathname);
    }
    return urls;
  });
  expect(cached).toContain('/admin/offline.html');
  expect(cached.some((u) => u.startsWith('/assets/'))).toBe(true);
  expect(cached.filter((u) => /^\/(api|media|cv)\//.test(u))).toEqual([]);

  // Sem ligação: "Sem ligação" em vez do erro do browser.
  await context.setOffline(true);
  try {
    await page.goto('/admin/perfil');
    await expect(page.getByRole('heading', { name: 'Sem ligação' })).toBeVisible();
    await page.screenshot({ path: 'screenshots/admin-sem-ligacao-desktop-light.png' });
  } finally {
    await context.setOffline(false);
  }
  await openAdmin(page, '/admin/perfil');
});
