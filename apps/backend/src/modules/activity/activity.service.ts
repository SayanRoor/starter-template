import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

interface LogInput {
  action: string;
  entity: string;
  entityId: string;
  userId?: string;
  changes?: Prisma.InputJsonValue;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Prisma.InputJsonValue;
}

interface PaginationParams {
  page?: number;
  pageSize?: number;
}

@Injectable()
export class ActivityService {
  constructor(private readonly prisma: PrismaService) {}

  async log(input: LogInput) {
    return this.prisma.activity.create({
      data: {
        action: input.action,
        entity: input.entity,
        entityId: input.entityId,
        userId: input.userId,
        changes: input.changes ?? undefined,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
        metadata: input.metadata ?? undefined,
      },
    });
  }

  async listByEntity(
    entity: string,
    entityId: string,
    { page = 1, pageSize = 20 }: PaginationParams = {},
  ) {
    const [data, total] = await Promise.all([
      this.prisma.activity.findMany({
        where: { entity, entityId },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { user: { select: { id: true, email: true, displayName: true } } },
      }),
      this.prisma.activity.count({ where: { entity, entityId } }),
    ]);

    return {
      data,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async listByUser(userId: string, { page = 1, pageSize = 20 }: PaginationParams = {}) {
    const [data, total] = await Promise.all([
      this.prisma.activity.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.activity.count({ where: { userId } }),
    ]);

    return {
      data,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }
}
