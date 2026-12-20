import fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import yazl from 'yazl';
import yauzl from 'yauzl';
import { auth, setup } from './helpers.js';

let env;
beforeEach(async () => {
  env = await setup();
});
afterEach(() => env.cleanup());

/** Zip em memória a partir de { nome: conteúdo }. */
function makeZip(entries) {
  return new Promise((resolve) => {
    const zip = new yazl.ZipFile();
    // O yazl recusa nomes com "../": usa um marcador do mesmo tamanho e troca os bytes depois.
    for (const [name, data] of Object.entries(entries)) {
      zip.addBuffer(Buffer.from(data), name.replaceAll('../', 'XX/'));
    }
    zip.end();
    const chunks = [];
    zip.outputStream.on('data', (c) => chunks.push(c));
    zip.outputStream.on('end', () => {
      const buf = Buffer.concat(chunks);
      let i;
      while ((i = buf.indexOf('XX/')) !== -1) buf.write('../', i, 'latin1');
      resolve(buf);
    });
  });
}

function readZip(buffer) {
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(buffer, { lazyEntries: true }, (err, zip) => {
      if (err) return reject(err);
      const out = {};
      zip.on('entry', (entry) => {
        zip.openReadStream(entry, (e, s) => {
          const chunks = [];
          s.on('data', (c) => chunks.push(c));
          s.on('end', () => {
            out[entry.fileName] = Buffer.concat(chunks);
            zip.readEntry();
          });
        });
      });
      zip.on('end', () => resolve(out));
      zip.readEntry();
    });
  });
}

const binary = (res, cb) => {
  const chunks = [];
  res.on('data', (c) => chunks.push(c));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
};

async function exportZip(h) {
  const res = await request(env.app)
    .get('/api/admin/backup/export')
    .set(h)
    .buffer(true)
    .parse(binary);
  expect(res.status).toBe(200);
  expect(res.headers['content-disposition']).toMatch(
    /attachment; filename="sobre-mim-\d{4}-\d{2}-\d{2}\.zip"/,
  );
  return res.body;
}

describe('backup', () => {
  it('exporta e volta a importar tudo (JSON + media); guarda cópia antes', async () => {
    const h = await auth();
    const png = await sharp({
      create: { width: 700, height: 500, channels: 3, background: '#123456' },
    })
      .png()
      .toBuffer();
    const up = await request(env.app).post('/api/admin/media').set(h).attach('file', png, 'p.png');
    const zip = await exportZip(h);
    const files = await readZip(zip);
    expect(Object.keys(files)).toContain('manifest.json');
    expect(Object.keys(files)).toContain('profile.json');
    expect(Object.keys(files)).toContain(`media/${up.body.id}-640.webp`);
    // Nada de exportações acumuladas em data/.
    expect((await fs.readdir(env.dataDir)).some((f) => f.endsWith('.zip'))).toBe(false);

    // Muda o nome e apaga a imagem; depois importa o zip.
    const { body } = await request(env.app).get('/api/admin/content/profile').set(h);
    await request(env.app)
      .put('/api/admin/content/profile')
      .set(h)
      .send({ version: body.version, draft: { ...body.draft, name: 'Depois' } });
    await request(env.app).delete(`/api/admin/media/${up.body.id}`).set(h).expect(204);

    const res = await request(env.app)
      .post('/api/admin/backup/import')
      .set(h)
      .attach('file', zip, 'b.zip');
    expect(res.status).toBe(200);
    expect(env.store.getContent('profile').draft.name).toBe(body.draft.name);
    expect(env.store.getMedia().items.map((m) => m.id)).toEqual([up.body.id]);
    expect((await request(env.app).get(`/media/${up.body.id}-640.webp`)).status).toBe(200);
    const snaps = await fs.readdir(path.join(env.dataDir, 'history/pre-import'));
    expect(snaps).toHaveLength(1);
    // Sem pastas temporárias esquecidas.
    expect((await fs.readdir(env.dataDir)).filter((f) => f.startsWith('.'))).toEqual([]);
  });

  async function expectRejected(entries, pattern) {
    const h = await auth();
    const before = await fs.readFile(path.join(env.dataDir, 'profile.json'), 'utf8');
    const zip = await makeZip(entries);
    const res = await request(env.app)
      .post('/api/admin/backup/import')
      .set(h)
      .attach('file', zip, 'b.zip');
    expect(res.status).toBe(422);
    if (pattern) expect(res.body.error).toMatch(pattern);
    expect(await fs.readFile(path.join(env.dataDir, 'profile.json'), 'utf8')).toBe(before);
  }

  async function validEntries() {
    const files = await readZip(await exportZip(await auth()));
    return Object.fromEntries(Object.entries(files).map(([k, v]) => [k, v.toString('utf8')]));
  }

  it('recusa zip slip (../) sem tocar nos dados', async () => {
    const entries = await validEntries();
    entries['../../evil.json'] = '{}';
    await expectRejected(entries);
  });

  it('recusa ficheiros inesperados', async () => {
    const entries = await validEntries();
    entries['media/x.html'] = '<script>';
    await expectRejected(entries, /inesperado/);
  });

  it('recusa JSON inválido para o schema', async () => {
    const entries = await validEntries();
    const profile = JSON.parse(entries['profile.json']);
    profile.draft.name = '';
    entries['profile.json'] = JSON.stringify(profile);
    await expectRejected(entries, /profile\.json/);
  });

  it('recusa referências a imagens que não vêm no zip', async () => {
    const entries = await validEntries();
    const media = JSON.parse(entries['media.json']);
    media.items.push({
      id: 'bbbbbbbbbbbbbbbb',
      createdAt: 'x',
      originalName: 'x',
      width: 10,
      height: 10,
      widths: [320],
      alt: { pt: '', en: '' },
    });
    entries['media.json'] = JSON.stringify(media);
    await expectRejected(entries, /falta media/);
  });

  it('recusa "imagens" que não são WebP', async () => {
    const entries = await validEntries();
    const media = JSON.parse(entries['media.json']);
    media.items.push({
      id: 'cccccccccccccccc',
      createdAt: 'x',
      originalName: 'x',
      width: 10,
      height: 10,
      widths: [320],
      alt: { pt: '', en: '' },
    });
    entries['media.json'] = JSON.stringify(media);
    entries['media/cccccccccccccccc-320.webp'] = '<svg onload=alert(1)>';
    await expectRejected(entries, /não é WebP/);
  });

  it('recusa backups de outra app e ficheiros que não são zip', async () => {
    const entries = await validEntries();
    entries['manifest.json'] = JSON.stringify({ app: 'outra', schemaVersion: 1 });
    await expectRejected(entries, /não é um backup/);
    const h = await auth();
    const res = await request(env.app)
      .post('/api/admin/backup/import')
      .set(h)
      .attach('file', Buffer.from('isto não é um zip'), 'b.zip');
    expect(res.status).toBe(422);
  });
});
