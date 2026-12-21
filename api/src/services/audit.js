/**
 * Registo de auditoria das alterações feitas no painel de administração: data/audit/audit.log (JSON por linha),
 * com rotação ao passar de 1 MB (audit.log.1 … audit.log.5). Entra no backup da infra.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

export const AUDIT_MAX_BYTES = 1024 * 1024;
export const AUDIT_KEEP = 5;

/** @param {{ dir: string, maxBytes?: number, keep?: number, now?: () => Date }} opts */
export function createAudit({
  dir,
  maxBytes = AUDIT_MAX_BYTES,
  keep = AUDIT_KEEP,
  now = () => new Date(),
}) {
  const file = path.join(dir, 'audit.log');
  let queue = Promise.resolve();

  async function rotate() {
    let size = 0;
    try {
      size = (await fs.stat(file)).size;
    } catch {
      return;
    }
    if (size < maxBytes) return;
    await fs.rm(`${file}.${keep}`, { force: true });
    for (let i = keep - 1; i >= 1; i--) {
      await fs.rename(`${file}.${i}`, `${file}.${i + 1}`).catch(() => {});
    }
    await fs.rename(file, `${file}.1`);
  }

  /**
   * @param {import('express').Request} req
   * @param {string} action ex.: content.save, publish, media.upload
   * @param {Record<string, unknown>} [details]
   */
  function log(req, action, details = {}) {
    const entry = {
      ts: now().toISOString(),
      action,
      user: req.user?.username ?? null,
      sub: req.user?.sub ?? null,
      ip: req.ip,
      ...details,
    };
    queue = queue
      .then(async () => {
        await rotate();
        await fs.appendFile(file, JSON.stringify(entry) + '\n', { mode: 0o640 });
      })
      .catch((err) => console.error('Erro no registo de auditoria:', err.message));
    return queue;
  }

  /** Últimas entradas (mais recentes primeiro), só do ficheiro atual e do anterior. */
  async function recent(limit = 200) {
    const lines = [];
    for (const f of [file, `${file}.1`]) {
      try {
        lines.push(...(await fs.readFile(f, 'utf8')).trim().split('\n').reverse());
      } catch {
        // ficheiro ainda não existe
      }
      if (lines.length >= limit) break;
    }
    return lines
      .filter(Boolean)
      .slice(0, limit)
      .map((l) => {
        try {
          return JSON.parse(l);
        } catch {
          return null;
        }
      })
      .filter(Boolean);
  }

  return { log, recent, flush: () => queue };
}
