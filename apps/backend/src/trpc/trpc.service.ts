import { Injectable } from '@nestjs/common';
import type { Role } from '@prisma/client';
import { TRPCError, initTRPC } from '@trpc/server';
import { z } from 'zod';
import type { Capability, PermissionService } from '../modules/permissions/permissions.service';
import type { PrismaService } from '../modules/prisma/prisma.service';

export interface Context {
  prisma: PrismaService;
  permissions: PermissionService;
  user: {
    id: string;
    email: string;
    displayName: string | null;
    username: string | null;
  } | null;
  session: {
    id: string;
    userId: string;
    expiresAt: Date;
  } | null;
}

export interface SiteContext {
  user: NonNullable<Context['user']>;
  session: NonNullable<Context['session']>;
  siteId: string;
  siteRole: Role;
}

@Injectable()
export class TrpcService {
  trpc = initTRPC.context<Context>().create({
    errorFormatter({ shape, error }) {
      return {
        ...shape,
        data: {
          ...shape.data,
          // Only include Zod validation details; hide internal stack traces
          zodError:
            error.code === 'BAD_REQUEST' && error.cause instanceof z.ZodError
              ? error.cause.flatten()
              : null,
        },
      };
    },
  });
  procedure = this.trpc.procedure;
  router = this.trpc.router;
  mergeRouters = this.trpc.mergeRouters;

  public get publicProcedure() {
    return this.procedure;
  }

  public get protectedProcedure() {
    return this.procedure.use(async ({ ctx, next }) => {
      if (!ctx.user || !ctx.session) {
        throw new TRPCError({
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
        });
      }

      return next({
        ctx: {
          user: ctx.user,
          session: ctx.session,
        },
      });
    });
  }

  public requireCapability(capability: Capability) {
    return this.protectedProcedure
      .input(z.object({ siteId: z.string() }))
      .use(async ({ ctx, input, next }) => {
        const siteRole = await ctx.prisma.userSite
          .findUnique({
            where: {
              userId_siteId: { userId: ctx.user.id, siteId: input.siteId },
            },
          })
          .then((us) => us?.role ?? null);

        if (!siteRole) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'You do not have access to this site',
          });
        }

        if (!ctx.permissions.hasCapability(siteRole, capability)) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: `Missing capability: ${capability}`,
          });
        }

        return next({
          ctx: {
            ...ctx,
            siteId: input.siteId,
            siteRole,
          },
        });
      });
  }
}
