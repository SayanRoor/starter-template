import {
  Controller,
  Post,
  Req,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
  UnauthorizedException,
  ForbiddenException,
  Body,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Request } from 'express';
import { MediaService } from './media.service';
import { PermissionService } from '../permissions/permissions.service';
import { AuthService } from '../auth/auth.service';

@Controller('media')
export class MediaController {
  constructor(
    private readonly mediaService: MediaService,
    private readonly permissions: PermissionService,
    private readonly authService: AuthService,
  ) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { siteId: string; title?: string; alt?: string; caption?: string },
    @Req() req: Request,
  ) {
    if (!file) {
      throw new BadRequestException('No file provided');
    }

    if (!body.siteId) {
      throw new BadRequestException('siteId is required');
    }

    // Extract session from cookie
    const sessionId = req.cookies?.session;
    if (!sessionId) {
      throw new UnauthorizedException('Authentication required');
    }

    const { user } = await this.authService.validateSession(sessionId);
    if (!user) {
      throw new UnauthorizedException('Invalid session');
    }

    // Check permission
    try {
      await this.permissions.requireCapability(user.id, body.siteId, 'media:upload');
    } catch {
      throw new ForbiddenException('Missing capability: media:upload');
    }

    return this.mediaService.upload(
      file,
      {
        siteId: body.siteId,
        title: body.title,
        alt: body.alt,
        caption: body.caption,
      },
      user.id,
    );
  }
}
