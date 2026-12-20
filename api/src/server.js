/** Arranque. Toda a configuração vem do ambiente (.env). */
import { loadConfig } from './config.js';
import { createStore } from './store/store.js';
import { createServices } from './services/index.js';
import { createApp } from './app.js';

const config = loadConfig();
const store = createStore({ dataDir: config.dataDir, seedDir: config.seedDir });
await store.init();

const { site, cv, audit, backup, status } = createServices({ config, store });
await site.ensure();
await status.load();

const app = createApp({ config, store, site, cv, audit, backup, status });

// Escuta em :: (IPv4 e IPv6). Se o IPv6 estiver desligado no container, usa 0.0.0.0.
let server;
function listen(host) {
  server = app.listen(config.port, host, () => {
    console.log(`Sobre mim a escutar em ${host}:${config.port}`);
  });
  server.on('error', (err) => {
    if (host === '::' && ['EAFNOSUPPORT', 'EADDRNOTAVAIL'].includes(err.code)) {
      console.warn('IPv6 indisponível, a escutar só em IPv4');
      return listen('0.0.0.0');
    }
    throw err;
  });
}
listen('::');

function shutdown(signal) {
  console.log(`${signal} recebido, a terminar`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
