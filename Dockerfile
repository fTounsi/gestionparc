# Multi-stage production build separating Web (Caddy 2 static SPA) and API/Worker (compiled Node.js)

FROM node:22-alpine AS builder
WORKDIR /app
COPY package.json bun.lock* package-lock.json* ./
RUN npm install
COPY . .
RUN npm run build && npm run build:server

FROM node:22-alpine AS prod-deps
WORKDIR /app
COPY package.json bun.lock* package-lock.json* ./
RUN npm install --omit=dev

FROM node:22-alpine AS api
WORKDIR /app
ENV NODE_ENV=production
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/dist-server ./dist-server
COPY --from=builder /app/src/db/schema.sql ./src/db/schema.sql
USER node
EXPOSE 3000
CMD ["node", "dist-server/server.mjs"]

FROM caddy:2-alpine AS web
COPY docker/caddy/Caddyfile /etc/caddy/Caddyfile
COPY --from=builder /app/dist /srv/dist
EXPOSE 80 443
