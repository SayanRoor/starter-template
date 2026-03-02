import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { LUCIA_PROVIDER, createLucia } from './lucia';

@Module({
  imports: [PrismaModule],
  providers: [
    {
      provide: LUCIA_PROVIDER,
      useFactory: (prisma: PrismaService) => createLucia(prisma),
      inject: [PrismaService],
    },
    AuthService,
  ],
  exports: [AuthService, LUCIA_PROVIDER],
})
export class AuthModule {}
