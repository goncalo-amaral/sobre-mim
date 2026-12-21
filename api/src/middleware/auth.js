/**
 * Validação do access token (JWT) do Keycloak em toda a API do painel de administração:
 * assinatura (JWKS pela rede interna), issuer público, azp/aud = client, expiração,
 * papel de realm e, opcionalmente, o sub do utilizador (ALLOWED_SUB).
 */
import { createRemoteJWKSet, jwtVerify } from 'jose';

/**
 * @param {{ issuer:string, jwksUri:string, clientId:string, requiredRole:string, allowedSub:string[] }} oidc
 * @param {Parameters<typeof jwtVerify>[1]} [keySet] para os testes; por omissão o JWKS remoto
 */
export function createAuth(oidc, keySet) {
  const jwks = keySet ?? createRemoteJWKSet(new URL(oidc.jwksUri), { cacheMaxAge: 10 * 60 * 1000 });

  return async function requireAuth(req, res, next) {
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) return res.status(401).json({ error: 'Sem sessão' });

    let payload;
    try {
      ({ payload } = await jwtVerify(token, jwks, {
        issuer: oidc.issuer,
        algorithms: ['RS256', 'ES256', 'PS256'],
        clockTolerance: 30,
        requiredClaims: ['exp', 'sub'],
      }));
    } catch {
      return res.status(401).json({ error: 'Sessão inválida ou expirada' });
    }

    const aud = Array.isArray(payload.aud) ? payload.aud : payload.aud ? [payload.aud] : [];
    if (payload.azp !== oidc.clientId && !aud.includes(oidc.clientId)) {
      return res.status(401).json({ error: 'Token de outro cliente' });
    }
    if (payload.typ && payload.typ !== 'Bearer') {
      return res.status(401).json({ error: 'Tipo de token inválido' });
    }

    const roles = payload.realm_access?.roles ?? [];
    if (oidc.requiredRole && !roles.includes(oidc.requiredRole)) {
      return res.status(403).json({ error: 'Sem acesso ao painel de administração' });
    }
    if (oidc.allowedSub.length && !oidc.allowedSub.includes(payload.sub)) {
      return res.status(403).json({ error: 'Sem acesso ao painel de administração' });
    }

    req.user = { sub: payload.sub, username: payload.preferred_username, name: payload.name };
    next();
  };
}
