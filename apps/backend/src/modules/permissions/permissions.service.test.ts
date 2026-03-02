import { Role } from '@prisma/client';
import { TRPCError } from '@trpc/server';
import { describe, expect, it, vi } from 'vitest';
import { type Capability, PermissionService } from './permissions.service';

// Minimal mock — only the method we use
const mockPrisma = {
  userSite: {
    findUnique: vi.fn(),
  },
} as any;

function createService() {
  return new PermissionService(mockPrisma);
}

describe('PermissionService', () => {
  describe('hasCapability', () => {
    const svc = createService();

    it('SUPER_ADMIN has all capabilities', () => {
      const allCaps: Capability[] = [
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
      ];

      for (const cap of allCaps) {
        expect(svc.hasCapability(Role.SUPER_ADMIN, cap)).toBe(true);
      }
    });

    it('ADMIN cannot manage other admins or all sites', () => {
      expect(svc.hasCapability(Role.ADMIN, 'user:manage_admins')).toBe(false);
      expect(svc.hasCapability(Role.ADMIN, 'site:manage_all')).toBe(false);
    });

    it('ADMIN has all other capabilities', () => {
      expect(svc.hasCapability(Role.ADMIN, 'post:create')).toBe(true);
      expect(svc.hasCapability(Role.ADMIN, 'settings:manage')).toBe(true);
      expect(svc.hasCapability(Role.ADMIN, 'user:manage')).toBe(true);
      expect(svc.hasCapability(Role.ADMIN, 'site:manage')).toBe(true);
    });

    it('EDITOR cannot manage menus, settings, users, or sites', () => {
      expect(svc.hasCapability(Role.EDITOR, 'menu:manage')).toBe(false);
      expect(svc.hasCapability(Role.EDITOR, 'settings:manage')).toBe(false);
      expect(svc.hasCapability(Role.EDITOR, 'user:manage')).toBe(false);
      expect(svc.hasCapability(Role.EDITOR, 'site:manage')).toBe(false);
    });

    it('EDITOR can moderate comments and manage all content', () => {
      expect(svc.hasCapability(Role.EDITOR, 'post:edit_any')).toBe(true);
      expect(svc.hasCapability(Role.EDITOR, 'post:delete_any')).toBe(true);
      expect(svc.hasCapability(Role.EDITOR, 'comment:moderate')).toBe(true);
      expect(svc.hasCapability(Role.EDITOR, 'taxonomy:manage')).toBe(true);
    });

    it('AUTHOR can publish own posts but not edit others', () => {
      expect(svc.hasCapability(Role.AUTHOR, 'post:create')).toBe(true);
      expect(svc.hasCapability(Role.AUTHOR, 'post:edit_own')).toBe(true);
      expect(svc.hasCapability(Role.AUTHOR, 'post:publish')).toBe(true);
      expect(svc.hasCapability(Role.AUTHOR, 'post:edit_any')).toBe(false);
      expect(svc.hasCapability(Role.AUTHOR, 'post:delete_any')).toBe(false);
    });

    it('CONTRIBUTOR can create and edit own posts but not publish', () => {
      expect(svc.hasCapability(Role.CONTRIBUTOR, 'post:create')).toBe(true);
      expect(svc.hasCapability(Role.CONTRIBUTOR, 'post:edit_own')).toBe(true);
      expect(svc.hasCapability(Role.CONTRIBUTOR, 'post:publish')).toBe(false);
      expect(svc.hasCapability(Role.CONTRIBUTOR, 'post:delete_own')).toBe(false);
    });

    it('SUBSCRIBER can only comment', () => {
      expect(svc.hasCapability(Role.SUBSCRIBER, 'comment:create')).toBe(true);
      expect(svc.hasCapability(Role.SUBSCRIBER, 'post:create')).toBe(false);
      expect(svc.hasCapability(Role.SUBSCRIBER, 'media:upload')).toBe(false);
    });
  });

  describe('getUserSiteRole', () => {
    it('returns role when user has site membership', async () => {
      const svc = createService();
      mockPrisma.userSite.findUnique.mockResolvedValue({ role: Role.EDITOR });

      const role = await svc.getUserSiteRole('user-1', 'site-1');

      expect(role).toBe(Role.EDITOR);
      expect(mockPrisma.userSite.findUnique).toHaveBeenCalledWith({
        where: { userId_siteId: { userId: 'user-1', siteId: 'site-1' } },
      });
    });

    it('returns null when user has no site membership', async () => {
      const svc = createService();
      mockPrisma.userSite.findUnique.mockResolvedValue(null);

      const role = await svc.getUserSiteRole('user-1', 'site-999');
      expect(role).toBeNull();
    });
  });

  describe('requireCapability', () => {
    it('returns role when user has required capability', async () => {
      const svc = createService();
      mockPrisma.userSite.findUnique.mockResolvedValue({ role: Role.EDITOR });

      const role = await svc.requireCapability('user-1', 'site-1', 'post:create');
      expect(role).toBe(Role.EDITOR);
    });

    it('throws FORBIDDEN when user has no site access', async () => {
      const svc = createService();
      mockPrisma.userSite.findUnique.mockResolvedValue(null);

      await expect(svc.requireCapability('user-1', 'site-1', 'post:create')).rejects.toThrow(
        TRPCError
      );

      await expect(svc.requireCapability('user-1', 'site-1', 'post:create')).rejects.toMatchObject({
        code: 'FORBIDDEN',
      });
    });

    it('throws FORBIDDEN when user lacks specific capability', async () => {
      const svc = createService();
      mockPrisma.userSite.findUnique.mockResolvedValue({ role: Role.SUBSCRIBER });

      await expect(svc.requireCapability('user-1', 'site-1', 'post:create')).rejects.toMatchObject({
        code: 'FORBIDDEN',
        message: 'Missing capability: post:create',
      });
    });
  });
});
