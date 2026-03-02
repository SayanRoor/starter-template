import { Injectable } from '@nestjs/common';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { Prisma, PostStatus, PostType, Role } from '@prisma/client';
import { generateSlug } from '@repo/shared';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityService } from '../activity/activity.service';

export const CreatePostInput = z.object({
  siteId: z.string(),
  title: z.string().min(1).max(500),
  content: z.string().optional(),
  excerpt: z.string().optional(),
  type: z.nativeEnum(PostType).default(PostType.POST),
  status: z.nativeEnum(PostStatus).default(PostStatus.DRAFT),
  featuredImage: z.string().optional(),
  parentId: z.string().optional(),
  commentStatus: z.boolean().default(true),
  seoTitle: z.string().optional(),
  seoDescription: z.string().optional(),
  seoKeywords: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const UpdatePostInput = z.object({
  siteId: z.string(),
  id: z.string(),
  title: z.string().min(1).max(500).optional(),
  content: z.string().optional(),
  excerpt: z.string().optional(),
  status: z.nativeEnum(PostStatus).optional(),
  featuredImage: z.string().nullable().optional(),
  parentId: z.string().nullable().optional(),
  commentStatus: z.boolean().optional(),
  menuOrder: z.number().int().optional(),
  seoTitle: z.string().nullable().optional(),
  seoDescription: z.string().nullable().optional(),
  seoKeywords: z.string().nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const ListPostsInput = z.object({
  siteId: z.string(),
  status: z.nativeEnum(PostStatus).optional(),
  type: z.nativeEnum(PostType).optional(),
  authorId: z.string().optional(),
  search: z.string().optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
});

const EDIT_ANY_ROLES: Role[] = [Role.SUPER_ADMIN, Role.ADMIN, Role.EDITOR];

@Injectable()
export class PostService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async create(input: z.infer<typeof CreatePostInput>, authorId: string) {
    const slug = await this.generateUniqueSlug(input.title, input.siteId, input.type);

    const post = await this.prisma.post.create({
      data: {
        title: input.title,
        slug,
        content: input.content,
        excerpt: input.excerpt,
        type: input.type,
        status: input.status,
        featuredImage: input.featuredImage,
        parentId: input.parentId,
        commentStatus: input.commentStatus,
        seoTitle: input.seoTitle,
        seoDescription: input.seoDescription,
        seoKeywords: input.seoKeywords,
        metadata: input.metadata as Prisma.InputJsonValue | undefined,
        authorId,
        siteId: input.siteId,
        publishedAt: input.status === PostStatus.PUBLISHED ? new Date() : undefined,
      },
      include: { author: { select: { id: true, email: true, displayName: true } } },
    });

    await this.activity.log({
      action: 'create',
      entity: 'Post',
      entityId: post.id,
      userId: authorId,
    });

    return post;
  }

  async findById(id: string, siteId?: string) {
    const post = await this.prisma.post.findFirst({
      where: { id, deletedAt: null, ...(siteId && { siteId }) },
      include: {
        author: { select: { id: true, email: true, displayName: true } },
        terms: { include: { taxonomy: true } },
      },
    });

    if (!post) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Post not found' });
    }

    return post;
  }

  async list(params: z.infer<typeof ListPostsInput>) {
    const where: Prisma.PostWhereInput = {
      siteId: params.siteId,
      ...(params.status && { status: params.status }),
      ...(params.type && { type: params.type }),
      ...(params.authorId && { authorId: params.authorId }),
      ...(params.search && {
        OR: [
          { title: { contains: params.search, mode: 'insensitive' as const } },
          { content: { contains: params.search, mode: 'insensitive' as const } },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.post.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
        include: {
          author: { select: { id: true, email: true, displayName: true } },
          terms: { include: { taxonomy: true } },
        },
      }),
      this.prisma.post.count({ where }),
    ]);

    return {
      data,
      total,
      page: params.page,
      pageSize: params.pageSize,
      totalPages: Math.ceil(total / params.pageSize),
    };
  }

  async update(input: z.infer<typeof UpdatePostInput>, editorId: string) {
    const post = await this.findById(input.id);

    // Create revision before updating
    await this.prisma.revision.create({
      data: {
        title: post.title,
        content: post.content,
        excerpt: post.excerpt,
        authorId: editorId,
        postId: post.id,
        metadata: { previousStatus: post.status },
      },
    });

    const { id, siteId, ...updateData } = input;
    const updated = await this.prisma.post.update({
      where: { id },
      data: {
        ...updateData,
        metadata: updateData.metadata as Prisma.InputJsonValue | undefined,
      },
      include: {
        author: { select: { id: true, email: true, displayName: true } },
        terms: { include: { taxonomy: true } },
      },
    });

    await this.activity.log({
      action: 'update',
      entity: 'Post',
      entityId: id,
      userId: editorId,
      changes: {
        before: { title: post.title, status: post.status },
        after: { title: updateData.title, status: updateData.status },
      },
    });

    return updated;
  }

  async publish(id: string, editorId: string) {
    const post = await this.findById(id);

    const updated = await this.prisma.post.update({
      where: { id },
      data: {
        status: PostStatus.PUBLISHED,
        publishedAt: post.publishedAt ?? new Date(),
      },
    });

    await this.activity.log({
      action: 'publish',
      entity: 'Post',
      entityId: id,
      userId: editorId,
      changes: { previousStatus: post.status },
    });

    return updated;
  }

  async softDelete(id: string, editorId: string) {
    await this.findById(id);

    await this.prisma.softDelete('Post', id);

    await this.activity.log({
      action: 'delete',
      entity: 'Post',
      entityId: id,
      userId: editorId,
    });
  }

  async restore(id: string) {
    return this.prisma.post.update({
      where: { id },
      data: { deletedAt: null },
    });
  }

  assertCanEdit(post: { authorId: string }, userId: string, siteRole: Role) {
    const isOwner = post.authorId === userId;
    const canEditAny = EDIT_ANY_ROLES.includes(siteRole);

    if (!isOwner && !canEditAny) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'You can only edit your own posts',
      });
    }
  }

  private async generateUniqueSlug(
    title: string,
    siteId: string,
    type: PostType,
  ): Promise<string> {
    const baseSlug = generateSlug(title);
    const existing = await this.prisma.post.findMany({
      where: { siteId, type, slug: { startsWith: baseSlug } },
      select: { slug: true },
    });

    const existingSlugs = existing.map((p) => p.slug);
    if (!existingSlugs.includes(baseSlug)) {
      return baseSlug;
    }

    let counter = 2;
    let candidate = `${baseSlug}-${counter}`;
    while (existingSlugs.includes(candidate)) {
      counter++;
      candidate = `${baseSlug}-${counter}`;
    }
    return candidate;
  }
}
