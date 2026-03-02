import { Role } from '@prisma/client';
import { TRPCError } from '@trpc/server';
import { describe, expect, it } from 'vitest';
import { CreatePostInput, ListPostsInput, PostService, UpdatePostInput } from './post.service';

// Only testing pure logic — no mocked Prisma needed for assertCanEdit
function createServiceForAssertCanEdit() {
  // PostService constructor requires prisma + activity, but assertCanEdit is pure
  return new PostService(null as any, null as any);
}

describe('PostService', () => {
  describe('assertCanEdit', () => {
    const svc = createServiceForAssertCanEdit();

    it('allows owner to edit their own post', () => {
      expect(() =>
        svc.assertCanEdit({ authorId: 'user-1' }, 'user-1', Role.CONTRIBUTOR)
      ).not.toThrow();
    });

    it('allows SUPER_ADMIN to edit any post', () => {
      expect(() =>
        svc.assertCanEdit({ authorId: 'user-1' }, 'user-2', Role.SUPER_ADMIN)
      ).not.toThrow();
    });

    it('allows ADMIN to edit any post', () => {
      expect(() => svc.assertCanEdit({ authorId: 'user-1' }, 'user-2', Role.ADMIN)).not.toThrow();
    });

    it('allows EDITOR to edit any post', () => {
      expect(() => svc.assertCanEdit({ authorId: 'user-1' }, 'user-2', Role.EDITOR)).not.toThrow();
    });

    it('blocks AUTHOR from editing others posts', () => {
      expect(() => svc.assertCanEdit({ authorId: 'user-1' }, 'user-2', Role.AUTHOR)).toThrow(
        TRPCError
      );
    });

    it('blocks CONTRIBUTOR from editing others posts', () => {
      expect(() => svc.assertCanEdit({ authorId: 'user-1' }, 'user-2', Role.CONTRIBUTOR)).toThrow(
        TRPCError
      );
    });

    it('blocks SUBSCRIBER from editing others posts', () => {
      expect(() => svc.assertCanEdit({ authorId: 'user-1' }, 'user-2', Role.SUBSCRIBER)).toThrow(
        TRPCError
      );
    });

    it('throws FORBIDDEN with correct message', () => {
      expect(() => svc.assertCanEdit({ authorId: 'user-1' }, 'user-2', Role.AUTHOR)).toThrow(
        'You can only edit your own posts'
      );
    });
  });
});

describe('Post Zod schemas', () => {
  describe('CreatePostInput', () => {
    it('accepts valid input with defaults', () => {
      const result = CreatePostInput.safeParse({
        siteId: 'site-1',
        title: 'My First Post',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.type).toBe('POST');
        expect(result.data.status).toBe('DRAFT');
        expect(result.data.commentStatus).toBe(true);
      }
    });

    it('rejects empty title', () => {
      const result = CreatePostInput.safeParse({
        siteId: 'site-1',
        title: '',
      });
      expect(result.success).toBe(false);
    });

    it('rejects title over 500 chars', () => {
      const result = CreatePostInput.safeParse({
        siteId: 'site-1',
        title: 'a'.repeat(501),
      });
      expect(result.success).toBe(false);
    });

    it('rejects missing siteId', () => {
      const result = CreatePostInput.safeParse({
        title: 'Post Without Site',
      });
      expect(result.success).toBe(false);
    });

    it('accepts metadata as record of string to unknown', () => {
      const result = CreatePostInput.safeParse({
        siteId: 'site-1',
        title: 'With Metadata',
        metadata: { theme: 'dark', count: 42 },
      });
      expect(result.success).toBe(true);
    });
  });

  describe('UpdatePostInput', () => {
    it('accepts partial update', () => {
      const result = UpdatePostInput.safeParse({
        siteId: 'site-1',
        id: 'post-1',
        title: 'Updated Title',
      });
      expect(result.success).toBe(true);
    });

    it('requires id', () => {
      const result = UpdatePostInput.safeParse({
        siteId: 'site-1',
        title: 'No ID',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('ListPostsInput', () => {
    it('provides defaults for pagination', () => {
      const result = ListPostsInput.safeParse({ siteId: 'site-1' });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.page).toBe(1);
        expect(result.data.pageSize).toBe(20);
      }
    });

    it('rejects page < 1', () => {
      const result = ListPostsInput.safeParse({ siteId: 'site-1', page: 0 });
      expect(result.success).toBe(false);
    });

    it('rejects pageSize > 100', () => {
      const result = ListPostsInput.safeParse({ siteId: 'site-1', pageSize: 101 });
      expect(result.success).toBe(false);
    });
  });
});
