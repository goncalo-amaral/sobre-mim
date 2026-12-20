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
const PAGES = process.env.LH_PAGES ? process.env.LH_PAGES.split(',') : ['/', '/en/'];
const RUNS = 5;
// Throttling real (CPU 4×, rede lenta) em vez do simulado: o simulado multiplica por 4 o trabalho
// interno do Chrome que não é da página, e neste servidor partilhado isso dá ~1 s de TBT "não
// atribuível" (a página em si tem ~1 KB de JS; tarefas de ~110 ms num trace com CPU 4×).
// LH_THROTTLING=simulate para comparar.
const THROTTLING = process.env.LH_THROTTLING || 'devtools';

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
  // --disable-dev-shm-usage: o /dev/shm do Docker tem 64 MB (o Playwright já o passa por omissão).
  chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
});

let failed = false;
for (const formFactor of ['mobile', 'desktop']) {
  for (const path of PAGES) {
    const url = `http://localhost:3000${path}`;
    const config =
      formFactor === 'desktop'
        ? (await import('lighthouse/core/config/desktop-config.js')).default
        : undefined;
    // Uma corrida de aquecimento (descartada) e depois 5, ficando a mediana do desempenho
    // (recomendação do Lighthouse contra a variação; o servidor de testes é partilhado).
    const runs = [];
    for (let i = 0; i <= RUNS; i++) {
      const run = await lighthouse(
        url,
        {
          port: chrome.port,
          output: 'html',
          onlyCategories: CATEGORIES,
          logLevel: 'error',
          throttlingMethod: THROTTLING,
        },
        config,
      );
      if (i > 0) runs.push(run);
    }
    runs.sort((a, b) => a.lhr.categories.performance.score - b.lhr.categories.performance.score);
    const result = runs[Math.floor(RUNS / 2)];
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
