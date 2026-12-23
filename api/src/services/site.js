/**
 * Páginas públicas pré-renderizadas: a cada publicação (e no arranque, se o build ou o conteúdo
 * mudaram) o HTML de / e de cada língua ativa (/en/, /es/, …) é gerado com o React no servidor (SSR, sem Chromium) e guardado em
 * data/generated/. O mesmo modelo vai no HTML em JSON para a hidratação no browser.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildSiteModel, heroPhotoSizes, mediaPick, mediaUrl } from '@sm/shared/content.js';
import { UI, LANG_PATH } from '@sm/shared/i18n.js';
import { LANGS, siteLangs } from '@sm/shared/schema.js';
import { currentDay, currentMonth } from '@sm/shared/format.js';
import { markdownToText, withMarkdownHtml } from '@sm/shared/markdown.js';
import { writeFileAtomic, writeJsonAtomic, readJson, exists } from '../lib/atomic.js';
import { shortHash } from '../lib/ids.js';

/** Escapa texto para HTML (atributos e conteúdo). */
export const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** JSON seguro dentro de <script>: sem "</script>" nem "<!--" possíveis. */
export const jsonForScript = (value) =>
  JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

const FALLBACK_TEMPLATE = `<!doctype html>
<html lang="pt-PT">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <!--app-head-->
  </head>
  <body>
    <div id="root"><!--app-html--></div>
  </body>
</html>
`;

/**
 * @param {{ store: any, appOrigin: string, clientDir: string, ssrEntry: string,
 *           renderer?: { template: string, render: (model:any, lang:string) => string },
 *           extras?: () => Promise<{ cv?: Record<string,string|null>, og?: string|null }> }} opts
 */
export function createSite({ store, appOrigin, clientDir, ssrEntry, renderer, extras }) {
  const dir = path.join(store.paths.generated, 'pages');
  const stateFile = path.join(store.paths.generated, 'state.json');
  /** @type {{ template: string, render: Function } | null} */
  let r = renderer ?? null;
  /** @type {Record<string, string>} */
  const pages = {};
  let state = null;

  async function loadRenderer() {
    if (r) return r;
    const templateFile = path.join(clientDir, 'index.html');
    if ((await exists(templateFile)) && (await exists(ssrEntry))) {
      const mod = await import(pathToFileURL(ssrEntry).href);
      // Fonte principal (Inter, latin) do build: pré-carregada para não haver troca visível (CLS).
      const assets = await fs.readdir(path.join(clientDir, 'assets')).catch(() => []);
      const font = assets.find((f) => /^inter-latin-wght-normal-[\w-]+\.woff2$/.test(f));
      r = {
        template: await fs.readFile(templateFile, 'utf8'),
        render: mod.render,
        font: font ? `/assets/${font}` : null,
      };
    } else {
      // Sem build do frontend (testes da API): HTML mínimo, só com o essencial para SEO.
      r = {
        template: FALLBACK_TEMPLATE,
        render: (model, lang) =>
          `<main><h1>${esc(model.profile.name)}</h1><p>${esc(model.profile.headline[lang])}</p></main>`,
      };
    }
    return r;
  }

  /** Alternativas por língua (só quando há mais de uma). tag: 'link' (HTML) ou 'xhtml:link' (sitemap). */
  function hreflangs(langs, tag) {
    if (langs.length < 2) return [];
    const one = (code, l) =>
      `<${tag} rel="alternate" hreflang="${code}" href="${esc(appOrigin + LANG_PATH[l])}" />`;
    return [...langs.map((l) => one(UI[l].htmlLang, l)), one('x-default', 'pt')];
  }

  /** Línguas ativas no conteúdo publicado. */
  const publishedLangs = () => siteLangs(store.getAll('published').settings);

  function accentCss(accent) {
    return `:root{--sm-accent-light:${accent.light};--sm-accent-dark:${accent.dark}}\n`;
  }

  function head(model, lang, files, font) {
    const t = UI[lang];
    const others = model.langs.filter((l) => l !== lang);
    const url = `${appOrigin}${LANG_PATH[lang]}`;
    const title = model.seo.title[lang] || model.profile.name;
    const description =
      model.seo.description[lang] || markdownToText(model.profile.tagline[lang]).slice(0, 170);
    const image = files.og ? `${appOrigin}/${files.og}` : null;
    const sameAs = [model.social.linkedin, model.social.github, model.social.website].filter(
      Boolean,
    );
    // A nacionalidade é um campo livre: reconhece-se pelo nome do atributo.
    const nationality = model.profile.personal?.fields?.find(
      (f) => f.label.pt.toLowerCase() === 'nacionalidade',
    )?.value[lang];
    const person = {
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: model.profile.name,
      jobTitle: model.profile.headline[lang] || undefined,
      description: model.profile.tagline[lang] || undefined,
      url,
      ...(model.profile.photo
        ? {
            image: `${appOrigin}${mediaUrl(model.profile.photo.id, mediaPick(model.profile.photo, 640))}`,
          }
        : {}),
      ...(model.social.email ? { email: `mailto:${model.social.email}` } : {}),
      ...(model.social.phone ? { telephone: model.social.phone } : {}),
      // Só com "data" escolhida: com "idade", a data não está no modelo.
      ...(model.profile.personal?.birthDate ? { birthDate: model.profile.personal.birthDate } : {}),
      ...(nationality ? { nationality: { '@type': 'Country', name: nationality } } : {}),
      ...(sameAs.length ? { sameAs } : {}),
      ...(model.profile.location[lang]
        ? { address: { '@type': 'PostalAddress', addressCountry: model.profile.location[lang] } }
        : {}),
      knowsLanguage: model.languages.map((l) => l.name[lang]).filter(Boolean),
    };

    const tags = [
      `<title>${esc(title)}</title>`,
      `<meta name="description" content="${esc(description)}" />`,
      `<meta name="robots" content="${model.seo.indexable ? 'index, follow' : 'noindex, nofollow'}" />`,
      `<link rel="canonical" href="${esc(url)}" />`,
      ...hreflangs(model.langs, 'link'),
      `<meta property="og:type" content="profile" />`,
      `<meta property="og:title" content="${esc(title)}" />`,
      `<meta property="og:description" content="${esc(description)}" />`,
      `<meta property="og:url" content="${esc(url)}" />`,
      `<meta property="og:site_name" content="${esc(model.profile.name)}" />`,
      `<meta property="og:locale" content="${t.ogLocale}" />`,
      ...others.map((l) => `<meta property="og:locale:alternate" content="${UI[l].ogLocale}" />`),
      `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}" />`,
      `<meta name="twitter:title" content="${esc(title)}" />`,
      `<meta name="twitter:description" content="${esc(description)}" />`,
    ];
    if (image) {
      tags.push(
        `<meta property="og:image" content="${esc(image)}" />`,
        `<meta property="og:image:width" content="1200" />`,
        `<meta property="og:image:height" content="630" />`,
        `<meta property="og:image:alt" content="${esc(title)}" />`,
        `<meta name="twitter:image" content="${esc(image)}" />`,
      );
    }
    tags.push(`<link rel="stylesheet" href="/${files.accent}" />`);
    if (font) {
      tags.push(
        `<link rel="preload" as="font" type="font/woff2" href="${esc(font)}" crossorigin />`,
      );
    }
    if (model.profile.photo) {
      // A foto do hero é o maior elemento acima da dobra (LCP): pré-carregar.
      const p = model.profile.photo;
      tags.push(
        `<link rel="preload" as="image" type="image/webp" imagesrcset="${esc(
          p.widths.map((w) => `${mediaUrl(p.id, w)} ${w}w`).join(', '),
        )}" imagesizes="${heroPhotoSizes(model.design.layout)}" fetchpriority="high" />`,
      );
    }
    tags.push(`<script type="application/ld+json">${jsonForScript(person)}</script>`);
    return tags.join('\n    ');
  }

  /** Gera as páginas a partir do conteúdo publicado. */
  async function generate() {
    const { template, render, font } = await loadRenderer();
    const published = store.getAll('published');
    const model = buildSiteModel(published, store.getMedia().items);
    await fs.mkdir(dir, { recursive: true, mode: 0o750 });

    const css = accentCss(model.accent);
    const accent = `accent-${shortHash(css)}.css`;
    await writeFileAtomic(path.join(store.paths.generated, accent), css);

    const more = extras ? await extras(model) : {};
    const files = { accent, og: more.og ?? null, cv: more.cv ?? {} };

    for (const l of Object.keys(pages)) delete pages[l];
    for (const lang of model.langs) {
      const pageModel = { ...withMarkdownHtml(model), lang, cv: files.cv[lang] ?? null };
      const html = template
        .replace(/<html lang="[^"]*"/, `<html lang="${UI[lang].htmlLang}"`)
        .replace('<!--app-head-->', head(pageModel, lang, files, font))
        .replace('<!--app-html-->', () => render(pageModel, lang));
      await writeFileAtomic(path.join(dir, `${lang}.html`), html);
      pages[lang] = html;
    }

    // Apaga as páginas das línguas desligadas.
    for (const l of LANGS) {
      if (!model.langs.includes(l)) await fs.rm(path.join(dir, `${l}.html`), { force: true });
    }

    // Apaga CSS de destaque antigos (só fica o atual).
    for (const f of await fs.readdir(store.paths.generated)) {
      if (/^accent-[a-f0-9]{12}\.css$/.test(f) && f !== accent) {
        await fs.rm(path.join(store.paths.generated, f), { force: true });
      }
    }

    state = {
      buildId: shortHash(template),
      contentHash: shortHash(JSON.stringify([published, store.getMedia().items])),
      generatedAt: new Date().toISOString(),
      asOf: model.asOf,
      asOfDay: model.asOfDay,
      ...files,
    };
    await writeJsonAtomic(stateFile, state);
    return state;
  }

  /** No arranque: volta a gerar se o build (deploy) ou o conteúdo mudaram, ou se faltar algo. */
  async function ensure() {
    const { template } = await loadRenderer();
    const prev = (await exists(stateFile)) ? await readJson(stateFile).catch(() => null) : null;
    const contentHash = shortHash(
      JSON.stringify([store.getAll('published'), store.getMedia().items]),
    );
    const langs = publishedLangs();
    const okFiles =
      prev &&
      (await Promise.all(langs.map((l) => exists(path.join(dir, `${l}.html`))))).every(Boolean) &&
      (await exists(path.join(store.paths.generated, prev.accent ?? 'x')));
    if (
      !prev ||
      !okFiles ||
      prev.buildId !== shortHash(template) ||
      prev.contentHash !== contentHash ||
      isStale(prev)
    ) {
      return generate();
    }
    // Os PDF do CV são servidos a partir de um registo em memória, que um reinício apaga: refaz-se aqui.
    // Se os nomes já não forem os das páginas guardadas, gera tudo outra vez.
    if (extras) {
      const more = await extras(buildSiteModel(store.getAll('published'), store.getMedia().items));
      const same =
        JSON.stringify([more.cv ?? {}, more.og ?? null]) === JSON.stringify([prev.cv, prev.og]);
      if (!same) return generate();
    }
    state = prev;
    for (const lang of langs)
      pages[lang] = await fs.readFile(path.join(dir, `${lang}.html`), 'utf8');
    return state;
  }

  /** Mês novo ou, com a idade à mostra, dia novo. */
  function isStale(st) {
    return st.asOf !== currentMonth() || Boolean(st.asOfDay && st.asOfDay !== currentDay());
  }

  /**
   * As páginas dependem do mês ("Presente", certificações expiradas, ano do rodapé): na primeira
   * visita de um mês novo, volta a gerar em segundo plano (serve a versão anterior entretanto).
   */
  let regenerating = null;
  function refreshIfStale() {
    if (regenerating || !state || !isStale(state)) return;
    regenerating = generate()
      .catch((err) => console.error('[site] falhou a regeneração mensal:', err))
      .finally(() => {
        regenerating = null;
      });
  }

  /** HTML de uma língua, com o tema escolhido (cookie) já aplicado — sem script inline. */
  function page(lang, theme) {
    refreshIfStale();
    const html = pages[lang];
    if (!html) return null;
    if (theme !== 'light' && theme !== 'dark') return html;
    return html.replace('<html ', `<html data-theme="${theme}" `);
  }

  function sitemap() {
    const lastmod = (store.lastUpdates().publishedAt ?? new Date().toISOString()).slice(0, 10);
    const langs = publishedLangs();
    const urls = langs.map((lang) =>
      [
        '  <url>',
        `    <loc>${esc(appOrigin + LANG_PATH[lang])}</loc>`,
        `    <lastmod>${lastmod}</lastmod>`,
        ...hreflangs(langs, 'xhtml:link').map((x) => `    ${x}`),
        '  </url>',
      ].join('\n'),
    );
    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('\n')}
</urlset>
`;
  }

  function robots() {
    const indexable = store.getAll('published').settings.seo.indexable;
    return [
      'User-agent: *',
      indexable ? 'Allow: /' : 'Disallow: /',
      'Disallow: /admin',
      'Disallow: /api/',
      '',
      `Sitemap: ${appOrigin}/sitemap.xml`,
      '',
    ].join('\n');
  }

  /** A língua tem página (está ativa no publicado)? */
  const hasLang = (lang) => Boolean(pages[lang]);

  return { generate, ensure, page, hasLang, sitemap, robots, state: () => state };
}
