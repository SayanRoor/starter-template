import { Injectable } from '@nestjs/common';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { Prisma, MenuLocation } from '@prisma/client';
import { generateSlug } from '@repo/shared';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityService } from '../activity/activity.service';

export const CreateMenuInput = z.object({
  siteId: z.string(),
  name: z.string().min(1).max(200),
  location: z.nativeEnum(MenuLocation).optional(),
  metadata: z.any().optional(),
});

export const UpdateMenuInput = z.object({
  siteId: z.string(),
  id: z.string(),
  name: z.string().min(1).max(200).optional(),
  location: z.nativeEnum(MenuLocation).nullable().optional(),
  metadata: z.any().optional(),
});

export const CreateMenuItemInput = z.object({
  siteId: z.string(),
  menuId: z.string(),
  label: z.string().min(1).max(200),
  url: z.string().optional(),
  target: z.string().default('_self'),
  cssClass: z.string().optional(),
  parentId: z.string().optional(),
  postId: z.string().optional(),
  sortOrder: z.number().int().default(0),
  metadata: z.any().optional(),
});

export const UpdateMenuItemInput = z.object({
  siteId: z.string(),
  id: z.string(),
  label: z.string().min(1).max(200).optional(),
  url: z.string().nullable().optional(),
  target: z.string().optional(),
  cssClass: z.string().nullable().optional(),
  parentId: z.string().nullable().optional(),
  postId: z.string().nullable().optional(),
  sortOrder: z.number().int().optional(),
  metadata: z.any().optional(),
});

export const ReorderItemsInput = z.object({
  siteId: z.string(),
  menuId: z.string(),
  items: z.array(z.object({ id: z.string(), sortOrder: z.number().int() })),
});

@Injectable()
export class MenuService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  // --- Menu CRUD ---

  async createMenu(input: z.infer<typeof CreateMenuInput>, userId: string) {
    const slug = generateSlug(input.name);

    const menu = await this.prisma.menu.create({
      data: {
        name: input.name,
        slug,
        location: input.location,
        metadata: input.metadata as Prisma.InputJsonValue | undefined,
        siteId: input.siteId,
      },
      include: { items: true },
    });

    await this.activity.log({
      action: 'create',
      entity: 'Menu',
      entityId: menu.id,
      userId,
    });

    return menu;
  }

  async listMenus(siteId: string) {
    return this.prisma.menu.findMany({
      where: { siteId },
      include: {
        items: { orderBy: { sortOrder: 'asc' } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async findMenuBySlug(siteId: string, slug: string) {
    const menu = await this.prisma.menu.findUnique({
      where: { siteId_slug: { siteId, slug } },
      include: {
        items: { orderBy: { sortOrder: 'asc' } },
      },
    });

    if (!menu) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Menu not found' });
    }

    return menu;
  }

  async updateMenu(input: z.infer<typeof UpdateMenuInput>, userId: string) {
    const { id, siteId, ...updateData } = input;
    const updated = await this.prisma.menu.update({
      where: { id },
      data: {
        ...updateData,
        metadata: updateData.metadata as Prisma.InputJsonValue | undefined,
      },
      include: { items: { orderBy: { sortOrder: 'asc' } } },
    });

    await this.activity.log({
      action: 'update',
      entity: 'Menu',
      entityId: id as string,
      userId,
    });

    return updated;
  }

  async deleteMenu(id: string, userId: string) {
    await this.prisma.menu.delete({ where: { id } });

    await this.activity.log({
      action: 'delete',
      entity: 'Menu',
      entityId: id,
      userId,
    });
  }

  // --- MenuItem CRUD ---

  async addMenuItem(input: z.infer<typeof CreateMenuItemInput>, userId: string) {
    const { siteId, ...data } = input;
    const item = await this.prisma.menuItem.create({
      data: {
        ...data,
        metadata: data.metadata as Prisma.InputJsonValue | undefined,
      },
    });

    await this.activity.log({
      action: 'create',
      entity: 'MenuItem',
      entityId: item.id,
      userId,
    });

    return item;
  }

  async updateMenuItem(input: z.infer<typeof UpdateMenuItemInput>, userId: string) {
    const { id, siteId, ...updateData } = input;
    const item = await this.prisma.menuItem.update({
      where: { id },
      data: {
        ...updateData,
        metadata: updateData.metadata as Prisma.InputJsonValue | undefined,
      },
    });

    await this.activity.log({
      action: 'update',
      entity: 'MenuItem',
      entityId: id as string,
      userId,
    });

    return item;
  }

  async deleteMenuItem(id: string, userId: string) {
    await this.prisma.menuItem.delete({ where: { id } });

    await this.activity.log({
      action: 'delete',
      entity: 'MenuItem',
      entityId: id,
      userId,
    });
  }

  async reorderItems(input: z.infer<typeof ReorderItemsInput>) {
    await Promise.all(
      input.items.map((item) =>
        this.prisma.menuItem.update({
          where: { id: item.id },
          data: { sortOrder: item.sortOrder },
        }),
      ),
    );
  }
}
