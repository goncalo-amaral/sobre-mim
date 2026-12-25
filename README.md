# Sobre mim

Site pessoal e CV em <https://goncaloamaral.pt> (PT em `/`, EN em `/en/`), com painel de administração em `/admin`, só para mim.
Não há base de dados: os dados e as imagens ficam em `data/` (JSON + media). Login pelo Keycloak partilhado da VPS.

- `web/`: React + Vite. O site público (`index.html`, `src/public/`) é HTML gerado no servidor com React (sem
  hidratação nem `keycloak-js`): no browser só corre `src/public/enhance.js` (~1,5 KB: tema, menu, scroll spy, animações ao scroll, formulário).
  As páginas regeneram-se ao publicar, no arranque e na primeira visita de cada mês novo ("Presente", rodapé). O painel de administração (`admin.html`, `src/admin/`) usa Mantine 7, `@dnd-kit` e `keycloak-js` (PKCE S256).
- `api/`: Node 24 + Express. Guarda os JSON (escrita atómica, lock, histórico) e valida o JWT com `jose`. Gera o HTML
  público (SSR com o mesmo React), o CV em PDF (`pdfkit`), a imagem de partilha e as imagens WebP (`sharp`).
- `shared/`: schemas `zod` (validação no browser e na API), markdown seguro, textos PT/EN e tokens de design (`tokens.css`).
- `keycloak-theme/sobre-mim/login/`: tema de login (FreeMarker, a partir do `base` 26.8.3, com passkeys).
- `keycloak/realm-test.json`: realm de testes, espelho do realm de produção `pessoal`.
- Contrato com a infra: `/opt/docker/projects/sobre-mim/README.md`. Pedidos à infra: `PEDIDOS.md` (na mesma pasta).

Não há Node.js no servidor: tudo corre em containers.

## Como funciona

- **Rascunho e publicado.** Cada ficheiro de conteúdo (`profile`, `experience`, `education`, `certifications`, `skills`,
  `projects`, `languages`, `settings`) tem `draft` e `published`. O painel de administração edita o rascunho. **Publicar** copia
  os rascunhos para o publicado e gera outra vez o HTML de `/` e `/en/`, os PDF e a imagem Open Graph, em `data/generated/`.
  No arranque, se o build (deploy) ou os dados mudaram, as páginas são geradas outra vez.
- **Concorrência.** Cada gravação envia a `version` do ficheiro. Se outro separador gravou entretanto, a resposta é `409`
  e o painel de administração recarrega os dados.
- **Histórico.** Antes de cada escrita, a versão anterior vai para `data/history/<ficheiro>/` (ficam as últimas 30).
  Em *Histórico* pode-se repor uma versão no rascunho. O mesmo ecrã mostra o registo de auditoria
  (`data/audit/audit.log`, roda a 1 MB e guarda 5 ficheiros).
- **Imagens.** O tipo é verificado pelos *magic bytes* (JPEG, PNG ou WebP, até 10 MB). O EXIF é removido e são
  geradas versões WebP de 320 a 1600 px, com um id novo a cada envio (`/media/<id>-<largura>.webp`, cache longa).
- **CV.** O PDF é gerado com o `pdfkit` em PT e EN, ao publicar. O nome leva um hash
  (`/cv/goncalo-amaral-cv-pt-<hash>.pdf`) e os nomes antigos redirecionam para o atual. Em *Configurações* dá para
  usar um PDF enviado ou ocultar o CV, por língua (sem botão no site e com 404 em `/cv/`).
- **Tema claro/escuro.** Por omissão segue o sistema. A escolha manual fica no cookie `theme` e o servidor põe
  `data-theme` no HTML, por isso não há script inline nem flash. O login do Keycloak segue sempre o sistema.
- **Contacto.** O formulário tem honeypot, tempo mínimo de 3 s e limites de 5 mensagens por IP a cada 15 min e de 60
  por hora no total, sempre com resposta 429. As mensagens ficam em `data/messages.json` (no máximo 1000) e
  leem-se em *Mensagens*.
- **Designs.** Em *Configurações → Aspeto do site* escolhe-se o design do site público: Clássico (o original e o
  valor por omissão), Profissional, Tech, Bento ou Editorial. Fica no rascunho como o resto (pré-visualizar e
  publicar). O HTML leva `data-design`; o CSS de cada um está em `src/public/designs.css` (o Clássico é só o
  `site.css`) e o Bento e o Tech têm um topo próprio (`Hero.jsx`). As **animações ao scroll** (ligadas por omissão)
  são postas pelo `enhance.js`: sem JS ou com «reduzir movimento» nada fica escondido nem animado.
- **Idiomas.** PT sempre principal (em `/`); EN, ES, FR, DE e IT ligam-se e desligam-se em Configurações → Idiomas do site (`settings.languages`, por omissão `["en"]`). Cada idioma ativo tem página (`/en/`, `/es/`, …), CV em PDF, hreflang e entrada no sitemap; os textos fixos estão em `shared/i18n.js`. Um idioma desligado redireciona (302) para `/`. O painel mostra um campo por idioma ativo e quantos textos faltam traduzir.
- **Perfil.** Forma da foto (`photoShape`: do design, redonda, cantos arredondados, quadrada, retrato 4:5) e
  alinhamento do "Sobre mim" (`aboutAlign`, justificado por omissão; também no PDF). A frase curta mantém as mudanças
  de linha. Dados pessoais opcionais (`personal`: data de nascimento mostrada como idade, data ou nada,
  e `fields`: até 20 campos livres com atributo e valor, reordenáveis); com "só a idade" a data nunca sai do servidor
  e as páginas voltam a ser geradas no dia seguinte. Um campo chamado "Nacionalidade" vai também nos dados
  estruturados (JSON-LD).
  Telefone em `settings.social.phone`.
- **Recorte de imagens.** `POST /api/admin/media/:id/crop` (frações 0–1) cria uma imagem nova a partir da maior
  versão guardada (a original fica; as imagens são imutáveis). O recorte guarda a original
  (`source` em `media.json`). No painel: botão Recortar em todos os campos de imagem; num
  recorte, o modal tem também "Repor original".
- **Painel como aplicação (PWA).** `web/public/admin/` tem o manifesto (âmbito `/admin/`), o service worker `sw.js`
  (servido com `no-cache`) e a página `offline.html`. O service worker só guarda os ficheiros do build (`/assets/`, com
  hash) e a página "Sem ligação"; API, imagens, CV e Keycloak passam sempre pela rede. Sem notificações push. Para
  invalidar tudo, mudar `VERSION` no `sw.js`. A CSP do painel tem `worker-src 'self'`; a do site público continua `'none'`.
- **Telemóvel.** Os testes de capturas percorrem todas as páginas do painel em 3 tamanhos e falham se houver scroll
  horizontal. Campos com 16px no telemóvel (o iPhone não aproxima o ecrã), alvos de toque ≥40px em ecrãs táteis, recorte
  em ecrã inteiro e registo de alterações em lista.
- **Logótipos.** Experiência, formação e certificações têm um logótipo opcional (imagem da biblioteca), mostrado num
  quadrado branco ao lado do nome. Os campos `design` e `logo` têm valor por omissão: os ficheiros de `data/`
  anteriores continuam válidos e passam a tê-los na próxima gravação.
- **Desligar o site.** Em *Configurações → Disponibilidade do site* (efeito imediato, sem Publicar; fica no registo de
  auditoria). Desligado, tudo o que não é painel de administração responde **503** com `Retry-After: 3600`, `no-store` e `noindex`
  ("Site temporariamente indisponível"): páginas, `/media`, `/cv`, imagem OG, sitemap, robots e o `POST` do contacto.
  Nunca 403/404, que o fail2ban conta. Continuam o `/admin`, a API do painel de administração, `/api/health` e os ficheiros do build.
  As imagens e os PDF passam quando pedidos por páginas do `/admin` (`Sec-Fetch-Site` + `Referer`), para a
  pré-visualização funcionar. Os ficheiros já em cache nos browsers ou na Cloudflare podem durar até 4 h. O estado
  fica em `data/site-status.json` (sem ficheiro = ligado; fora do `.zip` de backup).
- **Segurança.** CSP sem `unsafe-inline` nos scripts. A CSP do site público não fala com o Keycloak; a do painel de administração
  tem `connect-src` para `https://auth.goncaloamaral.pt`. Tem ainda `frame-ancestors 'none'`, `nosniff`,
  `Referrer-Policy` e `Permissions-Policy`. O HSTS é posto pelo NPM, não pela app. Não há CORS (uma só origem) e
  `trust proxy` é 1.

## Testes

```sh
# Lint + testes unitários e de API (Vitest), dentro da imagem de build; limpa a stack no fim
scripts/test-api.sh

# E2E: app (Dockerfile de produção) + Keycloak 26.8.4 de testes + Playwright (Chromium, Firefox e WebKit em
# telemóvel, tablet e computador) + Lighthouse (telemóvel e computador, ≥ 90 em todas as categorias).
# Sem portas publicadas; limpa no fim (down -v).
scripts/test-e2e.sh
scripts/test-e2e.sh --project=public-webkit-mobile     # só um projeto do Playwright
scripts/test-e2e.sh lighthouse                         # só o Lighthouse
```

- Capturas de ecrã: `e2e/screenshots/` (site PT/EN, telemóvel/computador, claro/escuro; painel de administração; login).
- Relatórios do Lighthouse: `e2e/lighthouse/*.html` (mediana de 5 corridas, depois de uma de aquecimento). Usa
  throttling real (`devtools`, CPU 4×): o simulado conta como bloqueio ~1 s de trabalho interno do Chrome que, neste
  servidor partilhado, não é da página (`LH_THROTTLING=simulate scripts/test-e2e.sh lighthouse` para comparar). Depois
  de cada deploy, confirmar no PageSpeed Insights com o site real.
- O build da imagem (`Dockerfile`) também corre o lint, o build e os testes: se algum falhar, a imagem não é criada.

Para instalar dependências ou formatar o código sem Node no servidor:

```sh
docker run --rm -u 1000:1000 -e HOME=/tmp -v "$PWD":/app -w /app node:24.24.0-alpine3.25 npm install
docker run --rm -u 1000:1000 -e HOME=/tmp -v "$PWD":/app -w /app node:24.24.0-alpine3.25 npm run format
```

## Deploy em produção (VPS)

O primeiro deploy é pedido à infra no `PEDIDOS.md`. Os seguintes fazem-se na pasta da app:

```sh
sudo -u goncalo.amaral cp -a data data.bak-$(date +%F)   # cópia antes do deploy
docker compose up -d --build                                # projeto "sobre-mim"
docker compose ps                                           # deve ficar "healthy"
```

- Corre num só container (`sobre-mim-app`, 172.20.5.20 / fd4d:6169:6c63:20::5:20, porta 3000) na `internal_net`, sem
  portas publicadas. O NPM encaminha `goncaloamaral.pt` para `sobre-mim-app:3000`, e a Cloudflare redireciona o `www`.
- O container corre como uid 1000, com filesystem só de leitura, `/tmp` em tmpfs e sem capacidades.
- A configuração está no `.env` (600, fora do git; modelo em `.env.example`). Para validar: `docker compose config -q`.

  | Variável | Produção |
  |---|---|
  | `PORT` | `3000` |
  | `DATA_DIR` | `/app/data` |
  | `OIDC_ISSUER_URL` | `https://auth.goncaloamaral.pt/realms/pessoal` |
  | `OIDC_JWKS_URI` | `http://keycloak:8080/realms/pessoal/protocol/openid-connect/certs` |
  | `OIDC_CLIENT_ID` | `sobre-mim-web` |
  | `OIDC_REQUIRED_ROLE` | `sobre-mim` |
  | `ALLOWED_SUB` | opcional: o `sub` do meu utilizador no realm |
  | `TRUST_PROXY` | `1` |
  | `APP_ORIGIN` | `https://goncaloamaral.pt` |

- Depois do deploy, confirmar que o `robots.txt` servido é o da app (a Cloudflare pode acrescentar regras).

## Keycloak: realm partilhado `pessoal`

O realm é da infra (base em `/opt/docker/auth/realms/realm-pessoal.json`) e é partilhado com as Finanças Pessoais e o
Plano Alimentar: um só utilizador e uma só passkey. **Qualquer alteração ao realm é pedida no `PEDIDOS.md`**: o contrato
não deixa a app mudá-lo, mesmo pela consola. Configuração de que a app precisa:

- Client **`sobre-mim-web`**:
  - público, só *Standard flow*, *PKCE method* `S256`;
  - *Valid redirect URIs* e *Valid post logout redirect URIs* `https://goncaloamaral.pt/admin/*`;
  - *Web origins* `https://goncaloamaral.pt`, *Root URL* `https://goncaloamaral.pt`, *Home URL* `/admin/`;
  - *Login theme* `sobre-mim` (atributo `login_theme` no client);
  - *Full scope allowed* desligado, só com o papel `sobre-mim` atribuído (o token não leva papéis de outras apps).
- Papel de realm **`sobre-mim`**, atribuído ao meu utilizador. A API responde 403 sem ele e 401 sem token válido.
- Issuer `https://auth.goncaloamaral.pt/realms/pessoal`. O JWKS é lido pela rede interna.
- Sem iframes (sem *silent-check-sso* nem *check-login-iframe*): login por redirect, tokens só em memória.
- Passkeys: depois de entrar, menu da conta → *Gerir conta (passkeys)*.

O realm de testes (`keycloak/realm-test.json`) espelha o de produção, só com o client desta app e dois
utilizadores de teste. Se a infra mudar o `realm-pessoal.json`, atualizar o de testes.

## Tema de login do Keycloak

Os tokens são definidos uma só vez, em `shared/tokens.css`. Para os copiar para o tema (o `?v=` do `tokens.css` aumenta sozinho):

```sh
docker run --rm -u 1000:1000 -v "$PWD":/app -w /app node:24.24.0-alpine3.25 npm run build:theme
```

- **Ao mudar `login.css`, a fonte ou as imagens, aumentar à mão o `?v=`** (em `theme.properties` ou em `template.ftl`).
- Os scripts de WebAuthn, os campos escondidos e os nomes dos formulários são os do `base` 26.8.3. Só o markup visual
  e as classes mudam.
- O logótipo (monograma) e os ícones do site são gerados por `scripts/generate-icons.mjs`.
- A instalação em produção é pedida à infra no `PEDIDOS.md` ("instalar/atualizar o tema sobre-mim"). Nos testes, o
  tema é montado diretamente no Keycloak, sem cache.

## Backups e dados

- `data/` entra no backup noturno da infra (restic às 04:00, todo o `/opt`). Tem os JSON, `media/`, `generated/`
  (regenerável), `history/` e `audit/`.
- **Exportar/importar** (*Backup* no painel de administração): um `.zip` com todos os JSON e as imagens, descarregado e nunca
  guardado em `data/`. A importação valida tudo antes (nomes, tamanhos, schemas, imagens e referências), guarda o
  estado atual em `data/history/pre-import/` (os últimos 3) e só depois substitui os dados. Máximo de 90 MB (a
  Cloudflare corta a 100 MB).
- O seed (`api/seed/`) só é usado quando um ficheiro ainda não existe em `data/`.
- Antes de qualquer mudança ao formato dos dados: `sudo -u goncalo.amaral cp -a data data.bak-$(date +%F)`.
