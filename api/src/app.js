/**
 * App Express — uma só origem: páginas públicas pré-renderizadas, API, painel de administração e media.
 */
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import compression from 'compression';
import { createAuth } from './middleware/auth.js';
import { securityHeaders } from './middleware/security.js';
import { publicRoutes, limiter } from './routes/public.js';
import { adminRoutes } from './routes/admin.js';
import { HttpError } from './lib/errors.js';
import { MEDIA_FILE_RE } from './services/images.js';
import { OG_RE } from './services/og.js';
import { EXTRA_LANGS } from '@sm/shared/schema.js';
import { UI, LANG_PATH } from '@sm/shared/i18n.js';

const IMMUTABLE = 'public, max-age=31536000, immutable';

/**
 * Com o site desligado, só isto continua acessível a todos: o painel de administração, a API (menos o contacto), o
 * build do frontend (/assets) e os ícones/CSS da raiz. Tudo o resto responde 503 — lista de permitidos,
 * para uma rota pública nova não ficar exposta por esquecimento.
 */
const OFFLINE_ALLOWED =
  /^\/(?:admin(?:\/.*)?|assets\/.*|api\/(?!public\/contact(?:\/|$)).*|favicon\.(?:ico|svg)|apple-touch-icon\.png|icon-\d+\.png|404\.css|accent-[a-f0-9]{12}\.css)$/;

/**
 * Imagens e PDF do CV pedidos pelas páginas do painel de administração (pré-visualização, Imagens, Configurações).
 * Não é um controlo de acesso forte (os cabeçalhos podem ser forjados): é para o painel de administração continuar
 * a funcionar sem expor os ficheiros a quem visita o site ou segue um link direto.
 */
function fromAdmin(req) {
  if (req.get('sec-fetch-site') !== 'same-origin') return false;
  try {
    return new URL(req.get('referer') || '').pathname.startsWith('/admin');
  } catch {
    return false;
  }
}

/** Língua de um caminho: /en/…, /es/…, … ou PT. */
const LANG_PREFIX = new RegExp(`^/(${EXTRA_LANGS.join('|')})(?:/|$)`);
export const langOfPath = (p) => LANG_PREFIX.exec(p)?.[1] ?? 'pt';

function offlinePage(lang) {
  const t = [UI[lang].unavailable, UI[lang].tryLater];
  return `<!doctype html>
<html lang="${UI[lang].htmlLang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${t[0]}</title><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/404.css"></head>
<body><main><h1>${t[0]}</h1><p class="note">${t[1]}</p></main></body></html>`;
}

/** Lê o cookie do tema sem dependências. */
function themeCookie(req) {
  const m = /(?:^|;\s*)theme=(light|dark)(?:;|$)/.exec(req.get('cookie') || '');
  return m ? m[1] : null;
}

/**
 * @param {{ config: any, store: any, site: any, cv: any, audit: any, backup: any, status: any,
 *           keySet?: any, log?: boolean, contactLimit?: number, now?: () => number }} deps
 */
export function createApp({
  config,
  store,
  site,
  cv,
  audit,
  backup,
  status,
  keySet,
  log = true,
  contactLimit,
  now,
}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.set('etag', 'strong');

  // Compressão (o NPM e a Cloudflare também comprimem; aqui ajuda no troço até ao NPM e nos testes).
  app.use(compression());
  app.use(
    securityHeaders({
      appOrigin: config.appOrigin,
      authOrigin: new URL(config.oidc.authUrl).origin,
    }),
  );

  if (log) {
    app.use((req, res, next) => {
      const start = process.hrtime.bigint();
      res.on('finish', () => {
        if (req.path === '/api/health') return;
        const ms = Number(process.hrtime.bigint() - start) / 1e6;
        console.log(
          `${req.ip} ${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(1)}ms`,
        );
      });
      next();
    });
  }

  // ------------------------------------------------------------------------ Site desligado
  // 503 temporário (nunca 403/404: o fail2ban conta-os), sem cache e com noindex.
  app.use((req, res, next) => {
    // Em minúsculas: as rotas do Express não distinguem maiúsculas (/api/public/Contact também chega lá).
    const p = req.path.toLowerCase();
    if (status.isOnline() || OFFLINE_ALLOWED.test(p)) return next();
    if (/^\/(?:media|cv)\//.test(p) && fromAdmin(req)) return next();
    res.status(503).set({
      'Retry-After': '3600',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
    });
    if (req.path.startsWith('/api/')) {
      return res.json({ error: 'O site está temporariamente indisponível.' });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.end();
    const lang = langOfPath(req.path);
    if (!req.accepts('html')) return res.type('text/plain').send('Service unavailable');
    res.type('html').send(offlinePage(lang));
  });

  // ------------------------------------------------------------------------ API
  const api = express.Router();
  // Sem middleware CORS: a app é uma só origem, por isso o browser bloqueia pedidos de outras.
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  api.get('/health', (req, res) => res.json({ status: 'ok' }));
  // Limite geral por IP em toda a API (429, nunca 403).
  api.use(
    limiter({
      windowMs: 60 * 1000,
      limit: 300,
      message: 'Demasiados pedidos. Tenta daqui a pouco.',
    }),
  );
  api.use(express.json({ limit: '1mb' }));
  api.use('/public', publicRoutes({ config, store, contactLimit, now }));
  api.use(
    '/admin',
    adminRoutes({
      store,
      site,
      audit,
      backup,
      cv,
      status,
      requireAuth: createAuth(config.oidc, keySet),
    }),
  );
  api.use((req, res) => res.status(404).json({ error: 'Não encontrado' }));
  api.use((err, req, res, _next) => {
    if (err instanceof HttpError)
      return res.status(err.status).json({ error: err.message, ...err.extra });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido' });
    if (err.type === 'entity.too.large')
      return res.status(413).json({ error: 'Pedido demasiado grande' });
    if (err.name === 'MulterError') {
      if (err.code === 'LIMIT_FILE_SIZE')
        return res.status(413).json({ error: 'Ficheiro demasiado grande' });
      return res.status(400).json({ error: 'Envio inválido' });
    }
    console.error(err);
    if (!res.headersSent) res.status(500).json({ error: 'Erro interno' });
    else res.end();
  });
  app.use('/api', api);

  // ------------------------------------------------------------------------ Media e ficheiros gerados
  // Nomes validados por regex (sem "/" nem ".."): nada fora das pastas certas é servido.
  app.get('/media/:file', (req, res, next) => {
    if (!MEDIA_FILE_RE.test(req.params.file)) return next();
    res.sendFile(
      req.params.file,
      {
        root: store.paths.media,
        dotfiles: 'deny',
        headers: {
          'Content-Type': 'image/webp',
          'Cache-Control': IMMUTABLE,
          'X-Content-Type-Options': 'nosniff',
        },
      },
      (err) => err && next(),
    );
  });

  app.get('/:file', (req, res, next) => {
    const f = req.params.file;
    const isAccent = /^accent-[a-f0-9]{12}\.css$/.test(f);
    if (!isAccent && !OG_RE.test(f)) return next();
    res.sendFile(
      f,
      {
        root: store.paths.generated,
        dotfiles: 'deny',
        headers: {
          'Content-Type': isAccent ? 'text/css; charset=utf-8' : 'image/jpeg',
          'Cache-Control': IMMUTABLE,
        },
      },
      (err) => err && next(),
    );
  });

  app.get('/cv/:file', (req, res, next) => {
    const found = cv.resolve(req.params.file);
    if (!found) return next();
    if (found.redirect) {
      res.set('Cache-Control', 'no-store');
      return res.redirect(302, `/cv/${found.redirect}`);
    }
    res.sendFile(
      found.file,
      {
        dotfiles: 'allow',
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${req.params.file}"`,
          'Cache-Control': IMMUTABLE,
        },
      },
      (err) => err && next(),
    );
  });

  // ------------------------------------------------------------------------ SEO
  app.get('/sitemap.xml', (req, res) => {
    res.type('application/xml').set('Cache-Control', 'no-cache').send(site.sitemap());
  });
  app.get('/robots.txt', (req, res) => {
    res.type('text/plain').set('Cache-Control', 'no-cache').send(site.robots());
  });

  // ------------------------------------------------------------------------ Páginas públicas
  const sendPage = (lang) => (req, res, next) => {
    if (lang !== 'pt') {
      // Língua desligada no painel: volta ao início (302, porque pode voltar a ser ligada).
      if (!site.hasLang(lang)) {
        res.set('Cache-Control', 'no-store');
        return res.redirect(302, '/');
      }
      // Sem "strict routing", /en também chega aqui: o endereço canónico é /en/.
      if (!req.path.endsWith('/')) return res.redirect(301, LANG_PATH[lang]);
    }
    const html = site.page(lang, themeCookie(req));
    if (!html) return next();
    res.set('Cache-Control', 'no-cache');
    res.set('Vary', 'Cookie');
    res.type('html').send(html);
  };
  app.get('/', sendPage('pt'));
  for (const lang of EXTRA_LANGS) app.get(LANG_PATH[lang], sendPage(lang));
  app.get('/index.html', (req, res) => res.redirect(301, '/'));
  app.get('/admin.html', (req, res) => res.redirect(301, '/admin'));
  app.get('/pt', (req, res) => res.redirect(301, '/'));
  app.get('/pt/', (req, res) => res.redirect(301, '/'));

  // ------------------------------------------------------------------------ Build do frontend
  const adminHtml = path.join(config.clientDir, 'admin.html');
  if (fs.existsSync(config.clientDir)) {
    app.use(
      express.static(config.clientDir, {
        index: false,
        dotfiles: 'ignore',
        // Os .html do build são modelos (o público é pré-renderizado, o admin vai pela rota /admin).
        extensions: false,
        setHeaders(res, file) {
          if (file.includes(`${path.sep}assets${path.sep}`)) res.set('Cache-Control', IMMUTABLE);
          else if (file.endsWith(`${path.sep}admin${path.sep}sw.js`)) {
            // O service worker tem de ser sempre revalidado (é ele que decide o que fica em cache).
            res.set('Cache-Control', 'no-cache');
            res.set('Service-Worker-Allowed', '/admin/');
          } else if (file.endsWith('.webmanifest')) {
            res.set('Content-Type', 'application/manifest+json; charset=utf-8');
            res.set('Cache-Control', 'no-cache');
          } else if (file.endsWith(`${path.sep}admin${path.sep}offline.html`)) {
            res.set('Cache-Control', 'no-cache');
            res.set('X-Robots-Tag', 'noindex, nofollow');
          } else res.set('Cache-Control', 'public, max-age=3600');
        },
      }),
    );
  }

  // Painel de administração (SPA). O Keycloak só é carregado aqui.
  app.get(['/admin', '/admin/{*splat}'], (req, res, next) => {
    if (!fs.existsSync(adminHtml)) return next();
    let html = fs.readFileSync(adminHtml, 'utf8');
    const theme = themeCookie(req);
    if (theme) html = html.replace('<html ', `<html data-theme="${theme}" `);
    res.set('Cache-Control', 'no-cache');
    res.set('X-Robots-Tag', 'noindex, nofollow');
    res.type('html').send(html);
  });

  // ------------------------------------------------------------------------ 404
  app.use((req, res) => {
    const found = langOfPath(req.path);
    const lang = site.hasLang(found) ? found : 'pt';
    const t = [UI[lang].notFound, UI[lang].backHome, LANG_PATH[lang]];
    res.status(404).set('Cache-Control', 'no-cache');
    if (!req.accepts('html')) return res.type('text/plain').send('Not found');
    res.type('html').send(`<!doctype html>
<html lang="${UI[lang].htmlLang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>404 — ${t[0]}</title><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/404.css"></head>
<body><main><p class="code">404</p><h1>${t[0]}</h1><p><a href="${t[2]}">${t[1]}</a></p></main></body></html>`);
  });

  return app;
}
