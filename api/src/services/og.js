/**
 * Imagem Open Graph / Twitter (1200×630, JPEG): a escolhida nas configurações de SEO (recortada)
 * ou uma gerada com o nome, o título e a foto, nas cores do site. Nome com hash (cache da Cloudflare).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import sharp from 'sharp';
import * as fontkit from 'fontkit';
import { mediaPick } from '@sm/shared/content.js';
import { shortHash } from '../lib/ids.js';

const require = createRequire(import.meta.url);
const FONT_BOLD = fontkit.openSync(
  require.resolve('@fontsource/inter/files/inter-latin-700-normal.woff'),
);
const FONT_REGULAR = fontkit.openSync(
  require.resolve('@fontsource/inter/files/inter-latin-400-normal.woff'),
);

export const OG_RE = /^og-[a-f0-9]{12}\.jpg$/;
const W = 1200;
const H = 630;

/**
 * Texto em paths SVG com o fontkit (a fonte vai dentro da imagem): sem depender do fontconfig,
 * que não existe na imagem Alpine. Quebra as linhas por palavras até `width`.
 */
function textPaths(text, { font, size, width, color, x, y, lineHeight = 1.2, maxLines = 2 }) {
  const scale = size / font.unitsPerEm;
  const words = String(text).split(/\s+/).filter(Boolean);
  const advance = (s) => font.layout(s).advanceWidth * scale;
  const lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (line && advance(next) > width) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/\s+\S*$/, '')}…`;
  }
  const paths = lines.map((l, i) => {
    const run = font.layout(l);
    let cx = 0;
    const baseline = y + size + i * size * lineHeight;
    const parts = run.glyphs.map((g, j) => {
      const d = g.path
        .scale(scale, -scale)
        .translate(x + cx, baseline)
        .toSVG();
      cx += run.positions[j].xAdvance * scale;
      return d;
    });
    return `<path fill="${color}" d="${parts.join(' ')}"/>`;
  });
  return { svg: paths.join(''), height: lines.length * size * lineHeight };
}

/** @param {{ store: any }} deps */
export function createOg({ store }) {
  async function build(model) {
    const lang = 'pt';
    const chosen = model.seo.ogImage
      ? store.getMedia().items.find((m) => m.id === model.seo.ogImage)
      : null;
    const key = JSON.stringify([
      chosen?.id ?? null,
      model.profile.name,
      model.profile.headline[lang],
      model.profile.photo?.id ?? null,
      model.accent,
      'v2',
    ]);
    const name = `og-${shortHash(key)}.jpg`;
    const file = path.join(store.paths.generated, name);
    try {
      await fs.access(file);
      return name;
    } catch {
      // ainda não existe
    }

    let img;
    if (chosen) {
      const src = path.join(store.paths.media, `${chosen.id}-${mediaPick(chosen, W)}.webp`);
      img = sharp(src).resize(W, H, { fit: 'cover', position: 'attention' });
    } else {
      const accent = model.accent.light;
      const textW = model.profile.photo ? 640 : 1000;
      const title = textPaths(model.profile.name, {
        font: FONT_BOLD,
        size: 76,
        width: textW,
        color: '#16191c',
        x: 96,
        y: 0,
      });
      const sub = model.profile.headline[lang]
        ? textPaths(model.profile.headline[lang], {
            font: FONT_REGULAR,
            size: 38,
            width: textW,
            color: accent,
            x: 96,
            y: 0,
            maxLines: 3,
          })
        : { svg: '', height: 0 };
      const blockH = title.height + (sub.height ? 28 + sub.height : 0);
      const top = Math.round((H - blockH) / 2) - 10;
      const bg = Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
          <rect width="100%" height="100%" fill="#fbfbf9"/>
          <rect width="24" height="100%" fill="${accent}"/>
          <circle cx="1080" cy="560" r="260" fill="${accent}" fill-opacity="0.08"/>
          <g transform="translate(0 ${top})">${title.svg}</g>
          <g transform="translate(0 ${top + title.height + 28})">${sub.svg}</g>
        </svg>`,
      );
      const layers = [];
      if (model.profile.photo) {
        const p = model.profile.photo;
        const src = path.join(store.paths.media, `${p.id}-${mediaPick(p, 640)}.webp`);
        const size = 320;
        const mask = Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}"/></svg>`,
        );
        const photo = await sharp(src)
          .resize(size, size, { fit: 'cover', position: 'attention' })
          .composite([{ input: mask, blend: 'dest-in' }])
          .png()
          .toBuffer();
        layers.push({ input: photo, left: W - size - 96, top: (H - size) / 2 });
      }
      img = sharp(bg).composite(layers);
    }
    const tmp = `${file}.tmp`;
    await img.flatten({ background: '#ffffff' }).jpeg({ quality: 85, mozjpeg: true }).toFile(tmp);
    await fs.rename(tmp, file);

    for (const f of await fs.readdir(store.paths.generated)) {
      if (OG_RE.test(f) && f !== name)
        await fs.rm(path.join(store.paths.generated, f), { force: true });
    }
    return name;
  }

  return { build };
}
