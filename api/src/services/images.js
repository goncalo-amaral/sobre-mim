/**
 * Imagens enviadas no painel de administração: tipo verificado pelos magic bytes (não pela extensão),
 * EXIF removido (o sharp não copia metadados), orientação aplicada e versões WebP em várias larguras.
 * Cada imagem tem um id novo gerado no servidor: um ficheiro alterado nunca reutiliza um nome
 * (a Cloudflare guarda as imagens 4 h no browser).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { fileTypeFromBuffer } from 'file-type';
import { HttpError } from '../lib/errors.js';
import { randomId } from '../lib/ids.js';

export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const IMAGE_WIDTHS = [320, 640, 1024, 1600];
const MAX_PIXELS = 40_000_000;

sharp.cache(false);
sharp.concurrency(1);

/** Nome de ficheiro de uma variante (validado também ao servir). */
export const MEDIA_FILE_RE = /^([a-f0-9]{16})-(\d{2,4})\.webp$/;
export const variantName = (id, w) => `${id}-${w}.webp`;

/**
 * @param {Buffer} buffer
 * @param {string} originalName
 * @param {string} mediaDir
 */
export async function processImage(buffer, originalName, mediaDir) {
  if (!buffer?.length) throw new HttpError(400, 'Ficheiro vazio');
  if (buffer.length > IMAGE_MAX_BYTES)
    throw new HttpError(413, 'Imagem demasiado grande (máx. 10 MB)');
  const type = await fileTypeFromBuffer(buffer);
  if (!type || !IMAGE_TYPES.includes(type.mime)) {
    throw new HttpError(415, 'Tipo de imagem não suportado (JPEG, PNG ou WebP)');
  }

  let meta;
  try {
    meta = await sharp(buffer, { limitInputPixels: MAX_PIXELS }).metadata();
  } catch {
    throw new HttpError(415, 'Imagem inválida ou corrompida');
  }
  if (!meta.width || !meta.height) throw new HttpError(415, 'Imagem inválida');
  if (meta.pages && meta.pages > 1) throw new HttpError(415, 'Imagens animadas não são suportadas');

  // Dimensões depois de aplicar a orientação EXIF.
  const rotated = (meta.orientation ?? 1) >= 5;
  const width = rotated ? meta.height : meta.width;
  const height = rotated ? meta.width : meta.height;

  const widths = IMAGE_WIDTHS.filter((w) => w < width);
  if (widths.length < IMAGE_WIDTHS.length) widths.push(Math.min(width, IMAGE_WIDTHS.at(-1)));
  const unique = [...new Set(widths)].sort((a, b) => a - b);

  const id = randomId();
  const written = [];
  try {
    for (const w of unique) {
      const out = path.join(mediaDir, variantName(id, w));
      await sharp(buffer, { limitInputPixels: MAX_PIXELS })
        .rotate()
        .resize({ width: w, withoutEnlargement: true })
        .webp({ quality: 80, effort: 4 })
        .toFile(out);
      written.push(out);
    }
  } catch (err) {
    await Promise.all(written.map((f) => fs.rm(f, { force: true })));
    if (err instanceof HttpError) throw err;
    throw new HttpError(415, 'Não foi possível processar a imagem');
  }

  return {
    id,
    createdAt: new Date().toISOString(),
    originalName: String(originalName || 'imagem')
      .replace(/[^\p{L}\p{N}._ -]/gu, '')
      .slice(0, 200),
    // Dimensões da maior versão gerada (para width/height no <img> e sem saltos no layout).
    width: unique.at(-1),
    height: Math.max(1, Math.round((height * unique.at(-1)) / width)),
    widths: unique,
    alt: { pt: '', en: '' },
    source: null,
  };
}

/**
 * Recorte de uma imagem da biblioteca: parte da maior versão guardada (o original não é guardado) e gera
 * uma imagem nova, com id novo (as imagens são servidas como imutáveis, por isso não se reescrevem).
 * O recorte guarda a imagem original (também num recorte de um recorte), para se poder repor.
 * @param {any} item imagem de origem
 * @param {{ x: number, y: number, width: number, height: number }} crop frações (0–1)
 * @param {string} mediaDir
 */
export async function cropImage(item, crop, mediaDir) {
  const src = path.join(mediaDir, variantName(item.id, Math.max(...item.widths)));
  const meta = await sharp(src).metadata();
  const left = Math.min(meta.width - 1, Math.round(crop.x * meta.width));
  const top = Math.min(meta.height - 1, Math.round(crop.y * meta.height));
  const width = Math.min(meta.width - left, Math.round(crop.width * meta.width));
  const height = Math.min(meta.height - top, Math.round(crop.height * meta.height));
  if (width < 16 || height < 16) throw new HttpError(400, 'Recorte demasiado pequeno');
  const buffer = await sharp(src)
    .extract({ left, top, width, height })
    .webp({ lossless: true })
    .toBuffer();
  const name = `${item.originalName.replace(/\.[a-z0-9]+$/i, '')} - recorte`.slice(0, 200);
  const out = await processImage(buffer, name, mediaDir);
  return { ...out, alt: { ...item.alt }, source: item.source ?? item.id };
}

/** Apaga todas as variantes de uma imagem. */
export async function deleteImageFiles(item, mediaDir) {
  await Promise.all(
    item.widths.map((w) => fs.rm(path.join(mediaDir, variantName(item.id, w)), { force: true })),
  );
}
