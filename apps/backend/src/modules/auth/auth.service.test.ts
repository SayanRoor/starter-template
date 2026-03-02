import { TRPCError } from '@trpc/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService, signInSchema, signUpSchema } from './auth.service';

// Mock @node-rs/bcrypt
vi.mock('@node-rs/bcrypt', () => ({
  hash: vi.fn().mockResolvedValue('$hashed$password'),
  verify: vi.fn(),
}));

import { verify as bcryptVerify } from '@node-rs/bcrypt';

const mockSessionCookie = {
  name: 'auth_session',
  value: 'session-token-abc',
  attributes: { httpOnly: true, secure: true, sameSite: 'lax', path: '/' },
};

const mockLucia = {
  createSession: vi.fn().mockResolvedValue({ id: 'session-1', userId: 'user-1' }),
  createSessionCookie: vi.fn().mockReturnValue(mockSessionCookie),
  createBlankSessionCookie: vi.fn().mockReturnValue({
    ...mockSessionCookie,
    value: '',
    attributes: { ...mockSessionCookie.attributes, maxAge: 0 },
  }),
  validateSession: vi.fn(),
  invalidateSession: vi.fn(),
};

const mockPrisma = {
  user: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
} as any;

function createService() {
  return new AuthService(mockPrisma, mockLucia as any);
}

describe('AuthService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('signUp', () => {
    it('creates user and returns session cookie', async () => {
      const svc = createService();
      mockPrisma.user.findUnique.mockResolvedValue(null);
      mockPrisma.user.create.mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com',
        displayName: 'Test',
        password: '$hashed$password',
      });

      const result = await svc.signUp({
        email: 'test@example.com',
        displayName: 'Test',
        password: 'Password1',
      });

      expect(result.user.email).toBe('test@example.com');
      expect(result.sessionCookie).toBeDefined();
      expect(mockPrisma.user.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          email: 'test@example.com',
          password: '$hashed$password',
        }),
      });
    });

    it('throws CONFLICT when email already exists', async () => {
      const svc = createService();
      mockPrisma.user.findUnique.mockResolvedValue({ id: 'existing', email: 'test@example.com' });

      await expect(
        svc.signUp({ email: 'test@example.com', password: 'Password1' })
      ).rejects.toMatchObject({
        code: 'CONFLICT',
        message: 'User with this email already exists',
      });

      expect(mockPrisma.user.create).not.toHaveBeenCalled();
    });
  });

  describe('signIn', () => {
    it('returns user and session cookie on valid credentials', async () => {
      const svc = createService();
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com',
        displayName: 'Test',
        password: '$hashed$password',
      });
      vi.mocked(bcryptVerify).mockResolvedValue(true);

      const result = await svc.signIn({
        email: 'test@example.com',
        password: 'Password1',
      });

      expect(result.user.id).toBe('user-1');
      expect(result.sessionCookie).toBeDefined();
    });

    it('throws UNAUTHORIZED when user not found', async () => {
      const svc = createService();
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(
        svc.signIn({ email: 'nobody@example.com', password: 'Password1' })
      ).rejects.toMatchObject({
        code: 'UNAUTHORIZED',
        message: 'Invalid email or password',
      });
    });

    it('throws UNAUTHORIZED when password is wrong', async () => {
      const svc = createService();
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com',
        password: '$hashed$password',
      });
      vi.mocked(bcryptVerify).mockResolvedValue(false);

      await expect(
        svc.signIn({ email: 'test@example.com', password: 'WrongPass1' })
      ).rejects.toMatchObject({
        code: 'UNAUTHORIZED',
      });
    });

    it('throws UNAUTHORIZED when user has no password (OAuth-only)', async () => {
      const svc = createService();
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com',
        password: null,
      });

      await expect(
        svc.signIn({ email: 'test@example.com', password: 'Password1' })
      ).rejects.toMatchObject({
        code: 'UNAUTHORIZED',
      });
    });
  });

  describe('session management', () => {
    it('invalidateSession delegates to lucia', async () => {
      const svc = createService();
      await svc.invalidateSession('session-1');
      expect(mockLucia.invalidateSession).toHaveBeenCalledWith('session-1');
    });

    it('createBlankSessionCookie returns cookie with empty value', () => {
      const svc = createService();
      const cookie = svc.createBlankSessionCookie();
      expect(cookie.value).toBe('');
    });
  });
});

describe('Zod schemas', () => {
  describe('signUpSchema', () => {
    it('accepts valid input', () => {
      const result = signUpSchema.safeParse({
        email: 'user@example.com',
        password: 'StrongP4ss',
        displayName: 'User',
      });
      expect(result.success).toBe(true);
    });

    it('rejects password without uppercase', () => {
      const result = signUpSchema.safeParse({
        email: 'user@example.com',
        password: 'weakpass1',
      });
      expect(result.success).toBe(false);
    });

    it('rejects password without number', () => {
      const result = signUpSchema.safeParse({
        email: 'user@example.com',
        password: 'NoNumberHere',
      });
      expect(result.success).toBe(false);
    });

    it('rejects password shorter than 8 chars', () => {
      const result = signUpSchema.safeParse({
        email: 'user@example.com',
        password: 'Sh0rt',
      });
      expect(result.success).toBe(false);
    });

    it('rejects invalid email', () => {
      const result = signUpSchema.safeParse({
        email: 'not-an-email',
        password: 'StrongP4ss',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('signInSchema', () => {
    it('accepts valid input', () => {
      const result = signInSchema.safeParse({
        email: 'user@example.com',
        password: 'anypass',
      });
      expect(result.success).toBe(true);
    });

    it('rejects empty password', () => {
      const result = signInSchema.safeParse({
        email: 'user@example.com',
        password: '',
      });
      expect(result.success).toBe(false);
    });
  });
});
