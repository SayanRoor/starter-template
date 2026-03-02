# Dockerfile for NestJS Backend (Development)

# Base stage
FROM node:20-alpine AS base
RUN apk add --no-cache libc6-compat
RUN corepack enable pnpm
WORKDIR /app

# Dependencies stage
FROM base AS dependencies
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/backend/package.json ./apps/backend/
COPY apps/backend/prisma ./apps/backend/prisma
COPY packages/shared/package.json ./packages/shared/
RUN pnpm install --frozen-lockfile --filter @app/backend...

# Generate Prisma Client
RUN pnpm --filter @app/backend db:generate

# Development stage
FROM base AS development
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=dependencies /app/apps/backend/node_modules ./apps/backend/node_modules
COPY --from=dependencies /app/packages/shared/node_modules ./packages/shared/node_modules
COPY . .

EXPOSE 4000
ENV NODE_ENV=development
ENV PORT=4000

WORKDIR /app/apps/backend
CMD ["pnpm", "start:dev"]
