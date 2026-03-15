import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { ActivityModule } from './modules/activity/activity.module';
import { AuthModule } from './modules/auth/auth.module';
import { HealthModule } from './modules/health/health.module';
import { PermissionsModule } from './modules/permissions/permissions.module';
import { PrismaModule } from './modules/prisma/prisma.module';
import { S3Module } from './modules/s3/s3.module';
import { SettingsModule } from './modules/settings/settings.module';
import { SiteModule } from './modules/site/site.module';
import { UserManagementModule } from './modules/user-management/user-management.module';
import { TrpcModule } from './trpc/trpc.module';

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
        ttl: Number.parseInt(process.env.THROTTLE_TTL || '60', 10) * 1000,
        limit: Number.parseInt(process.env.THROTTLE_LIMIT || '10', 10),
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
    SettingsModule,
    UserManagementModule,
    SiteModule,
  ],
})
export class AppModule {}
