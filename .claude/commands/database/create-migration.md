---
name: create-migration
description: Создать миграцию базы данных с Prisma
arguments:
  - name: table_name
    description: Название таблицы (например users, products)
    required: true
  - name: action
    description: Действие - create, alter, drop
    required: true
  - name: description
    description: Описание миграции
    required: false
---

# Создание миграции базы данных

Создай миграцию для базы данных со следующими параметрами:

## Параметры

- **Таблица**: {{table_name}}
- **Действие**: {{action}}
- **Описание**: {{description || 'миграция для ' + table_name}}

## Требования

### 1. Prisma Schema

Обнови файл `apps/backend/prisma/schema.prisma`:

#### Для action === 'create':

```prisma
model {{table_name | capitalize}} {
  id        String   @id @default(cuid())
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  // Добавь остальные поля здесь

  @@map("{{table_name}}")
}
```

#### Для action === 'alter':

Измени существующую модель {{table_name | capitalize}}

#### Для action === 'drop':

Удали модель {{table_name | capitalize}} (убедись, что это безопасно!)

### 2. Генерация миграции

После обновления schema.prisma, выполни:

```bash
pnpm --filter @app/backend db:migrate
pnpm --filter @app/backend db:generate
```

Это создаст:
- SQL миграцию в `apps/backend/prisma/migrations/`
- Обновит Prisma Client

### 3. NestJS Module

Для нового ресурса создай NestJS module в `apps/backend/src/modules/{{table_name}}/`:
- `{{table_name}}.module.ts` — NestJS module
- `{{table_name}}.service.ts` — business logic, uses PrismaService
- DTOs с Zod-схемами (используй `nestjs-zod`/`createZodDto`)

Если ресурс будет доступен через API, добавь tRPC router (предпочтительно) или REST controller.

### 4. Seed данные (опционально)

Если нужны seed данные, обнови `apps/backend/prisma/seed.ts`:

```typescript
async function seed{{table_name | capitalize}}() {
  const data = [
    // Тестовые данные
  ];

  await prisma.{{table_name}}.createMany({
    data,
    skipDuplicates: true,
  });
}
```

## Best Practices

### Именование

- Таблицы: snake_case (users, user_profiles)
- Модели Prisma: PascalCase (User, UserProfile)
- Поля: camelCase в Prisma, snake_case в БД (использовать @map)

### Поля по умолчанию

Каждая таблица должна иметь:
- `id` — уникальный идентификатор (`@id @default(cuid())`)
- `created_at` — дата создания (`@default(now())`)
- `updated_at` — дата обновления (`@updatedAt`)

### Индексы

Добавляй индексы для:
- Foreign keys
- Поля для поиска (email, username)
- Поля для сортировки
- Composite индексы для частых запросов

```prisma
@@index([email])
@@index([created_at])
@@unique([email, username])
```

### Relations

Правильно настраивай связи:

```prisma
// One-to-Many
model User {
  id       String    @id @default(cuid())
  posts    Post[]
}

model Post {
  id       String    @id @default(cuid())
  userId   String    @map("user_id")
  user     User      @relation(fields: [userId], references: [id])

  @@index([userId])
}

// Many-to-Many
model Post {
  id       String    @id @default(cuid())
  tags     Tag[]     @relation("PostTags")
}

model Tag {
  id       String    @id @default(cuid())
  posts    Post[]    @relation("PostTags")
}
```

### Валидация

Используй Prisma валидации:

```prisma
model User {
  email    String    @unique
  age      Int       @default(0)
  role     Role      @default(USER)
}

enum Role {
  USER
  ADMIN
  MODERATOR
}
```

## Безопасность

- **Параметризованные запросы** — Prisma делает автоматически
- **Валидация** — всегда валидируй перед записью в БД (Zod schemas)
- **Sanitization** — очищай HTML/скрипты

## Rollback

Если миграция прошла неудачно:

```bash
pnpm --filter @app/backend prisma migrate resolve --rolled-back <migration_name>
pnpm --filter @app/backend db:migrate
```

## После создания

1. Примени миграцию: `pnpm --filter @app/backend db:migrate`
2. Сгенерируй Prisma Client: `pnpm --filter @app/backend db:generate`
3. Запусти seed (если есть): `pnpm --filter @app/backend prisma db seed`
4. Обнови tRPC router или создай REST endpoints для работы с новой таблицей
5. Создай тесты для service
6. Зарегистрируй новый module в `app.module.ts`

---

Создай миграцию для таблицы {{table_name}} с действием {{action}}.
