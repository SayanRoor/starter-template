---
name: create-api-endpoint
description: Создать новый NestJS module с controller, service и DTOs
arguments:
  - name: module_name
    description: Название модуля (например users, products)
    required: true
  - name: crud_type
    description: Тип CRUD операций - full, read-only, или custom
    required: false
---

# Создание NestJS Module

> **Предпочитай tRPC:** Для frontend-facing API используй tRPC router (см. `.claude/examples/trpc-router.ts`).
> REST endpoints нужны только для публичного API, вебхуков, или интеграций с внешними сервисами.

Создай новый NestJS module со следующими требованиями:

## Параметры

- **Module**: {{module_name}}
- **CRUD Type**: {{crud_type || 'full'}}

## Требования

### 1. Module файл

Создай файл `apps/backend/src/modules/{{module_name}}/{{module_name}}.module.ts`:

```typescript
import { Module } from '@nestjs/common';
import { {{module_name | capitalize}}Controller } from './{{module_name}}.controller';
import { {{module_name | capitalize}}Service } from './{{module_name}}.service';

@Module({
  controllers: [{{module_name | capitalize}}Controller],
  providers: [{{module_name | capitalize}}Service],
  exports: [{{module_name | capitalize}}Service],
})
export class {{module_name | capitalize}}Module {}
```

### 2. Controller

Создай файл `apps/backend/src/modules/{{module_name}}/{{module_name}}.controller.ts`:

```typescript
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { {{module_name | capitalize}}Service } from './{{module_name}}.service';
import { Create{{module_name | capitalize}}Dto, Update{{module_name | capitalize}}Dto } from './dto';

@ApiTags('{{module_name}}')
@Controller('{{module_name}}')
export class {{module_name | capitalize}}Controller {
  constructor(private readonly {{module_name}}Service: {{module_name | capitalize}}Service) {}

  @Post()
  @ApiOperation({ summary: 'Create {{module_name}}' })
  @ApiResponse({ status: 201, description: 'Created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  create(@Body() createDto: Create{{module_name | capitalize}}Dto) {
    return this.{{module_name}}Service.create(createDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all {{module_name}}' })
  @ApiResponse({ status: 200, description: 'Success' })
  findAll() {
    return this.{{module_name}}Service.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get {{module_name}} by ID' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 404, description: 'Not found' })
  findOne(@Param('id') id: string) {
    return this.{{module_name}}Service.findOne(id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update {{module_name}}' })
  @ApiResponse({ status: 200, description: 'Updated successfully' })
  @ApiResponse({ status: 404, description: 'Not found' })
  update(@Param('id') id: string, @Body() updateDto: Update{{module_name | capitalize}}Dto) {
    return this.{{module_name}}Service.update(id, updateDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete {{module_name}}' })
  @ApiResponse({ status: 200, description: 'Deleted successfully' })
  @ApiResponse({ status: 404, description: 'Not found' })
  remove(@Param('id') id: string) {
    return this.{{module_name}}Service.remove(id);
  }
}
```

> **Аутентификация:** Этот проект использует **Lucia v3** session-based auth, а не JWT.
> Для защиты REST endpoints добавь middleware или guard, интегрированный с Lucia session validation.
> Для tRPC endpoints используй `protectedProcedure` из `TrpcService`.

### 3. Service

Создай файл `apps/backend/src/modules/{{module_name}}/{{module_name}}.service.ts`:

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Create{{module_name | capitalize}}Dto, Update{{module_name | capitalize}}Dto } from './dto';

@Injectable()
export class {{module_name | capitalize}}Service {
  constructor(private prisma: PrismaService) {}

  async create(createDto: Create{{module_name | capitalize}}Dto) {
    return this.prisma.{{module_name}}.create({
      data: createDto,
    });
  }

  async findAll() {
    return this.prisma.{{module_name}}.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const item = await this.prisma.{{module_name}}.findUnique({
      where: { id },
    });

    if (!item) {
      throw new NotFoundException(`{{module_name | capitalize}} with ID ${id} not found`);
    }

    return item;
  }

  async update(id: string, updateDto: Update{{module_name | capitalize}}Dto) {
    await this.findOne(id);

    return this.prisma.{{module_name}}.update({
      where: { id },
      data: updateDto,
    });
  }

  async remove(id: string) {
    await this.findOne(id);

    return this.prisma.{{module_name}}.delete({
      where: { id },
    });
  }
}
```

### 4. DTOs (Zod)

Создай директорию `apps/backend/src/modules/{{module_name}}/dto/` и файлы:

**create-{{module_name}}.dto.ts:**
```typescript
import { createZodDto } from 'nestjs-zod';
import { z } from 'nestjs-zod/z';

export const Create{{module_name | capitalize}}Schema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  // Добавь дополнительные поля здесь
});

export class Create{{module_name | capitalize}}Dto extends createZodDto(Create{{module_name | capitalize}}Schema) {}
```

**update-{{module_name}}.dto.ts:**
```typescript
import { createZodDto } from 'nestjs-zod';
import { Create{{module_name | capitalize}}Schema } from './create-{{module_name}}.dto';

export const Update{{module_name | capitalize}}Schema = Create{{module_name | capitalize}}Schema.partial();

export class Update{{module_name | capitalize}}Dto extends createZodDto(Update{{module_name | capitalize}}Schema) {}
```

**index.ts:**
```typescript
export * from './create-{{module_name}}.dto';
export * from './update-{{module_name}}.dto';
```

### 5. Unit тесты (Vitest)

Создай файл `apps/backend/src/modules/{{module_name}}/{{module_name}}.service.spec.ts`:

```typescript
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { {{module_name | capitalize}}Service } from './{{module_name}}.service';
import { PrismaService } from '../prisma/prisma.service';

describe('{{module_name | capitalize}}Service', () => {
  let service: {{module_name | capitalize}}Service;
  let prisma: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        {{module_name | capitalize}}Service,
        {
          provide: PrismaService,
          useValue: {
            {{module_name}}: {
              create: vi.fn(),
              findMany: vi.fn(),
              findUnique: vi.fn(),
              update: vi.fn(),
              delete: vi.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get<{{module_name | capitalize}}Service>({{module_name | capitalize}}Service);
    prisma = module.get<PrismaService>(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return an array of {{module_name}}', async () => {
      const result = [{ id: '1', name: 'Test' }];
      vi.spyOn(prisma.{{module_name}}, 'findMany').mockResolvedValue(result as never);

      expect(await service.findAll()).toBe(result);
    });
  });
});
```

### 6. Prisma Schema

Обнови файл `apps/backend/prisma/schema.prisma`, добавь модель:

```prisma
model {{module_name | capitalize}} {
  id        String   @id @default(cuid())
  name      String
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@map("{{module_name}}")
}
```

## После создания

### 1. Регистрация модуля

Добавь модуль в `apps/backend/src/app.module.ts`:

```typescript
import { {{module_name | capitalize}}Module } from './modules/{{module_name}}/{{module_name}}.module';

@Module({
  imports: [
    // ... другие модули
    {{module_name | capitalize}}Module,
  ],
})
```

### 2. Миграция базы данных

```bash
pnpm --filter @app/backend db:migrate
pnpm --filter @app/backend db:generate
```

### 3. Запуск тестов

```bash
pnpm --filter @app/backend test {{module_name}}.service
```

### 4. Проверка API

Запусти приложение и проверь Swagger UI:
- URL: http://localhost:4000/api/docs
- Найди раздел `{{module_name}}`
- Протестируй все endpoints

---

Создай все необходимые файлы для модуля {{module_name}}, следуя NestJS best practices.
