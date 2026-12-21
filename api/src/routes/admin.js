/** API do painel de administração: tudo exige o token do Keycloak com o papel sobre-mim (ver middleware/auth.js). */
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import express from 'express';
import multer from 'multer';
import {
  ContentUpdateSchema,
  MediaUpdateSchema,
  MediaCropSchema,
  MessageUpdateSchema,
  CONTENT_DOMAINS,
  LANGS,
  validate,
} from '@sm/shared/schema.js';
import { HttpError, ValidationError, notFound } from '../lib/errors.js';
import { exists } from '../lib/atomic.js';
import { randomId } from '../lib/ids.js';
import { IMAGE_MAX_BYTES, cropImage, deleteImageFiles, processImage } from '../services/images.js';
import { IMPORT_MAX_BYTES } from '../services/backup.js';

export const CV_MAX_BYTES = 10 * 1024 * 1024;
const ID_RE = /^[a-f0-9]{16}$/;

const check = (schema, value) => {
  const r = validate(schema, value);
  if (!r.success) throw new ValidationError(r.errors);
  return r.data;
};

/**
 * @param {{ store: any, site: any, audit: any, backup: any, cv: any, requireAuth: any }} deps
 */
export function adminRoutes({ store, site, audit, backup, cv, status, requireAuth }) {
  const router = express.Router();
  router.use(requireAuth);

  const uploadImage = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: IMAGE_MAX_BYTES, files: 1, fields: 5, parts: 6 },
  }).single('file');
  const uploadPdf = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: CV_MAX_BYTES, files: 1, fields: 5, parts: 6 },
  }).single('file');
  const uploadZip = multer({
    storage: multer.diskStorage({ destination: os.tmpdir() }),
    limits: { fileSize: IMPORT_MAX_BYTES, files: 1, fields: 5, parts: 6 },
  }).single('file');

  router.get('/me', (req, res) => res.json(req.user));

  router.get('/dashboard', (req, res) => {
    const messages = store.getMessages().items;
    res.json({
      ...store.lastUpdates(),
      dirty: store.dirtyDomains(),
      messages: { total: messages.length, unread: messages.filter((m) => !m.read).length },
      media: store.getMedia().items.length,
      generatedAt: site.state()?.generatedAt ?? null,
      siteOnline: status.isOnline(),
    });
  });

  // --------------------------------------------------------------------- Conteúdo

  router.get('/content', (req, res) => {
    const versions = Object.fromEntries(
      CONTENT_DOMAINS.map((d) => [d, store.getContent(d).version]),
    );
    res.json({
      versions,
      draft: store.getAll('draft'),
      published: store.getAll('published'),
      dirty: store.dirtyDomains(),
      media: store.getMedia().items,
      siteStatus: status.get(),
    });
  });

  // --------------------------------------------------------------------- Disponibilidade do site

  router.get('/site-status', (req, res) => res.json(status.get()));

  router.put('/site-status', async (req, res) => {
    const before = status.get().online;
    const out = await status.set(req.body);
    if (out.online !== before) audit.log(req, out.online ? 'site.online' : 'site.offline', {});
    res.json(out);
  });

  router.get('/content/:domain', (req, res) => res.json(store.getContent(req.params.domain)));

  router.put('/content/:domain', async (req, res) => {
    const { version, draft } = check(ContentUpdateSchema, req.body);
    if (req.params.domain === 'settings') await assertCvFiles(draft);
    const out = await store.saveDraft(req.params.domain, version, draft);
    audit.log(req, 'content.save', { domain: req.params.domain, version: out.version });
    res.json(out);
  });

  router.post('/content/:domain/discard', async (req, res) => {
    const { version } = check(ContentUpdateSchema.pick({ version: true }), req.body);
    const out = await store.discardDraft(req.params.domain, version);
    audit.log(req, 'content.discard', { domain: req.params.domain });
    res.json(out);
  });

  router.post('/publish', async (req, res) => {
    const changed = await store.publish();
    const state = await site.generate();
    await cv.cleanup();
    audit.log(req, 'publish', { domains: changed });
    res.json({ changed, generatedAt: state.generatedAt, ...store.lastUpdates() });
  });

  router.get('/history/:name', async (req, res) =>
    res.json(await store.listHistory(req.params.name)),
  );

  router.post('/history/:domain/:id/restore', async (req, res) => {
    const { version } = check(ContentUpdateSchema.pick({ version: true }), req.body);
    const out = await store.restoreHistory(req.params.domain, req.params.id, version);
    audit.log(req, 'history.restore', { domain: req.params.domain, id: req.params.id });
    res.json(out);
  });

  // --------------------------------------------------------------------- Media

  router.get('/media', (req, res) => {
    res.json(store.getMedia().items.map((m) => ({ ...m, usage: store.mediaUsage(m.id) })));
  });

  router.post('/media', uploadImage, async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Falta o ficheiro');
    const item = await processImage(req.file.buffer, req.file.originalname, store.paths.media);
    try {
      await store.addMedia(item);
    } catch (err) {
      await deleteImageFiles(item, store.paths.media);
      throw err;
    }
    audit.log(req, 'media.upload', { id: item.id, name: item.originalName });
    res.status(201).json({ ...item, usage: [] });
  });

  router.post('/media/:id/crop', async (req, res) => {
    if (!ID_RE.test(req.params.id)) throw notFound();
    const crop = check(MediaCropSchema, req.body);
    const source = store.getMedia().items.find((m) => m.id === req.params.id);
    if (!source) throw notFound();
    const item = await cropImage(source, crop, store.paths.media);
    try {
      await store.addMedia(item);
    } catch (err) {
      await deleteImageFiles(item, store.paths.media);
      throw err;
    }
    audit.log(req, 'media.crop', { id: item.id, from: source.id });
    res.status(201).json({ ...item, usage: [] });
  });

  router.patch('/media/:id', async (req, res) => {
    if (!ID_RE.test(req.params.id)) throw notFound();
    const patch = check(MediaUpdateSchema, req.body);
    const item = await store.updateMedia(req.params.id, patch);
    audit.log(req, 'media.update', { id: item.id });
    res.json({ ...item, usage: store.mediaUsage(item.id) });
  });

  router.delete('/media/:id', async (req, res) => {
    if (!ID_RE.test(req.params.id)) throw notFound();
    const item = await store.removeMedia(req.params.id);
    await deleteImageFiles(item, store.paths.media);
    audit.log(req, 'media.delete', { id: item.id });
    res.status(204).end();
  });

  // --------------------------------------------------------------------- CV em PDF enviado

  async function assertCvFiles(draft) {
    for (const lang of LANGS) {
      const file = draft?.cv?.[lang]?.file;
      if (typeof file === 'string' && /^cv-(pt|en)-[a-f0-9]{16}\.pdf$/.test(file)) {
        if (!(await exists(path.join(store.paths.media, file)))) {
          throw new ValidationError([{ path: `cv.${lang}.file`, message: 'PDF inexistente' }]);
        }
      }
    }
  }

  /** Guarda o PDF e devolve o nome; o painel de administração põe-no nas configurações (rascunho). */
  router.post('/cv/:lang', uploadPdf, async (req, res) => {
    const { lang } = req.params;
    if (!LANGS.includes(lang)) throw notFound();
    if (!req.file?.buffer?.length) throw new HttpError(400, 'Falta o ficheiro');
    if (req.file.buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
      throw new HttpError(415, 'O ficheiro não é um PDF');
    }
    const file = `cv-${lang}-${randomId()}.pdf`;
    await fs.writeFile(path.join(store.paths.media, file), req.file.buffer, { mode: 0o640 });
    audit.log(req, 'cv.upload', { lang, file });
    res.status(201).json({ file });
  });

  // --------------------------------------------------------------------- Mensagens

  router.get('/messages', (req, res) => res.json(store.getMessages().items));

  router.patch('/messages/:id', async (req, res) => {
    if (!ID_RE.test(req.params.id)) throw notFound();
    const patch = check(MessageUpdateSchema, req.body);
    const item = await store.updateMessage(req.params.id, patch);
    audit.log(req, 'message.update', { id: item.id, read: item.read });
    res.json(item);
  });

  router.delete('/messages/:id', async (req, res) => {
    if (!ID_RE.test(req.params.id)) throw notFound();
    await store.deleteMessage(req.params.id);
    audit.log(req, 'message.delete', { id: req.params.id });
    res.status(204).end();
  });

  // --------------------------------------------------------------------- Backup

  router.get('/backup/export', async (req, res) => {
    const name = `sobre-mim-${new Date().toISOString().slice(0, 10)}.zip`;
    res.set('Content-Type', 'application/zip');
    res.set('Content-Disposition', `attachment; filename="${name}"`);
    audit.log(req, 'backup.export');
    await backup.exportTo(res);
  });

  router.post('/backup/import', uploadZip, async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Falta o ficheiro');
    try {
      const summary = await backup.importFrom(req.file.path);
      await site.generate();
      audit.log(req, 'backup.import', summary);
      res.json(summary);
    } finally {
      await fs.rm(req.file.path, { force: true });
    }
  });

  router.get('/audit', async (req, res) => res.json(await audit.recent(200)));

  return router;
}
