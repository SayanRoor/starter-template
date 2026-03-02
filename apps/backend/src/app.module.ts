import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './modules/prisma/prisma.module';
import { S3Module } from './modules/s3/s3.module';
import { AuthModule } from './modules/auth/auth.module';
import { HealthModule } from './modules/health/health.module';
import { TrpcModule } from './trpc/trpc.module';
import { PermissionsModule } from './modules/permissions/permissions.module';
import { ActivityModule } from './modules/activity/activity.module';
import { PostModule } from './modules/post/post.module';
import { TaxonomyModule } from './modules/taxonomy/taxonomy.module';
import { MediaModule } from './modules/media/media.module';
import { CommentModule } from './modules/comment/comment.module';
import { MenuModule } from './modules/menu/menu.module';
import { SettingsModule } from './modules/settings/settings.module';
import { UserManagementModule } from './modules/user-management/user-management.module';
import { SiteModule } from './modules/site/site.module';

@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    // Rate limiting
    ThrottlerModule.forRoot([
      {
        ttl: parseInt(process.env.THROTTLE_TTL || '60', 10) * 1000,
        limit: parseInt(process.env.THROTTLE_LIMIT || '10', 10),
      },
    ]),

    // Database
    PrismaModule,

    // S3 Storage
    S3Module,

    // Permissions (global)
    PermissionsModule,

    // Activity logging (global)
    ActivityModule,

    // tRPC
    TrpcModule,

    // Feature modules
    AuthModule,
    HealthModule,
    PostModule,
    TaxonomyModule,
    MediaModule,
    CommentModule,
    MenuModule,
    SettingsModule,
    UserManagementModule,
    SiteModule,
  ],
})
export class AppModule {}
