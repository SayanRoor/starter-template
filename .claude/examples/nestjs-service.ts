// Пример NestJS Service с Prisma интеграцией
// Файл: apps/backend/src/modules/products/products.service.ts

import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto, UpdateProductDto } from './dto';

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    try {
      return await this.prisma.product.findMany({
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      this.logger.error('Failed to fetch products', error);
      throw new BadRequestException('Failed to fetch products');
    }
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }

    return product;
  }

  async create(createProductDto: CreateProductDto) {
    try {
      const product = await this.prisma.product.create({
        data: createProductDto,
      });

      this.logger.log(`Product created: ${product.id}`);
      return product;
    } catch (error) {
      this.logger.error('Failed to create product', error);
      throw new BadRequestException('Failed to create product');
    }
  }

  async update(id: string, updateProductDto: UpdateProductDto) {
    // Проверяем существование
    await this.findOne(id);

    try {
      const product = await this.prisma.product.update({
        where: { id },
        data: updateProductDto,
      });

      this.logger.log(`Product updated: ${product.id}`);
      return product;
    } catch (error) {
      this.logger.error(`Failed to update product ${id}`, error);
      throw new BadRequestException('Failed to update product');
    }
  }

  async remove(id: string) {
    // Проверяем существование
    await this.findOne(id);

    try {
      await this.prisma.product.delete({
        where: { id },
      });

      this.logger.log(`Product deleted: ${id}`);
    } catch (error) {
      this.logger.error(`Failed to delete product ${id}`, error);
      throw new BadRequestException('Failed to delete product');
    }
  }
}
