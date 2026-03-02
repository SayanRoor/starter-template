---
name: create-tests
description: Создать comprehensive тесты для указанного файла
arguments:
  - name: file_path
    description: Путь к файлу для которого создаются тесты
    required: true
  - name: test_type
    description: Тип тестов - unit, integration, или e2e
    required: false
---

# Создание тестов

Создай comprehensive набор тестов для файла: **{{file_path}}**

Тип тестов: **{{test_type || 'unit'}}**

## Шаги

### 1. Анализ файла

Прочитай файл {{file_path}} и определи:
- Экспортируемые функции/компоненты
- Входные параметры и типы
- Возвращаемые значения
- Side effects (API calls, state changes)
- Edge cases

### 2. Создание test файла

#### Для unit тестов:

Создай файл рядом с оригинальным: `{{file_path | replace('.ts', '.test.ts')}}`

```typescript
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
// Import функций для тестирования

describe('Название модуля/компонента', () => {
  beforeEach(() => {
    // Setup перед каждым тестом
  });

  afterEach(() => {
    // Cleanup после каждого теста
  });

  describe('функция/метод', () => {
    it('должна работать с валидными данными', () => {
      // Arrange
      const input = { /* test data */ };

      // Act
      const result = functionName(input);

      // Assert
      expect(result).toBe(expectedValue);
    });

    it('должна выбрасывать ошибку при невалидных данных', () => {
      expect(() => functionName(invalidInput)).toThrow();
    });

    it('должна обрабатывать edge case', () => {
      // Test edge cases
    });
  });
});
```

#### Для React компонентов:

```typescript
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComponentName } from './ComponentName';

describe('ComponentName', () => {
  it('должен рендериться без ошибок', () => {
    render(<ComponentName />);
    expect(screen.getByText('Expected Text')).toBeInTheDocument();
  });

  it('должен обрабатывать клики', async () => {
    const handleClick = vi.fn();
    render(<ComponentName onClick={handleClick} />);

    const button = screen.getByRole('button');
    await userEvent.click(button);

    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('должен обновлять состояние при вводе', async () => {
    render(<ComponentName />);

    const input = screen.getByRole('textbox');
    await userEvent.type(input, 'test');

    expect(input).toHaveValue('test');
  });
});
```

#### Для API endpoints (integration):

```typescript
import request from 'supertest';
import { app } from '../app';
import { prisma } from '../db/client';

describe('API Endpoint: {{endpoint_name}}', () => {
  beforeAll(async () => {
    // Setup database
  });

  afterAll(async () => {
    // Cleanup database
    await prisma.$disconnect();
  });

  describe('GET /api/{{endpoint_name}}', () => {
    it('должен вернуть 200 и массив данных', async () => {
      const response = await request(app)
        .get('/api/{{endpoint_name}}')
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
    });

    it('должен требовать аутентификацию', async () => {
      await request(app)
        .get('/api/{{endpoint_name}}')
        .expect(401);
    });
  });

  describe('POST /api/{{endpoint_name}}', () => {
    it('должен создать новый ресурс', async () => {
      const newItem = { /* test data */ };

      const response = await request(app)
        .post('/api/{{endpoint_name}}')
        .send(newItem)
        .expect(201);

      expect(response.body).toMatchObject(newItem);
    });

    it('должен валидировать входные данные', async () => {
      const invalidData = { /* invalid data */ };

      await request(app)
        .post('/api/{{endpoint_name}}')
        .send(invalidData)
        .expect(400);
    });
  });
});
```

### 3. Test Coverage

Покрой тестами:

#### Функции/методы:
- ✅ Happy path (нормальная работа)
- ✅ Edge cases (граничные случаи)
- ✅ Error handling (обработка ошибок)
- ✅ Different input types (разные типы входных данных)
- ✅ Null/undefined handling
- ✅ Async operations

#### React компоненты:
- ✅ Рендеринг
- ✅ Props передача
- ✅ User interactions (clicks, inputs, submits)
- ✅ Conditional rendering
- ✅ State changes
- ✅ Lifecycle events
- ✅ Error boundaries

#### API endpoints:
- ✅ Успешные запросы (200, 201)
- ✅ Ошибки клиента (400, 401, 403, 404)
- ✅ Ошибки сервера (500)
- ✅ Валидация
- ✅ Аутентификация/авторизация
- ✅ Rate limiting

### 4. Mocking

#### Mock внешние зависимости:

```typescript
import { vi } from 'vitest';

// Mock API calls
vi.mock('../services/apiService', () => ({
  fetchData: vi.fn(),
}));

// Mock database
vi.mock('../db/client', () => ({
  prisma: {
    user: {
      findMany: vi.fn(),
      create: vi.fn(),
    },
  },
}));

// Mock environment
process.env.NODE_ENV = 'test';
```

### 5. Test Data

Создай файл с тестовыми данными:

`{{file_path | replace('.ts', '.fixtures.ts')}}`

```typescript
export const mockUser = {
  id: '1',
  email: 'test@example.com',
  name: 'Test User',
};

export const mockUsers = [mockUser, /* more users */];
```

### 6. Snapshot тесты (для компонентов)

```typescript
it('должен соответствовать snapshot', () => {
  const { container } = render(<ComponentName />);
  expect(container.firstChild).toMatchSnapshot();
});
```

## Best Practices

### Именование тестов

- Используй "должен/должна/должны" формулировку
- Описывай что тест проверяет
- Группируй связанные тесты в describe блоки

### Arrange-Act-Assert паттерн

```typescript
it('должен вычислить сумму', () => {
  // Arrange - подготовка
  const a = 5;
  const b = 3;

  // Act - действие
  const result = sum(a, b);

  // Assert - проверка
  expect(result).toBe(8);
});
```

### Изоляция тестов

- Каждый тест независим
- Cleanup после каждого теста
- Не полагайся на порядок выполнения

### Понятные ошибки

```typescript
expect(result).toBe(expected); // ❌ Непонятно что именно
expect(user.email).toBe('test@example.com'); // ✅ Понятно
```

## После создания

1. Запусти тесты: `pnpm test`
2. Проверь coverage: `pnpm test:coverage`
3. Убедись что coverage >= 70%
4. Исправь failing тесты
5. Добавь тесты в CI/CD pipeline

**Примечание:** Проект использует **Vitest** вместо Jest для более быстрого выполнения тестов.

## Минимальный coverage

- Statements: 70%
- Branches: 70%
- Functions: 70%
- Lines: 70%

---

Создай comprehensive набор тестов для {{file_path}}, следуя всем указанным требованиям.
