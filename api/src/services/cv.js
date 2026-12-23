/**
 * CV em PDF, um por língua ativa, gerado a partir do conteúdo publicado com o pdfkit (sem Chromium).
 * É gerado ao publicar e guardado em data/generated/cv/ com um hash no nome
 * (a Cloudflare guarda PDF em cache no browser; um nome novo garante a versão atual).
 * Se nas configurações estiver escolhido um PDF enviado, é esse que é servido; se estiver oculto, não há nenhum.
 */
import fs from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import PDFDocument from 'pdfkit';
import sharp from 'sharp';
import { UI } from '@sm/shared/i18n.js';
import { LANGS } from '@sm/shared/schema.js';
import { formatDate, formatMonth, formatPeriod } from '@sm/shared/format.js';
import { markdownToText } from '@sm/shared/markdown.js';
import { mediaPick } from '@sm/shared/content.js';
import { shortHash } from '../lib/ids.js';

const require = createRequire(import.meta.url);
const fontFile = (w) => require.resolve(`@fontsource/inter/files/inter-latin-${w}-normal.woff`);
const FONTS = { regular: fontFile(400), semibold: fontFile(600), bold: fontFile(700) };

export const CV_PUBLIC_RE = new RegExp(
  `^([a-z0-9-]{1,60})-cv-(${LANGS.join('|')})-([a-f0-9]{12,16})\\.pdf$`,
);
const CV_UPLOADED_RE = new RegExp(`^cv-(${LANGS.join('|')})-[a-f0-9]{16}\\.pdf$`);

export const slugify = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'cv';

/**
 * Escreve o PDF de uma língua.
 * @param {any} model modelo do site (buildSiteModel)
 * @param {string} lang
 * @param {string} file destino
 * @param {string} mediaDir
 * @param {string} appOrigin
 */
export async function renderCvPdf(model, lang, file, mediaDir, appOrigin) {
  const t = UI[lang];
  const accent = model.accent.light;
  const muted = '#555b62';
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: 48, bottom: 48, left: 52, right: 52 },
    info: {
      Title: `${model.profile.name} — CV`,
      Author: model.profile.name,
      Subject: 'Curriculum Vitae',
    },
    lang: t.htmlLang,
    displayTitle: true,
    pdfVersion: '1.7',
    bufferPages: true,
  });
  doc.registerFont('regular', FONTS.regular);
  doc.registerFont('semibold', FONTS.semibold);
  doc.registerFont('bold', FONTS.bold);
  const done = new Promise((resolve, reject) => {
    const out = createWriteStream(file, { mode: 0o640 });
    out.on('finish', resolve);
    out.on('error', reject);
    doc.pipe(out);
  });

  const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const left = doc.page.margins.left;

  // Cabeçalho: nome, título, contactos e foto.
  let photoW = 0;
  if (model.profile.photo) {
    try {
      const p = model.profile.photo;
      const src = path.join(mediaDir, `${p.id}-${mediaPick(p, 320)}.webp`);
      const png = await sharp(src).resize(240, 240, { fit: 'cover' }).png().toBuffer();
      photoW = 76;
      doc.save();
      doc.roundedRect(left + width - photoW, doc.y, photoW, photoW, 10).clip();
      doc.image(png, left + width - photoW, doc.y, { width: photoW, height: photoW });
      doc.restore();
    } catch {
      photoW = 0;
    }
  }
  const top = doc.y;
  const headW = width - (photoW ? photoW + 16 : 0);
  doc
    .font('bold')
    .fontSize(24)
    .fillColor('#16191c')
    .text(model.profile.name, left, top, { width: headW });
  if (model.profile.headline[lang]) {
    doc
      .moveDown(0.15)
      .font('semibold')
      .fontSize(12.5)
      .fillColor(accent)
      .text(model.profile.headline[lang], { width: headW });
  }
  const contacts = [
    model.profile.location[lang],
    model.social.email,
    model.social.phone,
    model.social.linkedin?.replace(/^https?:\/\/(www\.)?/, ''),
    model.social.github?.replace(/^https?:\/\/(www\.)?/, ''),
    (model.social.website || appOrigin).replace(/^https?:\/\//, ''),
  ].filter(Boolean);
  doc
    .moveDown(0.4)
    .font('regular')
    .fontSize(9.5)
    .fillColor(muted)
    .text(contacts.join('  ·  '), { width: headW });
  // Dados pessoais escolhidos para mostrar (com "idade", a data de nascimento não chega aqui).
  const p = model.profile.personal ?? {};
  const facts = [
    p.age != null && `${t.age}: ${p.age} ${t.years}`,
    p.birthDate && `${t.birthDate}: ${formatDate(p.birthDate, lang)}`,
    p.nationality?.[lang] && `${t.nationality}: ${p.nationality[lang]}`,
    p.drivingLicence?.[lang] && `${t.drivingLicence}: ${p.drivingLicence[lang]}`,
  ].filter(Boolean);
  if (facts.length) {
    doc
      .moveDown(0.2)
      .font('regular')
      .fontSize(9.5)
      .fillColor(muted)
      .text(facts.join('  ·  '), { width: headW });
  }
  if (model.profile.tagline[lang]) {
    doc
      .moveDown(0.5)
      .font('regular')
      .fontSize(10.5)
      .fillColor('#16191c')
      .text(model.profile.tagline[lang], { width: headW });
  }
  doc.y = Math.max(doc.y, top + photoW) + 10;

  const heading = (title) => {
    if (doc.y > doc.page.height - doc.page.margins.bottom - 80) doc.addPage();
    doc.moveDown(0.8);
    doc
      .font('bold')
      .fontSize(13)
      .fillColor(accent)
      .text(title.toUpperCase(), left, doc.y, { width, characterSpacing: 0.6 });
    const y = doc.y + 2;
    doc
      .moveTo(left, y)
      .lineTo(left + width, y)
      .lineWidth(0.7)
      .strokeColor('#d9dcd8')
      .stroke();
    doc.y = y + 6;
  };
  const body = (text, opts = {}) =>
    doc
      .font('regular')
      .fontSize(10)
      .fillColor('#22262a')
      .text(text, left, doc.y, { width, lineGap: 1.5, ...opts });
  const entry = (title, right, sub, text, extra) => {
    if (doc.y > doc.page.height - doc.page.margins.bottom - 60) doc.addPage();
    const y = doc.y;
    doc
      .font('regular')
      .fontSize(9.5)
      .fillColor(muted)
      .text(right || '', left, y, { width, align: 'right' });
    doc
      .font('semibold')
      .fontSize(11)
      .fillColor('#16191c')
      .text(title, left, y, { width: width - 150 });
    if (sub) doc.font('regular').fontSize(10).fillColor(muted).text(sub, left, doc.y, { width });
    if (text) {
      doc.moveDown(0.2);
      body(text);
    }
    if (extra)
      doc
        .moveDown(0.15)
        .font('regular')
        .fontSize(9)
        .fillColor(muted)
        .text(extra, left, doc.y, { width });
    doc.moveDown(0.6);
  };

  for (const id of model.sections) {
    if (id === 'contact') continue;
    const title = t.sections[id];
    if (id === 'about' && model.profile.about[lang]) {
      heading(title);
      body(markdownToText(model.profile.about[lang]), {
        align: model.profile.aboutAlign === 'left' ? 'left' : 'justify',
      });
    }
    if (id === 'experience' && model.experience.length) {
      heading(title);
      for (const e of model.experience) {
        entry(
          e.role[lang],
          formatPeriod(e.start, e.end, lang, t.present),
          [e.organization, e.location[lang]].filter(Boolean).join(' · '),
          markdownToText(e.description[lang]),
          e.technologies.join(' · '),
        );
      }
    }
    if (id === 'education' && model.education.length) {
      heading(title);
      for (const e of model.education) {
        entry(
          e.degree[lang],
          formatPeriod(e.start, e.end, lang, t.present),
          e.institution,
          markdownToText(e.description[lang]),
        );
      }
    }
    if (id === 'certifications' && model.certifications.length) {
      heading(title);
      for (const c of model.certifications) {
        const dates = [
          formatMonth(c.issued, lang),
          c.expires ? `${t.expires} ${formatMonth(c.expires, lang)}` : null,
        ]
          .filter(Boolean)
          .join(' · ');
        entry(
          c.name,
          dates,
          [c.issuer, c.credentialId && `${t.credential}: ${c.credentialId}`]
            .filter(Boolean)
            .join(' · '),
          '',
          c.url || '',
        );
      }
    }
    if (id === 'skills' && model.skills.length) {
      heading(title);
      for (const c of model.skills) {
        doc
          .font('semibold')
          .fontSize(10)
          .fillColor('#16191c')
          .text(`${c.name[lang]}: `, left, doc.y, { width, continued: true });
        doc
          .font('regular')
          .fillColor('#22262a')
          .text(c.items.map((s) => s.name).join(', '));
        doc.moveDown(0.3);
      }
    }
    if (id === 'projects' && model.projects.length) {
      heading(title);
      for (const p of model.projects) {
        entry(
          p.title[lang],
          '',
          '',
          markdownToText(p.description[lang]),
          [p.technologies.join(' · '), ...p.links.map((l) => l.url)].filter(Boolean).join('  ·  '),
        );
      }
    }
    if (id === 'languages' && model.languages.length) {
      heading(title);
      body(
        model.languages
          .map((l) => {
            const level = l.level[lang] || (l.cefr === 'native' ? t.native : l.cefr) || '';
            const cefr = l.cefr && l.cefr !== 'native' && l.level[lang] ? ` (${l.cefr})` : '';
            return `${l.name[lang]}${level ? ` — ${level}${cefr}` : ''}`;
          })
          .join('\n'),
      );
    }
  }

  // Rodapé com o endereço do site em todas as páginas.
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    // Sem margem de baixo enquanto escreve o rodapé (senão o pdfkit abre uma página nova).
    const bottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const y = doc.page.height - 32;
    doc.font('regular').fontSize(8).fillColor('#8a9096');
    doc.text(appOrigin.replace(/^https?:\/\//, ''), left, y, {
      width,
      align: 'left',
      lineBreak: false,
    });
    doc.text(`${i + 1}/${range.count}`, left, y, { width, align: 'right', lineBreak: false });
    doc.page.margins.bottom = bottom;
  }
  doc.end();
  await done;
}

/** @param {{ store: any, appOrigin: string }} deps */
export function createCv({ store, appOrigin }) {
  const dir = path.join(store.paths.generated, 'cv');
  /** Nome público → caminho do ficheiro. */
  let current = {};

  /** Gera (ou aponta para o enviado) os PDF de cada língua ativa. Devolve { pt, en, … } com os nomes públicos (null = oculto). */
  async function build(model) {
    await fs.mkdir(dir, { recursive: true, mode: 0o750 });
    const settings = store.getAll('published').settings;
    const slug = slugify(model.profile.name);
    const out = {};
    const next = {};
    for (const lang of model.langs) {
      const cfg = settings.cv[lang];
      if (cfg.mode === 'hidden') {
        out[lang] = null;
        continue;
      }
      if (cfg.mode === 'uploaded' && cfg.file) {
        const id = cfg.file.match(/-([a-f0-9]{16})\.pdf$/)[1];
        const name = `${slug}-cv-${lang}-${id}.pdf`;
        next[name] = path.join(store.paths.media, cfg.file);
        out[lang] = name;
        continue;
      }
      const hash = shortHash(JSON.stringify([model, lang, appOrigin, 'v1']));
      const name = `${slug}-cv-${lang}-${hash}.pdf`;
      const file = path.join(dir, name);
      try {
        await fs.access(file);
      } catch {
        const tmp = `${file}.tmp`;
        await renderCvPdf(model, lang, tmp, store.paths.media, appOrigin);
        await fs.rename(tmp, file);
      }
      next[name] = file;
      out[lang] = name;
    }
    current = next;
    // Remove PDF gerados que já não estão em uso.
    for (const f of await fs.readdir(dir)) {
      if (!next[f]) await fs.rm(path.join(dir, f), { force: true });
    }
    return out;
  }

  /** Ficheiro de um nome público, ou o nome atual da mesma língua (para redirecionar). */
  function resolve(name) {
    if (current[name]) return { file: current[name] };
    const m = name.match(CV_PUBLIC_RE);
    if (!m) return null;
    const same = Object.keys(current).find((n) => n.match(CV_PUBLIC_RE)?.[2] === m[2]);
    return same ? { redirect: same } : null;
  }

  /** Apaga PDF enviados que já não são usados no rascunho nem no publicado. */
  async function cleanup() {
    const used = new Set();
    for (const kind of ['draft', 'published']) {
      const s = store.getAll(kind).settings;
      for (const lang of LANGS) if (s.cv[lang]?.file) used.add(s.cv[lang].file);
    }
    for (const f of await fs.readdir(store.paths.media)) {
      if (CV_UPLOADED_RE.test(f) && !used.has(f)) {
        await fs.rm(path.join(store.paths.media, f), { force: true });
      }
    }
  }

  return { build, resolve, cleanup };
}
