/** Ambiente de teste da API: dados numa pasta temporária e JWT assinados por uma chave local. */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { SignJWT, exportJWK, generateKeyPair, createLocalJWKSet } from 'jose';
import { createStore } from '../src/store/store.js';
import { createServices } from '../src/services/index.js';
import { createApp } from '../src/app.js';

export const ISSUER = 'https://auth.example.test/realms/pessoal';
export const CLIENT = 'sobre-mim-web';
export const ROLE = 'sobre-mim';

const { publicKey, privateKey } = await generateKeyPair('RS256');
const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
export const keySet = createLocalJWKSet({ keys: [jwk] });

/** Token válido por omissão; `claims` muda/acrescenta campos, `opts` muda o resto. */
export async function token(claims = {}, opts = {}) {
  const key = opts.key ?? privateKey;
  return new SignJWT({
    typ: 'Bearer',
    azp: CLIENT,
    preferred_username: 'goncalo',
    realm_access: { roles: [ROLE] },
    ...claims,
  })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer(opts.issuer ?? ISSUER)
    .setSubject(opts.sub ?? 'user-1')
    .setIssuedAt()
    .setExpirationTime(opts.exp ?? '5m')
    .sign(key);
}

export const seedDir = path.resolve(import.meta.dirname, '../seed');

/** Cria uma app completa sobre uma pasta de dados temporária. */
export async function setup(overrides = {}) {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'sm-test-'));
  const config = {
    port: 0,
    dataDir,
    seedDir,
    clientDir: path.join(dataDir, 'no-build'),
    ssrEntry: path.join(dataDir, 'no-build/entry.js'),
    oidc: {
      issuer: ISSUER,
      authUrl: 'https://auth.example.test',
      realm: 'pessoal',
      jwksUri: 'http://unused',
      clientId: CLIENT,
      requiredRole: ROLE,
      allowedSub: overrides.allowedSub ?? [],
    },
    trustProxy: 1,
    appOrigin: 'https://goncaloamaral.pt',
  };
  const store = createStore({ dataDir, seedDir, historyLimit: overrides.historyLimit ?? 30 });
  await store.init();
  const services = createServices({ config, store });
  await services.site.ensure();
  await services.status.load();
  const app = createApp({
    config,
    store,
    ...services,
    keySet,
    log: false,
    contactLimit: overrides.contactLimit ?? 5,
    now: overrides.now,
  });
  const cleanup = () => fs.rm(dataDir, { recursive: true, force: true });
  return { app, store, config, dataDir, cleanup, ...services };
}

export const auth = async (claims, opts) => ({
  Authorization: `Bearer ${await token(claims, opts)}`,
});
