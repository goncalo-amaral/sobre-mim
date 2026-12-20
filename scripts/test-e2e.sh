#!/bin/sh
# Corre os E2E (app + Keycloak de testes + Playwright + Lighthouse) numa stack isolada e limpa no fim.
# Capturas de ecrã em e2e/screenshots/; relatórios do Lighthouse em e2e/lighthouse/.
# Argumentos extra vão para o Playwright, ex.: scripts/test-e2e.sh --project=public-chromium-mobile
# Só o Lighthouse: scripts/test-e2e.sh lighthouse
set -u
cd "$(dirname "$0")/.."
COMPOSE="docker compose -f docker-compose.test.yml -p sobre-mim-test --profile e2e"
mkdir -p e2e/.auth e2e/screenshots e2e/lighthouse
chown 1000:1000 e2e e2e/.auth e2e/screenshots e2e/lighthouse 2>/dev/null || true
if [ "${1:-}" = "lighthouse" ]; then
  $COMPOSE run --build --rm -e LH_THROTTLING playwright sh -c "npm ci --no-audit --no-fund && node lighthouse.mjs"
  status=$?
elif [ $# -gt 0 ]; then
  $COMPOSE run --build --rm playwright sh -c "npm ci --no-audit --no-fund && npx playwright test $*"
  status=$?
else
  $COMPOSE up --build --abort-on-container-exit --exit-code-from playwright playwright
  status=$?
fi
$COMPOSE down -v --remove-orphans
exit $status
