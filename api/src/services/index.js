/** Liga os serviços (páginas, CV, imagem OG, auditoria, backup) ao store. */
import { createSite } from './site.js';
import { createCv } from './cv.js';
import { createOg } from './og.js';
import { createAudit } from './audit.js';
import { createBackup } from './backup.js';
import { createStatus } from './status.js';

/**
 * @param {{ config: any, store: any, renderer?: any }} deps
 */
export function createServices({ config, store, renderer }) {
  const cv = createCv({ store, appOrigin: config.appOrigin });
  const og = createOg({ store });
  const site = createSite({
    store,
    appOrigin: config.appOrigin,
    clientDir: config.clientDir,
    ssrEntry: config.ssrEntry,
    renderer,
    extras: async (model) => ({ cv: await cv.build(model), og: await og.build(model) }),
  });
  return {
    site,
    cv,
    audit: createAudit({ dir: store.paths.audit }),
    backup: createBackup({ store }),
    status: createStatus({ store }),
  };
}
