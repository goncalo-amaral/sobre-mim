/**
 * Acesso aos dados em data/: um ficheiro JSON por domínio, com rascunho e versão publicada,
 * mais media.json e messages.json. Os ficheiros são pequenos: ficam em memória e cada escrita
 * é validada, guardada no histórico (últimas N versões) e escrita de forma atómica, sob um lock.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  CONTENT_DOMAINS,
  MediaFileSchema,
  MessagesFileSchema,
  contentFileSchema,
  CONTENT_SCHEMAS,
  mediaRefs,
  validate,
} from '@sm/shared/schema.js';
import { createLock } from '../lib/lock.js';
import { exists, readJson, writeJsonAtomic } from '../lib/atomic.js';
import { randomId, stamp } from '../lib/ids.js';
import { HttpError, ValidationError, VersionConflictError, notFound } from '../lib/errors.js';

export const MESSAGES_LIMIT = 1000;
export const HISTORY_LIMIT = 30;

/** Nomes dos ficheiros JSON em data/ (sem extensão). */
export const DATA_FILES = [...CONTENT_DOMAINS, 'media', 'messages'];

export function fileSchema(name) {
  if (name === 'media') return MediaFileSchema;
  if (name === 'messages') return MessagesFileSchema;
  return contentFileSchema(name);
}

/** Pastas dentro de data/. */
export function dataPaths(dataDir) {
  return {
    root: dataDir,
    media: path.join(dataDir, 'media'),
    generated: path.join(dataDir, 'generated'),
    history: path.join(dataDir, 'history'),
    audit: path.join(dataDir, 'audit'),
    file: (name) => path.join(dataDir, `${name}.json`),
  };
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * @param {{ dataDir: string, seedDir: string, historyLimit?: number, now?: () => Date }} opts
 */
export function createStore({
  dataDir,
  seedDir,
  historyLimit = HISTORY_LIMIT,
  now = () => new Date(),
}) {
  const paths = dataPaths(dataDir);
  const withLock = createLock();
  /** @type {Record<string, any>} */
  const cache = {};

  async function loadFile(name) {
    const data = await readJson(paths.file(name));
    const checked = validate(fileSchema(name), data);
    if (!checked.success) {
      const first = checked.errors[0];
      throw new Error(`data/${name}.json inválido (${first.path}: ${first.message})`);
    }
    return checked.data;
  }

  async function init() {
    for (const dir of [paths.root, paths.media, paths.generated, paths.history, paths.audit]) {
      await fs.mkdir(dir, { recursive: true, mode: 0o750 });
    }
    for (const name of DATA_FILES) {
      if (!(await exists(paths.file(name)))) {
        // Seed versionado (api/seed/), usado só quando o ficheiro ainda não existe.
        const seed = await readJson(path.join(seedDir, `${name}.json`));
        const checked = validate(fileSchema(name), seed);
        if (!checked.success) throw new Error(`seed ${name}.json inválido`);
        await writeJsonAtomic(paths.file(name), checked.data);
      }
    }
    await reload();
  }

  /** Volta a ler tudo do disco (depois de uma importação). */
  async function reload() {
    for (const name of DATA_FILES) cache[name] = await loadFile(name);
  }

  /** Guarda a versão atual no histórico e mantém só as últimas N. */
  async function saveHistory(name) {
    const dir = path.join(paths.history, name);
    await fs.mkdir(dir, { recursive: true, mode: 0o750 });
    await fs.copyFile(paths.file(name), path.join(dir, `${stamp(now())}.json`));
    const files = (await fs.readdir(dir)).filter((f) => f.endsWith('.json')).sort();
    for (const old of files.slice(0, Math.max(0, files.length - historyLimit))) {
      await fs.rm(path.join(dir, old), { force: true });
    }
  }

  /** Valida o ficheiro inteiro, guarda o anterior no histórico e escreve. Só dentro do lock. */
  async function writeFile(name, next) {
    const checked = validate(fileSchema(name), next);
    if (!checked.success) throw new ValidationError(checked.errors);
    await saveHistory(name);
    await writeJsonAtomic(paths.file(name), checked.data);
    cache[name] = checked.data;
    return checked.data;
  }

  // ------------------------------------------------------------------------- Conteúdo

  const assertDomain = (domain) => {
    if (!CONTENT_DOMAINS.includes(domain)) throw notFound();
  };

  function contentView(domain) {
    const f = cache[domain];
    return {
      domain,
      version: f.version,
      updatedAt: f.updatedAt,
      publishedAt: f.publishedAt,
      dirty: !same(f.draft, f.published),
      draft: f.draft,
      published: f.published,
    };
  }

  function getContent(domain) {
    assertDomain(domain);
    return contentView(domain);
  }

  /** Conteúdo de todos os domínios ('draft' ou 'published'). */
  function getAll(kind) {
    return Object.fromEntries(CONTENT_DOMAINS.map((d) => [d, cache[d][kind]]));
  }

  function mediaIds() {
    return new Set(cache.media.items.map((m) => m.id));
  }

  function assertMediaExists(domain, content) {
    const ids = mediaIds();
    const missing = mediaRefs(domain, content).filter((id) => !ids.has(id));
    if (missing.length) {
      throw new ValidationError([
        { path: '', message: `Imagem inexistente: ${missing.join(', ')}` },
      ]);
    }
  }

  async function saveDraft(domain, version, draft) {
    assertDomain(domain);
    return withLock(async () => {
      const f = cache[domain];
      if (version !== f.version) throw new VersionConflictError(f.version);
      const checked = validate(CONTENT_SCHEMAS[domain], draft);
      if (!checked.success) throw new ValidationError(checked.errors);
      assertMediaExists(domain, checked.data);
      await writeFile(domain, {
        ...f,
        version: f.version + 1,
        updatedAt: now().toISOString(),
        draft: checked.data,
      });
      return contentView(domain);
    });
  }

  /** Repõe o rascunho igual ao publicado. */
  async function discardDraft(domain, version) {
    assertDomain(domain);
    return withLock(async () => {
      const f = cache[domain];
      if (version !== f.version) throw new VersionConflictError(f.version);
      if (same(f.draft, f.published)) return contentView(domain);
      await writeFile(domain, {
        ...f,
        version: f.version + 1,
        updatedAt: now().toISOString(),
        draft: f.published,
      });
      return contentView(domain);
    });
  }

  /** Publica todos os rascunhos com alterações. Devolve os domínios publicados. */
  async function publish() {
    return withLock(async () => {
      const changed = CONTENT_DOMAINS.filter((d) => !same(cache[d].draft, cache[d].published));
      for (const d of changed) assertMediaExists(d, cache[d].draft);
      const at = now().toISOString();
      for (const d of changed) {
        const f = cache[d];
        await writeFile(d, {
          ...f,
          version: f.version + 1,
          updatedAt: at,
          publishedAt: at,
          published: f.draft,
        });
      }
      return changed;
    });
  }

  function dirtyDomains() {
    return CONTENT_DOMAINS.filter((d) => !same(cache[d].draft, cache[d].published));
  }

  /** Última alteração (rascunho) e última publicação de todo o conteúdo. */
  function lastUpdates() {
    const max = (key) =>
      CONTENT_DOMAINS.map((d) => cache[d][key])
        .filter(Boolean)
        .sort()
        .at(-1) ?? null;
    return { updatedAt: max('updatedAt'), publishedAt: max('publishedAt') };
  }

  // ------------------------------------------------------------------------- Histórico

  const HISTORY_NAME_RE = /^\d{8}T\d{9}Z\.json$/;

  async function listHistory(name) {
    if (!DATA_FILES.includes(name)) throw notFound();
    const dir = path.join(paths.history, name);
    if (!(await exists(dir))) return [];
    const files = (await fs.readdir(dir))
      .filter((f) => HISTORY_NAME_RE.test(f))
      .sort()
      .reverse();
    const out = [];
    for (const file of files) {
      const stat = await fs.stat(path.join(dir, file));
      out.push({ id: file.replace(/\.json$/, ''), size: stat.size });
    }
    return out;
  }

  /** Repõe no rascunho o rascunho de uma versão do histórico (fica por publicar). */
  async function restoreHistory(domain, historyId, version) {
    assertDomain(domain);
    const file = `${historyId}.json`;
    if (!HISTORY_NAME_RE.test(file)) throw notFound();
    const full = path.join(paths.history, domain, file);
    if (!(await exists(full))) throw notFound();
    const old = await readJson(full);
    const checked = validate(CONTENT_SCHEMAS[domain], old?.draft);
    if (!checked.success) throw new HttpError(422, 'Esta versão do histórico já não é válida');
    return saveDraft(domain, version, checked.data);
  }

  // ------------------------------------------------------------------------- Media

  const getMedia = () => cache.media;

  async function addMedia(item) {
    return withLock(async () => {
      const f = cache.media;
      await writeFile('media', { ...f, version: f.version + 1, items: [item, ...f.items] });
      return item;
    });
  }

  async function updateMedia(id, patch) {
    return withLock(async () => {
      const f = cache.media;
      const item = f.items.find((m) => m.id === id);
      if (!item) throw notFound();
      const next = { ...item, ...patch };
      await writeFile('media', {
        ...f,
        version: f.version + 1,
        items: f.items.map((m) => (m.id === id ? next : m)),
      });
      return next;
    });
  }

  /** Onde é usada uma imagem (rascunho ou publicado). */
  function mediaUsage(id) {
    const where = [];
    for (const d of CONTENT_DOMAINS) {
      for (const kind of ['draft', 'published']) {
        if (mediaRefs(d, cache[d][kind]).includes(id)) where.push(`${d}.${kind}`);
      }
    }
    return where;
  }

  /** Remove do registo e devolve o item (os ficheiros são apagados pelo serviço de imagens). */
  async function removeMedia(id) {
    return withLock(async () => {
      const f = cache.media;
      const item = f.items.find((m) => m.id === id);
      if (!item) throw notFound();
      const usage = mediaUsage(id);
      if (usage.length) {
        throw new HttpError(409, 'A imagem está a ser usada', { usage });
      }
      await writeFile('media', {
        ...f,
        version: f.version + 1,
        items: f.items
          .filter((m) => m.id !== id)
          .map((m) => (m.source === id ? { ...m, source: null } : m)),
      });
      return item;
    });
  }

  // ------------------------------------------------------------------------- Mensagens

  const getMessages = () => cache.messages;

  async function addMessage({ name, email, message, lang }) {
    return withLock(async () => {
      const f = cache.messages;
      if (f.items.length >= MESSAGES_LIMIT) {
        throw new HttpError(429, 'A caixa de mensagens está cheia. Tenta mais tarde.');
      }
      const item = {
        id: randomId(),
        createdAt: now().toISOString(),
        name,
        email,
        message,
        lang,
        read: false,
      };
      await writeFile('messages', { ...f, version: f.version + 1, items: [item, ...f.items] });
      return item;
    });
  }

  async function updateMessage(id, patch) {
    return withLock(async () => {
      const f = cache.messages;
      if (!f.items.some((m) => m.id === id)) throw notFound();
      await writeFile('messages', {
        ...f,
        version: f.version + 1,
        items: f.items.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      });
      return cache.messages.items.find((m) => m.id === id);
    });
  }

  async function deleteMessage(id) {
    return withLock(async () => {
      const f = cache.messages;
      if (!f.items.some((m) => m.id === id)) throw notFound();
      await writeFile('messages', {
        ...f,
        version: f.version + 1,
        items: f.items.filter((m) => m.id !== id),
      });
    });
  }

  return {
    paths,
    withLock,
    init,
    reload,
    getContent,
    getAll,
    saveDraft,
    discardDraft,
    publish,
    dirtyDomains,
    lastUpdates,
    listHistory,
    restoreHistory,
    getMedia,
    addMedia,
    updateMedia,
    removeMedia,
    mediaUsage,
    getMessages,
    addMessage,
    updateMessage,
    deleteMessage,
  };
}
