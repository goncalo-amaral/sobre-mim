/**
 * Copia os tokens partilhados para o tema de login do Keycloak.
 * A cópia fica versionada: é esta pasta que a infra instala no Keycloak.
 * Se o conteúdo mudar, aumenta automaticamente o ?v= de tokens.css em theme.properties.
 *
 *   npm run build:theme
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const themeDir = path.join(root, 'keycloak-theme/sobre-mim/login');
const dest = path.join(themeDir, 'resources/css/tokens.css');
const props = path.join(themeDir, 'theme.properties');
const header =
  '/* Cópia gerada de shared/tokens.css por `npm run build:theme` — não editar aqui. */\n';
const next = header + fs.readFileSync(path.join(root, 'shared/tokens.css'), 'utf8');

const prev = fs.existsSync(dest) ? fs.readFileSync(dest, 'utf8') : '';
if (prev === next) {
  console.log('tokens.css já está atualizado');
} else {
  fs.writeFileSync(dest, next);
  if (prev) {
    const text = fs.readFileSync(props, 'utf8');
    fs.writeFileSync(
      props,
      text.replace(/css\/tokens\.css\?v=(\d+)/, (_m, v) => `css/tokens.css?v=${Number(v) + 1}`),
    );
  }
  console.log('tokens.css copiado' + (prev ? ' e ?v= aumentado' : ''));
}
