// Пример DTO с Zod (рекомендуется)
// Файл: apps/backend/src/modules/products/dto/create-product.dto.ts

import { createZodDto } from 'nestjs-zod';
import { z } from 'nestjs-zod/z';

// 1. Определяем Zod схему
export const CreateProductSchema = z.object({
  name: z
    .string()
    .min(3, 'Название должно содержать минимум 3 символа')
    .max(100, 'Название не должно превышать 100 символов'),

  description: z
    .string()
    .optional()
    .describe('Описание продукта'),

  price: z
    .number()
    .min(0, 'Цена не может быть отрицательной')
    .describe('Цена в долларах'),

  imageUrl: z
    .string()
    .url('Неверный формат URL')
    .optional()
    .describe('URL изображения продукта'),

  stock: z
    .number()
    .int('Количество должно быть целым числом')
    .min(0, 'Количество не может быть отрицательным')
    .describe('Количество на складе'),
});

// 2. Создаем DTO класс из Zod схемы
export class CreateProductDto extends createZodDto(CreateProductSchema) {}

// 3. Update DTO автоматически создается как partial
export const UpdateProductSchema = CreateProductSchema.partial();
export class UpdateProductDto extends createZodDto(UpdateProductSchema) {}

// 4. Response DTO (что возвращается клиенту)
export const ProductResponseSchema = CreateProductSchema.extend({
  id: z.string().cuid(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export class ProductResponseDto extends createZodDto(ProductResponseSchema) {}

// ============================================
// АЛЬТЕРНАТИВА: Чистый Zod без NestJS wrapper
// ============================================

// Для валидации в pure TypeScript функциях
export function validateCreateProduct(data: unknown) {
  return CreateProductSchema.parse(data);
}

// Safe parse с обработкой ошибок
export function safeValidateProduct(data: unknown) {
  const result = CreateProductSchema.safeParse(data);

  if (!result.success) {
    return {
      success: false,
      errors: result.error.format(),
    };
  }

  return {
    success: true,
    data: result.data,
  };
}

// ============================================
// ИСПОЛЬЗОВАНИЕ В CONTROLLER
// ============================================

import { Controller, Post, Body, UsePipes } from '@nestjs/common';
import { ZodValidationPipe } from 'nestjs-zod';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  @Post()
  @UsePipes(ZodValidationPipe) // Zod validation pipe
  @ApiOperation({ summary: 'Create a new product' })
  @ApiResponse({
    status: 201,
    description: 'Product created successfully',
    type: ProductResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input',
  })
  async create(@Body() createProductDto: CreateProductDto) {
    // createProductDto уже провалидирован через Zod
    return this.productsService.create(createProductDto);
  }
}

// ============================================
// ПРЕИМУЩЕСТВА ZOD vs class-validator
// ============================================

/**
 * ✅ Zod преимущества:
 * 1. Можно шарить схемы между frontend/backend
 * 2. Одна библиотека для валидации везде
 * 3. Лучший вывод типов TypeScript
 * 4. Композиция схем (extend, merge, pick, omit)
 * 5. Runtime & compile-time валидация
 * 6. Понятнее для AI-ассистентов
 *
 * ⚠️ class-validator недостатки:
 * 1. Только для NestJS (не переиспользуешь на frontend)
 * 2. Декораторы - магия и сложнее для понимания
 * 3. Два подхода к валидации (class-validator + Zod на frontend)
 */

// ============================================
// SHARED SCHEMA (frontend + backend)
// ============================================

// Создай shared package для схем:
// packages/shared/src/schemas/product.schema.ts

export const SharedProductSchema = z.object({
  name: z.string().min(3).max(100),
  price: z.number().min(0),
  description: z.string().optional(),
  imageUrl: z.string().url().optional(),
  stock: z.number().int().min(0),
});

// Backend: apps/backend/src/modules/products/dto/
export class CreateProductDto extends createZodDto(SharedProductSchema) {}

// Frontend: apps/frontend/src/lib/validations/
import { SharedProductSchema } from '@shared/schemas';

export function validateProductForm(data: unknown) {
  return SharedProductSchema.parse(data);
}

// Frontend form с React Hook Form + Zod
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

function ProductForm() {
  const form = useForm({
    resolver: zodResolver(SharedProductSchema),
  });

  // Типы автоматически выведены из схемы!
}
