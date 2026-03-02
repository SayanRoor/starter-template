import { Injectable } from '@nestjs/common';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityService } from '../activity/activity.service';

export const SetSettingInput = z.object({
  siteId: z.string(),
  key: z.string().min(1).max(200),
  value: z.any(),
  autoload: z.boolean().default(true),
});

export const DeleteSettingInput = z.object({
  siteId: z.string(),
  key: z.string(),
});

export const GetSettingsInput = z.object({
  siteId: z.string(),
  autoloadOnly: z.boolean().default(false),
});

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async get(siteId: string, key: string) {
    const setting = await this.prisma.siteSetting.findUnique({
      where: { siteId_key: { siteId, key } },
    });

    if (!setting) {
      throw new TRPCError({ code: 'NOT_FOUND', message: `Setting "${key}" not found` });
    }

    return setting;
  }

  async getAll(siteId: string, autoloadOnly = false) {
    return this.prisma.siteSetting.findMany({
      where: {
        siteId,
        ...(autoloadOnly && { autoload: true }),
      },
      orderBy: { key: 'asc' },
    });
  }

  async set(input: z.infer<typeof SetSettingInput>, userId: string) {
    const setting = await this.prisma.siteSetting.upsert({
      where: { siteId_key: { siteId: input.siteId, key: input.key } },
      create: {
        siteId: input.siteId,
        key: input.key,
        value: input.value as Prisma.InputJsonValue,
        autoload: input.autoload,
      },
      update: {
        value: input.value as Prisma.InputJsonValue,
        autoload: input.autoload,
      },
    });

    await this.activity.log({
      action: 'set',
      entity: 'SiteSetting',
      entityId: setting.id,
      userId,
      changes: { key: input.key },
    });

    return setting;
  }

  async delete(siteId: string, key: string, userId: string) {
    const setting = await this.prisma.siteSetting.findUnique({
      where: { siteId_key: { siteId, key } },
    });

    if (!setting) {
      throw new TRPCError({ code: 'NOT_FOUND', message: `Setting "${key}" not found` });
    }

    await this.prisma.siteSetting.delete({
      where: { siteId_key: { siteId, key } },
    });

    await this.activity.log({
      action: 'delete',
      entity: 'SiteSetting',
      entityId: setting.id,
      userId,
      changes: { key },
    });
  }
}
