/**
 * Login do painel de administração com o Keycloak (client público, Authorization Code + PKCE S256).
 * Os tokens ficam só em memória; sem iframes (sem silent-check-sso nem check-login-iframe).
 */
import Keycloak from 'keycloak-js';

let kc = null;
let requiredRole = null;

export async function initAuth() {
  const cfg = await fetch('/api/public/config').then((r) => r.json());
  requiredRole = cfg.role;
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

/**
 * Sem o papel exigido, o painel de administração mostra logo "Sem acesso" sem chamar a API (o servidor valida
 * na mesma; assim não se geram 403 em série no log do proxy, que o fail2ban conta).
 */
export const hasRequiredRole = () =>
  !requiredRole || (kc?.tokenParsed?.realm_access?.roles ?? []).includes(requiredRole);

/** Termina a sessão no Keycloak e volta ao login, para entrar com outra conta. */
export const switchAccount = () => kc.logout({ redirectUri: `${location.origin}/admin/` });

export const userInfo = () => ({
  username: kc?.tokenParsed?.preferred_username,
  name: kc?.tokenParsed?.name,
});

export const logout = () => kc.logout({ redirectUri: `${location.origin}/admin/` });
export const accountUrl = () => kc.createAccountUrl();
