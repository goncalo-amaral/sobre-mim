# Prompt — App "Sobre mim" (site pessoal / CV com back-office)

## Contexto

Quero uma aplicação web pessoal com duas partes:

1. **Site público** em `https://goncaloamaral.pt`: página "Sobre mim" e CV online, acessível sem autenticação.
2. **Back-office** em `/admin`: área privada, só para mim, onde giro todo o conteúdo do site público sem mexer no código.

A app vai correr na minha VPS, ao lado de outras apps, e usa a infraestrutura que já lá existe (reverse proxy, HTTPS,
Cloudflare, Keycloak, backups). Não cries essas peças de raiz: integra-te com elas. Mantém o código simples e legível,
sem over-engineering.

## Regras do projeto (obrigatório)

- Antes de fazeres qualquer coisa, lê **todos** os ficheiros `.md` com regras que estejam nesta pasta e nas subpastas
  (por exemplo `CLAUDE.md`, `AGENTS.md`, `README.md`, `rules/*.md`, `docs/*.md`).
- Lê também o **contrato com a infraestrutura**: `/opt/docker/projects/sobre-mim/README.md`. Diz que container, IP, porta,
  rede, domínio, realm do Keycloak, cabeçalhos, limites e backups a app usa, e o que podes fazer sozinho ou tens de pedir.
- Segue essas regras em tudo: estrutura, convenções de código, nomes, commits, segurança, testes, documentação e forma de trabalhar.
- Se uma regra desses ficheiros (ou do contrato) entrar em conflito com este prompt, **as regras prevalecem**. Diz-me qual
  foi o conflito e como o resolveste.
- Tudo o que mexa na infraestrutura (rede, IPs, proxy, DNS, Cloudflare, certificados, Keycloak, tema instalado, backups,
  cron, firewall) **não é feito por ti**: escreves um pedido no fim de `/opt/docker/projects/sobre-mim/PEDIDOS.md` (modelo
  no ficheiro) e eu trato dele com o Claude Infra.
- No plano de implementação, indica que ficheiros de regras leste e resume em poucas linhas as regras que se aplicam a este projeto.

## Stack (obrigatória, a mesma das minhas outras apps)

- **JavaScript puro** (ES modules), sem TypeScript. JSDoc quando for útil para documentar tipos.
- **Frontend:** React + Vite.
- **Backend:** Node.js (LTS, versão fixa, ex.: `node:24-alpine`) + Express.
- **Sem base de dados:** dados em ficheiros JSON e media em `data/` (bind mount de produção, ver "Docker").
- **Autenticação:** o **Keycloak partilhado da VPS** (`https://auth.goncaloamaral.pt`, versão 26.8.3), realm **`pessoal`**
  (o mesmo das Finanças Pessoais e do Plano Alimentar: um só utilizador e uma só passkey), client público **`sobre-mim-web`**
  (Authorization Code + PKCE S256), papel de realm **`sobre-mim`**. Só o back-office é protegido; o site público não carrega
  o `keycloak-js`. As passkeys já estão ativas no realm.
- **Tema de login próprio** (`sobre-mim`), feito à mão com FreeMarker e CSS a partir do tema `base` do Keycloak **26.8.3**.
  Sem Keycloakify.
- **Temas claro e escuro** em toda a app (site, back-office e login), com deteção da preferência do sistema e escolha
  manual guardada (o login do Keycloak segue sempre o sistema).
- **Tudo em Docker**, mas **sem Keycloak, PostgreSQL nem reverse proxy próprios em produção** (ver "Docker").
- Estrutura de pastas sugerida: `web/` (React), `api/` (Express), `shared/` (schemas `zod`, tokens de design),
  `keycloak-theme/sobre-mim/` (tema de login).

## Site público: secções

- **Hero:** nome, título profissional, uma frase curta, foto e links (LinkedIn, GitHub, email)
- **Sobre mim:** texto em formato rico (markdown)
- **Experiência profissional:** cronologia com entidade, cargo, datas, descrição e tecnologias
- **Formação académica**
- **Certificações:** nome, entidade, data, validade e link de verificação
- **Competências:** agrupadas por categoria (ex.: Sistemas, Cibersegurança, Cloud, Desenvolvimento), com nível opcional
- **Projetos:** título, descrição, imagem, tecnologias e links
- **Idiomas**
- **Contacto:** formulário com proteção anti-spam (honeypot + rate limiting, sem serviços de terceiros). As mensagens ficam
  guardadas em `data/` para eu as ler no back-office. Sem envio de e-mail (se mais tarde quiser um aviso por e-mail, é um
  pedido à infra).
- **Exportar o CV em PDF**, gerado a partir dos mesmos dados, **com uma biblioteca JS** (ex.: `pdfkit` ou
  `@react-pdf/renderer`). **Sem Chromium/Puppeteer em produção** (a VPS é partilhada e tem pouca RAM livre). Gera o PDF ao
  publicar (ou na primeira vez que for pedido) e guarda-o em `data/`, em PT e EN.
- **Bilingue PT/EN**, com seletor de idioma e todos os conteúdos editáveis nas duas línguas. URLs próprios por idioma
  (ex.: `/` e `/en/`), com `hreflang` e `lang` corretos.
- Cada secção pode ser mostrada ou ocultada, e reordenada, a partir do back-office.

### Requisitos da UI pública

- Design limpo, moderno e profissional: tipografia cuidada, bom espaçamento e animações subtis (respeitando `prefers-reduced-motion`).
- **Otimizado para desktop e para mobile, com a mesma prioridade:**
  - Desktop: aproveitar o ecrã largo (layouts em colunas, navegação fixa ou lateral com scroll spy, hover states e uma
    largura máxima confortável para leitura).
  - Mobile: coluna única, navegação compacta, alvos de toque com pelo menos 44px, sem scroll horizontal e com texto legível sem zoom.
  - Breakpoints pensados para mobile, tablet, portátil e ecrãs grandes.
  - Testes automáticos com os motores do Playwright (Chromium, Firefox e WebKit) em tamanhos de telemóvel, tablet e
    computador. Eu confirmo depois em Chrome, Edge, Safari, iOS e Android reais, em produção.
- Favicon e ícones para quando o site é adicionado ao ecrã inicial (só meta tags e `apple-touch-icon`, **sem PWA nem
  service worker**). Todos os ficheiros referidos têm de existir (`favicon.ico` incluído): o fail2ban bloqueia IPs com
  muitos 404.
- Acessibilidade WCAG 2.1 AA (contraste, navegação por teclado, ARIA, textos alternativos).
- **SEO:** o conteúdo público tem de ser indexável. Como o conteúdo muda no back-office, a pré-renderização **não pode ser
  só no build**: gera o HTML no servidor (SSR) ou volta a gerá-lo a cada publicação (guardado em `data/`). Meta tags,
  cartões Open Graph e Twitter (imagem gerada ou escolhida no back-office), `sitemap.xml`, `robots.txt`, `canonical`
  para `https://goncaloamaral.pt` e dados estruturados JSON-LD (`Person`).
- Performance: imagens otimizadas (WebP, tamanhos responsivos, lazy loading). O objetivo é Lighthouse ≥ 90 em todas as
  categorias, tanto no perfil mobile como no desktop, medido com o Lighthouse dentro da stack de testes.

## Back-office

- Acesso em `/admin`, protegido pelo Keycloak, para um único utilizador (eu), validado pelo papel `sobre-mim`.
- Pensado sobretudo para desktop, mas tem de dar para fazer pequenas edições no telemóvel.
- Dashboard simples com a data da última atualização e as mensagens de contacto por ler.
- CRUD para todas as secções acima, com:
  - Formulários com validação no frontend e no backend (schemas `zod` partilhados).
  - Editor markdown com pré-visualização.
  - Reordenação por drag & drop (com alternativa por botões ↑/↓ no telemóvel e por teclado).
  - Visibilidade por item e por secção.
  - Campos PT e EN lado a lado.
- **Gestão de media:** upload de imagens (foto, projetos) com validação do tipo (magic bytes) e do tamanho real do ficheiro,
  redimensionamento e remoção dos metadados EXIF (`sharp`). Cada versão de uma imagem tem um **nome novo gerado no
  servidor** (a Cloudflare guarda as imagens em cache 4 h no browser; nunca reutilizar o nome de um ficheiro alterado).
- **Pré-visualização** do site público antes de publicar (rascunho vs. publicado), só no back-office.
- Configurações gerais: dados de SEO, links sociais, ficheiro do CV e cores de destaque.
- **Backup e restauro:** exportar e importar todos os dados (JSON + media) num ficheiro `.zip`, com validação completa antes
  de substituir e cópia do estado atual antes da importação. Limite do upload abaixo de 100 MB (corte da Cloudflare).
  Os `.zip` exportados são descarregados, não ficam acumulados em `data/`.
- Caixa de mensagens do formulário de contacto (ler, marcar como lida, apagar).

## Dados (JSON)

- Um ficheiro por domínio (ex.: `profile.json`, `experience.json`, `skills.json`, `messages.json`, `settings.json`), em
  `data/`, com as versões de rascunho e publicada separadas.
- Escrita atómica (ficheiro temporário na mesma pasta + `fsync` + `rename`), um só processo a escrever e lock em memória;
  controlo de concorrência simples (versão no pedido, `409` se não coincidir).
- Validação de esquema em todas as escritas.
- Backup automático com versões antes de cada alteração, mantendo as últimas N (em `data/history/`).
- Seed com dados de exemplo **versionado fora de `data/`** (ex.: `api/seed/`), usado só quando os ficheiros ainda não
  existem, para o site funcionar logo no primeiro arranque. `data/` é de produção: está fora do git e nunca vai para a imagem.

## Segurança (a app fica exposta à internet, por isso é prioridade)

- O backend valida os tokens do Keycloak (assinatura via JWKS, `iss` = `https://auth.goncaloamaral.pt/realms/pessoal`,
  `azp`/`aud` = `sobre-mim-web`, expiração e papel `sobre-mim`), com `jose`. O JWKS é lido pela **rede interna**
  (`http://keycloak:8080/realms/pessoal/protocol/openid-connect/certs`); o issuer continua a ser o endereço público.
  Opcionalmente, restringe também ao meu utilizador (`ALLOWED_SUB`). Não basta confiar no frontend.
- Os endpoints públicos são só de leitura (mais o `POST` do contacto), e todas as outras escritas exigem autenticação.
- Cabeçalhos de segurança com Helmet: CSP restritiva (sem `unsafe-inline` nos scripts; nas páginas de `/admin`,
  `connect-src`/`frame-src` para `https://auth.goncaloamaral.pt` no que for preciso; o site público não fala com o
  Keycloak), `frame-ancestors 'none'`, `X-Content-Type-Options`, `Referrer-Policy` e `Permissions-Policy`.
  **O HSTS é posto pelo reverse proxy da VPS: a app não o envia** (`hsts: false`), para não duplicar o cabeçalho.
- Rate limiting nos endpoints públicos (sobretudo no contacto), por IP (`req.ip`, com `trust proxy` = 1: o NPM é o único
  proxy à frente e já põe o IP real que vem da Cloudflare). Responde **429**, nunca 403 (403/404 em série fazem o
  fail2ban bloquear o IP). O rate limiting do **login** é do Keycloak (proteção contra força bruta e fail2ban), não da app.
- Sanitização de markdown e HTML contra XSS.
- Uploads: lista de tipos permitidos, verificação por magic bytes, nomes gerados no servidor e ficheiros servidos sem
  execução (`Content-Type` fixo, `nosniff`, nunca HTML/SVG enviado pelo utilizador servido inline).
- Proteção contra path traversal no acesso a ficheiros.
- CORS restrito à origem `https://goncaloamaral.pt` (a app é uma só origem; na prática, sem CORS aberto).
- Segredos só no `.env` (600, fora do git; `.env.example` sem valores reais). Variáveis previstas: `PORT`, `DATA_DIR`,
  `OIDC_ISSUER_URL`, `OIDC_JWKS_URI`, `OIDC_CLIENT_ID`, `OIDC_REQUIRED_ROLE`, `ALLOWED_SUB`, `TRUST_PROXY`, `APP_ORIGIN`.
- Container sem root (uid 1000), imagem mínima e filesystem read-only (ver "Docker").
- Logs de auditoria das alterações feitas no back-office, em `data/` (entram no backup), com rotação.
- `npm audit` sem vulnerabilidades altas ou críticas.

## Docker

Tudo corre em contentores Docker na VPS. **Não há Node.js no servidor:** instalar dependências, gerar o
`package-lock.json`, correr o lint, os testes e os builds sempre dentro de containers.

**Não há ambiente de desenvolvimento aberto no browser.** Trabalha-se como em produção: tu validas com testes
automáticos (unitários, de API, E2E com capturas de ecrã e Lighthouse) em stacks isoladas, sem portas publicadas; eu vejo
e experimento a app **em produção**, em `https://goncaloamaral.pt`. Por isso, o primeiro deploy deve acontecer cedo
(assim que houver uma primeira versão com o site público com o seed e o login no back-office), e as fases seguintes
chegam por deploys sucessivos.

- **`Dockerfile` da app (multi-stage):**
  - Fase de build: `npm ci`, build do frontend e testes.
  - Fase final: imagem mínima (`node:<LTS>-alpine` com versão fixa), só com o código da API, o build do frontend, o seed e
    as dependências de produção. Sem `npm install` no arranque.
  - Utilizador `node` (uid 1000, o mesmo dono dos ficheiros em `data/` no servidor) e `HEALTHCHECK` para `/api/health`.
  - `data/` é um bind mount (`./data:/app/data`). Nunca guarda dados dentro da imagem.
- **`docker-compose.yml` (produção — projeto `sobre-mim`):** segue o contrato à letra:
  - um só serviço, `container_name: sobre-mim-app`, `restart: unless-stopped`;
  - rede `internal_net` com `external: true` (nunca a cries), `ipv4_address: 172.20.5.20` e `ipv6_address: fd4d:6169:6c63:20::5:20`;
  - **sem `ports:`** — o acesso é só pelo reverse proxy da VPS (Nginx Proxy Manager → `sobre-mim-app:3000`, com HTTPS e
    Cloudflare à frente, configurados pela infra);
  - `read_only: true`, `tmpfs: [/tmp]`, `security_opt: [no-new-privileges:true]`, `cap_drop: [ALL]`;
  - logs com rotação (`json-file`, `max-size: 10m`, `max-file: 3`), healthcheck, `env_file: .env`;
  - Express a escutar em `::` (IPv4 e IPv6);
  - sem Keycloak, sem PostgreSQL e sem Caddy/Traefik/nginx.
- **`docker-compose.test.yml` (testes — projeto `sobre-mim-test`):**
  - redes próprias (nunca a `internal_net` nem os IPs de produção), **sem `ports:`**, dados de teste efémeros (nunca `data/`);
  - testes da API (Vitest) e, num perfil `e2e`: a app construída com o `Dockerfile` de produção, um **Keycloak de testes
    26.8.3** (`start-dev`, realm de testes importado com `--import-realm`, client `sobre-mim-web`, papel `sobre-mim`,
    passkeys ativas, um utilizador de teste e o tema montado sem cache) e o **Playwright** (imagem oficial com versão fixa)
    a correr os E2E e o **Lighthouse** contra eles pela rede interna da stack;
  - o Playwright gera **capturas de ecrã** (site público em PT e EN, telemóvel e computador, claro e escuro; back-office;
    páginas de login do tema) para me mostrares o resultado antes de cada deploy;
  - limpar sempre no fim (`down -v`).
- O realm de produção (`pessoal`) é da infra: base em `/opt/docker/auth/realms/realm-pessoal.json`. O realm de testes
  (`keycloak/realm-test.json`) espelha-o, só para a stack de testes.
- `.dockerignore` adequado (exclui `data/`, `.env`, `node_modules`). Imagens com versões fixas (sem `latest`).

## Tema do Keycloak (FreeMarker, a partir do `base`)

- Tema de login **`sobre-mim`** (os nomes dos temas são globais no Keycloak partilhado): `theme.properties`
  (`parent=base`, `import=common/keycloak`), CSS próprio com os mesmos tokens de design do site, `locales=pt`. Só `login/`
  (a consola de conta do realm é a do Keycloak).
- Reescreve `template.ftl` com o aspeto do site e personaliza pelo menos `login.ftl`, `login-username.ftl`,
  `login-password.ftl`, `webauthn-authenticate.ftl`, `webauthn-register.ftl`, `error.ftl`, `info.ftl`,
  `logout-confirm.ftl` e `login-page-expired.ftl`.
- **Passkeys:** parte dos templates `base` da versão 26.8.3, mantém intactos os scripts de WebAuthn
  (`passkeys.ftl`, `webauthnAuthenticate.js`, `passkeysConditionalAuth.js`), os campos escondidos e os nomes dos
  formulários; muda só o markup visual e as classes. O campo de utilizador usa
  `autocomplete="username webauthn"` e há o botão "Entrar com passkey". Não reimplementes a lógica WebAuthn.
- Textos em português de Portugal (`messages_pt.properties`), só onde mudarem em relação aos do Keycloak.
- **Entrega:** como **pasta** (`keycloak-theme/sobre-mim/login/…`), não `.jar`. A infra instala-a no Keycloak de produção
  quando lhe pedires no `PEDIDOS.md`. Cada alteração ao CSS ou às imagens tem de aumentar o `?v=` nas referências
  (o Keycloak serve os recursos num caminho fixo por versão).

## Qualidade e entrega

- Código organizado por camadas (rotas, serviços, acesso a dados), com comentários só onde acrescentam alguma coisa.
- ESLint + Prettier.
- Testes à API (validação, autenticação, papel, escrita atómica, `409`, uploads maliciosos, path traversal, rate limiting)
  e E2E (site público, login no Keycloak de testes, edição e publicação, rascunho vs. publicado, mensagens, exportar/importar).
- `README.md` curto: correr os testes e os E2E com Docker; deploy na VPS; configuração do client e do papel no Keycloak
  (para eu fazer na consola, no realm `pessoal`); gerar o tema e pedir a instalação à infra; backups (a pasta `data/`
  entra no backup noturno da infra; cópia manual antes de mudar o formato; exportação `.zip`).
- Dados de exemplo (seed) para o site funcionar logo no primeiro arranque.

## Git e servidor

- Os ficheiros desta pasta são de `goncalo.amaral`; depois de criar/editar ficheiros ou de comandos git, repõe o dono
  (regras no `CLAUDE.md`).
- Commits pequenos e com mensagem clara. Push com `git push github-sobre-mim:goncalo-amaral/sobre-mim.git main` (deploy key da app).

## Forma de trabalho

1. Propõe a arquitetura, a estrutura de pastas, o modelo de dados e as rotas da API, e espera pela minha aprovação.
2. Implementa por fases: (a) base, Docker, testes e tema do Keycloak; (b) API e dados; (c) site público; (d) back-office;
   (e) SEO, PDF, afinações responsivas e performance.
3. **Primeiro deploy em produção:** não o faças sozinho. Assim que houver uma primeira versão utilizável (site público com
   o seed e login no back-office), escreve um pedido no `PEDIDOS.md` com o que precisas (DNS e redirecionamento do `www`,
   certificado, proxy host, client e papel no Keycloak, tema, primeiro arranque). A partir daí, os deploys seguintes
   (`docker compose up -d --build`, com cópia de `data/` antes) podem ser feitos por ti, como diz o contrato.
4. No fim de cada fase, resume o que ficou feito e o que falta.
5. Se alguma coisa não estiver clara, pergunta em vez de assumir.
