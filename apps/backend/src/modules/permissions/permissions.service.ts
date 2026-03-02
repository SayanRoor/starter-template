import { Injectable } from '@nestjs/common';
import { Role } from '@prisma/client';
import { TRPCError } from '@trpc/server';
import { PrismaService } from '../prisma/prisma.service';

export type Capability =
  | 'post:create'
  | 'post:edit_own'
  | 'post:edit_any'
  | 'post:delete_own'
  | 'post:delete_any'
  | 'post:publish'
  | 'page:manage'
  | 'taxonomy:manage'
  | 'media:upload'
  | 'media:manage_own'
  | 'media:manage_any'
  | 'comment:create'
  | 'comment:moderate'
  | 'menu:manage'
  | 'settings:manage'
  | 'user:manage'
  | 'user:manage_admins'
  | 'site:manage'
  | 'site:manage_all'
  | 'activity:view';

const ROLE_CAPABILITIES: Record<Role, ReadonlySet<Capability>> = {
  SUPER_ADMIN: new Set<Capability>([
    'post:create',
    'post:edit_own',
    'post:edit_any',
    'post:delete_own',
    'post:delete_any',
    'post:publish',
    'page:manage',
    'taxonomy:manage',
    'media:upload',
    'media:manage_own',
    'media:manage_any',
    'comment:create',
    'comment:moderate',
    'menu:manage',
    'settings:manage',
    'user:manage',
    'user:manage_admins',
    'site:manage',
    'site:manage_all',
    'activity:view',
  ]),
  ADMIN: new Set<Capability>([
    'post:create',
    'post:edit_own',
    'post:edit_any',
    'post:delete_own',
    'post:delete_any',
    'post:publish',
    'page:manage',
    'taxonomy:manage',
    'media:upload',
    'media:manage_own',
    'media:manage_any',
    'comment:create',
    'comment:moderate',
    'menu:manage',
    'settings:manage',
    'user:manage',
    'site:manage',
    'activity:view',
  ]),
  EDITOR: new Set<Capability>([
    'post:create',
    'post:edit_own',
    'post:edit_any',
    'post:delete_own',
    'post:delete_any',
    'post:publish',
    'page:manage',
    'taxonomy:manage',
    'media:upload',
    'media:manage_own',
    'media:manage_any',
    'comment:create',
    'comment:moderate',
    'activity:view',
  ]),
  AUTHOR: new Set<Capability>([
    'post:create',
    'post:edit_own',
    'post:delete_own',
    'post:publish',
    'media:upload',
    'media:manage_own',
    'comment:create',
  ]),
  CONTRIBUTOR: new Set<Capability>([
    'post:create',
    'post:edit_own',
    'media:upload',
    'media:manage_own',
    'comment:create',
  ]),
  SUBSCRIBER: new Set<Capability>(['comment:create']),
};

@Injectable()
export class PermissionService {
  constructor(private readonly prisma: PrismaService) {}

  hasCapability(role: Role, capability: Capability): boolean {
    return ROLE_CAPABILITIES[role]?.has(capability) ?? false;
  }

  async getUserSiteRole(userId: string, siteId: string): Promise<Role | null> {
    const userSite = await this.prisma.userSite.findUnique({
      where: { userId_siteId: { userId, siteId } },
    });
    return userSite?.role ?? null;
  }

  async requireCapability(
    userId: string,
    siteId: string,
    capability: Capability,
  ): Promise<Role> {
    const role = await this.getUserSiteRole(userId, siteId);

    if (!role) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'You do not have access to this site',
      });
    }

    if (!this.hasCapability(role, capability)) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: `Missing capability: ${capability}`,
      });
    }

    return role;
  }
}
