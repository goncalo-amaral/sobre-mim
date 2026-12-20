/**
 * Login do back-office com o Keycloak (client público, Authorization Code + PKCE S256).
 * Os tokens ficam só em memória; sem iframes (sem silent-check-sso nem check-login-iframe).
 */
import Keycloak from 'keycloak-js';

let kc = null;

export async function initAuth() {
  const cfg = await fetch('/api/public/config').then((r) => r.json());
  kc = new Keycloak({ url: cfg.url, realm: cfg.realm, clientId: cfg.clientId });
  await kc.init({
    onLoad: 'login-required',
    pkceMethod: 'S256',
    checkLoginIframe: false,
    responseMode: 'query',
    scope: 'openid',
  });
  return kc;
}

/** Token válido (renova se faltar menos de 30 s). */
export async function getToken() {
  try {
    await kc.updateToken(30);
  } catch {
    await kc.login();
  }
  return kc.token;
}

export const userInfo = () => ({
  username: kc?.tokenParsed?.preferred_username,
  name: kc?.tokenParsed?.name,
});

export const logout = () => kc.logout({ redirectUri: `${location.origin}/admin/` });
export const accountUrl = () => kc.createAccountUrl();
