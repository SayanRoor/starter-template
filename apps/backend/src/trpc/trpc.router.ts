import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { TrpcService } from './trpc.service';
import { PrismaService } from '../modules/prisma/prisma.service';
import {
  AuthService,
  signUpSchema,
  signInSchema,
} from '../modules/auth/auth.service';
import {
  PostService,
  CreatePostInput,
  UpdatePostInput,
  ListPostsInput,
} from '../modules/post/post.service';
import {
  TaxonomyService,
  CreateTaxonomyInput,
  UpdateTaxonomyInput,
  ListTaxonomiesInput,
  AssignTaxonomiesInput,
} from '../modules/taxonomy/taxonomy.service';
import {
  MediaService,
  UpdateMediaInput,
  ListMediaInput,
} from '../modules/media/media.service';
import {
  CommentService,
  CreateCommentInput,
  ModerateCommentInput,
  ListCommentsInput,
} from '../modules/comment/comment.service';
import {
  MenuService,
  CreateMenuInput,
  UpdateMenuInput,
  CreateMenuItemInput,
  UpdateMenuItemInput,
  ReorderItemsInput,
} from '../modules/menu/menu.service';
import {
  SettingsService,
  SetSettingInput,
  DeleteSettingInput,
  GetSettingsInput,
} from '../modules/settings/settings.service';
import {
  UserManagementService,
  AssignRoleInput,
  RemoveFromSiteInput,
  ListSiteUsersInput,
} from '../modules/user-management/user-management.service';
import {
  SiteService,
  CreateSiteInput,
  UpdateSiteInput,
  ListSitesInput,
} from '../modules/site/site.service';

@Injectable()
export class TrpcRouter {
  constructor(
    private readonly trpc: TrpcService,
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
    private readonly postService: PostService,
    private readonly taxonomyService: TaxonomyService,
    private readonly mediaService: MediaService,
    private readonly commentService: CommentService,
    private readonly menuService: MenuService,
    private readonly settingsService: SettingsService,
    private readonly userManagementService: UserManagementService,
    private readonly siteService: SiteService,
  ) {}

  // --- Auth ---

  authRouter = this.trpc.router({
    signUp: this.trpc.publicProcedure
      .input(signUpSchema)
      .mutation(async ({ input }) => {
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

    signIn: this.trpc.publicProcedure
      .input(signInSchema)
      .mutation(async ({ input }) => {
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

  // --- Posts ---

  postRouter = this.trpc.router({
    create: this.trpc
      .requireCapability('post:create')
      .input(CreatePostInput.omit({ siteId: true }))
      .mutation(async ({ ctx, input }) => {
        return this.postService.create({ ...input, siteId: ctx.siteId }, ctx.user.id);
      }),

    list: this.trpc
      .requireCapability('post:create')
      .input(ListPostsInput.omit({ siteId: true }))
      .query(async ({ ctx, input }) => {
        return this.postService.list({ ...input, siteId: ctx.siteId });
      }),

    getById: this.trpc.publicProcedure
      .input(z.object({ siteId: z.string(), id: z.string() }))
      .query(async ({ input }) => {
        return this.postService.findById(input.id, input.siteId);
      }),

    update: this.trpc
      .requireCapability('post:edit_own')
      .input(UpdatePostInput.omit({ siteId: true }))
      .mutation(async ({ ctx, input }) => {
        const post = await this.postService.findById(input.id, ctx.siteId);
        this.postService.assertCanEdit(post, ctx.user.id, ctx.siteRole);
        return this.postService.update({ ...input, siteId: ctx.siteId }, ctx.user.id);
      }),

    publish: this.trpc
      .requireCapability('post:publish')
      .input(z.object({ siteId: z.string(), id: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const post = await this.postService.findById(input.id, ctx.siteId);
        this.postService.assertCanEdit(post, ctx.user.id, ctx.siteRole);
        return this.postService.publish(input.id, ctx.user.id);
      }),

    delete: this.trpc
      .requireCapability('post:delete_own')
      .input(z.object({ siteId: z.string(), id: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const post = await this.postService.findById(input.id, ctx.siteId);
        this.postService.assertCanEdit(post, ctx.user.id, ctx.siteRole);
        return this.postService.softDelete(input.id, ctx.user.id);
      }),

    restore: this.trpc
      .requireCapability('post:edit_any')
      .input(z.object({ siteId: z.string(), id: z.string() }))
      .mutation(async ({ input }) => {
        return this.postService.restore(input.id);
      }),
  });

  // --- Taxonomies ---

  taxonomyRouter = this.trpc.router({
    create: this.trpc
      .requireCapability('taxonomy:manage')
      .input(CreateTaxonomyInput.omit({ siteId: true }))
      .mutation(async ({ ctx, input }) => {
        return this.taxonomyService.create({ ...input, siteId: ctx.siteId }, ctx.user.id);
      }),

    list: this.trpc
      .requireCapability('taxonomy:manage')
      .input(ListTaxonomiesInput.omit({ siteId: true }))
      .query(async ({ ctx, input }) => {
        return this.taxonomyService.list({ ...input, siteId: ctx.siteId });
      }),

    update: this.trpc
      .requireCapability('taxonomy:manage')
      .input(UpdateTaxonomyInput.omit({ siteId: true }))
      .mutation(async ({ ctx, input }) => {
        return this.taxonomyService.update({ ...input, siteId: ctx.siteId }, ctx.user.id);
      }),

    delete: this.trpc
      .requireCapability('taxonomy:manage')
      .input(z.object({ siteId: z.string(), id: z.string() }))
      .mutation(async ({ ctx, input }) => {
        return this.taxonomyService.softDelete(input.id, ctx.user.id, ctx.siteId);
      }),

    assignToPost: this.trpc
      .requireCapability('post:edit_own')
      .input(AssignTaxonomiesInput.omit({ siteId: true }))
      .mutation(async ({ input }) => {
        return this.taxonomyService.assignToPost(input.postId, input.taxonomyIds);
      }),

    removeFromPost: this.trpc
      .requireCapability('post:edit_own')
      .input(AssignTaxonomiesInput.omit({ siteId: true }))
      .mutation(async ({ input }) => {
        return this.taxonomyService.removeFromPost(input.postId, input.taxonomyIds);
      }),

    getPostTaxonomies: this.trpc.publicProcedure
      .input(z.object({ siteId: z.string(), postId: z.string() }))
      .query(async ({ input }) => {
        return this.taxonomyService.getPostTaxonomies(input.postId, input.siteId);
      }),
  });

  // --- Media (tRPC — list, getById, update, delete; upload via REST) ---

  mediaRouter = this.trpc.router({
    list: this.trpc
      .requireCapability('media:upload')
      .input(ListMediaInput.omit({ siteId: true }))
      .query(async ({ ctx, input }) => {
        return this.mediaService.list({ ...input, siteId: ctx.siteId });
      }),

    getById: this.trpc.publicProcedure
      .input(z.object({ siteId: z.string(), id: z.string() }))
      .query(async ({ input }) => {
        return this.mediaService.findById(input.id, input.siteId);
      }),

    update: this.trpc
      .requireCapability('media:manage_own')
      .input(UpdateMediaInput.omit({ siteId: true }))
      .mutation(async ({ ctx, input }) => {
        return this.mediaService.update({ ...input, siteId: ctx.siteId }, ctx.user.id);
      }),

    delete: this.trpc
      .requireCapability('media:manage_own')
      .input(z.object({ siteId: z.string(), id: z.string() }))
      .mutation(async ({ ctx, input }) => {
        return this.mediaService.softDelete(input.id, ctx.user.id, ctx.siteRole);
      }),
  });

  // --- Comments ---

  commentRouter = this.trpc.router({
    create: this.trpc
      .requireCapability('comment:create')
      .input(CreateCommentInput.omit({ siteId: true }))
      .mutation(async ({ ctx, input }) => {
        return this.commentService.create(
          { ...input, siteId: ctx.siteId },
          ctx.user.id,
        );
      }),

    list: this.trpc
      .requireCapability('comment:create')
      .input(ListCommentsInput.omit({ siteId: true }))
      .query(async ({ ctx, input }) => {
        return this.commentService.list({ ...input, siteId: ctx.siteId });
      }),

    moderate: this.trpc
      .requireCapability('comment:moderate')
      .input(ModerateCommentInput.omit({ siteId: true }))
      .mutation(async ({ ctx, input }) => {
        return this.commentService.moderate(
          { ...input, siteId: ctx.siteId },
          ctx.user.id,
        );
      }),

    delete: this.trpc
      .requireCapability('comment:moderate')
      .input(z.object({ siteId: z.string(), id: z.string() }))
      .mutation(async ({ ctx, input }) => {
        return this.commentService.softDelete(input.id, ctx.user.id, ctx.siteId);
      }),

    getThreaded: this.trpc.publicProcedure
      .input(z.object({ siteId: z.string(), postId: z.string() }))
      .query(async ({ input }) => {
        return this.commentService.getThreaded(input.postId, input.siteId);
      }),
  });

  // --- Menus ---

  menuRouter = this.trpc.router({
    create: this.trpc
      .requireCapability('menu:manage')
      .input(CreateMenuInput.omit({ siteId: true }))
      .mutation(async ({ ctx, input }) => {
        return this.menuService.createMenu({ ...input, siteId: ctx.siteId }, ctx.user.id);
      }),

    list: this.trpc
      .requireCapability('menu:manage')
      .input(z.object({ siteId: z.string() }))
      .query(async ({ ctx }) => {
        return this.menuService.listMenus(ctx.siteId);
      }),

    getBySlug: this.trpc.publicProcedure
      .input(z.object({ siteId: z.string(), slug: z.string() }))
      .query(async ({ input }) => {
        return this.menuService.findMenuBySlug(input.siteId, input.slug);
      }),

    update: this.trpc
      .requireCapability('menu:manage')
      .input(UpdateMenuInput.omit({ siteId: true }))
      .mutation(async ({ ctx, input }) => {
        return this.menuService.updateMenu({ ...input, siteId: ctx.siteId }, ctx.user.id);
      }),

    delete: this.trpc
      .requireCapability('menu:manage')
      .input(z.object({ siteId: z.string(), id: z.string() }))
      .mutation(async ({ ctx, input }) => {
        return this.menuService.deleteMenu(input.id, ctx.user.id);
      }),

    addItem: this.trpc
      .requireCapability('menu:manage')
      .input(CreateMenuItemInput.omit({ siteId: true }))
      .mutation(async ({ ctx, input }) => {
        return this.menuService.addMenuItem({ ...input, siteId: ctx.siteId }, ctx.user.id);
      }),

    updateItem: this.trpc
      .requireCapability('menu:manage')
      .input(UpdateMenuItemInput.omit({ siteId: true }))
      .mutation(async ({ ctx, input }) => {
        return this.menuService.updateMenuItem(
          { ...input, siteId: ctx.siteId },
          ctx.user.id,
        );
      }),

    deleteItem: this.trpc
      .requireCapability('menu:manage')
      .input(z.object({ siteId: z.string(), id: z.string() }))
      .mutation(async ({ ctx, input }) => {
        return this.menuService.deleteMenuItem(input.id, ctx.user.id);
      }),

    reorderItems: this.trpc
      .requireCapability('menu:manage')
      .input(ReorderItemsInput.omit({ siteId: true }))
      .mutation(async ({ ctx, input }) => {
        return this.menuService.reorderItems({ ...input, siteId: ctx.siteId });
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
          ctx.siteRole,
        );
      }),

    removeFromSite: this.trpc
      .requireCapability('user:manage')
      .input(RemoveFromSiteInput.omit({ siteId: true }))
      .mutation(async ({ ctx, input }) => {
        return this.userManagementService.removeFromSite(
          { ...input, siteId: ctx.siteId },
          ctx.user.id,
        );
      }),
  });

  // --- Sites ---

  siteRouter = this.trpc.router({
    create: this.trpc.protectedProcedure
      .input(CreateSiteInput)
      .mutation(async ({ ctx, input }) => {
        return this.siteService.create(input, ctx.user.id);
      }),

    list: this.trpc.protectedProcedure
      .input(ListSitesInput)
      .query(async ({ input }) => {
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

  // --- Final Router Assembly ---

  appRouter = this.trpc.mergeRouters(
    this.healthRouter,
    this.trpc.router({
      auth: this.authRouter,
      post: this.postRouter,
      taxonomy: this.taxonomyRouter,
      media: this.mediaRouter,
      comment: this.commentRouter,
      menu: this.menuRouter,
      settings: this.settingsRouter,
      userManagement: this.userManagementRouter,
      site: this.siteRouter,
    }),
  );
}

export type AppRouter = TrpcRouter['appRouter'];
