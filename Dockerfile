# CARTEL CMS — продакшн-образ (Payload 3 + Next.js)
FROM node:22.23.5-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json .npmrc ./
RUN npm ci

FROM node:22.23.5-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Адреса сайту вбудовується в збірку (метатеги, sitemap) — передається як build arg
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
# Для збірки база не потрібна, тому підставляємо фіктивні значення
RUN PAYLOAD_SECRET=build-only DATABASE_URL=postgres://build:build@127.0.0.1:5432/build npm run build

FROM node:22.23.5-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=builder --chown=node:node /app ./
RUN mkdir -p media private/resumes && chown -R node:node media private
USER node
EXPOSE 3000
# Міграції БД застосовуються автоматично при старті (prodMigrations у payload.config.ts)
CMD ["npm", "start"]
