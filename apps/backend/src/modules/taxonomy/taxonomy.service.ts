import { Injectable } from '@nestjs/common';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { Prisma, TaxonomyType } from '@prisma/client';
import { generateSlug } from '@repo/shared';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityService } from '../activity/activity.service';

export const CreateTaxonomyInput = z.object({
  siteId: z.string(),
  name: z.string().min(1).max(200),
  type: z.nativeEnum(TaxonomyType).default(TaxonomyType.CATEGORY),
  description: z.string().optional(),
  parentId: z.string().optional(),
  sortOrder: z.number().int().default(0),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const UpdateTaxonomyInput = z.object({
  siteId: z.string(),
  id: z.string(),
  name: z.string().min(1).max(200).optional(),
  description: z.string().nullable().optional(),
  parentId: z.string().nullable().optional(),
  sortOrder: z.number().int().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const ListTaxonomiesInput = z.object({
  siteId: z.string(),
  type: z.nativeEnum(TaxonomyType).optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(50),
});

export const AssignTaxonomiesInput = z.object({
  siteId: z.string(),
  postId: z.string(),
  taxonomyIds: z.array(z.string()),
});

@Injectable()
export class TaxonomyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async create(input: z.infer<typeof CreateTaxonomyInput>, userId: string) {
    const slug = await this.generateUniqueSlug(input.name, input.siteId, input.type);

    const taxonomy = await this.prisma.taxonomy.create({
      data: {
        name: input.name,
        slug,
        type: input.type,
        description: input.description,
        parentId: input.parentId,
        sortOrder: input.sortOrder,
        metadata: input.metadata as Prisma.InputJsonValue | undefined,
        siteId: input.siteId,
      },
    });

    await this.activity.log({
      action: 'create',
      entity: 'Taxonomy',
      entityId: taxonomy.id,
      userId,
    });

    return taxonomy;
  }

  async list(params: z.infer<typeof ListTaxonomiesInput>) {
    const where = {
      siteId: params.siteId,
      ...(params.type && { type: params.type }),
    };

    const [data, total] = await Promise.all([
      this.prisma.taxonomy.findMany({
        where,
        orderBy: { sortOrder: 'asc' },
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
        include: { children: true },
      }),
      this.prisma.taxonomy.count({ where }),
    ]);

    return {
      data,
      total,
      page: params.page,
      pageSize: params.pageSize,
      totalPages: Math.ceil(total / params.pageSize),
    };
  }

  async update(input: z.infer<typeof UpdateTaxonomyInput>, userId: string) {
    const existing = await this.prisma.taxonomy.findFirst({
      where: { id: input.id, siteId: input.siteId, deletedAt: null },
    });
    if (!existing) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Taxonomy not found' });
    }

    const { id, siteId, ...updateData } = input;
    const updated = await this.prisma.taxonomy.update({
      where: { id },
      data: {
        ...updateData,
        metadata: updateData.metadata as Prisma.InputJsonValue | undefined,
      },
    });

    await this.activity.log({
      action: 'update',
      entity: 'Taxonomy',
      entityId: id,
      userId,
    });

    return updated;
  }

  async softDelete(id: string, userId: string, siteId: string) {
    const existing = await this.prisma.taxonomy.findFirst({
      where: { id, siteId, deletedAt: null },
    });
    if (!existing) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Taxonomy not found' });
    }

    await this.prisma.softDelete('Taxonomy', id);

    await this.activity.log({
      action: 'delete',
      entity: 'Taxonomy',
      entityId: id,
      userId,
    });
  }

  async assignToPost(postId: string, taxonomyIds: string[]) {
    const data = taxonomyIds.map((taxonomyId) => ({
      postId,
      taxonomyId,
    }));

    await this.prisma.postTerm.createMany({
      data,
      skipDuplicates: true,
    });
  }

  async removeFromPost(postId: string, taxonomyIds: string[]) {
    await this.prisma.postTerm.deleteMany({
      where: {
        postId,
        taxonomyId: { in: taxonomyIds },
      },
    });
  }

  async getPostTaxonomies(postId: string, siteId: string) {
    const terms = await this.prisma.postTerm.findMany({
      where: {
        postId,
        taxonomy: { siteId, deletedAt: null },
      },
      include: { taxonomy: true },
    });
    return terms.map((t) => t.taxonomy);
  }

  private async generateUniqueSlug(
    name: string,
    siteId: string,
    type: TaxonomyType,
  ): Promise<string> {
    const baseSlug = generateSlug(name);
    const existing = await this.prisma.taxonomy.findMany({
      where: { siteId, type, slug: { startsWith: baseSlug } },
      select: { slug: true },
    });

    const existingSlugs = existing.map((t) => t.slug);
    if (!existingSlugs.includes(baseSlug)) {
      return baseSlug;
    }

    let counter = 2;
    let candidate = `${baseSlug}-${counter}`;
    while (existingSlugs.includes(candidate)) {
      counter++;
      candidate = `${baseSlug}-${counter}`;
    }
    return candidate;
  }
}
