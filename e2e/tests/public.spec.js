/** Site público em Chromium, Firefox e WebKit, em telemóvel, tablet e computador. */
import { expect, test } from '@playwright/test';
import { trackBadResponses } from './helpers.js';

test.describe('site público', () => {
  test('PT: conteúdo, SEO, sem erros nem scroll horizontal', async ({ page }) => {
    const bad = trackBadResponses(page);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-PT');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Experiência' })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'http://localhost:3000/',
    );
    await expect(page.locator('link[hreflang="en"]')).toHaveAttribute(
      'href',
      'http://localhost:3000/en/',
    );
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
    // Percorre a página toda (imagens lazy) e verifica o scroll horizontal.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 30));
      }
    });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
    expect(bad).toEqual([]);
  });

  test('EN: língua, título e troca de língua', async ({ page }) => {
    await page.goto('/');
    const switchLink = page.locator('.nav__tools a.lang-btn');
    if (await switchLink.isVisible()) await switchLink.click();
    else await page.goto('/en/');
    await expect(page).toHaveURL(/\/en\/$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('heading', { level: 2, name: 'Experience' })).toBeVisible();
  });

  test('tema escuro escolhido fica guardado', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await page.getByRole('button', { name: 'Mudar o tema' }).first().click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    // Vem já no HTML do servidor (cookie), sem flash.
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe('rgb(15, 18, 20)');
  });

  test('navegação: menu no telemóvel / lateral no computador, alvos de toque ≥ 44px', async ({
    page,
  }, info) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Menu' });
    if (await toggle.isVisible()) {
      const box = await toggle.boundingBox();
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
      await toggle.click();
      await expect(toggle).toHaveCount(0);
      const close = page.getByRole('button', { name: 'Fechar' });
      await expect(close).toHaveAttribute('aria-expanded', 'true');
    }
    const link = page
      .getByRole('navigation', { name: 'Secções' })
      .getByRole('link', { name: 'Contacto' });
    await expect(link).toBeVisible();
    const box = await link.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(info.project.name.endsWith('desktop') ? 40 : 44);
    await link.click();
    await expect(page).toHaveURL(/#contacto$/);
    await expect(page.getByRole('heading', { level: 2, name: 'Contacto' })).toBeInViewport();
  });

  test('teclado: o primeiro Tab mostra "Saltar para o conteúdo"', async ({ page, browserName }) => {
    test.skip(
      browserName === 'webkit',
      'O Safari só foca links com Tab se a opção estiver ativa no sistema',
    );
    await page.goto('/');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Saltar para o conteúdo' })).toBeFocused();
  });

  test('CV em PDF existe nas duas línguas', async ({ page, request }) => {
    for (const path of ['/', '/en/']) {
      await page.goto(path);
      const href = await page.locator('a[href^="/cv/"]').first().getAttribute('href');
      const res = await request.get(href);
      expect(res.status()).toBe(200);
      expect(res.headers()['content-type']).toBe('application/pdf');
    }
  });

  test('ícones e ficheiros referidos existem (sem 404)', async ({ request }) => {
    for (const path of [
      '/favicon.ico',
      '/favicon.svg',
      '/apple-touch-icon.png',
      '/robots.txt',
      '/sitemap.xml',
    ]) {
      expect((await request.get(path)).status(), path).toBe(200);
    }
  });
});

test.describe('contacto', () => {
  test('campos inválidos: mensagens do site, na língua da página, sem enviar', async ({
    page,
  }, info) => {
    let sent = 0;
    page.on('request', (r) => {
      if (r.url().includes('/api/public/contact')) sent += 1;
    });
    for (const [path, send, texts] of [
      [
        '/',
        'Enviar mensagem',
        ['Indica o teu nome.', /^Indica um email válido/, /pelo menos 10 caracteres/],
      ],
      [
        '/en/',
        'Send message',
        ['Please enter your name.', /^Please enter a valid email/, /at least 10 characters/],
      ],
    ]) {
      await page.goto(path);
      const form = page.locator('form.contact__form');
      const errors = form.locator('.field__error');
      const email = form.locator('[name="email"]');
      // Só espaços não contam, e um@dois não chega para email.
      await form.locator('[name="message"]').fill('            ');
      await email.fill('um@dois');
      await form.getByRole('button', { name: send }).click();
      await expect(errors).toHaveText(texts);
      await expect(form.locator('[name="name"]')).toBeFocused();
      await expect(email).toHaveAccessibleDescription(texts[1]);
      if (path === '/')
        await form.screenshot({ path: `screenshots/site-contacto-erros-${info.project.name}.png` });
      // A mensagem sai assim que o campo fica bem.
      await email.fill('visitante@example.test');
      await expect(errors).toHaveText([texts[0], texts[2]]);
      await expect(email).not.toHaveAttribute('aria-invalid');
    }
    expect(sent).toBe(0);
  });

  test('envia uma mensagem', async ({ page }, info) => {
    // O rate limit é por IP (todos os testes saem do mesmo): só num projeto.
    test.skip(info.project.name !== 'public-chromium-desktop');
    await page.goto('/#contacto');
    const form = page.locator('form.contact__form');
    await form.getByLabel('Nome').fill('Visitante E2E');
    await form.getByLabel('Email').fill('visitante@example.test');
    await form.getByLabel('Mensagem').fill('Olá! Isto é uma mensagem de teste automático.');
    await page.waitForTimeout(3100); // tempo mínimo anti-spam
    await form.getByRole('button', { name: 'Enviar mensagem' }).click();
    await expect(page.getByText('Obrigado! A mensagem foi enviada.')).toBeVisible();
  });
});
