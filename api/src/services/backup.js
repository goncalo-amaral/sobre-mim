/**
 * Exportação e importação de todos os dados (JSON + media) num .zip.
 * - Exportar: gerado em streaming para o browser; nunca fica em data/.
 * - Importar: o zip é todo validado (nomes, tamanhos, schemas, imagens, referências) numa pasta
 *   temporária antes de tocar nos dados; o estado atual é guardado antes em
 *   data/history/pre-import/<data>.zip (últimas 3). Só depois os ficheiros são trocados.
 */
import fs from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import yazl from 'yazl';
import yauzl from 'yauzl';
import { fileTypeFromFile } from 'file-type';
import { CONTENT_DOMAINS, LANGS, mediaRefs, validate } from '@sm/shared/schema.js';
import { DATA_FILES, fileSchema } from '../store/store.js';
import { writeJsonAtomic, fsyncDir } from '../lib/atomic.js';
import { stamp } from '../lib/ids.js';
import { HttpError } from '../lib/errors.js';

/** Abaixo do corte de 100 MB da Cloudflare. */
export const IMPORT_MAX_BYTES = 90 * 1024 * 1024;
export const IMPORT_MAX_ENTRIES = 3000;
export const IMPORT_MAX_TOTAL = 400 * 1024 * 1024;
export const PRE_IMPORT_KEEP = 3;
const JSON_MAX = 5 * 1024 * 1024;
const FILE_MAX = 15 * 1024 * 1024;

const MEDIA_FILE = new RegExp(
  `^media/([a-f0-9]{16}-\\d{2,4}\\.webp|cv-(${LANGS.join('|')})-[a-f0-9]{16}\\.pdf)$`,
);
const JSON_FILE = new RegExp(`^(manifest|${DATA_FILES.join('|')})\\.json$`);

const invalid = (msg) => new HttpError(422, `Backup inválido: ${msg}`);

/** @param {{ store: any }} deps */
export function createBackup({ store }) {
  const { paths } = store;

  /** Escreve o zip com o estado atual para um stream. */
  async function exportTo(output) {
    const zip = new yazl.ZipFile();
    zip.addBuffer(
      Buffer.from(
        JSON.stringify(
          { app: 'sobre-mim', schemaVersion: 1, exportedAt: new Date().toISOString() },
          null,
          2,
        ),
      ),
      'manifest.json',
    );
    // Lido sob o lock: os JSON exportados são coerentes entre si.
    await store.withLock(async () => {
      for (const name of DATA_FILES) {
        zip.addBuffer(await fs.readFile(paths.file(name)), `${name}.json`);
      }
      for (const f of (await fs.readdir(paths.media)).sort()) {
        if (MEDIA_FILE.test(`media/${f}`)) {
          zip.addBuffer(await fs.readFile(path.join(paths.media, f)), `media/${f}`, {
            compress: false,
          });
        }
      }
    });
    zip.end();
    await pipeline(zip.outputStream, output);
  }

  /** Lê o zip para uma pasta temporária, validando nomes e tamanhos. */
  async function extract(zipPath, dest) {
    const zip = await new Promise((resolve, reject) =>
      yauzl.open(
        zipPath,
        { lazyEntries: true, strictFileNames: true, validateEntrySizes: true },
        (err, z) => (err ? reject(invalid('não é um zip válido')) : resolve(z)),
      ),
    );
    const seen = new Set();
    let total = 0;
    try {
      await new Promise((resolve, reject) => {
        zip.on('error', () => reject(invalid('zip corrompido')));
        zip.on('end', resolve);
        zip.on('entry', async (entry) => {
          try {
            const name = entry.fileName;
            if (name === 'media/') return zip.readEntry();
            if (!JSON_FILE.test(name) && !MEDIA_FILE.test(name))
              throw invalid(`ficheiro inesperado "${name}"`);
            if (seen.has(name)) throw invalid(`ficheiro repetido "${name}"`);
            seen.add(name);
            if (seen.size > IMPORT_MAX_ENTRIES) throw invalid('demasiados ficheiros');
            const max = name.endsWith('.json') ? JSON_MAX : FILE_MAX;
            if (entry.uncompressedSize > max) throw invalid(`"${name}" é demasiado grande`);
            total += entry.uncompressedSize;
            if (total > IMPORT_MAX_TOTAL) throw invalid('conteúdo demasiado grande');
            if (entry.isEncrypted?.()) throw invalid('ficheiros cifrados não são suportados');

            const stream = await new Promise((res, rej) =>
              zip.openReadStream(entry, (err, s) =>
                err ? rej(invalid('zip corrompido')) : res(s),
              ),
            );
            // O nome já foi validado pela regex (sem "..", sem caminhos absolutos).
            await pipeline(stream, createWriteStream(path.join(dest, name), { mode: 0o640 }));
            zip.readEntry();
          } catch (err) {
            reject(err instanceof HttpError ? err : invalid('zip corrompido'));
          }
        });
        zip.readEntry();
      });
    } finally {
      zip.close();
    }
    return seen;
  }

  /** Valida o conteúdo extraído; devolve os dados JSON. */
  async function check(dest, names) {
    if (!names.has('manifest.json')) throw invalid('falta o manifest.json');
    let manifest;
    try {
      manifest = JSON.parse(await fs.readFile(path.join(dest, 'manifest.json'), 'utf8'));
    } catch {
      throw invalid('manifest.json ilegível');
    }
    if (manifest?.app !== 'sobre-mim' || manifest?.schemaVersion !== 1) {
      throw invalid('não é um backup desta app (ou é de uma versão incompatível)');
    }

    const data = {};
    for (const name of DATA_FILES) {
      if (!names.has(`${name}.json`)) throw invalid(`falta ${name}.json`);
      let json;
      try {
        json = JSON.parse(await fs.readFile(path.join(dest, `${name}.json`), 'utf8'));
      } catch {
        throw invalid(`${name}.json ilegível`);
      }
      const r = validate(fileSchema(name), json);
      if (!r.success) throw invalid(`${name}.json: ${r.errors[0].path} ${r.errors[0].message}`);
      data[name] = r.data;
    }

    // Todas as variantes das imagens existem e são mesmo WebP.
    const mediaIds = new Set();
    for (const item of data.media.items) {
      mediaIds.add(item.id);
      for (const w of item.widths) {
        const f = `media/${item.id}-${w}.webp`;
        if (!names.has(f)) throw invalid(`falta ${f}`);
        const type = await fileTypeFromFile(path.join(dest, f));
        if (type?.mime !== 'image/webp') throw invalid(`${f} não é WebP`);
      }
    }
    for (const d of CONTENT_DOMAINS) {
      for (const kind of ['draft', 'published']) {
        for (const id of mediaRefs(d, data[d][kind])) {
          if (!mediaIds.has(id)) throw invalid(`${d}.json refere uma imagem inexistente (${id})`);
        }
      }
    }
    for (const kind of ['draft', 'published']) {
      for (const lang of LANGS) {
        const file = data.settings[kind].cv[lang]?.file;
        if (file && !names.has(`media/${file}`)) throw invalid(`falta media/${file}`);
      }
    }
    for (const n of names) {
      if (n.endsWith('.pdf')) {
        const head = Buffer.alloc(5);
        const h = await fs.open(path.join(dest, n), 'r');
        await h.read(head, 0, 5, 0);
        await h.close();
        if (head.toString('latin1') !== '%PDF-') throw invalid(`${n} não é PDF`);
      }
    }
    return data;
  }

  async function snapshotCurrent() {
    const dir = path.join(paths.history, 'pre-import');
    await fs.mkdir(dir, { recursive: true, mode: 0o750 });
    const file = path.join(dir, `${stamp()}.zip`);
    // Sem lock aqui: quem chama já o tem; exportTo usa o lock, por isso escrevemos à mão.
    const zip = new yazl.ZipFile();
    zip.addBuffer(
      Buffer.from(
        JSON.stringify({
          app: 'sobre-mim',
          schemaVersion: 1,
          exportedAt: new Date().toISOString(),
        }),
      ),
      'manifest.json',
    );
    for (const name of DATA_FILES)
      zip.addBuffer(await fs.readFile(paths.file(name)), `${name}.json`);
    for (const f of (await fs.readdir(paths.media)).sort()) {
      if (MEDIA_FILE.test(`media/${f}`))
        zip.addFile(path.join(paths.media, f), `media/${f}`, { compress: false });
    }
    zip.end();
    await pipeline(zip.outputStream, createWriteStream(file, { mode: 0o640 }));
    const all = (await fs.readdir(dir)).filter((f) => f.endsWith('.zip')).sort();
    for (const old of all.slice(0, Math.max(0, all.length - PRE_IMPORT_KEEP))) {
      await fs.rm(path.join(dir, old), { force: true });
    }
    return path.basename(file);
  }

  /** Importa um zip (caminho no disco). Devolve um resumo. */
  async function importFrom(zipPath) {
    // A pasta temporária fica dentro de data/ para a troca final ser um rename no mesmo disco.
    const dest = path.join(paths.root, `.import-${stamp()}`);
    await fs.mkdir(path.join(dest, 'media'), { recursive: true, mode: 0o750 });
    try {
      const names = await extract(zipPath, dest);
      const data = await check(dest, names);

      return await store.withLock(async () => {
        const snapshot = await snapshotCurrent();
        for (const name of DATA_FILES) await writeJsonAtomic(paths.file(name), data[name]);
        const old = path.join(paths.root, `.media-old-${stamp()}`);
        await fs.rename(paths.media, old);
        await fs.rename(path.join(dest, 'media'), paths.media);
        await fsyncDir(paths.root);
        await fs.rm(old, { recursive: true, force: true });
        await store.reload();
        return {
          snapshot,
          media: data.media.items.length,
          messages: data.messages.items.length,
        };
      });
    } finally {
      await fs.rm(dest, { recursive: true, force: true });
    }
  }

  return { exportTo, importFrom };
}
