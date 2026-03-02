/**
 * Lucia v3 Authentication — Reference patterns
 *
 * Actual implementation: apps/backend/src/modules/auth/
 * Prisma schema: apps/backend/prisma/schema.prisma (User, Session models)
 *
 * Dependencies: lucia, @lucia-auth/adapter-prisma, @node-rs/bcrypt
 *
 * KEY PATTERN: Lucia is created via factory function and injected via NestJS DI.
 * Do NOT create a standalone PrismaClient — use the injected PrismaService.
 */

import { Lucia } from 'lucia';
import { PrismaAdapter } from '@lucia-auth/adapter-prisma';
import { PrismaClient } from '@prisma/client';
import { hash, verify } from '@node-rs/bcrypt';
import { z } from 'zod';

// ============================================================================
// 1. Lucia Setup (Factory Pattern — used by auth.module.ts)
// ============================================================================

// Token for NestJS dependency injection
export const LUCIA_PROVIDER = 'LUCIA_PROVIDER';

// Factory function — receives PrismaService (which extends PrismaClient)
export function createLucia(prisma: PrismaClient): Lucia {
  const adapter = new PrismaAdapter(prisma.session, prisma.user);

  return new Lucia(adapter, {
    sessionCookie: {
      name: 'session',
      expires: false,
      attributes: {
        secure: process.env.NODE_ENV === 'production',
      },
    },
    getUserAttributes: (attributes) => ({
      email: attributes.email,
      displayName: attributes.displayName,
      username: attributes.username,
    }),
  });
}

// TypeScript types — matches Prisma User model fields
declare module 'lucia' {
  interface Register {
    Lucia: ReturnType<typeof createLucia>;
    DatabaseUserAttributes: DatabaseUserAttributes;
  }
}

interface DatabaseUserAttributes {
  email: string;
  displayName: string | null;
  username: string | null;
}

// ============================================================================
// 2. NestJS Module Wiring (auth.module.ts)
// ============================================================================

// @Module({
//   imports: [PrismaModule],
//   providers: [
//     {
//       provide: LUCIA_PROVIDER,
//       useFactory: (prisma: PrismaService) => createLucia(prisma),
//       inject: [PrismaService],
//     },
//     AuthService,
//   ],
//   exports: [AuthService, LUCIA_PROVIDER],
// })
// export class AuthModule {}

// ============================================================================
// 3. Validation Schemas (Zod)
// ============================================================================

export const signUpSchema = z.object({
  email: z.string().email('Invalid email address'),
  displayName: z.string().min(2, 'Display name must be at least 2 characters').optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Must contain uppercase letter')
    .regex(/[a-z]/, 'Must contain lowercase letter')
    .regex(/[0-9]/, 'Must contain number'),
});

export const signInSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;

// ============================================================================
// 4. Auth Service Pattern (auth.service.ts)
// ============================================================================

// @Injectable()
// export class AuthService {
//   constructor(
//     private readonly prisma: PrismaService,
//     @Inject(LUCIA_PROVIDER) private readonly lucia: Lucia,
//   ) {}
//
//   async signUp(data: SignUpInput) {
//     const passwordHash = await hash(data.password, 10);
//     const user = await this.prisma.user.create({
//       data: {
//         email: data.email,
//         displayName: data.displayName || null,
//         password: passwordHash,
//       },
//     });
//     const session = await this.lucia.createSession(user.id, {});
//     const sessionCookie = this.lucia.createSessionCookie(session.id);
//     return { user, sessionCookie };
//   }
//
//   async signIn(data: SignInInput) { ... }
//   async validateSession(sessionId: string) { ... }
//   async invalidateSession(sessionId: string) { ... }
// }

// ============================================================================
// Best Practices
// ============================================================================

/**
 * 1. Single PrismaClient — Lucia uses injected PrismaService, not its own instance
 * 2. Password Security — bcrypt with cost factor 10+
 * 3. Session Cookies — expires: false for browser-session lifetime
 * 4. Error Messages — "Invalid email or password" (prevent user enumeration)
 * 5. HTTPS Only — secure: true in production
 * 6. Rate Limiting — ThrottlerModule in NestJS handles this
 * 7. Null-safe password check — `!user.password` for OAuth users
 * 8. Invalidate all sessions on password change
 */
