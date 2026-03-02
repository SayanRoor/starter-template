import { Injectable } from '@nestjs/common';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { MediaType, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { S3Service } from '../s3/s3.service';
import { ActivityService } from '../activity/activity.service';

export const UpdateMediaInput = z.object({
  siteId: z.string(),
  id: z.string(),
  title: z.string().min(1).optional(),
  alt: z.string().nullable().optional(),
  caption: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
});

export const ListMediaInput = z.object({
  siteId: z.string(),
  type: z.nativeEnum(MediaType).optional(),
  authorId: z.string().optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
});

interface UploadInput {
  siteId: string;
  title?: string;
  alt?: string;
  caption?: string;
  description?: string;
}

const MANAGE_ANY_ROLES: Role[] = [Role.SUPER_ADMIN, Role.ADMIN, Role.EDITOR];

@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly s3: S3Service,
    private readonly activity: ActivityService,
  ) {}

  async upload(file: Express.Multer.File, input: UploadInput, userId: string) {
    const result = await this.s3.uploadFile(file);
    const mediaType = this.detectMediaType(file.mimetype);

    const media = await this.prisma.media.create({
      data: {
        title: input.title || file.originalname,
        filename: file.originalname,
        filepath: result.key,
        url: result.url,
        mimetype: file.mimetype,
        type: mediaType,
        size: file.size,
        alt: input.alt,
        caption: input.caption,
        description: input.description,
        authorId: userId,
        siteId: input.siteId,
      },
    });

    await this.activity.log({
      action: 'upload',
      entity: 'Media',
      entityId: media.id,
      userId,
    });

    return media;
  }

  async list(params: z.infer<typeof ListMediaInput>) {
    const where = {
      siteId: params.siteId,
      ...(params.type && { type: params.type }),
      ...(params.authorId && { authorId: params.authorId }),
    };

    const [data, total] = await Promise.all([
      this.prisma.media.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
        include: {
          author: { select: { id: true, email: true, displayName: true } },
        },
      }),
      this.prisma.media.count({ where }),
    ]);

    return {
      data,
      total,
      page: params.page,
      pageSize: params.pageSize,
      totalPages: Math.ceil(total / params.pageSize),
    };
  }

  async findById(id: string, siteId?: string) {
    const media = await this.prisma.media.findFirst({
      where: { id, deletedAt: null, ...(siteId && { siteId }) },
      include: {
        author: { select: { id: true, email: true, displayName: true } },
      },
    });

    if (!media) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'Media not found' });
    }

    return media;
  }

  async update(input: z.infer<typeof UpdateMediaInput>, userId: string) {
    await this.findById(input.id);

    const { id, siteId, ...updateData } = input;
    const updated = await this.prisma.media.update({
      where: { id },
      data: updateData,
    });

    await this.activity.log({
      action: 'update',
      entity: 'Media',
      entityId: id,
      userId,
    });

    return updated;
  }

  async softDelete(id: string, userId: string, siteRole: Role) {
    const media = await this.findById(id);

    const isOwner = media.authorId === userId;
    const canManageAny = MANAGE_ANY_ROLES.includes(siteRole);

    if (!isOwner && !canManageAny) {
      throw new TRPCError({
        code: 'FORBIDDEN',
        message: 'You can only delete your own media',
      });
    }

    await this.s3.deleteFile(media.filepath);
    await this.prisma.softDelete('Media', id);

    await this.activity.log({
      action: 'delete',
      entity: 'Media',
      entityId: id,
      userId,
    });
  }

  detectMediaType(mimetype: string): MediaType {
    if (mimetype.startsWith('image/')) return MediaType.IMAGE;
    if (mimetype.startsWith('video/')) return MediaType.VIDEO;
    if (mimetype.startsWith('audio/')) return MediaType.AUDIO;
    if (
      mimetype.includes('pdf') ||
      mimetype.includes('document') ||
      mimetype.includes('spreadsheet') ||
      mimetype.includes('presentation') ||
      mimetype.includes('text/')
    ) {
      return MediaType.DOCUMENT;
    }
    return MediaType.OTHER;
  }
}
