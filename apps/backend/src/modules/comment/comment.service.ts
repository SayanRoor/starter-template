import { Injectable } from '@nestjs/common';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { CommentStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityService } from '../activity/activity.service';

export const CreateCommentInput = z.object({
  siteId: z.string(),
  postId: z.string(),
  content: z.string().min(1).max(5000),
  parentId: z.string().optional(),
  authorName: z.string().optional(),
  authorEmail: z.string().email().optional(),
  authorUrl: z.string().url().optional(),
});

export const ModerateCommentInput = z.object({
  siteId: z.string(),
  id: z.string(),
  status: z.nativeEnum(CommentStatus),
});

export const ListCommentsInput = z.object({
  siteId: z.string(),
  postId: z.string().optional(),
  status: z.nativeEnum(CommentStatus).optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
});

@Injectable()
export class CommentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async create(
    input: z.infer<typeof CreateCommentInput>,
    userId?: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    // Verify post exists and comments are enabled
    const post = await this.prisma.post.findFirst({
      where: { id: input.postId, siteId: input.siteId, deletedAt: null },
      select: { id: true, commentStatus: true, siteId: true },
    });

    if (!post) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Post not found' });
    }

    if (!post.commentStatus) {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'Comments are disabled for this post' });
    }

    const comment = await this.prisma.comment.create({
      data: {
        content: input.content,
        postId: input.postId,
        siteId: input.siteId,
        parentId: input.parentId,
        userId,
        authorName: input.authorName,
        authorEmail: input.authorEmail,
        authorUrl: input.authorUrl,
        authorIp: ipAddress,
        userAgent,
        // Auto-approve if authenticated user
        status: userId ? CommentStatus.APPROVED : CommentStatus.PENDING,
      },
      include: {
        user: { select: { id: true, email: true, displayName: true } },
      },
    });

    // Update post comment count
    await this.prisma.post.update({
      where: { id: input.postId },
      data: { commentCount: { increment: 1 } },
    });

    await this.activity.log({
      action: 'create',
      entity: 'Comment',
      entityId: comment.id,
      userId,
    });

    return comment;
  }

  async list(params: z.infer<typeof ListCommentsInput>) {
    const where = {
      siteId: params.siteId,
      ...(params.postId && { postId: params.postId }),
      ...(params.status && { status: params.status }),
    };

    const [data, total] = await Promise.all([
      this.prisma.comment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
        include: {
          user: { select: { id: true, email: true, displayName: true } },
        },
      }),
      this.prisma.comment.count({ where }),
    ]);

    return {
      data,
      total,
      page: params.page,
      pageSize: params.pageSize,
      totalPages: Math.ceil(total / params.pageSize),
    };
  }

  async moderate(input: z.infer<typeof ModerateCommentInput>, moderatorId: string) {
    const comment = await this.prisma.comment.findFirst({
      where: { id: input.id, siteId: input.siteId, deletedAt: null },
    });
    if (!comment) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Comment not found' });
    }

    const updated = await this.prisma.comment.update({
      where: { id: input.id },
      data: { status: input.status },
    });

    await this.activity.log({
      action: 'moderate',
      entity: 'Comment',
      entityId: input.id,
      userId: moderatorId,
      changes: { previousStatus: comment.status, newStatus: input.status },
    });

    return updated;
  }

  async softDelete(id: string, userId: string, siteId: string) {
    const comment = await this.prisma.comment.findFirst({
      where: { id, siteId, deletedAt: null },
    });
    if (!comment) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Comment not found' });
    }

    await this.prisma.softDelete('Comment', id);

    // Decrement post comment count
    await this.prisma.post.update({
      where: { id: comment.postId },
      data: { commentCount: { decrement: 1 } },
    });

    await this.activity.log({
      action: 'delete',
      entity: 'Comment',
      entityId: id,
      userId,
    });
  }

  async getThreaded(postId: string, siteId: string) {
    return this.prisma.comment.findMany({
      where: { postId, siteId, status: CommentStatus.APPROVED, deletedAt: null },
      orderBy: { createdAt: 'asc' },
      include: {
        user: { select: { id: true, email: true, displayName: true } },
      },
    });
  }
}
