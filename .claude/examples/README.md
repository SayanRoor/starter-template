# Claude Code Examples

Готовые примеры кода для использования как reference при работе с проектом.

## React / Next.js

### [react-server-component.tsx](./react-server-component.tsx)

Next.js Server Component — рендерится на сервере, async data fetching.
Используй по умолчанию. `'use client'` добавляй только для интерактивности.

### [react-client-component.tsx](./react-client-component.tsx)

Next.js Client Component — хуки, состояние, event listeners, browser APIs.

### [shadcn-component.tsx](./shadcn-component.tsx)

Комплексный пример shadcn/ui: формы с React Hook Form + Zod, диалоги, таблицы.

## NestJS Backend

### [nestjs-controller.ts](./nestjs-controller.ts)

NestJS Controller с CRUD endpoints и Swagger документацией.

### [nestjs-service.ts](./nestjs-service.ts)

NestJS Service с PrismaService, NotFoundException, error handling.

### [dto-zod-example.ts](./dto-zod-example.ts)

DTOs с Zod — **рекомендуемый подход**. Используй `createZodDto` из `nestjs-zod`.
Не используй `class-validator` — это запрещено конвенциями проекта.

### [trpc-router.ts](./trpc-router.ts)

tRPC router в NestJS-integrated паттерне (через `TrpcService` DI).
Показывает как добавлять новые routers в `TrpcRouter` class.

## Auth

### [lucia-auth.ts](./lucia-auth.ts)

Lucia v3 session-based authentication: setup, Zod schemas, signUp/signIn/signOut, session validation.

## Database

### [prisma-model.prisma](./prisma-model.prisma)

Prisma schema: relations (One-to-Many, Many-to-Many), индексы, `@map` для snake_case.

```bash
# Миграция
pnpm --filter @app/backend db:migrate

# Генерация клиента
pnpm --filter @app/backend db:generate
```

---

**Последнее обновление:** 24 февраля 2026
