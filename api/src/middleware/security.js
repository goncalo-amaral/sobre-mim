/**
 * Cabeçalhos de segurança (Helmet). O HSTS é posto pelo NPM da VPS: a app nunca o envia.
 * Duas CSP: a do site público (não fala com o Keycloak, sem estilos inline) e a do painel de administração.
 */
import helmet from 'helmet';

const common = {
  defaultSrc: ["'self'"],
  scriptSrc: ["'self'"],
  imgSrc: ["'self'", 'data:'],
  fontSrc: ["'self'"],
  objectSrc: ["'none'"],
  baseUri: ["'self'"],
  frameAncestors: ["'none'"],
  manifestSrc: ["'self'"],
  workerSrc: ["'none'"],
};

/** @param {{ appOrigin: string, authOrigin: string }} opts */
export function securityHeaders({ appOrigin, authOrigin }) {
  const https = appOrigin.startsWith('https://');
  const upgrade = https ? { upgradeInsecureRequests: [] } : {};
  const base = {
    strictTransportSecurity: false,
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    xFrameOptions: { action: 'deny' },
  };

  const publicCsp = helmet({
    ...base,
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        ...common,
        styleSrc: ["'self'"],
        connectSrc: ["'self'"],
        frameSrc: ["'none'"],
        formAction: ["'self'"],
        ...upgrade,
      },
    },
  });

  const adminCsp = helmet({
    ...base,
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        ...common,
        // O Mantine põe estilos em runtime (atributos style e <style>); os scripts continuam só 'self'.
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'", authOrigin],
        // Service worker do painel (PWA): só o /admin/sw.js da própria origem.
        workerSrc: ["'self'"],
        // Sem iframes: o login é por redirect (sem silent-check-sso nem check-login-iframe).
        frameSrc: ["'none'"],
        formAction: ["'self'", authOrigin],
        ...upgrade,
      },
    },
  });

  const permissions = (req, res, next) => {
    res.set(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=(), browsing-topics=()',
    );
    next();
  };

  return function security(req, res, next) {
    const isAdmin = req.path === '/admin' || req.path.startsWith('/admin/');
    permissions(req, res, () => (isAdmin ? adminCsp : publicCsp)(req, res, next));
  };
}
