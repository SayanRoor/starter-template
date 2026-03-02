import { Injectable } from '@nestjs/common';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityService } from '../activity/activity.service';

export const AssignRoleInput = z.object({
  siteId: z.string(),
  userId: z.string(),
  role: z.nativeEnum(Role),
});

export const RemoveFromSiteInput = z.object({
  siteId: z.string(),
  userId: z.string(),
});

export const ListSiteUsersInput = z.object({
  siteId: z.string(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
});

@Injectable()
export class UserManagementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async listSiteUsers(params: z.infer<typeof ListSiteUsersInput>) {
    const where = { siteId: params.siteId };

    const [data, total] = await Promise.all([
      this.prisma.userSite.findMany({
        where,
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              displayName: true,
              username: true,
              avatar: true,
              lastLoginAt: true,
            },
          },
        },
        orderBy: { joinedAt: 'asc' },
      }),
      this.prisma.userSite.count({ where }),
    ]);

    return {
      data,
      total,
      page: params.page,
      pageSize: params.pageSize,
      totalPages: Math.ceil(total / params.pageSize),
    };
  }

  async assignRole(
    input: z.infer<typeof AssignRoleInput>,
    assignedBy: string,
    assignerRole: Role,
  ) {
    // ADMIN cannot assign ADMIN or SUPER_ADMIN roles
    if (
      assignerRole === Role.ADMIN &&
      (input.role === Role.ADMIN || input.role === Role.SUPER_ADMIN)
    ) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'Only SUPER_ADMIN can assign ADMIN or SUPER_ADMIN roles',
      });
    }

    // Only SUPER_ADMIN can assign SUPER_ADMIN
    if (input.role === Role.SUPER_ADMIN && assignerRole !== Role.SUPER_ADMIN) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'Only SUPER_ADMIN can assign SUPER_ADMIN role',
      });
    }

    const userSite = await this.prisma.userSite.upsert({
      where: {
        userId_siteId: { userId: input.userId, siteId: input.siteId },
      },
      create: {
        userId: input.userId,
        siteId: input.siteId,
        role: input.role,
      },
      update: {
        role: input.role,
      },
      include: {
        user: { select: { id: true, email: true, displayName: true } },
      },
    });

    await this.activity.log({
      action: 'assign_role',
      entity: 'UserSite',
      entityId: userSite.id,
      userId: assignedBy,
      changes: { targetUserId: input.userId, role: input.role },
    });

    return userSite;
  }

  async removeFromSite(
    input: z.infer<typeof RemoveFromSiteInput>,
    removedBy: string,
  ) {
    const userSite = await this.prisma.userSite.findUnique({
      where: {
        userId_siteId: { userId: input.userId, siteId: input.siteId },
      },
    });

    if (!userSite) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'User is not a member of this site',
      });
    }

    await this.prisma.userSite.delete({
      where: {
        userId_siteId: { userId: input.userId, siteId: input.siteId },
      },
    });

    await this.activity.log({
      action: 'remove_from_site',
      entity: 'UserSite',
      entityId: userSite.id,
      userId: removedBy,
      changes: { targetUserId: input.userId },
    });
  }
}
