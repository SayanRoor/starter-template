import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { type AuthService, signInSchema, signUpSchema } from '../modules/auth/auth.service';
import type { PrismaService } from '../modules/prisma/prisma.service';
import {
  DeleteSettingInput,
  GetSettingsInput,
  SetSettingInput,
  type SettingsService,
} from '../modules/settings/settings.service';
import {
  CreateSiteInput,
  ListSitesInput,
  type SiteService,
  UpdateSiteInput,
} from '../modules/site/site.service';
import {
  AssignRoleInput,
  ListSiteUsersInput,
  RemoveFromSiteInput,
  type UserManagementService,
} from '../modules/user-management/user-management.service';
import type { TrpcService } from './trpc.service';

@Injectable()
export class TrpcRouter {
  constructor(
    private readonly trpc: TrpcService,
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
    private readonly settingsService: SettingsService,
    private readonly userManagementService: UserManagementService,
    private readonly siteService: SiteService
  ) {}

  // --- Auth ---

  authRouter = this.trpc.router({
    signUp: this.trpc.publicProcedure.input(signUpSchema).mutation(async ({ input }) => {
      const { user, sessionCookie } = await this.authService.signUp(input);
      return {
        user: { id: user.id, email: user.email, displayName: user.displayName },
        sessionCookie: {
          name: sessionCookie.name,
          value: sessionCookie.value,
          attributes: sessionCookie.attributes,
        },
      };
    }),

    signIn: this.trpc.publicProcedure.input(signInSchema).mutation(async ({ input }) => {
      const { user, sessionCookie } = await this.authService.signIn(input);
      return {
        user: { id: user.id, email: user.email, displayName: user.displayName },
        sessionCookie: {
          name: sessionCookie.name,
          value: sessionCookie.value,
          attributes: sessionCookie.attributes,
        },
      };
    }),

    signOut: this.trpc.protectedProcedure.mutation(async ({ ctx }) => {
      await this.authService.invalidateSession(ctx.session.id);
      const blankCookie = this.authService.createBlankSessionCookie();
      return {
        sessionCookie: {
          name: blankCookie.name,
          value: blankCookie.value,
          attributes: blankCookie.attributes,
        },
      };
    }),

    me: this.trpc.protectedProcedure.query(async ({ ctx }) => {
      return ctx.user;
    }),
  });

  // --- Health ---

  healthRouter = this.trpc.router({
    check: this.trpc.publicProcedure.query(() => ({
      status: 'ok' as const,
      timestamp: new Date().toISOString(),
    })),

    system: this.trpc.publicProcedure.query(async () => {
      let database: 'connected' | 'disconnected' = 'disconnected';
      try {
        await this.prisma.$queryRaw`SELECT 1`;
        database = 'connected';
      } catch {
        database = 'disconnected';
      }

      return {
        status: 'ok' as const,
        timestamp: new Date().toISOString(),
        services: {
          api: 'connected' as const,
          database,
        },
        uptime: process.uptime(),
        environment: (process.env.NODE_ENV || 'development') as string,
        node: process.version,
      };
    }),
  });

  // --- Settings ---

  settingsRouter = this.trpc.router({
    get: this.trpc
      .requireCapability('settings:manage')
      .input(z.object({ siteId: z.string(), key: z.string() }))
      .query(async ({ ctx, input }) => {
        return this.settingsService.get(ctx.siteId, input.key);
      }),

    getAll: this.trpc
      .requireCapability('settings:manage')
      .input(GetSettingsInput.omit({ siteId: true }))
      .query(async ({ ctx, input }) => {
        return this.settingsService.getAll(ctx.siteId, input.autoloadOnly);
      }),

    set: this.trpc
      .requireCapability('settings:manage')
      .input(SetSettingInput.omit({ siteId: true }))
      .mutation(async ({ ctx, input }) => {
        return this.settingsService.set({ ...input, siteId: ctx.siteId }, ctx.user.id);
      }),

    delete: this.trpc
      .requireCapability('settings:manage')
      .input(DeleteSettingInput.omit({ siteId: true }))
      .mutation(async ({ ctx, input }) => {
        return this.settingsService.delete(ctx.siteId, input.key, ctx.user.id);
      }),
  });

  // --- User Management ---

  userManagementRouter = this.trpc.router({
    listSiteUsers: this.trpc
      .requireCapability('user:manage')
      .input(ListSiteUsersInput.omit({ siteId: true }))
      .query(async ({ ctx, input }) => {
        return this.userManagementService.listSiteUsers({
          ...input,
          siteId: ctx.siteId,
        });
      }),

    assignRole: this.trpc
      .requireCapability('user:manage')
      .input(AssignRoleInput.omit({ siteId: true }))
      .mutation(async ({ ctx, input }) => {
        return this.userManagementService.assignRole(
          { ...input, siteId: ctx.siteId },
          ctx.user.id,
          ctx.siteRole
        );
      }),

    removeFromSite: this.trpc
      .requireCapability('user:manage')
      .input(RemoveFromSiteInput.omit({ siteId: true }))
      .mutation(async ({ ctx, input }) => {
        return this.userManagementService.removeFromSite(
          { ...input, siteId: ctx.siteId },
          ctx.user.id
        );
      }),
  });

  // --- Sites ---

  siteRouter = this.trpc.router({
    create: this.trpc.protectedProcedure.input(CreateSiteInput).mutation(async ({ ctx, input }) => {
      return this.siteService.create(input, ctx.user.id);
    }),

    list: this.trpc.protectedProcedure.input(ListSitesInput).query(async ({ input }) => {
      return this.siteService.list(input);
    }),

    getById: this.trpc.publicProcedure
      .input(z.object({ id: z.string() }))
      .query(async ({ input }) => {
        return this.siteService.findById(input.id);
      }),

    getBySlug: this.trpc.publicProcedure
      .input(z.object({ slug: z.string() }))
      .query(async ({ input }) => {
        return this.siteService.findBySlug(input.slug);
      }),

    update: this.trpc
      .requireCapability('site:manage')
      .input(UpdateSiteInput)
      .mutation(async ({ ctx, input }) => {
        return this.siteService.update(input, ctx.user.id);
      }),

    delete: this.trpc
      .requireCapability('site:manage_all')
      .input(z.object({ siteId: z.string(), id: z.string() }))
      .mutation(async ({ ctx, input }) => {
        return this.siteService.softDelete(input.id, ctx.user.id);
      }),

    getUserSites: this.trpc.protectedProcedure.query(async ({ ctx }) => {
      return this.siteService.getUserSites(ctx.user.id);
    }),
  });

  // --- Add your domain routers here ---

  // --- Final Router Assembly ---

  appRouter = this.trpc.mergeRouters(
    this.healthRouter,
    this.trpc.router({
      auth: this.authRouter,
      settings: this.settingsRouter,
      userManagement: this.userManagementRouter,
      site: this.siteRouter,
    })
  );
}

export type AppRouter = TrpcRouter['appRouter'];
