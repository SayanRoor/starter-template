import { Module } from '@nestjs/common';
import { TrpcService } from './trpc.service';
import { TrpcRouter } from './trpc.router';
import { PrismaModule } from '../modules/prisma/prisma.module';
import { AuthModule } from '../modules/auth/auth.module';
import { PostModule } from '../modules/post/post.module';
import { TaxonomyModule } from '../modules/taxonomy/taxonomy.module';
import { MediaModule } from '../modules/media/media.module';
import { CommentModule } from '../modules/comment/comment.module';
import { MenuModule } from '../modules/menu/menu.module';
import { SettingsModule } from '../modules/settings/settings.module';
import { UserManagementModule } from '../modules/user-management/user-management.module';
import { SiteModule } from '../modules/site/site.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    PostModule,
    TaxonomyModule,
    MediaModule,
    CommentModule,
    MenuModule,
    SettingsModule,
    UserManagementModule,
    SiteModule,
  ],
  providers: [TrpcService, TrpcRouter],
})
export class TrpcModule {}
