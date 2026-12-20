/**
 * Gera os ícones do site (favicon.svg/.ico, apple-touch-icon, 192/512) e o logótipo do tema de login:
 * monograma com as iniciais, em paths SVG (a fonte vai dentro do desenho).
 *
 *   docker run --rm -u 1000:1000 -v "$PWD":/app -w /app node:24.24.0-alpine3.25 node scripts/generate-icons.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(path.resolve('api/package.json'));
const sharp = require('sharp');
const fontkit = require('fontkit');

const INITIALS = 'GA';
const BG = '#0f6b5c';
const FG = '#ffffff';

const font = fontkit.openSync(
  require.resolve('@fontsource/inter/files/inter-latin-700-normal.woff'),
);

function monogram(size, { radius = 0.22, scale = 0.42 } = {}) {
  const fontSize = size * scale;
  const k = fontSize / font.unitsPerEm;
  const run = font.layout(INITIALS);
  const width = run.advanceWidth * k;
  // Centrar pela altura das maiúsculas.
  const cap = font.capHeight * k;
  let x = (size - width) / 2;
  const y = (size + cap) / 2;
  const d = run.glyphs
    .map((g, i) => {
      const p = g.path.scale(k, -k).translate(x, y).toSVG();
      x += run.positions[i].xAdvance * k;
      return p;
    })
    .join(' ');
  const r = size * radius;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" rx="${r}" fill="${BG}"/><path fill="${FG}" d="${d}"/></svg>`;
}

/** ICO com PNG embutidos (16, 32, 48). */
function ico(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  const dir = Buffer.alloc(16 * pngs.length);
  let offset = 6 + dir.length;
  pngs.forEach(({ size, data }, i) => {
    const o = i * 16;
    dir.writeUInt8(size >= 256 ? 0 : size, o);
    dir.writeUInt8(size >= 256 ? 0 : size, o + 1);
    dir.writeUInt8(0, o + 2);
    dir.writeUInt8(0, o + 3);
    dir.writeUInt16LE(1, o + 4);
    dir.writeUInt16LE(32, o + 6);
    dir.writeUInt32LE(data.length, o + 8);
    dir.writeUInt32LE(offset, o + 12);
    offset += data.length;
  });
  return Buffer.concat([header, dir, ...pngs.map((p) => p.data)]);
}

const out = 'web/public';
const png = (size, opts) =>
  sharp(Buffer.from(monogram(size, opts)))
    .png()
    .toBuffer();

fs.writeFileSync(path.join(out, 'favicon.svg'), monogram(64) + '\n');
fs.writeFileSync(
  path.join(out, 'favicon.ico'),
  ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(size) })))),
);
// Ícones do ecrã inicial: sem cantos (o sistema aplica a máscara).
fs.writeFileSync(path.join(out, 'apple-touch-icon.png'), await png(180, { radius: 0 }));
fs.writeFileSync(path.join(out, 'icon-192.png'), await png(192, { radius: 0 }));
fs.writeFileSync(path.join(out, 'icon-512.png'), await png(512, { radius: 0 }));

const kc = 'keycloak-theme/sobre-mim/login/resources/img';
fs.mkdirSync(kc, { recursive: true });
fs.writeFileSync(path.join(kc, 'logo.svg'), monogram(64) + '\n');
fs.writeFileSync(path.join(kc, 'favicon.png'), await png(32));
console.log('Ícones gerados.');
