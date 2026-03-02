/**
 * shadcn/ui Component Example
 *
 * shadcn/ui - это коллекция переиспользуемых компонентов построенных на Radix UI + Tailwind CSS.
 * Это НЕ библиотека компонентов, а CLI который копирует код компонентов в ваш проект.
 *
 * ## Установка
 *
 * ### 1. Настройка shadcn/ui
 *
 * ```bash
 * pnpm dlx shadcn-ui@latest init
 * ```
 *
 * Это создаст:
 * - `components.json` - конфигурация
 * - `components/ui/` - директория для компонентов
 * - `lib/utils.ts` - утилиты (cn helper)
 *
 * ### 2. Добавление компонентов
 *
 * ```bash
 * pnpm dlx shadcn-ui@latest add button
 * pnpm dlx shadcn-ui@latest add input
 * pnpm dlx shadcn-ui@latest add form
 * pnpm dlx shadcn-ui@latest add card
 * pnpm dlx shadcn-ui@latest add dialog
 * ```
 *
 * Компоненты копируются в `components/ui/` и можно их кастомизировать.
 *
 * ## Основные компоненты
 */

'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

// shadcn/ui компоненты (добавленные через CLI)
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner'; // или react-hot-toast
import { Loader2 } from 'lucide-react'; // иконки

// ============================================================================
// ПРИМЕР 1: Форма с валидацией (React Hook Form + Zod)
// ============================================================================

const profileFormSchema = z.object({
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(20, 'Username must be at most 20 characters'),
  email: z.string().email('Invalid email address'),
  bio: z.string().max(160, 'Bio must be at most 160 characters').optional(),
  role: z.enum(['admin', 'user', 'moderator'], {
    required_error: 'Please select a role',
  }),
  notifications: z.boolean().default(false),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;

export function ProfileForm() {
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      username: '',
      email: '',
      bio: '',
      notifications: false,
    },
  });

  async function onSubmit(data: ProfileFormValues) {
    setIsLoading(true);
    try {
      // API call здесь (например через tRPC)
      await new Promise((resolve) => setTimeout(resolve, 1000));
      console.log('Form data:', data);
      toast.success('Profile updated successfully!');
    } catch (error) {
      toast.error('Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle>Profile Settings</CardTitle>
        <CardDescription>Update your profile information</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Username Field */}
            <FormField
              control={form.control}
              name="username"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Username</FormLabel>
                  <FormControl>
                    <Input placeholder="johndoe" {...field} />
                  </FormControl>
                  <FormDescription>
                    This is your public display name.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Email Field */}
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      placeholder="john@example.com"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Bio Field */}
            <FormField
              control={form.control}
              name="bio"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Bio</FormLabel>
                  <FormControl>
                    <Input placeholder="Tell us about yourself" {...field} />
                  </FormControl>
                  <FormDescription>
                    Max 160 characters. You can @mention other users.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Role Select */}
            <FormField
              control={form.control}
              name="role"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Role</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a role" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="user">User</SelectItem>
                      <SelectItem value="moderator">Moderator</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Notifications Checkbox */}
            <FormField
              control={form.control}
              name="notifications"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel>Email notifications</FormLabel>
                    <FormDescription>
                      Receive emails about your account activity
                    </FormDescription>
                  </div>
                </FormItem>
              )}
            />

            <Button type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

// ============================================================================
// ПРИМЕР 2: Dialog Modal
// ============================================================================

export function CreateUserDialog() {
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<{ name: string; email: string }>({
    defaultValues: {
      name: '',
      email: '',
    },
  });

  async function onSubmit(data: { name: string; email: string }) {
    setIsLoading(true);
    try {
      // API call
      await new Promise((resolve) => setTimeout(resolve, 1000));
      console.log('User created:', data);
      toast.success('User created successfully!');
      setOpen(false);
      form.reset();
    } catch (error) {
      toast.error('Failed to create user');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Create User</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Create New User</DialogTitle>
          <DialogDescription>
            Add a new user to your organization. Click save when you're done.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="name" className="text-right">
                Name
              </Label>
              <Input
                id="name"
                placeholder="John Doe"
                className="col-span-3"
                {...form.register('name')}
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="email" className="text-right">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="john@example.com"
                className="col-span-3"
                {...form.register('email')}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save User
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// ПРИМЕР 3: Card Grid Layout
// ============================================================================

interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  inStock: boolean;
}

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {products.map((product) => (
        <Card key={product.id}>
          <CardHeader>
            <CardTitle>{product.name}</CardTitle>
            <CardDescription>{product.description}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <span className="text-2xl font-bold">${product.price}</span>
              {product.inStock ? (
                <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-800">
                  In Stock
                </span>
              ) : (
                <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-medium text-red-800">
                  Out of Stock
                </span>
              )}
            </div>
          </CardContent>
          <CardFooter>
            <Button className="w-full" disabled={!product.inStock}>
              Add to Cart
            </Button>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}

// ============================================================================
// Использование компонентов в странице
// ============================================================================

/**
 * app/profile/page.tsx
 *
 * 'use client';
 *
 * import { ProfileForm } from '@/components/profile-form';
 *
 * export default function ProfilePage() {
 *   return (
 *     <div className="container mx-auto py-10">
 *       <ProfileForm />
 *     </div>
 *   );
 * }
 */

/**
 * app/products/page.tsx
 *
 * import { ProductGrid } from '@/components/product-grid';
 * import { trpc } from '@/lib/trpc';
 *
 * export default async function ProductsPage() {
 *   const products = await trpc.products.getAll.query();
 *
 *   return (
 *     <div className="container mx-auto py-10">
 *       <h1 className="mb-8 text-3xl font-bold">Our Products</h1>
 *       <ProductGrid products={products} />
 *     </div>
 *   );
 * }
 */

// ============================================================================
// cn() utility helper
// ============================================================================

/**
 * lib/utils.ts
 *
 * import { type ClassValue, clsx } from 'clsx';
 * import { twMerge } from 'tailwind-merge';
 *
 * export function cn(...inputs: ClassValue[]) {
 *   return twMerge(clsx(inputs));
 * }
 *
 * // Использование:
 * <Button className={cn("bg-primary", isActive && "bg-secondary")} />
 */

// ============================================================================
// Кастомизация компонентов
// ============================================================================

/**
 * shadcn/ui компоненты копируются в ваш проект, поэтому вы можете их менять:
 *
 * components/ui/button.tsx:
 *
 * const buttonVariants = cva(
 *   "inline-flex items-center justify-center rounded-md text-sm font-medium",
 *   {
 *     variants: {
 *       variant: {
 *         default: "bg-primary text-primary-foreground hover:bg-primary/90",
 *         destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
 *         // Добавьте свой вариант:
 *         custom: "bg-gradient-to-r from-purple-500 to-pink-500 text-white",
 *       },
 *       size: {
 *         default: "h-10 px-4 py-2",
 *         sm: "h-9 rounded-md px-3",
 *         lg: "h-11 rounded-md px-8",
 *         // Добавьте свой размер:
 *         xl: "h-14 rounded-lg px-12 text-lg",
 *       },
 *     },
 *   }
 * );
 *
 * // Использование:
 * <Button variant="custom" size="xl">Custom Button</Button>
 */

// ============================================================================
// Интеграция с tRPC
// ============================================================================

/**
 * components/user-list.tsx
 *
 * 'use client';
 *
 * import { trpc } from '@/lib/trpc';
 * import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
 * import { Button } from '@/components/ui/button';
 * import { Loader2 } from 'lucide-react';
 *
 * export function UserList() {
 *   const { data: users, isLoading } = trpc.users.getAll.useQuery();
 *   const deleteMutation = trpc.users.delete.useMutation();
 *
 *   if (isLoading) {
 *     return (
 *       <div className="flex items-center justify-center p-8">
 *         <Loader2 className="h-8 w-8 animate-spin" />
 *       </div>
 *     );
 *   }
 *
 *   return (
 *     <div className="grid gap-4">
 *       {users?.map((user) => (
 *         <Card key={user.id}>
 *           <CardHeader>
 *             <CardTitle>{user.name}</CardTitle>
 *           </CardHeader>
 *           <CardContent>
 *             <p className="text-sm text-muted-foreground">{user.email}</p>
 *             <Button
 *               variant="destructive"
 *               size="sm"
 *               className="mt-2"
 *               onClick={() => deleteMutation.mutate({ id: user.id })}
 *               disabled={deleteMutation.isLoading}
 *             >
 *               Delete
 *             </Button>
 *           </CardContent>
 *         </Card>
 *       ))}
 *     </div>
 *   );
 * }
 */

// ============================================================================
// Темы (Light/Dark Mode)
// ============================================================================

/**
 * app/layout.tsx
 *
 * import { ThemeProvider } from '@/components/theme-provider';
 *
 * export default function RootLayout({ children }) {
 *   return (
 *     <html lang="en" suppressHydrationWarning>
 *       <body>
 *         <ThemeProvider
 *           attribute="class"
 *           defaultTheme="system"
 *           enableSystem
 *           disableTransitionOnChange
 *         >
 *           {children}
 *         </ThemeProvider>
 *       </body>
 *     </html>
 *   );
 * }
 *
 * components/theme-toggle.tsx:
 *
 * import { Moon, Sun } from 'lucide-react';
 * import { useTheme } from 'next-themes';
 * import { Button } from '@/components/ui/button';
 *
 * export function ThemeToggle() {
 *   const { setTheme, theme } = useTheme();
 *
 *   return (
 *     <Button
 *       variant="ghost"
 *       size="icon"
 *       onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
 *     >
 *       <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
 *       <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
 *       <span className="sr-only">Toggle theme</span>
 *     </Button>
 *   );
 * }
 */

// ============================================================================
// Полезные комбинации компонентов
// ============================================================================

/**
 * 1. Form + Dialog:
 *    - Создание/редактирование в модалке
 *    - См. CreateUserDialog выше
 *
 * 2. Table + Pagination:
 *    pnpm dlx shadcn-ui@latest add table
 *    pnpm dlx shadcn-ui@latest add pagination
 *
 * 3. Command Palette (поиск):
 *    pnpm dlx shadcn-ui@latest add command
 *
 * 4. Toast Notifications:
 *    pnpm add sonner
 *    import { toast } from 'sonner'
 *    toast.success('Success!')
 *    toast.error('Error!')
 *
 * 5. Data Table:
 *    pnpm dlx shadcn-ui@latest add data-table
 *    - Sorting, filtering, pagination из коробки
 *
 * 6. Dropdown Menu:
 *    pnpm dlx shadcn-ui@latest add dropdown-menu
 *    - Контекстные меню, action menus
 */

// ============================================================================
// Best Practices
// ============================================================================

/**
 * 1. **Используйте Server Components где возможно**
 *    - Меньше JavaScript на клиенте
 *    - Лучше SEO
 *    - Используйте 'use client' только для интерактивности
 *
 * 2. **Валидация через Zod**
 *    - Переиспользуйте схемы между frontend и backend (tRPC)
 *    - zodResolver для React Hook Form
 *
 * 3. **Кастомизируйте компоненты**
 *    - shadcn/ui копирует код в ваш проект - меняйте как хотите
 *    - Добавляйте свои варианты в buttonVariants
 *
 * 4. **Accessibility**
 *    - shadcn/ui построен на Radix UI (accessibility из коробки)
 *    - Используйте Label с Input
 *    - FormDescription для screen readers
 *
 * 5. **Toast для feedback**
 *    - Всегда показывайте результат действия (success/error)
 *    - toast.promise() для async операций
 *
 * 6. **Loading states**
 *    - Используйте disabled + Loader2 icon
 *    - Skeleton для loading UI
 */
