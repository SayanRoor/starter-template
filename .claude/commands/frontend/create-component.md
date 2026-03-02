---
name: create-component
description: Создать новый React компонент (Server/Client) или Next.js page
arguments:
  - name: component_name
    description: Название компонента в PascalCase (например UserProfile, LoginForm)
    required: true
  - name: type
    description: Тип - ui, layout, feature, или page
    required: false
  - name: component_type
    description: client или server (только для React компонентов, не для pages)
    required: false
---

# Создание Next.js компонента

Создай новый компонент со следующими требованиями:

## Параметры

- **Название**: {{component_name}}
- **Тип**: {{type || 'ui'}}
- **Component Type**: {{component_type || 'client'}} (для React компонентов)

## Требования

### Если type === 'page' - Next.js Page

Создай Next.js page в App Router:

**Файл:** `apps/frontend/src/app/{{component_name | lowercase}}/page.tsx`

```typescript
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: '{{component_name}}',
  description: '{{component_name}} page',
};

export default function {{component_name}}Page() {
  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-6">{{component_name}}</h1>
      {/* Контент страницы */}
    </div>
  );
}
```

**Опционально - Loading UI:** `apps/frontend/src/app/{{component_name | lowercase}}/loading.tsx`

```typescript
export default function Loading() {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" />
    </div>
  );
}
```

**Опционально - Error UI:** `apps/frontend/src/app/{{component_name | lowercase}}/error.tsx`

```typescript
'use client';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen">
      <h2 className="text-2xl font-bold mb-4">Something went wrong!</h2>
      <button
        onClick={() => reset()}
        className="px-4 py-2 bg-primary-600 text-white rounded hover:bg-primary-700"
      >
        Try again
      </button>
    </div>
  );
}
```

### Если type === 'ui', 'layout', или 'feature' - React Component

#### 1. Server Component (по умолчанию)

**Файл:** `apps/frontend/src/components/{{type || 'ui'}}/{{component_name}}/{{component_name}}.tsx`

```typescript
import { ReactNode } from 'react';

interface {{component_name}}Props {
  children?: ReactNode;
  className?: string;
  // Добавь дополнительные props
}

export function {{component_name}}({
  children,
  className,
}: {{component_name}}Props) {
  return (
    <div className={className}>
      {/* Компонент контент */}
      {children}
    </div>
  );
}
```

#### 2. Client Component (если component_type === 'client')

**Файл:** `apps/frontend/src/components/{{type || 'ui'}}/{{component_name}}/{{component_name}}.tsx`

```typescript
'use client';

import { ReactNode, useState } from 'react';
import { cn } from '@/lib/utils';

interface {{component_name}}Props {
  children?: ReactNode;
  className?: string;
  onClick?: () => void;
  // Добавь дополнительные props
}

export function {{component_name}}({
  children,
  className,
  onClick,
}: {{component_name}}Props) {
  const [state, setState] = useState(false);

  return (
    <div
      className={cn('your-base-classes', className)}
      onClick={onClick}
    >
      {/* Компонент контент */}
      {children}
    </div>
  );
}
```

### 2. Index файл (для компонентов)

**Файл:** `apps/frontend/src/components/{{type || 'ui'}}/{{component_name}}/index.ts`

```typescript
export { {{component_name}} } from './{{component_name}}';
export type { {{component_name}}Props } from './{{component_name}}';
```

### 3. Тесты (Vitest)

**Файл:** `apps/frontend/src/components/{{type || 'ui'}}/{{component_name}}/{{component_name}}.test.tsx`

```typescript
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { {{component_name}} } from './{{component_name}}';

describe('{{component_name}}', () => {
  it('should render without errors', () => {
    render(<{{component_name}} />);
    // Добавь assertions
  });

  it('should render children', () => {
    render(<{{component_name}}>Test content</{{component_name}}>);
    expect(screen.getByText('Test content')).toBeInTheDocument();
  });

  // Добавь больше тестов
});
```

Для **Client Components** с интерактивностью:

```typescript
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { {{component_name}} } from './{{component_name}}';

describe('{{component_name}}', () => {
  it('should handle click events', async () => {
    const handleClick = vi.fn();
    const user = userEvent.setup();

    render(<{{component_name}} onClick={handleClick} />);

    const button = screen.getByRole('button');
    await user.click(button);

    expect(handleClick).toHaveBeenCalledTimes(1);
  });
});
```

## Типы компонентов

### UI компонент (type: 'ui')

**Расположение:** `apps/frontend/src/components/ui/{{component_name}}/`

**Назначение:**
- Переиспользуемые элементы интерфейса
- Кнопки, инпуты, карточки, модалы
- Минимум бизнес-логики
- Максимально гибкие через props

**Пример - Button:**

```typescript
'use client';

import { ButtonHTMLAttributes, forwardRef } from 'react';
import { cn } from '@/lib/utils';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline';
  size?: 'sm' | 'md' | 'lg';
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ children, variant = 'primary', size = 'md', className, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          'rounded font-medium transition-colors',
          {
            'bg-blue-600 text-white hover:bg-blue-700': variant === 'primary',
            'bg-gray-200 text-gray-900 hover:bg-gray-300': variant === 'secondary',
            'border border-gray-300 hover:bg-gray-50': variant === 'outline',
          },
          {
            'px-3 py-1.5 text-sm': size === 'sm',
            'px-4 py-2 text-base': size === 'md',
            'px-6 py-3 text-lg': size === 'lg',
          },
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
```

### Layout компонент (type: 'layout')

**Расположение:** `apps/frontend/src/components/layout/{{component_name}}/`

**Назначение:**
- Структурные компоненты
- Header, Footer, Sidebar, Container
- Навигация
- Обертки для страниц

**Пример - Header (Server Component):**

```typescript
import Link from 'next/link';

export function Header() {
  return (
    <header className="border-b">
      <div className="container mx-auto px-4 py-4 flex items-center justify-between">
        <Link href="/" className="text-2xl font-bold">
          Logo
        </Link>
        <nav className="flex gap-6">
          <Link href="/about" className="hover:text-primary-600">
            About
          </Link>
          <Link href="/contact" className="hover:text-primary-600">
            Contact
          </Link>
        </nav>
      </div>
    </header>
  );
}
```

### Feature компонент (type: 'feature')

**Расположение:** `apps/frontend/src/components/features/{{component_name}}/`

**Назначение:**
- Специфичные для фичи компоненты
- Комбинация UI компонентов
- Содержат бизнес-логику
- Data fetching

**Пример - UserProfile (Server Component with data):**

```typescript
import { prisma } from '@/lib/prisma'; // или API call

interface UserProfileProps {
  userId: string;
}

export async function UserProfile({ userId }: UserProfileProps) {
  // Server-side data fetching
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    return <div>User not found</div>;
  }

  return (
    <div className="p-6 border rounded-lg">
      <h2 className="text-2xl font-bold">{user.name}</h2>
      <p className="text-gray-600">{user.email}</p>
    </div>
  );
}
```

### Page (type: 'page')

**Расположение:** `apps/frontend/src/app/{{page_name}}/page.tsx`

**Назначение:**
- Next.js App Router pages
- Композиция из компонентов
- Server Components по умолчанию
- Может использовать async/await для data fetching

## Best Practices

### Next.js App Router

**Server Components (по умолчанию):**
- ✅ Используй для статичного контента
- ✅ Data fetching прямо в компоненте
- ✅ Прямой доступ к БД через Prisma
- ✅ Меньший bundle size (не отправляется клиенту)
- ❌ НЕ может использовать hooks (useState, useEffect)
- ❌ НЕ может использовать event handlers (onClick, onChange)

**Client Components ('use client'):**
- ✅ Используй для интерактивности
- ✅ Может использовать hooks
- ✅ Event handlers
- ✅ Browser APIs (localStorage, etc.)
- ❌ Увеличивает bundle size
- ❌ Рендерится на клиенте

### Styling

- Используй **Tailwind CSS** классы
- Используй `cn()` helper для условных классов
- Responsive дизайн: mobile-first подход
- Dark mode: используй `dark:` prefix

### TypeScript

- Строгая типизация всех props
- Используй `interface` для props
- Экспортируй типы для переиспользования
- Избегай `any`

### Accessibility

- Семантичный HTML (`<button>`, `<nav>`, `<main>`)
- ARIA labels где нужно
- Keyboard navigation support
- Focus management
- Screen reader friendly

### Performance

- Мемоизация с `React.memo` (только если нужно)
- `useCallback` для callback функций в Client Components
- `useMemo` для дорогих вычислений
- Lazy loading: `next/dynamic` для тяжелых компонентов
- Image optimization: `next/image`

## После создания

### 1. Импорт компонента

```typescript
// В другом компоненте
import { {{component_name}} } from '@/components/{{type}}/{{component_name}}';
```

### 2. Использование

```typescript
<{{component_name}} />
```

### 3. Тесты

```bash
pnpm --filter @app/frontend test {{component_name}}
```

### 4. Storybook (опционально)

Создай `{{component_name}}.stories.tsx` для визуальной документации:

```typescript
import type { Meta, StoryObj } from '@storybook/react';
import { {{component_name}} } from './{{component_name}}';

const meta: Meta<typeof {{component_name}}> = {
  title: '{{type | capitalize}}/{{component_name}}',
  component: {{component_name}},
};

export default meta;
type Story = StoryObj<typeof {{component_name}}>;

export const Default: Story = {
  args: {
    // Default props
  },
};
```

---

Создай компонент {{component_name}} типа {{type || 'ui'}}, следуя Next.js 14 App Router best practices.
