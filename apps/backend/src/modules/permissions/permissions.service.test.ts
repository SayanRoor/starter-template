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

    it('ADMIN has settings, user, and site management', () => {
      expect(svc.hasCapability(Role.ADMIN, 'settings:manage')).toBe(true);
      expect(svc.hasCapability(Role.ADMIN, 'user:manage')).toBe(true);
      expect(svc.hasCapability(Role.ADMIN, 'site:manage')).toBe(true);
    });

    it('EDITOR can only view activity', () => {
      expect(svc.hasCapability(Role.EDITOR, 'activity:view')).toBe(true);
      expect(svc.hasCapability(Role.EDITOR, 'settings:manage')).toBe(false);
      expect(svc.hasCapability(Role.EDITOR, 'user:manage')).toBe(false);
      expect(svc.hasCapability(Role.EDITOR, 'site:manage')).toBe(false);
    });

    it('SUBSCRIBER has no capabilities', () => {
      expect(svc.hasCapability(Role.SUBSCRIBER, 'settings:manage')).toBe(false);
      expect(svc.hasCapability(Role.SUBSCRIBER, 'activity:view')).toBe(false);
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
      mockPrisma.userSite.findUnique.mockResolvedValue({ role: Role.ADMIN });

      const role = await svc.requireCapability('user-1', 'site-1', 'settings:manage');
      expect(role).toBe(Role.ADMIN);
    });

    it('throws FORBIDDEN when user has no site access', async () => {
      const svc = createService();
      mockPrisma.userSite.findUnique.mockResolvedValue(null);

      await expect(svc.requireCapability('user-1', 'site-1', 'settings:manage')).rejects.toThrow(
        TRPCError
      );

      await expect(
        svc.requireCapability('user-1', 'site-1', 'settings:manage')
      ).rejects.toMatchObject({
        code: 'FORBIDDEN',
      });
    });

    it('throws FORBIDDEN when user lacks specific capability', async () => {
      const svc = createService();
      mockPrisma.userSite.findUnique.mockResolvedValue({ role: Role.SUBSCRIBER });

      await expect(
        svc.requireCapability('user-1', 'site-1', 'settings:manage')
      ).rejects.toMatchObject({
        code: 'FORBIDDEN',
        message: 'Missing capability: settings:manage',
      });
    });
  });
});
