import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

const SOFT_DELETE_MODELS = new Set([
  'Post',
  'Comment',
  'Media',
  'Taxonomy',
  'Site',
  'User',
]);

const FILTERED_ACTIONS = new Set([
  'findFirst',
  'findMany',
  'count',
  'findFirstOrThrow',
]);

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({
      log:
        process.env.NODE_ENV === 'development'
          ? ['query', 'info', 'warn', 'error']
          : ['warn', 'error'],
    });
  }

  async onModuleInit() {
    // Soft delete middleware: auto-filter deletedAt on reads
    this.$use(async (params, next) => {
      if (
        params.model &&
        SOFT_DELETE_MODELS.has(params.model) &&
        FILTERED_ACTIONS.has(params.action)
      ) {
        const where = params.args?.where ?? {};
        // Only add filter if query doesn't already reference deletedAt
        if (!('deletedAt' in where)) {
          params.args = { ...params.args, where: { ...where, deletedAt: null } };
        }
      }
      return next(params);
    });

    await this.$connect();
    this.logger.log('Database connected successfully');
  }

  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.log('Database disconnected');
  }

  async softDelete(
    model: 'Post' | 'Comment' | 'Media' | 'Taxonomy' | 'Site' | 'User',
    id: string,
  ) {
    const key = model.charAt(0).toLowerCase() + model.slice(1);
    const delegate = (this as Record<string, unknown>)[key] as
      | { update: (args: Record<string, unknown>) => Promise<unknown> }
      | undefined;

    if (!delegate?.update) {
      throw new Error(`Model "${model}" does not support soft delete`);
    }

    return delegate.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
