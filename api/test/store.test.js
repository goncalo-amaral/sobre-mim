import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createStore } from '../src/store/store.js';
import { writeFileAtomic } from '../src/lib/atomic.js';
import { seedDir } from './helpers.js';

let dir;
beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'sm-store-'));
});
afterEach(() => fs.rm(dir, { recursive: true, force: true }));

describe('escrita atómica', () => {
  it('não deixa ficheiros temporários e substitui o conteúdo', async () => {
    const f = path.join(dir, 'a.json');
    await writeFileAtomic(f, '1');
    await writeFileAtomic(f, '2');
    expect(await fs.readFile(f, 'utf8')).toBe('2');
    expect(await fs.readdir(dir)).toEqual(['a.json']);
  });

  it('escritas concorrentes no store ficam todas, por ordem (lock)', async () => {
    const store = createStore({ dataDir: dir, seedDir });
    await store.init();
    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        store.addMessage({
          name: `N${i}`,
          email: 'a@b.pt',
          message: 'mensagem de teste',
          lang: 'pt',
        }),
      ),
    );
    const onDisk = JSON.parse(await fs.readFile(path.join(dir, 'messages.json'), 'utf8'));
    expect(onDisk.items).toHaveLength(10);
    expect(onDisk.version).toBe(11);
    expect((await fs.readdir(dir)).filter((f) => f.endsWith('.tmp'))).toEqual([]);
  });
});

describe('store', () => {
  it('usa o seed só quando os ficheiros não existem', async () => {
    const store = createStore({ dataDir: dir, seedDir });
    await store.init();
    const p = store.getContent('profile');
    await store.saveDraft('profile', p.version, { ...p.draft, name: 'Outro' });
    const again = createStore({ dataDir: dir, seedDir });
    await again.init();
    expect(again.getContent('profile').draft.name).toBe('Outro');
  });

  it('recusa arrancar com um ficheiro inválido em data/', async () => {
    const store = createStore({ dataDir: dir, seedDir });
    await store.init();
    await fs.writeFile(path.join(dir, 'skills.json'), '{"schemaVersion":1}');
    await expect(createStore({ dataDir: dir, seedDir }).init()).rejects.toThrow(
      /skills\.json inválido/,
    );
  });

  it('rascunho separado do publicado, publicar copia e marca a data', async () => {
    const store = createStore({ dataDir: dir, seedDir });
    await store.init();
    const p = store.getContent('profile');
    const saved = await store.saveDraft('profile', p.version, { ...p.draft, name: 'Rascunho' });
    expect(saved.dirty).toBe(true);
    expect(store.getAll('published').profile.name).not.toBe('Rascunho');
    expect(store.dirtyDomains()).toEqual(['profile']);
    expect(await store.publish()).toEqual(['profile']);
    expect(store.getAll('published').profile.name).toBe('Rascunho');
    expect(store.dirtyDomains()).toEqual([]);
  });

  it('versão desatualizada → conflito', async () => {
    const store = createStore({ dataDir: dir, seedDir });
    await store.init();
    const p = store.getContent('profile');
    await store.saveDraft('profile', p.version, p.draft);
    await expect(store.saveDraft('profile', p.version, p.draft)).rejects.toMatchObject({
      status: 409,
    });
  });

  it('guarda as últimas N versões no histórico', async () => {
    const store = createStore({ dataDir: dir, seedDir, historyLimit: 3 });
    await store.init();
    for (let i = 0; i < 6; i++) {
      const p = store.getContent('profile');
      await store.saveDraft('profile', p.version, { ...p.draft, name: `V${i}` });
      await new Promise((r) => setTimeout(r, 2));
    }
    const list = await store.listHistory('profile');
    expect(list).toHaveLength(3);
    // Repor a versão mais antiga guardada (V2 era o rascunho antes da escrita de V3).
    const p = store.getContent('profile');
    const restored = await store.restoreHistory('profile', list.at(-1).id, p.version);
    expect(restored.draft.name).toBe('V2');
  });

  it('não deixa referir imagens inexistentes', async () => {
    const store = createStore({ dataDir: dir, seedDir });
    await store.init();
    const p = store.getContent('profile');
    await expect(
      store.saveDraft('profile', p.version, { ...p.draft, photo: 'aaaaaaaaaaaaaaaa' }),
    ).rejects.toMatchObject({ status: 400 });
  });
});
