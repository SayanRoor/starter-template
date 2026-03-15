import { Module } from '@nestjs/common';
import { AuthModule } from '../modules/auth/auth.module';
import { PrismaModule } from '../modules/prisma/prisma.module';
import { SettingsModule } from '../modules/settings/settings.module';
import { SiteModule } from '../modules/site/site.module';
import { UserManagementModule } from '../modules/user-management/user-management.module';
import { TrpcRouter } from './trpc.router';
import { TrpcService } from './trpc.service';

@Module({
  imports: [PrismaModule, AuthModule, SettingsModule, UserManagementModule, SiteModule],
  providers: [TrpcService, TrpcRouter],
})
export class TrpcModule {}
