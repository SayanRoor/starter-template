import { Injectable } from '@nestjs/common';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { Prisma, Role } from '@prisma/client';
import { generateSlug } from '@repo/shared';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityService } from '../activity/activity.service';

export const CreateSiteInput = z.object({
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  domain: z.string().optional(),
  language: z.string().default('en'),
  timezone: z.string().default('UTC'),
  metadata: z.any().optional(),
});

export const UpdateSiteInput = z.object({
  id: z.string(),
  name: z.string().min(1).max(200).optional(),
  description: z.string().nullable().optional(),
  domain: z.string().nullable().optional(),
  logo: z.string().nullable().optional(),
  favicon: z.string().nullable().optional(),
  language: z.string().optional(),
  timezone: z.string().optional(),
  isActive: z.boolean().optional(),
  metadata: z.any().optional(),
});

export const ListSitesInput = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
});

@Injectable()
export class SiteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async create(input: z.infer<typeof CreateSiteInput>, userId: string) {
    const slug = await this.generateUniqueSlug(input.name);

    const site = await this.prisma.site.create({
      data: {
        name: input.name,
        slug,
        description: input.description,
        domain: input.domain,
        language: input.language,
        timezone: input.timezone,
        metadata: input.metadata as Prisma.InputJsonValue | undefined,
      },
    });

    // Auto-assign creator as ADMIN
    await this.prisma.userSite.create({
      data: {
        userId,
        siteId: site.id,
        role: Role.ADMIN,
      },
    });

    await this.activity.log({
      action: 'create',
      entity: 'Site',
      entityId: site.id,
      userId,
    });

    return site;
  }

  async list(params: z.infer<typeof ListSitesInput>) {
    const [data, total] = await Promise.all([
      this.prisma.site.findMany({
        orderBy: { createdAt: 'desc' },
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
      }),
      this.prisma.site.count(),
    ]);

    return {
      data,
      total,
      page: params.page,
      pageSize: params.pageSize,
      totalPages: Math.ceil(total / params.pageSize),
    };
  }

  async findById(id: string) {
    const site = await this.prisma.site.findUnique({ where: { id } });
    if (!site) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Site not found' });
    }
    return site;
  }

  async findBySlug(slug: string) {
    const site = await this.prisma.site.findUnique({ where: { slug } });
    if (!site) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Site not found' });
    }
    return site;
  }

  async update(input: z.infer<typeof UpdateSiteInput>, userId: string) {
    const { id, ...updateData } = input;
    const updated = await this.prisma.site.update({
      where: { id },
      data: {
        ...updateData,
        metadata: updateData.metadata as Prisma.InputJsonValue | undefined,
      },
    });

    await this.activity.log({
      action: 'update',
      entity: 'Site',
      entityId: id,
      userId,
    });

    return updated;
  }

  async softDelete(id: string, userId: string) {
    await this.findById(id);
    await this.prisma.softDelete('Site', id);

    await this.activity.log({
      action: 'delete',
      entity: 'Site',
      entityId: id,
      userId,
    });
  }

  async getUserSites(userId: string) {
    const userSites = await this.prisma.userSite.findMany({
      where: { userId },
      include: { site: true },
      orderBy: { joinedAt: 'asc' },
    });

    return userSites.map((us) => ({
      ...us.site,
      role: us.role,
    }));
  }

  private async generateUniqueSlug(name: string): Promise<string> {
    const baseSlug = generateSlug(name);
    const existing = await this.prisma.site.findMany({
      where: { slug: { startsWith: baseSlug } },
      select: { slug: true },
    });

    const existingSlugs = existing.map((s) => s.slug);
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
