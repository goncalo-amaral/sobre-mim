# CLAUDE.md — Sobre mim (site pessoal / CV)

Site público "Sobre mim" e CV, com painel de administração em `/admin` só para o dono. Sem base de dados: os dados e as imagens
ficam em `data/` (JSON + media). Login do painel de administração com o Keycloak da VPS.
Produção: `https://goncaloamaral.pt` (o `www.` redireciona para aqui). Idioma do projeto: PT-PT (o site é PT/EN).

## A app

- `web/` (React + Vite: site público pré-renderizado + painel de administração Mantine), `api/` (Express), `shared/` (schemas `zod`,
  markdown, i18n, tokens), `keycloak-theme/sobre-mim/login/` (tema FreeMarker), `e2e/` (Playwright + Lighthouse).
  Detalhes, testes e deploy: `README.md`.
- Conteúdo com `draft`/`published` por ficheiro; publicar gera o HTML (SSR), os PDF e a imagem OG em `data/generated/`.
- O site público não pode ter `style=` nem scripts inline (CSP). Não usar PostCSS do Mantine (reescreve o `light-dark()`).
- Mudar o schema dos dados = mudar o formato: cópia de `data/` antes do deploy e migração do seed.
- Testes: `docker compose -f docker-compose.test.yml -p sobre-mim-test run --rm --build api-tests` e
  `scripts/test-e2e.sh` (rever as capturas em `e2e/screenshots/` antes de cada deploy).

## Infraestrutura (servidor partilhado)

- A infraestrutura da VPS (rede, IPs, NPM, DNS, Cloudflare, Keycloak, firewall, cron, backups) é gerida pelo **Claude Infra**
  em `/opt/docker`. Esta sessão **não** altera nada disso.
- O que a app usa e as regras a cumprir (IPs, portas, nomes dos containers, Keycloak, backups, quem muda o quê):
  **`/opt/docker/projects/sobre-mim/README.md`** — ler antes de escrever o `docker-compose.yml` ou mudar a forma de deploy.
- Pedidos de alteração à infra: acrescentar uma entrada no fim de **`/opt/docker/projects/sobre-mim/PEDIDOS.md`**
  (modelo no ficheiro). O primeiro deploy em produção também passa por lá.
- O `CLAUDE.md` da infra não é carregado aqui (`claudeMdExcludes` em `.claude/settings.json`).

## Regras do servidor

- As sessões correm como root, mas tudo nesta pasta é de `goncalo.amaral`: depois de criar/editar ficheiros ou de comandos
  git, `chown -R goncalo.amaral:goncalo.amaral` nos ficheiros tocados e
  `find .git ! -user goncalo.amaral -exec chown goncalo.amaral:goncalo.amaral {} +`.
- Segredos só no `.env` (600, fora do git; `.env.example` sem valores). Nunca mostrar valores do `.env`.
- `data/` é produção: fora do git; nunca apagar nem reescrever à mão; cópia antes de mudar o formato.
- Sem Node.js no servidor: `npm`, lint, testes e builds sempre dentro de containers.
- Testes com Docker: projeto e rede próprios (ex.: `docker compose -p sobre-mim-test`), sem portas publicadas, nunca a
  `internal_net` nem os IPs de produção.
- Não mexer em containers, volumes ou redes de outras stacks; nada de `docker system/image/volume prune`.
- Push para o GitHub: `git push github-sobre-mim:goncalo-amaral/sobre-mim.git main` (deploy key da app, configurada pela infra).
