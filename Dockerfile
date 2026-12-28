# syntax=docker/dockerfile:1

FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html postcss.config.js tailwind.config.js vite.config.js server.js ./
COPY scripts ./scripts
COPY src ./src
COPY tests ./tests

RUN npm test && npm run build

FROM node:22-alpine

ENV NODE_ENV=production \
    PORT=3000

WORKDIR /app

COPY --chown=node:node package.json server.js LICENSE ./
COPY --chown=node:node src ./src
COPY --chown=node:node --from=builder /app/dist ./dist

LABEL org.opencontainers.image.title="vps-jsq" \
      org.opencontainers.image.description="VPS 剩余价值计算器 (Docker 3000 端口)" \
      org.opencontainers.image.source="https://github.com/yellowdking/vps-jsq" \
      org.opencontainers.image.licenses="Apache-2.0"

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget -qO- http://127.0.0.1:3000/healthz >/dev/null || exit 1

CMD ["node", "server.js"]
