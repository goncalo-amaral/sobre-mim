/**
 * Lighthouse (telemóvel e computador) contra a app da stack de testes.
 * Um túnel localhost:3000 → web:3000 faz a página ser "segura" (HTTP em localhost), como em produção
 * com HTTPS. Falha se alguma categoria ficar abaixo de 90. Relatórios HTML em e2e/lighthouse/.
 */
import fs from 'node:fs';
import net from 'node:net';
import { chromium } from '@playwright/test';
import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';

const TARGET = new URL(process.env.BASE_URL || 'http://web:3000');
const MIN = 0.9;
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo'];
const PAGES = ['/', '/en/'];

const tunnel = net
  .createServer((client) => {
    const upstream = net.connect(Number(TARGET.port || 80), TARGET.hostname);
    client.pipe(upstream).pipe(client);
    const close = () => {
      client.destroy();
      upstream.destroy();
    };
    client.on('error', close);
    upstream.on('error', close);
  })
  .listen(3000, '127.0.0.1');

fs.mkdirSync('lighthouse', { recursive: true });
const chrome = await chromeLauncher.launch({
  chromePath: chromium.executablePath(),
  chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'],
});

let failed = false;
for (const formFactor of ['mobile', 'desktop']) {
  for (const path of PAGES) {
    const url = `http://localhost:3000${path}`;
    const config =
      formFactor === 'desktop'
        ? (await import('lighthouse/core/config/desktop-config.js')).default
        : undefined;
    const result = await lighthouse(
      url,
      { port: chrome.port, output: 'html', onlyCategories: CATEGORIES, logLevel: 'error' },
      config,
    );
    const name = `${formFactor}${path.replace(/\//g, '-').replace(/-$/, '') || '-pt'}`;
    fs.writeFileSync(`lighthouse/${name}.html`, result.report);
    const scores = Object.fromEntries(
      CATEGORIES.map((c) => [c, Math.round(result.lhr.categories[c].score * 100)]),
    );
    console.log(`Lighthouse ${formFactor} ${path}:`, scores);
    for (const c of CATEGORIES) {
      if (result.lhr.categories[c].score < MIN) {
        failed = true;
        const audits = Object.values(result.lhr.audits)
          .filter((a) => a.score !== null && a.score < 0.9 && a.scoreDisplayMode !== 'informative')
          .map((a) => `  - ${a.id}: ${a.displayValue ?? a.score}`)
          .slice(0, 15);
        console.log(`  ${c} abaixo de ${MIN * 100}:\n${audits.join('\n')}`);
      }
    }
  }
}
await chrome.kill();
tunnel.close();
process.exit(failed ? 1 : 0);
