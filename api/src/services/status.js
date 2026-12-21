/**
 * Disponibilidade do site público: com o site desligado, as páginas, os media, o CV, a imagem OG, o
 * sitemap, o robots e o formulário respondem 503 (temporário; nunca 403/404, que o fail2ban conta).
 * O painel de administração, a API do painel de administração e o /api/health continuam a funcionar.
 */
import path from 'node:path';
import { SiteStatusSchema, SiteStatusUpdateSchema, validate } from '@sm/shared/schema.js';
import { exists, readJson, writeJsonAtomic } from '../lib/atomic.js';
import { ValidationError, VersionConflictError } from '../lib/errors.js';

const DEFAULT = { schemaVersion: 1, version: 0, online: true, changedAt: null };

/** @param {{ store: any, now?: () => Date }} deps */
export function createStatus({ store, now = () => new Date() }) {
  const file = path.join(store.paths.root, 'site-status.json');
  let current = { ...DEFAULT };

  async function load() {
    if (!(await exists(file))) return (current = { ...DEFAULT });
    const checked = validate(SiteStatusSchema, await readJson(file).catch(() => null));
    // Ficheiro estragado: não esconder o site por isso (fica ligado, como sem ficheiro).
    current = checked.success ? checked.data : { ...DEFAULT };
    if (!checked.success)
      console.error('[status] site-status.json inválido; a assumir site ligado');
    return current;
  }

  const get = () => current;
  const isOnline = () => current.online;

  async function set(body) {
    const checked = validate(SiteStatusUpdateSchema, body);
    if (!checked.success) throw new ValidationError(checked.errors);
    return store.withLock(async () => {
      if (checked.data.version !== current.version) {
        throw new VersionConflictError(current.version);
      }
      if (checked.data.online === current.online) return current;
      const next = {
        schemaVersion: 1,
        version: current.version + 1,
        online: checked.data.online,
        changedAt: now().toISOString(),
      };
      await writeJsonAtomic(file, next);
      current = next;
      return current;
    });
  }

  return { load, get, isOnline, set };
}
