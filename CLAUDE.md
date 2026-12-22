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
- Testes: `scripts/test-api.sh` e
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

<!-- Bloco comum mantido pela infra (/opt/docker/projects/README.md, versão 2026-12-22b). <app> = sobre-mim.
     Para mudar uma regra: pedido no PEDIDOS.md; a infra atualiza o modelo e avisa todas as apps. -->
- **Infra**: rede, IPs, NPM, DNS, Cloudflare, Keycloak, firewall, cron e backups da infra são do Claude Infra. Contrato:
  `/opt/docker/projects/sobre-mim/README.md`; pedidos: entrada no fim de `/opt/docker/projects/sobre-mim/PEDIDOS.md`. Ler os
  avisos ("Aviso") desse ficheiro no início de cada sessão.
- **Bloqueio de produção** em tudo o que recrie ou pare containers de produção da app (deploy, rebuild, migração):
  `/opt/docker/scripts/producao-lock adquirir sobre-mim "deploy <resumo>" 30` antes (ocupado → não avançar; dizer ao
  utilizador quem o tem) e `producao-lock libertar sobre-mim` no fim, também se falhar. Fora da janela dos backups (03:15–05:00).
- **Imagem igual à tag**: depois de um deploy, `docker inspect -f '{{.Image}}' <container>` tem de ser o ID da tag do
  compose (a infra vigia isto). Imagens de rollback (`*:pre-*`) com data de limpeza (uma semana) registada no `PEDIDOS.md`.
- **Donos**: as sessões correm como root, mas a pasta é de `goncalo.amaral`. Depois de criar/editar ficheiros, de testes
  (relatórios, `test-results`) e de comandos git: `chown -R goncalo.amaral:goncalo.amaral <ficheiros>` e
  `find .git ! -user goncalo.amaral -exec chown goncalo.amaral:goncalo.amaral {} +`.
- **Segredos**: só no `.env` da app (600, fora do git; `.env.example` sem valores reais). Esta sessão pode ler e editar
  os seus `.env`, nunca os de outras apps nem os da infra (o hook `guarda.py` bloqueia); nunca mostrar valores.
- **Ações destrutivas** são bloqueadas pelo hook (`compose down -v`, `volume rm/prune`, `prune -a`, `push --force`,
  `rm -r` de dados): pedir ao utilizador que as corra com `!` se forem mesmo precisas. Não mexer em containers, volumes ou
  redes de outras stacks.
- **Limpeza global do Docker** é só da infra: nada de `docker system/image/builder/volume/network/container prune`, mesmo
  sem `-a` (afeta todas as stacks). A app apaga só o que é dela, pelo nome; para mais, pedido no `PEDIDOS.md`.
- **Testes com Docker**: projeto e rede próprios (`name: sobre-mim-test`), nunca a `internal_net` nem os IPs de produção;
  limpar no fim (`down`, e `down -v` só onde a infra o autorizou) — sem redes nem containers esquecidos.
- **GitHub**: depois de cada commit, push pela deploy key da app (`git push github-sobre-mim:goncalo-amaral/sobre-mim.git main`);
  a infra vigia commits por enviar.

### Regras próprias da app

- `data/` é produção: fora do git; nunca apagar nem reescrever à mão; cópia antes de mudar o formato.
- Sem Node.js no servidor: `npm`, lint, testes e builds sempre dentro de containers.
- Testes sem portas publicadas (projeto `sobre-mim-test`).
