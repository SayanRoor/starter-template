/**
 * tRPC Router Example — NestJS-integrated pattern
 *
 * This project uses tRPC integrated with NestJS via dependency injection.
 * TrpcService initializes tRPC and provides publicProcedure / protectedProcedure.
 * TrpcRouter merges all sub-routers into a single appRouter.
 *
 * Key files:
 *   apps/backend/src/trpc/trpc.service.ts  — TrpcService (DI, context, procedures)
 *   apps/backend/src/trpc/trpc.router.ts   — TrpcRouter (merges sub-routers)
 *   apps/backend/src/trpc/trpc.module.ts   — NestJS module wiring
 */

// ============================================================================
// 1. Adding a new router to TrpcRouter (apps/backend/src/trpc/trpc.router.ts)
// ============================================================================

import { Injectable } from '@nestjs/common';
import { TrpcService } from './trpc.service';
import { z } from 'zod';

@Injectable()
export class TrpcRouter {
  constructor(private readonly trpc: TrpcService) {}

  // Existing health router
  healthRouter = this.trpc.router({
    check: this.trpc.publicProcedure.query(() => ({
      status: 'ok',
      timestamp: new Date().toISOString(),
    })),
  });

  // --- NEW: Add your feature router here ---
  usersRouter = this.trpc.router({
    // Public query — no auth required
    getAll: this.trpc.publicProcedure.query(async ({ ctx }) => {
      return ctx.prisma.user.findMany({
        orderBy: { createdAt: 'desc' },
        select: { id: true, email: true, name: true, createdAt: true },
      });
    }),

    // Query with Zod input validation
    getById: this.trpc.publicProcedure
      .input(z.object({ id: z.string().cuid() }))
      .query(async ({ ctx, input }) => {
        const user = await ctx.prisma.user.findUnique({
          where: { id: input.id },
          select: { id: true, email: true, name: true, createdAt: true },
        });
        if (!user) throw new Error('User not found');
        return user;
      }),

    // Protected mutation — requires authenticated session
    updateProfile: this.trpc.protectedProcedure
      .input(
        z.object({
          name: z.string().min(2).max(100).optional(),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        return ctx.prisma.user.update({
          where: { id: ctx.user.id },
          data: input,
          select: { id: true, email: true, name: true, updatedAt: true },
        });
      }),
  });

  // Merge all routers into appRouter
  appRouter = this.trpc.mergeRouters(this.healthRouter, this.usersRouter);
}

// Export AppRouter type for frontend
export type AppRouter = TrpcRouter['appRouter'];

// ============================================================================
// 2. Frontend usage (apps/frontend/src/components/users-list.tsx)
// ============================================================================

// 'use client'
//
// import { trpc } from '@/lib/trpc';
//
// export function UsersList() {
//   // Full type safety — TypeScript knows the return type from backend
//   const { data: users, isLoading } = trpc.getAll.useQuery();
//   const updateProfile = trpc.updateProfile.useMutation();
//
//   if (isLoading) return <div>Loading...</div>;
//
//   return (
//     <ul>
//       {users?.map((user) => (
//         <li key={user.id}>{user.name} — {user.email}</li>
//       ))}
//     </ul>
//   );
// }

// ============================================================================
// 3. Pattern summary
// ============================================================================
//
// To add a new tRPC endpoint:
// 1. Add a router property in TrpcRouter class (this file pattern)
// 2. Use this.trpc.publicProcedure or this.trpc.protectedProcedure
// 3. Add .input(z.object({...})) for input validation
// 4. Use .query() for reads, .mutation() for writes
// 5. Merge new router into appRouter via this.trpc.mergeRouters(...)
// 6. Frontend gets types automatically via AppRouter export
//
// DO NOT create standalone router/publicProcedure files — use TrpcService DI.
