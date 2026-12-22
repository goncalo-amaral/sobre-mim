/**
 * Service worker do painel de administração (âmbito /admin/).
 * - Ficheiros do build (/assets/…, com hash no nome): da cache primeiro (arranque rápido); uma versão nova
 *   tem outro nome, por isso nunca fica nada desatualizado. Só os mais recentes ficam guardados.
 * - Páginas do painel: sempre da rede; sem ligação, mostra "Sem ligação".
 * - API, imagens, CV e Keycloak: nunca passam pela cache (dados privados e sempre atuais).
 */
const VERSION = 'v1';
const SHELL = `painel-shell-${VERSION}`;
const ASSETS = `painel-assets-${VERSION}`;
const OFFLINE = '/admin/offline.html';
const MAX_ASSETS = 60;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((c) => c.addAll([OFFLINE, '/404.css', '/favicon.svg']))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('painel-') && k !== SHELL && k !== ASSETS)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

/** Mantém só os MAX_ASSETS ficheiros mais recentes (cada deploy traz nomes novos). */
async function trim(cache) {
  const keys = await cache.keys();
  await Promise.all(
    keys.slice(0, Math.max(0, keys.length - MAX_ASSETS)).map((k) => cache.delete(k)),
  );
}

async function assetFirst(request) {
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok && res.type === 'basic') {
    await cache.put(request, res.clone());
    trim(cache);
  }
  return res;
}

async function pageFromNetwork(request) {
  try {
    return await fetch(request);
  } catch {
    return (await caches.match(OFFLINE)) ?? Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(assetFirst(request));
  } else if (request.mode === 'navigate' && url.pathname.startsWith('/admin')) {
    event.respondWith(pageFromNetwork(request));
  }
  // Tudo o resto (API, /media, /cv, …) segue direto para a rede, sem cache.
});
