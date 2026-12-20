/** Configuração da API, lida só de variáveis de ambiente (.env). */
import path from 'node:path';

const here = import.meta.dirname;

function required(env, name) {
  const value = env[name];
  if (!value) throw new Error(`Falta a variável de ambiente ${name}`);
  return value;
}

/**
 * @param {NodeJS.ProcessEnv} env
 */
export function loadConfig(env = process.env) {
  const issuer = required(env, 'OIDC_ISSUER_URL').replace(/\/$/, '');
  const match = issuer.match(/^(https?:\/\/.+)\/realms\/([^/]+)$/);
  if (!match) throw new Error('OIDC_ISSUER_URL deve ter a forma <url>/realms/<realm>');

  const webDist = path.join(here, '../../web/dist');
  return {
    port: Number(env.PORT || 3000),
    dataDir: path.resolve(env.DATA_DIR || path.join(here, '../../data')),
    seedDir: path.join(here, '../seed'),
    webDist,
    clientDir: path.join(webDist, 'client'),
    ssrEntry: path.join(webDist, 'server/entry-server.js'),
    oidc: {
      issuer,
      authUrl: match[1],
      realm: match[2],
      jwksUri: env.OIDC_JWKS_URI || `${issuer}/protocol/openid-connect/certs`,
      clientId: required(env, 'OIDC_CLIENT_ID'),
      requiredRole: env.OIDC_REQUIRED_ROLE || '',
      allowedSub: (env.ALLOWED_SUB || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    },
    trustProxy: parseTrustProxy(env.TRUST_PROXY ?? '1'),
    appOrigin: required(env, 'APP_ORIGIN').replace(/\/$/, ''),
  };
}

function parseTrustProxy(value) {
  if (value === 'true') return true;
  if (value === 'false' || value === '') return false;
  return /^\d+$/.test(value) ? Number(value) : value;
}
