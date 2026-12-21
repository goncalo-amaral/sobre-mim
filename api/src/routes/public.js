/** API pública: configuração do login do painel de administração e formulário de contacto. */
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { ContactInputSchema, validate } from '@sm/shared/schema.js';

export const CONTACT_MIN_MS = 3000;
export const CONTACT_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** Rate limit que responde sempre 429 (nunca 403: o fail2ban bloquearia o IP). */
export function limiter({ windowMs, limit, message, keyGenerator }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    ...(keyGenerator ? { keyGenerator } : {}),
    handler: (req, res) => res.status(429).json({ error: message }),
  });
}

/**
 * @param {{ config: any, store: any, now?: () => number, contactLimit?: number }} deps
 */
export function publicRoutes({ config, store, now = Date.now, contactLimit = 5 }) {
  const router = express.Router();

  router.get('/config', (req, res) =>
    res.json({
      url: config.oidc.authUrl,
      realm: config.oidc.realm,
      clientId: config.oidc.clientId,
      role: config.oidc.requiredRole || null,
    }),
  );

  const perIp = limiter({
    windowMs: 15 * 60 * 1000,
    limit: contactLimit,
    message: 'Demasiadas mensagens. Tenta mais tarde.',
  });
  // Limite global, contra spam distribuído por muitos IPs.
  const global = limiter({
    windowMs: 60 * 60 * 1000,
    limit: 60,
    message: 'Demasiadas mensagens. Tenta mais tarde.',
    keyGenerator: () => 'global',
  });

  router.post('/contact', perIp, global, async (req, res) => {
    const checked = validate(ContactInputSchema, req.body);
    if (!checked.success) {
      return res.status(400).json({ error: 'Dados inválidos', details: checked.errors });
    }
    const { website, t, ...msg } = checked.data;
    const age = now() - t;
    // Honeypot preenchido ou formulário enviado depressa demais: finge que correu bem.
    if (website || age < CONTACT_MIN_MS || age > CONTACT_MAX_AGE_MS) {
      return res.status(202).json({ ok: true });
    }
    await store.addMessage(msg);
    res.status(202).json({ ok: true });
  });

  return router;
}
