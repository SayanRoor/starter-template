import { Injectable, Inject } from '@nestjs/common';
import { TRPCError } from '@trpc/server';
import { PrismaService } from '../prisma/prisma.service';
import { hash, verify } from '@node-rs/bcrypt';
import { z } from 'zod';
import type { Lucia } from 'lucia';
import { LUCIA_PROVIDER } from './lucia';

export const signUpSchema = z.object({
  email: z.string().email(),
  displayName: z.string().min(2).optional(),
  password: z
    .string()
    .min(8)
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

export const signInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LUCIA_PROVIDER) private readonly lucia: Lucia,
  ) {}

  async signUp(data: z.infer<typeof signUpSchema>) {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: data.email },
    });

    if (existingUser) {
      throw new TRPCError({
        code: 'CONFLICT',
        message: 'User with this email already exists',
      });
    }

    const passwordHash = await hash(data.password, 10);

    const user = await this.prisma.user.create({
      data: {
        email: data.email,
        displayName: data.displayName || null,
        password: passwordHash,
      },
    });

    const session = await this.lucia.createSession(user.id, {});
    const sessionCookie = this.lucia.createSessionCookie(session.id);

    return { user, sessionCookie };
  }

  async signIn(data: z.infer<typeof signInSchema>) {
    const user = await this.prisma.user.findUnique({
      where: { email: data.email },
    });

    if (!user || !user.password) {
      throw new TRPCError({
        code: 'UNAUTHORIZED',
        message: 'Invalid email or password',
      });
    }

    const validPassword = await verify(data.password, user.password);

    if (!validPassword) {
      throw new TRPCError({
        code: 'UNAUTHORIZED',
        message: 'Invalid email or password',
      });
    }

    const session = await this.lucia.createSession(user.id, {});
    const sessionCookie = this.lucia.createSessionCookie(session.id);

    return { user, sessionCookie };
  }

  async validateSession(sessionId: string) {
    return this.lucia.validateSession(sessionId);
  }

  async invalidateSession(sessionId: string) {
    await this.lucia.invalidateSession(sessionId);
  }

  createBlankSessionCookie() {
    return this.lucia.createBlankSessionCookie();
  }
}
