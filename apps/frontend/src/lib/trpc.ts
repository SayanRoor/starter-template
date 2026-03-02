import { createTRPCReact } from '@trpc/react-query';
import type { AppRouter } from '@app/backend';

export const trpc = createTRPCReact<AppRouter>();
