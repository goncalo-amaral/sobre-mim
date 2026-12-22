#!/bin/sh
# Lint + testes unitários e de API (Vitest), dentro da imagem de build, numa stack isolada que é limpa no fim
# (o `run --rm` apaga o container mas deixa a rede `sobre-mim-test_test_net`).
set -u
cd "$(dirname "$0")/.."
COMPOSE="docker compose -f docker-compose.test.yml -p sobre-mim-test"
$COMPOSE run --rm --build api-tests
status=$?
$COMPOSE down --remove-orphans
exit $status
