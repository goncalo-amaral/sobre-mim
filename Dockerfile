# syntax=docker/dockerfile:1

# ---- Dependências (todas, para build e testes) ----
FROM node:24.24.0-alpine3.25 AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY api/package.json api/
COPY web/package.json web/
RUN npm ci --no-audit --no-fund

# ---- Build: lint, build do frontend (browser + SSR) e testes ----
FROM deps AS build
COPY . .
RUN npm run lint && npm run build && npm test

# ---- Imagem final: só API, build do frontend, seed e dependências de produção ----
FROM node:24.24.0-alpine3.25 AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    DATA_DIR=/app/data
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY api/package.json api/
COPY web/package.json web/
# Pacotes do Alpine atualizados (correções de segurança, ex.: busybox) e sem gestores de pacotes do Node na
# imagem final: a app só corre `node` (o npm traz o seu próprio tar, que não é usado em funcionamento).
RUN apk upgrade --no-cache \
  && npm ci --omit=dev --no-audit --no-fund \
  && npm cache clean --force \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
    /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
    /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-* /root/.npm
COPY shared/*.js shared/tokens.css shared/
RUN rm -f shared/*.test.js
COPY api/src api/src
COPY api/seed api/seed
COPY --from=build /app/web/dist web/dist
# data/ é sempre um bind mount (./data:/app/data); nunca há dados dentro da imagem.
RUN mkdir -p /app/data && chown node:node /app/data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
CMD ["node", "api/src/server.js"]
