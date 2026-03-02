---
name: lint-and-fix
description: Запустить линтер и исправить все найденные ошибки
---

# Линтинг и исправление ошибок

Выполни полную проверку кода и исправь все найденные проблемы.

## Шаги

### 1. TypeScript проверка

```bash
pnpm type-check
```

Проанализируй вывод и исправь:
- Type errors
- Missing types
- Any types (запрещены — `noExplicitAny: error`)
- Unused variables
- Import errors

### 2. Biome проверка

Запусти Biome lint для всех workspaces:

```bash
pnpm --filter @app/frontend lint
pnpm --filter @app/backend lint
```

### 3. Biome автоисправление

Автоматически исправь то, что можно:

```bash
pnpm --filter @app/frontend lint:fix
pnpm --filter @app/backend lint:fix
```

### 4. Biome форматирование

Отформатируй все файлы:

```bash
pnpm --filter @app/frontend biome format --write .
pnpm --filter @app/backend biome format --write .
```

### 5. Проверка imports

Проверь и оптимизируй imports:

- Удали неиспользуемые imports (Biome: `noUnusedImports`)
- Упорядочь imports (библиотеки → абсолютные → относительные)
- Используй alias paths где возможно

### 6. Повторная проверка

После исправлений, запусти снова:

```bash
pnpm --filter @app/frontend lint
pnpm --filter @app/backend lint
pnpm type-check
```

## Что исправлять

### Критичные ошибки (должны быть исправлены)

- TypeScript type errors
- Неиспользуемые переменные
- Any types
- Отсутствующие типы
- Console.log в production коде
- Debugger statements
- Небезопасные операции (eval, innerHTML)

### Предупреждения (желательно исправить)

- Длинные функции (>50 строк)
- Сложная логика (cyclomatic complexity)
- Дублирование кода
- TODO комментарии
- Magic numbers/strings

### Стилистические (автоисправление через Biome)

- Отступы (2 spaces)
- Кавычки (single quotes)
- Точки с запятой (required)
- Trailing commas (es5)
- Ширина строки (100 символов)

## После исправления

1. Запусти тесты: `pnpm test`
2. Проверь что build проходит: `pnpm build`
3. Создай commit с исправлениями

---

Выполни все шаги и предоставь детальный отчет о найденных и исправленных проблемах.
